import { JSONContent } from '@tiptap/core';
import { v4 as uuidv4 } from 'uuid';
import { spacing } from './spacing';
import { DEFAULT_SPACER_HEIGHT } from '@/extensions';
import { NODE_ID_TYPES } from './node-id-attribute';

/**
 * To replace deprecated node type or attributes
 * to avoid breaking changes, we can replace the deprecated node type or attributes
 * with the new one in the JSON content object.
 *
 * Also assigns stable `nodeId` to any eligible node that lacks one,
 * ensuring legacy templates participate in the Error Location Protocol.
 *
 * @param json - previous JSON content object
 * @returns JSONContent - new JSON content object
 */
export function replaceDeprecatedNode(json: JSONContent) {
  const stack = [json];

  while (stack.length) {
    const node = stack.pop();
    if (!node) {
      continue;
    }

    if (node.type === 'for') {
      node.type = 'repeat';
    }

    if (node.type === 'spacer') {
      let height = node.attrs?.height;
      if (
        typeof height === 'string' &&
        ['sm', 'md', 'lg', 'xl'].includes(height)
      ) {
        height =
          spacing.find((s) => s.short === height)?.value ||
          DEFAULT_SPACER_HEIGHT;
      }

      node.attrs = {
        ...node.attrs,
        height,
      };
    }

    // Assign nodeId to legacy nodes that don't have one
    if (node.type && NODE_ID_TYPES.has(node.type) && !node.attrs?.nodeId) {
      node.attrs = {
        ...node.attrs,
        nodeId: uuidv4().slice(0, 12),
      };
    }

    if (node.content) {
      stack.push(...node.content);
    }
  }

  return json;
}
