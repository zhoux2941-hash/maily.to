import type { JSONContent } from '@tiptap/core';

/**
 * A single place in the document where a collected field is used. The `path` is
 * the chain of `content` array indices from the document root down to the node.
 * It is meant for human-readable breadcrumbs, not for resolving ProseMirror
 * positions (inline nodes do not map 1:1 to character offsets).
 */
export interface SchemaNodeLocation {
  type: string;
  path: number[];
}

export type VariableSource =
  | 'variable'
  | 'url'
  | 'text'
  | 'src'
  | 'externalLink'
  | 'link'
  | 'html';

export interface VariableSchemaField {
  name: string;
  required: boolean;
  fallback?: string;
  source: VariableSource;
  locations: SchemaNodeLocation[];
}

export interface ConditionSchemaField {
  name: string;
  locations: SchemaNodeLocation[];
}

export interface RepeatSchemaField {
  each: string;
  locations: SchemaNodeLocation[];
  /** Variables used inside this repeat (resolved per array item). */
  fields: VariableSchemaField[];
  /** `show if` conditions used inside this repeat (resolved per array item). */
  conditions: ConditionSchemaField[];
  /** Nested repeats. */
  repeats: RepeatSchemaField[];
}

export interface TemplateSchema {
  variables: VariableSchemaField[];
  conditions: ConditionSchemaField[];
  repeats: RepeatSchemaField[];
}

export interface TemplateTestProfileValues {
  /** Top-level variable name -> value. */
  variables: Record<string, string>;
  /** Top-level repeat arrays + `show if` booleans (+ nested item objects). */
  payload: Record<string, any>;
}

export interface ValidationIssue {
  kind: 'variable' | 'repeat' | 'condition';
  name: string;
  severity: 'error' | 'warning';
  locations: SchemaNodeLocation[];
}

// ---------------------------------------------------------------------------
// Collection
// ---------------------------------------------------------------------------

const LINK_PROTOCOL_REGEX = /^https?:\/\//;

/**
 * `isXVariable` names are resolved through `variableUrlValue` in the renderer,
 * which strips the protocol first. We mirror that so the collected key matches
 * the lookup key. For a plain variable name (no protocol) this is a no-op.
 */
function stripProtocol(value: string): string {
  return value.replace(LINK_PROTOCOL_REGEX, '');
}

/**
 * The `linkCard.link` attribute doubles as both a hardcoded URL and a variable
 * name (the renderer does `linkValues.get(link) ?? variableValues.get(link) ??
 * link`). Only treat it as a variable when it does not look like a real URL, to
 * avoid surfacing every hardcoded link as a required field.
 */
function looksLikeUrl(value: string): boolean {
  return (
    LINK_PROTOCOL_REGEX.test(value) ||
    value.startsWith('#') ||
    value.startsWith('mailto:') ||
    value.startsWith('tel:') ||
    value.startsWith('/')
  );
}

interface MutableRepeat {
  each: string;
  locations: SchemaNodeLocation[];
  scope: MutableScope;
}

interface MutableScope {
  variables: Map<string, VariableSchemaField>;
  conditions: Map<string, ConditionSchemaField>;
  repeats: Map<string, MutableRepeat>;
}

function createScope(): MutableScope {
  return {
    variables: new Map(),
    conditions: new Map(),
    repeats: new Map(),
  };
}

function addVariable(
  scope: MutableScope,
  field: Omit<VariableSchemaField, 'locations'>,
  location: SchemaNodeLocation
): void {
  if (!field.name) {
    return;
  }

  const existing = scope.variables.get(field.name);
  if (existing) {
    existing.locations.push(location);
    existing.required = existing.required || field.required;
    if (!existing.fallback && field.fallback) {
      existing.fallback = field.fallback;
    }
    return;
  }

  scope.variables.set(field.name, { ...field, locations: [location] });
}

function addCondition(
  scope: MutableScope,
  name: string,
  location: SchemaNodeLocation
): void {
  const existing = scope.conditions.get(name);
  if (existing) {
    existing.locations.push(location);
    return;
  }

  scope.conditions.set(name, { name, locations: [location] });
}

function getOrCreateRepeat(
  scope: MutableScope,
  each: string,
  location: SchemaNodeLocation
): MutableRepeat {
  let repeat = scope.repeats.get(each);
  if (!repeat) {
    repeat = { each, locations: [], scope: createScope() };
    scope.repeats.set(each, repeat);
  }
  repeat.locations.push(location);
  return repeat;
}

