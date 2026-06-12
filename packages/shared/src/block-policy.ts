import { z } from 'zod';

/**
 * BlockPolicy declares constraints on which block types
 * can appear in a template document.
 */
export const BlockPolicySchema = z.object({
  /** Block types that cannot be inserted at all */
  disabledBlocks: z.array(z.string()).default([]),
  /** Block types that can appear at most once (top-level count) */
  uniqueBlocks: z.array(z.string()).default([]),
  /** Block types that must appear at least once (top-level count) */
  requiredBlocks: z.array(z.string()).default([]),
});

export type BlockPolicy = z.infer<typeof BlockPolicySchema>;

/**
 * Lightweight JSON content type that avoids importing @tiptap/core
 * so this module can live in the shared package.
 */
export interface JSONContentLike {
  type?: string;
  attrs?: Record<string, any>;
  content?: JSONContentLike[];
}

export type PolicyViolationKind =
  | 'disabled'
  | 'unique-exceeded'
  | 'required-missing';

export type PolicyViolation = {
  kind: PolicyViolationKind;
  blockType: string;
  message: string;
};

/**
 * Layout wrapper types whose children should be treated as top-level
 * for the purpose of unique/required counting. For example, a `footer`
 * inside a `column` still counts as a top-level footer.
 */
const LAYOUT_WRAPPERS = new Set(['columns', 'column', 'section']);

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Walk the document tree and collect all policy violations.
 */
export function validateBlockPolicy(
  doc: JSONContentLike,
  policy: BlockPolicy
): PolicyViolation[] {
  const violations: PolicyViolation[] = [];
  const disabledSet = new Set(policy.disabledBlocks);
  const uniqueSet = new Set(policy.uniqueBlocks);
  const requiredSet = new Set(policy.requiredBlocks);

  // 1. Check for disabled blocks anywhere in the tree (deep walk)
  const allTypes = collectAllNodeTypes(doc);
  for (const blockType of disabledSet) {
    if (allTypes.has(blockType)) {
      violations.push({
        kind: 'disabled',
        blockType,
        message: `Block "${blockType}" is disabled in this template but was found in the document.`,
      });
    }
  }

  // 2. Count top-level occurrences for unique / required checks
  const topLevelCounts = countTopLevelBlocks(doc);

  for (const blockType of uniqueSet) {
    const count = topLevelCounts.get(blockType) ?? 0;
    if (count > 1) {
      violations.push({
        kind: 'unique-exceeded',
        blockType,
        message: `Block "${blockType}" must appear at most once, but found ${count} occurrences.`,
      });
    }
  }

  for (const blockType of requiredSet) {
    const count = topLevelCounts.get(blockType) ?? 0;
    if (count === 0) {
      violations.push({
        kind: 'required-missing',
        blockType,
        message: `Block "${blockType}" is required but was not found in the document.`,
      });
    }
  }

  return violations;
}

/**
 * Check whether a given block type can be inserted into the document
 * without violating the policy.
 */
export function canInsertBlockType(
  blockType: string,
  doc: JSONContentLike,
  policy: BlockPolicy
): boolean {
  // Disabled blocks can never be inserted
  if (policy.disabledBlocks.includes(blockType)) {
    return false;
  }

  // Unique blocks can only be inserted if none exist yet
  if (policy.uniqueBlocks.includes(blockType)) {
    const counts = countTopLevelBlocks(doc);
    if ((counts.get(blockType) ?? 0) >= 1) {
      return false;
    }
  }

  return true;
}

/**
 * Return a new JSON tree with disallowed nodes stripped out.
 * Used for paste and import filtering.
 *
 * - Disabled block types are removed entirely.
 * - Unique block types beyond the first occurrence are removed.
 * - Required blocks are NOT auto-inserted (that is a validation concern).
 */
export function filterContentByBlockPolicy(
  doc: JSONContentLike,
  policy: BlockPolicy
): JSONContentLike {
  const disabledSet = new Set(policy.disabledBlocks);
  const uniqueSet = new Set(policy.uniqueBlocks);

  // Track how many times each unique type has been seen
  const uniqueCounts = new Map<string, number>();

  function shouldKeep(node: JSONContentLike): boolean {
    const type = node.type;
    if (!type) return true;

    // Remove disabled blocks
    if (disabledSet.has(type)) {
      return false;
    }

    // For unique blocks, only keep the first occurrence
    if (uniqueSet.has(type)) {
      const current = uniqueCounts.get(type) ?? 0;
      if (current >= 1) {
        return false;
      }
      uniqueCounts.set(type, current + 1);
    }

    return true;
  }

  function walk(node: JSONContentLike): JSONContentLike | null {
    if (!shouldKeep(node)) {
      return null;
    }

    if (!node.content) {
      return node;
    }

    const filteredContent: JSONContentLike[] = [];
    for (const child of node.content) {
      const result = walk(child);
      if (result !== null) {
        filteredContent.push(result);
      }
    }

    return { ...node, content: filteredContent };
  }

  return walk(doc);
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Deep-walk the tree and collect every node type encountered.
 * Used to detect disabled blocks that may be nested inside containers.
 */
function collectAllNodeTypes(doc: JSONContentLike): Set<string> {
  const types = new Set<string>();
  const stack: JSONContentLike[] = [doc];

  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.type) {
      types.add(node.type);
    }
    if (node.content) {
      for (const child of node.content) {
        stack.push(child);
      }
    }
  }

  return types;
}

/**
 * Count top-level occurrences of each block type.
 * "Top-level" means direct children of the document root or
 * children of layout wrappers (columns, column, section) since
 * those are purely structural.
 */
function countTopLevelBlocks(doc: JSONContentLike): Map<string, number> {
  const counts = new Map<string, number>();

  function visit(node: JSONContentLike, isTopLevel: boolean) {
    if (!node.content) return;

    for (const child of node.content) {
      const type = child.type;
      if (!type) continue;

      if (isTopLevel && type !== 'doc') {
        counts.set(type, (counts.get(type) ?? 0) + 1);
      }

      // Recurse into layout wrappers while maintaining "top-level" semantics
      if (LAYOUT_WRAPPERS.has(type)) {
        visit(child, true);
      } else {
        // For non-wrapper containers (repeat, etc.), recurse but not as top-level
        visit(child, false);
      }
    }
  }

  visit(doc, true);
  return counts;
}
