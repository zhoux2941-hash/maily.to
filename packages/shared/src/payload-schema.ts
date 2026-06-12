/**
 * Template payload schema.
 *
 * A template references dynamic data in four ways:
 *  - normal variables  (`variable` node, `attrs.id`)
 *  - repeat loops      (`repeat`/`for` node, `attrs.each`)
 *  - conditionals      (`attrs.showIfKey` on many node types)
 *  - URL variables     (button/link/image/logo `isUrlVariable` family)
 *
 * The payload schema is a single declarative contract describing the shape of
 * the data a template expects. It is the one source of truth used by every
 * render path (preview / copy HTML / test send) so that those paths cannot
 * disagree about what is valid.
 *
 * References inside a `repeat` resolve against each *item* (not the top level),
 * so the schema is hierarchical: an `array` field carries an `item` sub-schema.
 */

// Minimal structural view of a TipTap/ProseMirror JSON node. Declared locally so
// this package does not need a dependency on `@tiptap/core`.
export interface SchemaJsonMark {
  type?: string;
  attrs?: Record<string, any> | null;
  [key: string]: any;
}

export interface SchemaJsonNode {
  type?: string;
  attrs?: Record<string, any> | null;
  content?: SchemaJsonNode[];
  marks?: SchemaJsonMark[];
  text?: string;
  [key: string]: any;
}

export type PayloadFieldType = 'string' | 'url' | 'boolean' | 'array';

export interface PayloadField {
  type: PayloadFieldType;
  /** Whether the value must be provided. Defaults to `true`. */
  required?: boolean;
  /** Default value for `string`/`url` fields (mirrors variable `fallback`). */
  fallback?: string;
  /** Optional human label for UI. */
  label?: string;
  /** Item shape for `array` fields (the per-iteration scope of a `repeat`). */
  item?: PayloadSchema;
}

export type PayloadSchema = Record<string, PayloadField>;

export type SchemaIssueCode =
  | 'MISSING_DECLARATION'
  | 'TYPE_MISMATCH'
  | 'CONFLICTING_USAGE'
  | 'INVALID_SCHEMA'
  | 'UNUSED_DECLARATION';

export interface SchemaIssue {
  code: SchemaIssueCode;
  /** Dotted path to the field, e.g. `items.name`. */
  path: string;
  message: string;
}

export interface SchemaValidationResult {
  ok: boolean;
  errors: SchemaIssue[];
  warnings: SchemaIssue[];
}

/** Key under the document root `attrs` where the schema is embedded. */
export const PAYLOAD_SCHEMA_ATTR = 'payloadSchema';

const PAYLOAD_FIELD_TYPES: readonly PayloadFieldType[] = [
  'string',
  'url',
  'boolean',
  'array',
];

// Mirrors `LINK_PROTOCOL_REGEX` in the render package. URL variables are looked
// up at render time by their protocol-stripped value, so we normalise the same
// way here to keep schema keys aligned with runtime payload keys.
const LINK_PROTOCOL_REGEX = /https?:\/\//;

function stripProtocol(value: string): string {
  return value.replace(LINK_PROTOCOL_REGEX, '');
}

/**
 * Read the embedded payload schema from a document.
 *
 * Returns `undefined` when the schema is **absent** (a legacy template) so that
 * callers can deliberately skip validation. An explicit empty object (`{}`) is a
 * real, strict contract and is returned as-is — it is never conflated with
 * "absent".
 */
export function getPayloadSchemaFromContent(
  doc: SchemaJsonNode | null | undefined
): PayloadSchema | undefined {
  const schema = doc?.attrs?.[PAYLOAD_SCHEMA_ATTR];
  if (schema == null || typeof schema !== 'object' || Array.isArray(schema)) {
    return undefined;
  }
  return schema as PayloadSchema;
}

/** Strip the embedded schema from a document (returns a shallow copy). */
export function stripPayloadSchemaFromContent(
  doc: SchemaJsonNode
): SchemaJsonNode {
  if (!doc?.attrs || !(PAYLOAD_SCHEMA_ATTR in doc.attrs)) {
    return doc;
  }
  const { [PAYLOAD_SCHEMA_ATTR]: _removed, ...restAttrs } = doc.attrs;
  const next: SchemaJsonNode = { ...doc, attrs: restAttrs };
  if (Object.keys(restAttrs).length === 0) {
    delete next.attrs;
  }
  return next;
}

