import type { JSONContent } from '@tiptap/core';

/**
 * A reusable snippet saved from the editor.
 */
export type Snippet = {
  /** Unique identifier (UUID v4) */
  id: string;
  /** User-facing display name */
  name: string;
  /** Optional description for search and discovery */
  description?: string;
  /** Serialized TipTap JSON content (single node or array of nodes) */
  content: JSONContent;
  /** ISO timestamp when the snippet was created */
  createdAt: string;
  /** ISO timestamp of last update */
  updatedAt: string;
  /** Optional tags for organization */
  tags?: string[];
};

/**
 * Options for namespace-remapping a snippet before insertion.
 */
export type RemapOptions = {
  /** The namespace prefix to use, e.g. "sn_abc123" */
  namespace: string;
  /**
   * Set of existing variable names in the target template.
   * If provided, only variable names that conflict with existing ones
   * will be remapped. If omitted, ALL variable references are namespaced.
   */
  existingVariableNames?: Set<string>;
};

/**
 * Result of a namespace-remap operation.
 */
export type RemapResult = {
  /** The remapped TipTap JSON content (deep clone) */
  content: JSONContent;
  /** Map of original variable name → remapped name */
  variableMap: Map<string, string>;
  /** Set of old column IDs that were regenerated with fresh UUIDs */
  regeneratedColumnIds: Set<string>;
};

/**
 * Shape of the snippet library stored in localStorage.
 */
export type SnippetLibrary = {
  version: number;
  snippets: Snippet[];
};

/**
 * Envelope for exported snippet files.
 */
export type SnippetExportEnvelope = {
  version: number;
  exportedAt: string;
  snippets: Snippet[];
};
