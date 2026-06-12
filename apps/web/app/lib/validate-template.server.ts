import {
  getPayloadSchemaFromContent,
  validateTemplatePayloadSchema,
  type SchemaJsonNode,
} from '@maily-to/shared';
import { serializeSchemaErrors } from './errors';

/**
 * Single, path-independent gate run by every render path (preview, copy HTML,
 * test send) before a document is handed to `render()`.
 *
 * Returns `null` when validation should be skipped or passes:
 *  - the document carries **no** embedded schema (legacy template) — validation
 *    is deliberately skipped, never run against an implicit empty contract.
 *  - the document conforms to its declared schema.
 *
 * Returns a `422` JSON response (built by `serializeSchemaErrors`) when the
 * document's references do not conform to its declared schema, so all paths
 * fail with the exact same error payload.
 */
export function validateContentOrError(doc: SchemaJsonNode | null | undefined) {
  const schema = getPayloadSchemaFromContent(doc);
  if (schema === undefined) {
    return null;
  }

  const result = validateTemplatePayloadSchema(doc, schema);
  return result.ok ? null : serializeSchemaErrors(result);
}
