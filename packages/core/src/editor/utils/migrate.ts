import {
  getSchema,
  type AnyExtension,
  type JSONContent,
} from '@tiptap/core';
import type { NodeType, Schema } from '@tiptap/pm/model';

import { spacing } from './spacing';
import { MailyKit } from '../extensions/maily-kit';
import { VariableExtension } from '../nodes/variable/variable';
import { HTMLCodeBlockExtension } from '../nodes/html/html';
import { InlineImageExtension } from '../nodes/inline-image/inline-image';
import { DEFAULT_SPACER_HEIGHT } from '../nodes/spacer';

/**
 * Map of deprecated node types to their current replacement.
 * Kept as data so it can be inspected/extended and reported on.
 */
export const DEPRECATED_NODE_TYPE_MAP: Record<string, string> = {
  // `for` was renamed to `repeat`.
  for: 'repeat',
};

export type MigratedNodeEntry =
  | { path: string; kind: 'node-type'; from: string; to: string }
  | { path: string; kind: 'attr'; attr: string; from: unknown; to: unknown };

export interface AppliedDefaultEntry {
  path: string;
  type: string;
  attr: string;
  value: unknown;
}

export interface DroppedNodeEntry {
  path: string;
  type: string;
  reason: 'unknown-node' | 'unknown-mark';
  snapshot?: unknown;
}

export interface MigrationReport {
  /** Deprecated node types/attrs that were rewritten to their current form. */
  migratedNodes: MigratedNodeEntry[];
  /** Missing attributes that were filled in with the schema default. */
  appliedDefaults: AppliedDefaultEntry[];
  /** Nodes/marks that are not part of the schema and were removed. */
  droppedNodes: DroppedNodeEntry[];
  /** `true` when the migration changed anything. */
  hasChanges: boolean;
}

export interface MigrationResult {
  /** The fully migrated, canonical document. */
  doc: JSONContent;
  /** A readable summary of everything the migration did. */
  report: MigrationReport;
}

export interface MigrateOptions {
  /**
   * The ProseMirror schema to validate against. When omitted it is derived
   * from {@link extensions}, or from the default Maily schema.
   */
  schema?: Schema;
  /**
   * The editor extensions to derive the schema from. Pass the same list the
   * editor uses so the migrated document matches `editor.getJSON()` exactly.
   */
  extensions?: AnyExtension[];
  /** Drop nodes whose type is not in the schema. Defaults to `true`. */
  dropUnknownNodes?: boolean;
  /** Drop marks whose type is not in the schema. Defaults to `true`. */
  dropUnknownMarks?: boolean;
}

/**
 * The schema-defining extensions of the editor. Plugin-only extensions
 * (slash command, placeholder, selection) add no nodes/marks and are skipped
 * so the default schema can be built headlessly without invoking their
 * suggestion factories.
 */
const SCHEMA_EXTENSIONS: AnyExtension[] = [
  MailyKit,
  VariableExtension,
  HTMLCodeBlockExtension,
  InlineImageExtension,
];

let cachedDefaultSchema: Schema | undefined;
function getDefaultSchema(): Schema {
  if (!cachedDefaultSchema) {
    cachedDefaultSchema = getSchema(SCHEMA_EXTENSIONS);
  }
  return cachedDefaultSchema;
}

function resolveSchema(options: MigrateOptions): Schema {
  if (options.schema) {
    return options.schema;
  }
  if (options.extensions) {
    return getSchema(options.extensions);
  }
  return getDefaultSchema();
}

/**
 * Build (or reuse) the ProseMirror schema the migration validates against.
 * Handy for round-tripping migrated content through
 * `schema.nodeFromJSON(doc).toJSON()` — i.e. exactly what the editor stores.
 */
