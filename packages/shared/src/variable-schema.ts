/**
 * Variable schema extraction for Maily documents.
 *
 * A Maily template stores variable references as raw name strings spread across
 * several node attributes (see the "variable surface" below). This module derives
 * a single, flat `VariableSchema` from a document by walking those attributes.
 *
 * The derived schema is the single source of truth shared by:
 *  - the namespace rewriter (knowing which names exist / can conflict),
 *  - the validation panel (listing variables and flagging issues),
 *  - render's payload validation (`Maily.getVariableSchema`).
 *
 * Scope rule: variables physically inside a `repeat` body resolve against the
 * per-item payload object at render time, so they are *item-local* and are NOT
 * part of the external schema. Only depth-0 references (free variables, plus a
 * repeat's own `each`/`showIfKey`) are considered external.
 *
 * `@maily-to/shared` intentionally does not depend on `@tiptap/core`, so the
 * walkers are typed against the structural shape below. A TipTap `JSONContent`
 * is assignable to `MailyJSONNode`.
 */

export type MailyJSONNode = {
  type?: string;
  attrs?: Record<string, any> | null;
  content?: MailyJSONNode[] | null;
  marks?: Array<{ type?: string; attrs?: Record<string, any> | null }> | null;
};

export type VariableKind = 'string' | 'boolean' | 'array';

export type VariableSchemaEntry = {
  /** The raw variable name as stored in the document. */
  name: string;
  /**
   * The inferred shape of the value the payload must provide:
   *  - `string`  – a plain `variable` pill, or a button text/url variable
   *  - `boolean` – a `showIfKey` condition
   *  - `array`   – a `repeat` iterable (`each`)
   */
  kind: VariableKind;
  /** Whether the variable is required. Defaults to `true` (matching the editor). */
  required: boolean;
  /** Optional fallback declared on a `variable` pill. */
  fallback?: string;
};

export type VariableSchema = {
  variables: VariableSchemaEntry[];
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/** array > boolean > string – more specific kinds win when a name appears twice. */
const KIND_PRIORITY: Record<VariableKind, number> = {
  array: 2,
  boolean: 1,
  string: 0,
};

function upsert(
  map: Map<string, VariableSchemaEntry>,
  entry: VariableSchemaEntry
) {
  const existing = map.get(entry.name);
  if (!existing) {
    map.set(entry.name, entry);
    return;
  }

  // Upgrade to the more specific kind, keep a declared fallback, and treat the
  // variable as required if any reference requires it.
  const kind =
    KIND_PRIORITY[entry.kind] > KIND_PRIORITY[existing.kind]
      ? entry.kind
      : existing.kind;

  map.set(entry.name, {
    name: entry.name,
    kind,
    required: existing.required || entry.required,
    fallback: existing.fallback ?? entry.fallback,
  });
}

function visit(node: MailyJSONNode, depth: number, out: Map<string, VariableSchemaEntry>) {
  const attrs = node.attrs ?? {};

  // `showIfKey` is evaluated in the scope of the node it sits on. A repeat's own
  // `showIfKey` is at depth 0 (outer scope); a `showIfKey` on a node *inside* a
  // repeat references item fields and is item-local.
  if (depth === 0 && isNonEmptyString(attrs.showIfKey)) {
    upsert(out, { name: attrs.showIfKey, kind: 'boolean', required: true });
  }

  if (node.type === 'variable') {
    if (depth === 0 && isNonEmptyString(attrs.id)) {
      upsert(out, {
        name: attrs.id,
        kind: 'string',
        required: attrs.required ?? true,
        fallback: isNonEmptyString(attrs.fallback) ? attrs.fallback : undefined,
      });
    }
  } else if (node.type === 'button') {
    if (depth === 0 && attrs.isTextVariable && isNonEmptyString(attrs.text)) {
      upsert(out, { name: attrs.text, kind: 'string', required: true });
    }
    if (depth === 0 && attrs.isUrlVariable && isNonEmptyString(attrs.url)) {
      upsert(out, { name: attrs.url, kind: 'string', required: true });
    }
  } else if (node.type === 'repeat' || node.type === 'for') {
    if (depth === 0 && isNonEmptyString(attrs.each)) {
      upsert(out, { name: attrs.each, kind: 'array', required: true });
    }
    // Children of a repeat are item-local: descend with increased depth so their
    // variable references are excluded from the external schema.
    for (const child of node.content ?? []) {
      visit(child, depth + 1, out);
    }
    return;
  }

  for (const child of node.content ?? []) {
    visit(child, depth, out);
  }
}

/**
 * Derive the external variable schema of a Maily document.
 *
 * @param doc - A Maily document (or fragment / subtree) as JSON.
 * @returns The flat list of external variables the document expects.
 */
export function extractVariableSchema(doc: MailyJSONNode): VariableSchema {
  const out = new Map<string, VariableSchemaEntry>();
  visit(doc, 0, out);
  return { variables: Array.from(out.values()) };
}

/** Convenience helper: the set of external variable names in a document. */
export function getVariableNames(doc: MailyJSONNode): Set<string> {
  return new Set(extractVariableSchema(doc).variables.map((v) => v.name));
}
