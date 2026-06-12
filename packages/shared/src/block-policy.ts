/**
 * Template-level block policy.
 *
 * A `BlockPolicy` lets a template constrain which blocks may appear in a
 * document. Policy keys are ProseMirror node names (e.g. `button`, `footer`,
 * `columns`). This module is intentionally free of any editor/React/CSS
 * dependency so it can be shared between the editor (live enforcement + QA) and
 * the server-side publish/validation path.
 */

/** Minimal structural view of a ProseMirror/Tiptap JSON document node. */
export type PolicyDocNode = {
  type?: string;
  content?: PolicyDocNode[] | null;
  [key: string]: unknown;
};

export type BlockPolicy = {
  /** Block types that may not appear in the document at all. */
  disabled?: string[];
  /** Block types that may appear at most once in the document. */
  once?: string[];
  /** Block types that must appear at least once in the document. */
  required?: string[];
};

export type PolicyIssueCode =
  | 'required-missing'
  | 'disabled-present'
  | 'duplicate-once';

export type PolicyIssue = {
  code: PolicyIssueCode;
  /** The offending block (node) type. */
  blockType: string;
  severity: 'error';
  message: string;
  /** Current occurrence count of the block, when relevant. */
  count?: number;
};

/**
 * Count how many times each node type appears in a document JSON tree.
 * Recurses through `content`, so blocks nested inside `columns`, `section`,
 * `repeat`, etc. are included. The root `doc` node is counted too, but no
 * policy ever targets `doc`, so it is harmless.
 */
export function countBlockTypes(
  doc: PolicyDocNode | null | undefined
): Record<string, number> {
  const counts: Record<string, number> = {};

  const visit = (node: PolicyDocNode | null | undefined): void => {
    if (!node) {
      return;
    }

    if (typeof node.type === 'string') {
      counts[node.type] = (counts[node.type] ?? 0) + 1;
    }

    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        visit(child);
      }
    }
  };

  visit(doc);
  return counts;
}

/** Whether a block type is forbidden by the policy. */
export function isBlockDisabled(
  policy: BlockPolicy | null | undefined,
  type: string
): boolean {
  return (policy?.disabled ?? []).includes(type);
}

/** Whether a block type is limited to a single occurrence by the policy. */
export function isBlockOnce(
  policy: BlockPolicy | null | undefined,
  type: string
): boolean {
  return (policy?.once ?? []).includes(type);
}

/**
 * Validate a document JSON tree against a block policy and return every
 * violation found. Used by the live QA panel and by publish validation, so a
 * required block that is missing is detected in both places.
 */
export function validateBlockPolicy(
  doc: PolicyDocNode | null | undefined,
  policy: BlockPolicy | null | undefined
): PolicyIssue[] {
  const issues: PolicyIssue[] = [];
  if (!policy) {
    return issues;
  }

  const counts = countBlockTypes(doc);

  for (const type of policy.required ?? []) {
    if ((counts[type] ?? 0) === 0) {
      issues.push({
        code: 'required-missing',
        blockType: type,
        severity: 'error',
        message: `The "${type}" block is required but is missing from the document.`,
      });
    }
  }

  for (const type of policy.disabled ?? []) {
    const count = counts[type] ?? 0;
    if (count > 0) {
      issues.push({
        code: 'disabled-present',
        blockType: type,
        severity: 'error',
        count,
        message: `The "${type}" block is disabled by the template policy but appears ${count} time(s).`,
      });
    }
  }

  for (const type of policy.once ?? []) {
    const count = counts[type] ?? 0;
    if (count > 1) {
      issues.push({
        code: 'duplicate-once',
        blockType: type,
        severity: 'error',
        count,
        message: `The "${type}" block may appear only once but appears ${count} times.`,
      });
    }
  }

  return issues;
}