export function getMigrationSchema(options: MigrateOptions = {}): Schema {
  return resolveSchema(options);
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function shallowSnapshot(node: JSONContent): unknown {
  return { type: node.type, attrs: node.attrs };
}

/**
 * Convert a legacy spacer height to a number. Historically the height could be
 * a keyword (`xs`/`sm`/`md`/`lg`/`xl`) or a numeric string.
 */
function migrateSpacerHeight(height: string): number {
  const fromKeyword = spacing.find((s) => s.short === height)?.value;
  if (typeof fromKeyword === 'number') {
    return fromKeyword;
  }
  if (height.trim() !== '' && !Number.isNaN(Number(height))) {
    return Number(height);
  }
  return DEFAULT_SPACER_HEIGHT;
}

function fillDefaults(
  nodeType: NodeType,
  attrs: Record<string, unknown>,
  path: string,
  typeName: string,
  report: MigrationReport
): Record<string, unknown> {
  const filled = { ...attrs };
  // ProseMirror's NodeType/MarkType carry a runtime `attrs` map of compiled
  // attributes ({ hasDefault, default }) that the public typings omit, so read
  // it through a narrow structural cast.
  const attrSpecs = (
    nodeType as unknown as {
      attrs: Record<string, { hasDefault: boolean; default: unknown }>;
    }
  ).attrs;
  for (const [attrName, attr] of Object.entries(attrSpecs)) {
    // `hasDefault` is true when the schema declares a default. Skip `undefined`
    // defaults so filling stays a no-op and the migration remains idempotent.
    if (attr.hasDefault && attr.default !== undefined && filled[attrName] === undefined) {
      filled[attrName] = attr.default;
      report.appliedDefaults.push({
        path,
        type: typeName,
        attr: attrName,
        value: attr.default,
      });
    }
  }
  return filled;
}

function migrateMarks(
  marks: JSONContent['marks'],
  schema: Schema,
  path: string,
  report: MigrationReport,
  options: Required<Pick<MigrateOptions, 'dropUnknownMarks'>>
): JSONContent['marks'] {
  if (!Array.isArray(marks)) {
    return marks;
  }

  const result: NonNullable<JSONContent['marks']> = [];
  marks.forEach((mark, index) => {
    const markPath = `${path}.marks.${index}`;
    const markType = mark?.type ? schema.marks[mark.type] : undefined;

    if (!markType) {
      if (options.dropUnknownMarks) {
        report.droppedNodes.push({
          path: markPath,
          type: mark?.type ?? '(missing type)',
          reason: 'unknown-mark',
          snapshot: mark,
        });
        return;
      }
      result.push(mark);
      return;
    }

    const nextMark = { ...mark };
    const filled = fillDefaults(
      markType as unknown as NodeType,
      (mark.attrs ?? {}) as Record<string, unknown>,
      markPath,
      mark.type as string,
      report
    );
    if (Object.keys(filled).length > 0) {
      nextMark.attrs = filled;
    }
    result.push(nextMark);
  });

  return result;
}

function migrateNode(
  node: JSONContent,
  schema: Schema,
  path: string,
  report: MigrationReport,
  options: Required<Pick<MigrateOptions, 'dropUnknownNodes' | 'dropUnknownMarks'>>
): JSONContent | null {
  const working: JSONContent = { ...node };

  // 1. Deprecated node type -> current type.
  if (working.type && DEPRECATED_NODE_TYPE_MAP[working.type]) {
    const from = working.type;
    const to = DEPRECATED_NODE_TYPE_MAP[from];
    working.type = to;
    report.migratedNodes.push({ path, kind: 'node-type', from, to });
  }

  // 2. Deprecated attribute shapes (legacy spacer height keyword/string).
  if (working.type === 'spacer' && typeof working.attrs?.height === 'string') {
    const from = working.attrs.height;
    const to = migrateSpacerHeight(from);
    working.attrs = { ...working.attrs, height: to };
    report.migratedNodes.push({ path, kind: 'attr', attr: 'height', from, to });
  }

  // 3. Illegal node check (unknown type -> drop).
  const typeName = working.type;
  const nodeType = typeName ? schema.nodes[typeName] : undefined;
  if (!nodeType) {
    if (options.dropUnknownNodes) {
      report.droppedNodes.push({
        path,
        type: typeName ?? '(missing type)',
        reason: 'unknown-node',
        snapshot: shallowSnapshot(node),
      });
      return null;
    }
    return working;
  }

  // 4. Fill missing attributes with schema defaults.
  const filledAttrs = fillDefaults(
    nodeType,
    (working.attrs ?? {}) as Record<string, unknown>,
    path,
    typeName as string,
    report
  );
  if (Object.keys(filledAttrs).length > 0) {
    working.attrs = filledAttrs;
  } else {
    delete working.attrs;
  }

  // 5. Marks.
  if (Array.isArray(working.marks)) {
    working.marks = migrateMarks(working.marks, schema, path, report, options);
  }

  // 6. Recurse into content, dropping illegal children.
  if (Array.isArray(working.content)) {
    const nextContent: JSONContent[] = [];
    working.content.forEach((child, index) => {
      const childPath = path ? `${path}.content.${index}` : `content.${index}`;
      const migrated = migrateNode(child, schema, childPath, report, options);
      if (migrated !== null) {
        nextContent.push(migrated);
      }
    });
    working.content = nextContent;
  }

  return working;
}

function normalizeToDoc(input: JSONContent | JSONContent[]): JSONContent {
  if (Array.isArray(input)) {
    return { type: 'doc', content: input };
  }
  if (input?.type === 'doc') {
    return input;
  }
  return { type: 'doc', content: input ? [input] : [] };
}

/**
 * Migrate a Maily document on import.
 *
 * Unlike the previous in-place `replaceDeprecatedNode`, this is pure (the input
 * is never mutated) and returns both the canonical document and a {@link
 * MigrationReport} describing every change: deprecated nodes/attrs that were
 * rewritten, illegal nodes/marks that were dropped, and missing attributes that
 * were filled with schema defaults.
 *
 * Because defaults are taken from the same schema the editor uses, the returned
 * document matches `editor.getJSON()` — what is shown in the editor, what gets
 * persisted, and what is re-exported all converge on this canonical form. The
 * migration is idempotent: running it again reports no changes.
 *
 * @param input - the (possibly legacy) JSON content
 * @param options - schema/extension source and drop behavior
 */
export function migrateMailyContent(
  input: JSONContent | JSONContent[],
  options: MigrateOptions = {}
): MigrationResult {
  const schema = resolveSchema(options);
  const dropOptions = {
    dropUnknownNodes: options.dropUnknownNodes ?? true,
    dropUnknownMarks: options.dropUnknownMarks ?? true,
  };

  const report: MigrationReport = {
    migratedNodes: [],
    appliedDefaults: [],
    droppedNodes: [],
    hasChanges: false,
  };

  const doc = normalizeToDoc(deepClone(input));
  const migrated = migrateNode(doc, schema, '', report, dropOptions) ?? {
    type: 'doc',
    content: [],
  };

  report.hasChanges =
    report.migratedNodes.length > 0 ||
    report.appliedDefaults.length > 0 ||
    report.droppedNodes.length > 0;

  return { doc: migrated, report };
}

/**
 * Format a {@link MigrationReport} as a human-readable, multi-line string.
 */
export function formatMigrationReport(report: MigrationReport): string {
  if (!report.hasChanges) {
    return 'No migrations were applied.';
  }

  const lines: string[] = [
    `Import migration report: ${report.migratedNodes.length} migrated, ` +
      `${report.appliedDefaults.length} default(s) applied, ` +
      `${report.droppedNodes.length} dropped.`,
  ];

  for (const entry of report.migratedNodes) {
    if (entry.kind === 'node-type') {
      lines.push(
        `  migrated ${entry.path}: node type "${entry.from}" -> "${entry.to}"`
      );
    } else {
      lines.push(
        `  migrated ${entry.path}: attr "${entry.attr}" ${JSON.stringify(
          entry.from
        )} -> ${JSON.stringify(entry.to)}`
      );
    }
  }

  for (const entry of report.appliedDefaults) {
    lines.push(
      `  default ${entry.path}: ${entry.type}.${entry.attr} = ${JSON.stringify(
        entry.value
      )}`
    );
  }

  for (const entry of report.droppedNodes) {
    const label = entry.reason === 'unknown-mark' ? 'unknown mark' : 'unknown node';
    lines.push(`  dropped ${entry.path}: ${label} "${entry.type}"`);
  }

  return lines.join('\n');
}
