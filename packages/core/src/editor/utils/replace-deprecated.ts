import { JSONContent } from '@tiptap/core';
import { spacing } from './spacing';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DEFAULT_SPACER_HEIGHT = 8;
const DEFAULT_SHOW_IF_KEY = null;
const DEFAULT_TEXT_DIRECTION = 'ltr';
const DEFAULT_BUTTON_ALIGNMENT = 'left';
const DEFAULT_BUTTON_VARIANT = 'filled';
const DEFAULT_BUTTON_BORDER_RADIUS = 'smooth';

// ---------------------------------------------------------------------------
// Migration report types
// ---------------------------------------------------------------------------

export type MigrationEntryType =
  | 'node_renamed'
  | 'attr_converted'
  | 'node_discarded'
  | 'default_filled';

export interface MigrationEntry {
  type: MigrationEntryType;
  path: string;
  nodeType?: string;
  detail: string;
}

export interface MigrationReport {
  entries: MigrationEntry[];
  hasChanges: boolean;
  summary: {
    nodesRenamed: number;
    attrsConverted: number;
    nodesDiscarded: number;
    defaultsFilled: number;
  };
}

// ---------------------------------------------------------------------------
// Known-node default-attribute registry
// ---------------------------------------------------------------------------

const KNOWN_NODE_DEFAULTS: Record<string, Record<string, unknown>> = {
  paragraph: {
    textDirection: DEFAULT_TEXT_DIRECTION,
    showIfKey: DEFAULT_SHOW_IF_KEY,
  },
  heading: {
    textDirection: DEFAULT_TEXT_DIRECTION,
    showIfKey: DEFAULT_SHOW_IF_KEY,
  },
  footer: {
    'maily-component': 'footer',
    textDirection: DEFAULT_TEXT_DIRECTION,
  },
  spacer: {
    height: DEFAULT_SPACER_HEIGHT,
    showIfKey: DEFAULT_SHOW_IF_KEY,
  },
  button: {
    text: 'Button',
    isTextVariable: false,
    url: '',
    isUrlVariable: false,
    alignment: DEFAULT_BUTTON_ALIGNMENT,
    variant: DEFAULT_BUTTON_VARIANT,
    borderRadius: DEFAULT_BUTTON_BORDER_RADIUS,
    buttonColor: null,
    textColor: null,
    showIfKey: DEFAULT_SHOW_IF_KEY,
    paddingTop: null,
    paddingRight: null,
    paddingBottom: null,
    paddingLeft: null,
  },
  section: {
    borderRadius: 0,
    backgroundColor: '#f7f7f7',
    align: 'left',
    borderWidth: 2,
    borderColor: '#e2e2e2',
    paddingTop: 0,
    paddingRight: 0,
    paddingBottom: 0,
    paddingLeft: 0,
    marginTop: 0,
    marginRight: 0,
    marginBottom: 0,
    marginLeft: 0,
    showIfKey: DEFAULT_SHOW_IF_KEY,
  },
  repeat: {
    each: 'items',
    isUpdatingKey: false,
    showIfKey: DEFAULT_SHOW_IF_KEY,
  },
  columns: {
    showIfKey: DEFAULT_SHOW_IF_KEY,
    gap: 8,
  },
  column: {
    columnId: null,
    width: 'auto',
    verticalAlign: 'top',
  },
  logo: {
    'maily-component': 'logo',
    size: 'sm',
    alignment: 'left',
    showIfKey: DEFAULT_SHOW_IF_KEY,
    isSrcVariable: false,
  },
  image: {
    width: 'auto',
    height: 'auto',
    alignment: 'center',
    externalLink: null,
    isExternalLinkVariable: false,
    borderRadius: 0,
    isSrcVariable: false,
    aspectRatio: null,
    lockAspectRatio: true,
    showIfKey: DEFAULT_SHOW_IF_KEY,
  },
  linkCard: {
    mailyComponent: 'linkCard',
    title: '',
    description: '',
    link: '',
    linkTitle: '',
    image: '',
    subTitle: '',
    badgeText: '',
  },
  variable: {
    id: null,
    label: null,
    fallback: null,
    required: true,
    hideDefaultValue: false,
  },
};