/** Embed a schema into a document's root `attrs` (returns a shallow copy). */
export function setPayloadSchemaOnContent(
  doc: SchemaJsonNode,
  schema: PayloadSchema
): SchemaJsonNode {
  return {
    ...doc,
    attrs: { ...(doc.attrs ?? {}), [PAYLOAD_SCHEMA_ATTR]: schema },
  };
}

// ---------------------------------------------------------------------------
// Reference extraction
// ---------------------------------------------------------------------------

type ObservedKind = PayloadFieldType;

export interface ObservedField {
  /** Distinct kinds this reference is used as within its scope. */
  kinds: ObservedKind[];
  fallback?: string;
  required?: boolean;
  /** Nested scope for references used inside a `repeat` (array) reference. */
  item?: ObservedSchema;
}

export type ObservedSchema = Record<string, ObservedField>;

interface ObservedNode {
  kinds: Set<ObservedKind>;
  fallback?: string;
  required?: boolean;
  item?: Map<string, ObservedNode>;
}

type ObservedScope = Map<string, ObservedNode>;

function ensureNode(scope: ObservedScope, name: string): ObservedNode {
  let node = scope.get(name);
  if (!node) {
    node = { kinds: new Set() };
    scope.set(name, node);
  }
  return node;
}

function recordRef(
  scope: ObservedScope,
  rawName: string,
  kind: ObservedKind,
  extra?: { fallback?: unknown; required?: unknown }
): void {
  const name = kind === 'url' ? stripProtocol(rawName) : rawName;
  if (!name) {
    return;
  }
  const node = ensureNode(scope, name);
  node.kinds.add(kind);

  if (
    extra?.fallback !== undefined &&
    extra.fallback !== null &&
    extra.fallback !== '' &&
    node.fallback === undefined
  ) {
    node.fallback = String(extra.fallback);
  }
  if (extra?.required !== undefined && node.required === undefined) {
    node.required = Boolean(extra.required);
  }
}

function recordArrayRef(scope: ObservedScope, name: string): ObservedScope {
  if (!name) {
    return new Map();
  }
  const node = ensureNode(scope, name);
  node.kinds.add('array');
  if (!node.item) {
    node.item = new Map();
  }
  return node.item;
}

function walkNode(node: SchemaJsonNode | null | undefined, scope: ObservedScope): void {
  if (!node || typeof node !== 'object') {
    return;
  }

  const attrs = node.attrs ?? {};
  const type = node.type;

  // Conditionals: `showIfKey` can appear on almost any node type. The default
  // value used by header/footer blocks is `null`, which must NOT be recorded.
  const showIfKey = attrs.showIfKey;
  if (typeof showIfKey === 'string' && showIfKey !== '') {
    recordRef(scope, showIfKey, 'boolean');
  }

  switch (type) {
    case 'variable':
      if (attrs.id) {
        recordRef(scope, String(attrs.id), 'string', {
          fallback: attrs.fallback,
          required: attrs.required,
        });
      }
      break;
    case 'button':
      if (attrs.isUrlVariable && attrs.url) {
        recordRef(scope, String(attrs.url), 'url');
      }
      if (attrs.isTextVariable && attrs.text) {
        recordRef(scope, String(attrs.text), 'string');
      }
      break;
    case 'logo':
    case 'image':
    case 'inlineImage':
      if (attrs.isSrcVariable && attrs.src) {
        recordRef(scope, String(attrs.src), 'url');
      }
      if (attrs.isExternalLinkVariable && attrs.externalLink) {
        recordRef(scope, String(attrs.externalLink), 'url');
      }
      break;
    default:
      break;
  }

  // Link marks on text nodes can themselves be URL variables.
  for (const mark of node.marks ?? []) {
    if (mark?.type === 'link' && mark.attrs?.isUrlVariable && mark.attrs?.href) {
      recordRef(scope, String(mark.attrs.href), 'url');
    }
  }

  // `repeat` (and its deprecated `for` alias) opens a new item scope; its
  // children resolve against the array item, not the current scope.
  if ((type === 'repeat' || type === 'for') && attrs.each) {
    const itemScope = recordArrayRef(scope, String(attrs.each));
    for (const child of node.content ?? []) {
      walkNode(child, itemScope);
    }
    return;
  }

  // Everything else (including `htmlCodeBlock`, whose content holds `variable`
  // nodes) recurses in the current scope.
  for (const child of node.content ?? []) {
    walkNode(child, scope);
  }
}

