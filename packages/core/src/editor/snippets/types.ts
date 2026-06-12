import type { JSONContent } from '@tiptap/core';

/**
 * Schema version for an individual snippet and for the export file wrapper.
 * Bump this if the snippet shape changes in a backwards-incompatible way.
 */
export const SNIPPET_FILE_VERSION = 1;

/**
 * A reusable chunk of a Maily document (typically a single `section`) that can
 * be saved, listed, exported and inserted into another template.
 *
 * `content` is the raw Tiptap/ProseMirror JSON for the saved node. `variables`
 * is the list of *free* (top-level / non-loop) variable names the snippet
 * declares — handy for UX and for reasoning about collisions before insert.
 */
export interface MailySnippet {
  version: number;
  id: string;
  name: string;
  description?: string;
  /** ISO timestamp */
  createdAt: string;
  /** ISO timestamp */
  updatedAt: string;
  /** Raw Tiptap JSON for the saved node. */
  content: JSONContent;
  /** Free / top-level variable names declared by the snippet. */
  variables: string[];
}

/**
 * The shape written by {@link exportSnippets} and read by {@link importSnippets}.
 */
export interface SnippetExportFile {
  version: number;
  snippets: MailySnippet[];
}

/**
 * Storage backend for snippets. Hosts can supply their own (server-backed,
 * IndexedDB, …) implementation; the default is localStorage-backed.
 */
export interface SnippetStore {
  list(): MailySnippet[];
  get(id: string): MailySnippet | undefined;
  save(snippet: MailySnippet): void;
  remove(id: string): void;
  /** Subscribe to changes; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
}
