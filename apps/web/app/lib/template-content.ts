import {
  setPayloadSchemaOnContent,
  type PayloadSchema,
  type SchemaJsonNode,
} from '@maily-to/shared';
import type { JSONContent } from '@tiptap/core';

/**
 * Serialize editor content for the API, embedding the payload schema when one
 * exists.
 *
 * This is the single place every render path (save / update / send / preview /
 * copy HTML) turns editor JSON into the `content` string, so the embedded
 * schema is consistently present (declared) or absent (legacy) across all
 * paths. A legacy template (`payloadSchema === undefined`) is serialized
 * **without** the schema attr — never written as an empty `{}` contract.
 */
export function buildTemplateContent(
  json: JSONContent | null | undefined,
  payloadSchema: PayloadSchema | undefined
): string {
  const doc = (json ?? {}) as SchemaJsonNode;
  const next =
    payloadSchema !== undefined
      ? setPayloadSchemaOnContent(doc, payloadSchema)
      : doc;
  return JSON.stringify(next);
}