// Node types that are always valid (structural / from StarterKit / text-like)
const BUILTIN_NODE_TYPES = new Set([
  'doc',
  'text',
  'hardBreak',
  'blockquote',
  'bulletList',
  'orderedList',
  'listItem',
  'codeBlock',
  'horizontalRule',
]);

/** The full set of recognised node types. */
export const KNOWN_NODE_TYPES = new Set([
  ...BUILTIN_NODE_TYPES,
  ...Object.keys(KNOWN_NODE_DEFAULTS),
]);

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function emptyReport(): MigrationReport {
  return {
    entries: [],
    hasChanges: false,
    summary: {
      nodesRenamed: 0,
      attrsConverted: 0,
      nodesDiscarded: 0,
      defaultsFilled: 0,
    },
  };
}

function addEntry(report: MigrationReport, entry: MigrationEntry) {
  report.entries.push(entry);
  report.hasChanges = true;

  switch (entry.type) {
    case 'node_renamed':
      report.summary.nodesRenamed++;
      break;
    case 'attr_converted':
      report.summary.attrsConverted++;
      break;
    case 'node_discarded':
      report.summary.nodesDiscarded++;
      break;
    case 'default_filled':
      report.summary.defaultsFilled++;
      break;
  }
}

function buildPath(parentPath: string, index: number, nodeType?: string) {
  const label = nodeType ? `(${nodeType})` : '';
  return `${parentPath}.content[${index}]${label}`;
}

// ---------------------------------------------------------------------------
// Spacer helpers
// ---------------------------------------------------------------------------

const SPACER_SHORT_VALUES = new Set(['sm', 'md', 'lg', 'xl']);

function convertSpacerHeight(
  height: unknown,
): { converted: boolean; value: number } {
  if (typeof height === 'string' && SPACER_SHORT_VALUES.has(height)) {
    const mapped = spacing.find((s) => s.short === height)?.value;
    return { converted: true, value: mapped ?? DEFAULT_SPACER_HEIGHT };
  }
  // Keep whatever is there (number, undefined, etc.)
  return { converted: false, value: height as number };
}

// ---------------------------------------------------------------------------
// Core tree walker (mutates in place, collects report)
// ---------------------------------------------------------------------------

