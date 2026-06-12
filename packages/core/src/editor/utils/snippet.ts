import { Editor } from '@tiptap/react';
import type { JSONContent, Range } from '@tiptap/core';
import {
  extractVariableSchema,
  getVariableNames,
  namespaceSnippet,
  type NamespaceResult,
  type VariableSchema,
} from '@maily-to/shared';
import { getClosestNodeByName } from './columns';

/** The outcome of an insert, plus whether the snippet's schema was derived. */
export type InsertSnippetResult = NamespaceResult<JSONContent> & {
  /** True when the snippet carried no schema and one was derived from its doc. */
  legacy: boolean;
};

/**
 * The JSON of the `section` the selection currently sits in, or `null` when the
 * cursor is not inside a section. Used by "Save as snippet".
 */
export function getActiveSectionJSON(editor: Editor): JSONContent | null {
  const found = getClosestNodeByName(editor, 'section');
  if (!found?.node) {
    return null;
  }
  return found.node.toJSON() as JSONContent;
}

/**
 * The external variable schema of the current document. Drives the validation
 * panel and supplies the target names for namespacing at insert time.
 */
export function getDocVariableSchema(editor: Editor): VariableSchema {
  return extractVariableSchema(editor.getJSON());
}

/**
 * Insert a snippet into the current document, namespacing only the variables
 * that would collide with names already present in the target.
 *
 * The fragment is rewritten once before insertion, so render, the derived
 * schema, the validation panel, and import/export all agree on the resulting
 * names without any per-subsystem lookup changes.
 *
 * @param range  When inserting from a slash command, the command range to
 *               delete before inserting the snippet.
 * @param schema The snippet's saved schema. Omit for a legacy snippet; the
 *               schema is then derived from the fragment and `legacy` is `true`.
 */
export function insertSnippetWithNamespace(
  editor: Editor,
  input: {
    snippetDoc: JSONContent;
    snippetName: string;
    range?: Range;
    schema?: VariableSchema;
  }
): InsertSnippetResult {
  const { snippetDoc, snippetName, range, schema } = input;

  const targetNames = getVariableNames(editor.getJSON());
  const result = namespaceSnippet({
    snippetDoc,
    snippetName,
    targetNames,
    schema,
  });

  const chain = editor.chain().focus();
  if (range) {
    chain.deleteRange(range);
  }
  chain.insertContent(result.doc).run();

  return { ...result, legacy: schema === undefined };
}