function scopeToObserved(scope: ObservedScope): ObservedSchema {
  const out: ObservedSchema = {};
  for (const [name, node] of scope) {
    const field: ObservedField = {
      kinds: Array.from(node.kinds).sort(),
    };
    if (node.fallback !== undefined) {
      field.fallback = node.fallback;
    }
    if (node.required !== undefined) {
      field.required = node.required;
    }
    if (node.item) {
      field.item = scopeToObserved(node.item);
    }
    out[name] = field;
  }
  return out;
}

/** Walk a document and collect every dynamic reference, scope-aware. */
export function extractTemplateReferences(
  doc: SchemaJsonNode | null | undefined
): ObservedSchema {
  const root: ObservedScope = new Map();
  walkNode(doc, root);
  return scopeToObserved(root);
}

// ---------------------------------------------------------------------------
// Schema generation
// ---------------------------------------------------------------------------

// When a reference is (unusually) used as multiple kinds, pick a deterministic
// representative type for generation. Real conflicts are surfaced separately by
// the validator.
function pickType(kinds: ObservedKind[]): PayloadFieldType {
  if (kinds.includes('array')) return 'array';
  if (kinds.includes('boolean')) return 'boolean';
  if (kinds.includes('url')) return 'url';
  return 'string';
}

function observedToSchema(observed: ObservedSchema): PayloadSchema {
  const out: PayloadSchema = {};
  for (const [name, field] of Object.entries(observed)) {
    const type = pickType(field.kinds);
    const payloadField: PayloadField = { type };
    if (field.required !== undefined) {
      payloadField.required = field.required;
    }
    if (
      (type === 'string' || type === 'url') &&
      field.fallback !== undefined
    ) {
      payloadField.fallback = field.fallback;
    }
    if (type === 'array') {
      payloadField.item = observedToSchema(field.item ?? {});
    }
    out[name] = payloadField;
  }
  return out;
}

/** Generate a fresh payload schema from a document's references. */
export function generatePayloadSchema(
  doc: SchemaJsonNode | null | undefined
): PayloadSchema {
  return observedToSchema(extractTemplateReferences(doc));
}

/**
 * Merge a freshly-extracted schema into an existing one, preserving the user's
 * manual edits (type, required, fallback, label) while adding newly-seen
 * references. Used by the editor's "refresh from content" action. Declared but
 * now-unused fields are kept (the validator reports them as warnings).
 */
export function mergePayloadSchema(
  existing: PayloadSchema,
  doc: SchemaJsonNode | null | undefined
): PayloadSchema {
  const generated = generatePayloadSchema(doc);
  const out: PayloadSchema = {};

  for (const [name, genField] of Object.entries(generated)) {
    const prev = existing[name];
    if (!prev) {
      out[name] = genField;
      continue;
    }
    const merged: PayloadField = { ...prev };
    if (prev.type === 'array' && genField.type === 'array') {
      merged.item = mergeSchemas(prev.item ?? {}, genField.item ?? {});
    }
    out[name] = merged;
  }

  // Preserve declarations the user added that no longer appear in the document.
  for (const [name, prev] of Object.entries(existing)) {
    if (!(name in out)) {
      out[name] = prev;
    }
  }

  return out;
}

