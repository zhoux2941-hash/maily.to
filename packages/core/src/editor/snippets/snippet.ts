import type { Editor } from '@tiptap/react';
import type { JSONContent } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { v4 as uuidv4 } from 'uuid';

import { getClosestNodeByName } from '../utils/columns';
import { SNIPPET_FILE_VERSION, type MailySnippet } from './types';
import {
  collectVariableNames,
  extractSnippetVariables,
  generateNamespace,
  remapSnippetVariables,
} from './variables';

export interface CreateSnippetMeta {
  name: string;
  /** Reuse an existing id (e.g. when overwriting); a new uuid is generated otherwise. */
  id?: string;
  description?: string;
}

export interface InsertSnippetOptions {
  /** Force a specific namespace instead of deriving a collision-free one. */
  namespace?: string;
}

function toJSONContent(node: ProseMirrorNode | JSONContent): JSONContent {
  if (typeof (node as ProseMirrorNode).toJSON === 'function') {
    return (node as ProseMirrorNode).toJSON() as JSONContent;
  }
  return node as JSONContent;
}

/**
 * Build a {@link MailySnippet} from a ProseMirror node or its JSON. The snippet's
 * declared (free) variables are extracted up-front for UX and collision reasoning.
 */
export function createSnippetFromNode(
  node: ProseMirrorNode | JSONContent,
  meta: CreateSnippetMeta
): MailySnippet {
  const content = toJSONContent(node);
  const now = new Date().toISOString();

  return {
    version: SNIPPET_FILE_VERSION,
    id: meta.id ?? uuidv4(),
    name: meta.name,
    description: meta.description,
    createdAt: now,
    updatedAt: now,
    content,
    variables: extractSnippetVariables(content),
  };
}

/**
 * Create a snippet from the `section` currently containing the selection, or
 * `null` if the selection is not inside a section.
 */
export function getActiveSectionSnippet(
  editor: Editor,
  meta: CreateSnippetMeta
): MailySnippet | null {
  const found = getClosestNodeByName(editor, 'section');
  if (!found?.node) {
    return null;
  }
  return createSnippetFromNode(found.node, meta);
}

/**
 * Insert a snippet at the current selection, namespacing its free variable
 * references so they cannot collide with the host template. The namespace is
 * derived from the snippet name and the variable names already present in the
 * current document (so repeated inserts get distinct namespaces).
 *
 * @returns the namespace that was applied.
 */
export function insertSnippet(
  editor: Editor,
  snippet: MailySnippet,
  opts: InsertSnippetOptions = {}
): string {
  const existing = collectVariableNames(editor.getJSON());
  const namespace = opts.namespace ?? generateNamespace(snippet.name, existing);

  const remapped = remapSnippetVariables(snippet.content, namespace);

  // A snippet is normally a single node; if a full doc was stored, splice its
  // children in rather than nesting a doc inside the document.
  const payload: JSONContent | JSONContent[] =
    remapped.type === 'doc' && Array.isArray(remapped.content)
      ? remapped.content
      : remapped;

  editor.chain().focus().insertContent(payload).run();

  return namespace;
}