function collectInto(
  scope: MutableScope,
  node: JSONContent,
  path: number[]
): void {
  const type = node.type || '';
  const attrs = node.attrs || {};
  const location: SchemaNodeLocation = { type, path };

  // `show if` conditions can live on ANY node and are evaluated against the
  // payload of the current scope.
  const showIfKey = attrs.showIfKey;
  if (typeof showIfKey === 'string' && showIfKey.trim()) {
    addCondition(scope, showIfKey, location);
  }

  // Inline variable pill.
  if (type === 'variable' && attrs.id) {
    addVariable(
      scope,
      {
        name: attrs.id,
        required: attrs.required ?? true,
        fallback: attrs.fallback ?? undefined,
        source: 'variable',
      },
      location
    );
  }

  // Attribute-driven variables (buttons, images, logos, inline images).
  if (type === 'button') {
    if (attrs.isUrlVariable && attrs.url) {
      addVariable(
        scope,
        { name: stripProtocol(attrs.url), required: true, source: 'url' },
        location
      );
    }
    if (attrs.isTextVariable && attrs.text) {
      addVariable(
        scope,
        { name: stripProtocol(attrs.text), required: true, source: 'text' },
        location
      );
    }
  }

  if (type === 'image' || type === 'logo' || type === 'inlineImage') {
    if (attrs.isSrcVariable && attrs.src) {
      addVariable(
        scope,
        { name: stripProtocol(attrs.src), required: true, source: 'src' },
        location
      );
    }
    if (attrs.isExternalLinkVariable && attrs.externalLink) {
      addVariable(
        scope,
        {
          name: stripProtocol(attrs.externalLink),
          required: true,
          source: 'externalLink',
        },
        location
      );
    }
  }

  // Link card link doubles as a variable name when it is not a real URL.
  if (type === 'linkCard' && typeof attrs.link === 'string' && attrs.link) {
    if (!looksLikeUrl(attrs.link)) {
      addVariable(
        scope,
        { name: attrs.link, required: false, source: 'link' },
        location
      );
    }
  }

  // Link marks can be URL variables.
  for (const mark of node.marks || []) {
    if (
      mark.type === 'link' &&
      mark.attrs?.isUrlVariable &&
      typeof mark.attrs?.href === 'string' &&
      mark.attrs.href
    ) {
      addVariable(
        scope,
        { name: stripProtocol(mark.attrs.href), required: true, source: 'url' },
        location
      );
    }
  }

  // Repeat: descend its children into a dedicated nested scope (`for` is a
  // deprecated alias). The repeat's own `showIfKey` was already attributed to
  // the parent scope above.
  if (type === 'repeat' || type === 'for') {
    const each = attrs.each || '';
    const repeat = getOrCreateRepeat(scope, each, location);
    (node.content || []).forEach((child, index) => {
      collectInto(repeat.scope, child, [...path, index]);
    });
    return;
  }

  // Default: recurse into children within the same scope.
  (node.content || []).forEach((child, index) => {
    collectInto(scope, child, [...path, index]);
  });
}

function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name);
}

function finalizeScope(scope: MutableScope): {
  variables: VariableSchemaField[];
  conditions: ConditionSchemaField[];
  repeats: RepeatSchemaField[];
} {
  return {
    variables: [...scope.variables.values()].sort(byName),
    conditions: [...scope.conditions.values()].sort(byName),
    repeats: [...scope.repeats.values()]
      .map((repeat): RepeatSchemaField => {
        // `finalizeScope` exposes nested variables under `variables`; the public
        // RepeatSchemaField names them `fields`.
        const nested = finalizeScope(repeat.scope);
        return {
          each: repeat.each,
          locations: repeat.locations,
          fields: nested.variables,
          conditions: nested.conditions,
          repeats: nested.repeats,
        };
      })
      .sort((a, b) => a.each.localeCompare(b.each)),
  };
}

/**
 * Walk a Maily document and collect every dynamic field that the renderer will
 * try to resolve: top-level variables, `repeat` array keys (with their nested
 * per-item fields), and `show if` conditions. The traversal mirrors the
 * resolution logic in `maily.tsx`.
 */
export function collectTemplateSchema(content: JSONContent): TemplateSchema {
  const scope = createScope();
  (content?.content || []).forEach((node, index) => {
    collectInto(scope, node, [index]);
  });

  const finalized = finalizeScope(scope);
  return {
    variables: finalized.variables,
    conditions: finalized.conditions,
    repeats: finalized.repeats,
  };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function isEmptyValue(value: unknown): boolean {
  return value === undefined || value === null || String(value).trim() === '';
}

/**
 * Compare a profile against a collected schema and return the fields that would
 * not render correctly. Required variables with no value are errors; repeat
 * values that are present but not arrays are errors (the renderer throws);
 * absent repeat arrays and unset conditions are warnings (they render empty or
 * hidden). Only top-level fields are validated in this version.
 */
export function validateTemplateProfile(
  schema: TemplateSchema,
  profile: TemplateTestProfileValues
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const variables = profile?.variables || {};
  const payload = profile?.payload || {};

  for (const variable of schema.variables) {
    if (variable.required && isEmptyValue(variables[variable.name])) {
      issues.push({
        kind: 'variable',
        name: variable.name,
        severity: 'error',
        locations: variable.locations,
      });
    }
  }

  for (const repeat of schema.repeats) {
    const value = payload[repeat.each];
    if (value === undefined || value === null) {
      issues.push({
        kind: 'repeat',
        name: repeat.each,
        severity: 'warning',
        locations: repeat.locations,
      });
    } else if (!Array.isArray(value)) {
      issues.push({
        kind: 'repeat',
        name: repeat.each,
        severity: 'error',
        locations: repeat.locations,
      });
    } else if (value.length === 0) {
      issues.push({
        kind: 'repeat',
        name: repeat.each,
        severity: 'warning',
        locations: repeat.locations,
      });
    }
  }

  for (const condition of schema.conditions) {
    const value = payload[condition.name];
    if (value === undefined || value === null) {
      issues.push({
        kind: 'condition',
        name: condition.name,
        severity: 'warning',
        locations: condition.locations,
      });
    }
  }

  return issues;
}
