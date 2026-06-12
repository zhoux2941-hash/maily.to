import type { JSONContent } from '@tiptap/core';

/**
 * A single variable reference extracted from editor JSON.
 * Tracks where and how a variable is used within a snippet.
 */
export interface VariableReference {
  /** The variable name as stored in the JSON (e.g. "user_name") */
  name: string;
  /** The TipTap node type containing this reference */
  nodeType: string;
  /** The attribute path (e.g. "attrs.id", "attrs.each", "attrs.showIfKey") */
  attributePath: string;
  /** Whether this reference lives inside a repeat block */
  isInsideRepeat: boolean;
  /** If inside a repeat, the `each` attribute of the enclosing repeat */
  repeatEach?: string;
}

/**
 * A saved snippet — a fragment of editor JSON with metadata.
 */
export interface Snippet {
  id: string;
  name: string;
  description?: string;
  content: JSONContent;
  /** All variable references found in the content */
  variables: VariableReference[];
  /** De-duplicated list of variable names */
  variableNames: string[];
  createdAt: string;
  updatedAt: string;
  /** Schema version for forward-compatible migrations */
  version: number;
  tags?: string[];
}

/**
 * Options controlling how a snippet is inserted into a template.
 */
export interface SnippetInsertOptions {
  snippet: Snippet;
  /** Whether to add a namespace prefix to all variable names */
  useNamespace: boolean;
  /** The namespace prefix (auto-generated if omitted) */
  namespace?: string;
  /** Per-variable custom name overrides (original → new) */
  variableMapping?: Record<string, string>;
}

/**
 * Result of conflict detection between snippet and template variables.
 */
export interface ConflictReport {
  /** Variables present in both snippet and template */
  conflicts: string[];
  /** Variables only in the snippet */
  snippetOnly: string[];
  /** Variables only in the template */
  templateOnly: string[];
  /** Whether any conflicts were found */
  hasConflicts: boolean;
}

/**
 * The on-disk export format with version metadata.
 */
export interface SnippetExport {
  version: number;
  snippet: Snippet;
  editorVersion?: string;
}

/** Current snippet schema version */
export const SNIPPET_VERSION = 1;
