import type { Editor } from '@tiptap/core';
import type { ValidationIssue } from '@maily-to/render';

/**
 * Locate the live ProseMirror nodes that correspond to a validation issue and
 * move the editor selection to them. The collected schema's `path` (content
 * indices) is only good for breadcrumbs — inline nodes do not map 1:1 to
 * ProseMirror positions — so to actually jump we scan the live document and
 * match on node identity (variable id / `showIfKey` / repeat `each` / the value
 * of an `isXVariable` attribute), mirroring how the schema was collected.
 */

const LINK_PROTOCOL_REGEX = /^https?:\/\//;

function stripProtocol(value: unknown): string {
  return typeof value === 'string' ? value.replace(LINK_PROTOCOL_REGEX, '') : '';
}

/**
 * Minimal structural shape of a ProseMirror node — avoids importing
 * `@tiptap/pm/model` (not a direct dependency of the web app). The real node
 * passed by `doc.descendants` is structurally assignable to this.
 */
type EditorNode = {
  type: { name: string; spec?: { selectable?: boolean } };
  attrs?: Record<string, any> | null;
  marks?: ReadonlyArray<{ type: { name: string }; attrs?: Record<string, any> | null }>;
  isText: boolean;
  nodeSize: number;
};

function nodeMatchesVariable(node: EditorNode, name: string): boolean {
  const attrs = node.attrs || {};
  const type = node.type.name;

  if (type === 'variable' && attrs.id === name) {
    return true;
  }

  if (type === 'button') {
    if (attrs.isUrlVariable && stripProtocol(attrs.url) === name) {
      return true;
    }
    if (attrs.isTextVariable && stripProtocol(attrs.text) === name) {
      return true;
    }
  }

  if (type === 'image' || type === 'logo' || type === 'inlineImage') {
    if (attrs.isSrcVariable && stripProtocol(attrs.src) === name) {
      return true;
    }
    if (attrs.isExternalLinkVariable && stripProtocol(attrs.externalLink) === name) {
      return true;
    }
  }

  if (type === 'linkCard' && attrs.link === name) {
    return true;
  }

  for (const mark of node.marks || []) {
    if (
      mark.type.name === 'link' &&
      mark.attrs?.isUrlVariable &&
      stripProtocol(mark.attrs?.href) === name
    ) {
      return true;
    }
  }

  return false;
}

/** Positions (node start offsets) in the live doc that match the issue. */
export function findNodePositions(
  editor: Editor,
  issue: ValidationIssue
): number[] {
  const positions: number[] = [];

  editor.state.doc.descendants((node, pos) => {
    const editorNode = node as unknown as EditorNode;
    const attrs = editorNode.attrs || {};

    if (issue.kind === 'variable') {
      if (nodeMatchesVariable(editorNode, issue.name)) {
        positions.push(pos);
      }
    } else if (issue.kind === 'condition') {
      if (attrs.showIfKey === issue.name) {
        positions.push(pos);
      }
    } else if (issue.kind === 'repeat') {
      const type = editorNode.type.name;
      if ((type === 'repeat' || type === 'for') && attrs.each === issue.name) {
        positions.push(pos);
      }
    }

    return true;
  });

  return positions;
}

/**
 * Focus the editor on the node at `pos`. Block / atom nodes get a node
 * selection; inline text (e.g. a link-mark variable) gets a text selection
 * spanning the node, since text nodes are not selectable.
 */
export function jumpToNode(editor: Editor, pos: number): void {
  const node = editor.state.doc.nodeAt(pos) as unknown as EditorNode | null;
  const chain = editor.chain().focus();

  if (node && !node.isText && node.type.spec?.selectable !== false) {
    chain.setNodeSelection(pos);
  } else if (node) {
    chain.setTextSelection({ from: pos, to: pos + node.nodeSize });
  } else {
    chain.setTextSelection(pos);
  }

  chain.scrollIntoView().run();
}

/** Jump to the first node matching the issue, if any. Returns whether it found one. */
export function jumpToIssue(editor: Editor, issue: ValidationIssue): boolean {
  const positions = findNodePositions(editor, issue);
  if (positions.length === 0) {
    return false;
  }

  jumpToNode(editor, positions[0]);
  return true;
}