function walkTree(
  node: JSONContent,
  report: MigrationReport,
  path: string,
  parentNode?: JSONContent | null,
) {
  // --- 1. Rename deprecated node types ---
  if (node.type === 'for') {
    addEntry(report, {
      type: 'node_renamed',
      path,
      nodeType: 'for',
      detail: `Renamed node "for" → "repeat"`,
    });
    node.type = 'repeat';
  }

  // --- 2. Discard unknown node types ---
  if (node.type && !KNOWN_NODE_TYPES.has(node.type)) {
    addEntry(report, {
      type: 'node_discarded',
      path,
      nodeType: node.type,
      detail: `Unknown node type "${node.type}" discarded (not recognised by editor schema)`,
    });

    // Remove from parent's content array
    if (parentNode?.content) {
      const idx = parentNode.content.indexOf(node);
      if (idx !== -1) {
        parentNode.content.splice(idx, 1);
      }
    }
    return; // Don't recurse into discarded node
  }

  // --- 3. Convert deprecated attribute values ---
  if (node.type === 'spacer' && node.attrs) {
    const result = convertSpacerHeight(node.attrs.height);
    if (result.converted) {
      addEntry(report, {
        type: 'attr_converted',
        path,
        nodeType: 'spacer',
        detail: `Spacer height "${node.attrs.height}" (string) → ${result.value} (number)`,
      });
      node.attrs.height = result.value;
    }
  }

  // --- 4. Fill missing default attributes ---
  const defaults = node.type ? KNOWN_NODE_DEFAULTS[node.type] : undefined;
  if (defaults) {
    if (!node.attrs) {
      node.attrs = {};
    }
    for (const [key, defaultValue] of Object.entries(defaults)) {
      if (!(key in node.attrs)) {
        node.attrs[key] =
          typeof defaultValue === 'object' && defaultValue !== null
            ? structuredClone(defaultValue)
            : defaultValue;
        addEntry(report, {
          type: 'default_filled',
          path,
          nodeType: node.type,
          detail: `Added missing attribute "${key}" with default value ${JSON.stringify(defaultValue)}`,
        });
      }
    }
  }

  // --- 5. Recurse into children ---
  if (node.content && Array.isArray(node.content)) {
    // Iterate backwards so splicing (from discard) is safe
    for (let i = node.content.length - 1; i >= 0; i--) {
      const child = node.content[i];
      if (child) {
        const childPath = buildPath(path, i, child.type);
        walkTree(child, report, childPath, node);
      }
    }
    // Re-order: the backwards walk may have spliced items; content is still valid
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * @deprecated Use `migrateContentJson` instead.
 *
 * Mutates the given JSON in-place, replacing deprecated node types and
 * attribute values so the editor can consume them without breaking.
 * Kept for backward compatibility — new code should call `migrateContentJson`
 * which also returns a detailed migration report.
 */
export function replaceDeprecatedNode(json: JSONContent): JSONContent {
  const report = emptyReport();
  walkTree(json, report, '$', null);
  return json;
}

/**
 * Deep-clones the input JSON, migrates all deprecated nodes / attributes,
 * fills missing defaults, discards unknown nodes, and returns both the
 * migrated JSON and a structured `MigrationReport`.
 *
 * The returned `migratedJson` is the **single source of truth**: pass it to
 * the TipTap editor, store it in your database, or re-export it — they will
 * all produce the same result. No "half-migrated" state is possible.
 */
export function migrateContentJson(
  json: JSONContent,
): { migratedJson: JSONContent; report: MigrationReport } {
  const cloned = structuredClone(json);
  const report = emptyReport();

  // Ensure doc wrapper
  const wrapped: JSONContent =
    cloned?.type === 'doc'
      ? cloned
      : { type: 'doc', content: Array.isArray(cloned) ? cloned : [cloned] };

  walkTree(wrapped, report, '$', null);

  return { migratedJson: wrapped, report };
}

// ---------------------------------------------------------------------------
// Human-readable report formatter
// ---------------------------------------------------------------------------

/**
 * Formats a `MigrationReport` into a multi-line string suitable for logging
 * or displaying in a UI dialog.
 */
export function formatMigrationReport(report: MigrationReport): string {
  if (!report.hasChanges) {
    return 'Import migration: no changes were necessary.';
  }

  const lines: string[] = [];
  lines.push('=== Import Migration Report ===');
  lines.push('');
  lines.push(
    `Summary: ${report.summary.nodesRenamed} node(s) renamed, ` +
      `${report.summary.attrsConverted} attribute(s) converted, ` +
      `${report.summary.nodesDiscarded} node(s) discarded, ` +
      `${report.summary.defaultsFilled} default(s) filled.`,
  );
  lines.push('');

  const groups: Record<MigrationEntryType, MigrationEntry[]> = {
    node_renamed: [],
    attr_converted: [],
    node_discarded: [],
    default_filled: [],
  };
  for (const entry of report.entries) {
    groups[entry.type].push(entry);
  }

  if (groups.node_renamed.length) {
    lines.push('--- Renamed Nodes ---');
    for (const e of groups.node_renamed) {
      lines.push(`  [${e.path}] ${e.detail}`);
    }
    lines.push('');
  }

  if (groups.attr_converted.length) {
    lines.push('--- Converted Attributes ---');
    for (const e of groups.attr_converted) {
      lines.push(`  [${e.path}] ${e.detail}`);
    }
    lines.push('');
  }

  if (groups.node_discarded.length) {
    lines.push('--- Discarded Nodes (unrecognised type) ---');
    for (const e of groups.node_discarded) {
      lines.push(`  [${e.path}] ${e.detail}`);
    }
    lines.push('');
  }

  if (groups.default_filled.length) {
    lines.push('--- Filled Missing Defaults ---');
    for (const e of groups.default_filled) {
      lines.push(`  [${e.path}] ${e.detail}`);
    }
    lines.push('');
  }

  return lines.join('\n').trimEnd();
}