function mergeSchemas(
  existing: PayloadSchema,
  generated: PayloadSchema
): PayloadSchema {
  const out: PayloadSchema = {};
  for (const [name, genField] of Object.entries(generated)) {
    const prev = existing[name];
    if (!prev) {
      out[name] = genField;
      continue;
    }
    const merged: PayloadField = { ...prev };
    if (prev.type === 'array' && genField.type === 'array') {
      merged.item = mergeSchemas(prev.item ?? {}, genField.item ?? {});
    }
    out[name] = merged;
  }
  for (const [name, prev] of Object.entries(existing)) {
    if (!(name in out)) {
      out[name] = prev;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

type FieldClass = 'scalar' | 'boolean' | 'array';

function classOfKind(kind: ObservedKind): FieldClass {
  if (kind === 'array') return 'array';
  if (kind === 'boolean') return 'boolean';
  return 'scalar'; // string | url
}

function classOfType(type: PayloadFieldType): FieldClass {
  if (type === 'array') return 'array';
  if (type === 'boolean') return 'boolean';
  return 'scalar';
}

function joinPath(parent: string, name: string): string {
  return parent ? `${parent}.${name}` : name;
}

function checkSchemaWellFormedness(
  schema: PayloadSchema,
  parent: string,
  errors: SchemaIssue[]
): void {
  for (const [name, field] of Object.entries(schema)) {
    const path = joinPath(parent, name);
    if (!field || typeof field !== 'object') {
      errors.push({
        code: 'INVALID_SCHEMA',
        path,
        message: `Field "${path}" is not a valid schema field.`,
      });
      continue;
    }
    if (!PAYLOAD_FIELD_TYPES.includes(field.type)) {
      errors.push({
        code: 'INVALID_SCHEMA',
        path,
        message: `Field "${path}" has unknown type "${String(field.type)}".`,
      });
      continue;
    }
    if (field.type === 'array') {
      if (!field.item || typeof field.item !== 'object') {
        errors.push({
          code: 'INVALID_SCHEMA',
          path,
          message: `Array field "${path}" must declare an "item" shape.`,
        });
      } else {
        checkSchemaWellFormedness(field.item, path, errors);
      }
    }
  }
}

function checkCoverage(
  observed: ObservedSchema,
  schema: PayloadSchema,
  parent: string,
  errors: SchemaIssue[]
): void {
  for (const [name, field] of Object.entries(observed)) {
    const path = joinPath(parent, name);
    const classes = Array.from(new Set(field.kinds.map(classOfKind)));

    if (classes.length > 1) {
      errors.push({
        code: 'CONFLICTING_USAGE',
        path,
        message: `Reference "${path}" is used inconsistently in the template (as ${field.kinds.join(
          ', '
        )}).`,
      });
      continue;
    }

    const declared = schema?.[name];
    if (!declared) {
      errors.push({
        code: 'MISSING_DECLARATION',
        path,
        message: `Reference "${path}" is used in the template but not declared in the payload schema.`,
      });
      continue;
    }

    const observedClass = classes[0];
    const declaredClass = classOfType(declared.type);
    if (observedClass !== declaredClass) {
      errors.push({
        code: 'TYPE_MISMATCH',
        path,
        message: `Reference "${path}" is declared as "${declared.type}" but used as ${field.kinds.join(
          ', '
        )} in the template.`,
      });
      continue;
    }

    if (observedClass === 'array') {
      checkCoverage(field.item ?? {}, declared.item ?? {}, path, errors);
    }
  }
}

function checkUnused(
  observed: ObservedSchema,
  schema: PayloadSchema,
  parent: string,
  warnings: SchemaIssue[]
): void {
  for (const [name, declared] of Object.entries(schema)) {
    const path = joinPath(parent, name);
    const obs = observed[name];
    if (!obs) {
      warnings.push({
        code: 'UNUSED_DECLARATION',
        path,
        message: `Field "${path}" is declared in the schema but never used in the template.`,
      });
      continue;
    }
    if (declared.type === 'array' && obs.item) {
      checkUnused(obs.item, declared.item ?? {}, path, warnings);
    }
  }
}

/**
 * Validate that a document's references conform to a declared payload schema.
 *
 * This is the single, path-independent check used by preview, copy HTML and
 * test send. It is purely structural — it does not require any payload data.
 */
export function validateTemplatePayloadSchema(
  doc: SchemaJsonNode | null | undefined,
  schema: PayloadSchema
): SchemaValidationResult {
  const errors: SchemaIssue[] = [];
  const warnings: SchemaIssue[] = [];

  const safeSchema =
    schema && typeof schema === 'object' && !Array.isArray(schema)
      ? schema
      : {};

  checkSchemaWellFormedness(safeSchema, '', errors);

  const observed = extractTemplateReferences(doc);
  checkCoverage(observed, safeSchema, '', errors);
  checkUnused(observed, safeSchema, '', warnings);

  return { ok: errors.length === 0, errors, warnings };
}
