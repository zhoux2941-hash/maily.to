import { JSONContent } from '@tiptap/core';
import { migrateMailyContent } from './migrate';

/**
 * To replace deprecated node type or attributes
 * to avoid breaking changes, we can replace the deprecated node type or attributes
 * with the new one in the JSON content object.
 *
 * @deprecated Use {@link migrateMailyContent} instead, which also drops illegal
 * nodes, fills missing defaults, and returns a migration report. This remains as
 * a thin, non-mutating wrapper for backward compatibility.
 * @param json - previous JSON content object
 * @returns JSONContent - new JSON content object
 */
export function replaceDeprecatedNode(json: JSONContent) {
  return migrateMailyContent(json).doc;
}
