import type { JSONContent } from '@tiptap/core';

// ────────────────────────────────────────────────────────────────
// Schema Types
// ────────────────────────────────────────────────────────────────

export type StringSchemaField = {
  type: 'string';
  name: string;
  label?: string;
  required?: boolean; // default true when omitted
  defaultValue?: string;
};

export type NumberSchemaField = {
  type: 'number';
  name: string;
  label?: string;
  required?: boolean;
  defaultValue?: number;
};

export type BooleanSchemaField = {
  type: 'boolean';
  name: string;
  label?: string;
  required?: boolean;
  defaultValue?: boolean;
};

export type ArraySchemaField = {
  type: 'array';
  name: string;
  label?: string;
  required?: boolean;
  properties: PayloadSchemaField[];
};

export type PayloadSchemaField =
  | StringSchemaField
  | NumberSchemaField
  | BooleanSchemaField
  | ArraySchemaField;

export type PayloadSchema = {
  version: 1;
  fields: PayloadSchemaField[];
};

// ────────────────────────────────────────────────────────────────
// Validation
// ────────────────────────────────────────────────────────────────

export type ValidationError = {
  path: string;
  message: string;
  code: 'missing_required' | 'wrong_type' | 'not_array';
};

/**
 * Validates a payload object against a PayloadSchema.
 * This is the SINGLE validation function used by ALL paths
 * (preview, copy HTML, test send) on both client and server.
 */
export function validatePayload(
  schema: PayloadSchema,
  payload: Record<string, unknown>
): ValidationError[] {
  const errors: ValidationError[] = [];
  validateFields(schema.fields, payload, '', errors);
  return errors;
}

function validateFields(
  fields: PayloadSchemaField[],
  data: Record<string, unknown>,
  prefix: string,
  errors: ValidationError[]
): void {
  for (const field of fields) {
    const path = prefix ? `${prefix}.${field.name}` : field.name;
    const value = data[field.name];

    if (value === undefined || value === null) {
      if (field.required !== false) {
        errors.push({
          path,
          message: `"${path}" is required`,
          code: 'missing_required',
        });
      }
      continue;
    }

    switch (field.type) {
      case 'string':
        if (typeof value !== 'string') {
          errors.push({
            path,
            message: `"${path}" must be a string`,
            code: 'wrong_type',
          });
        }
        break;
      case 'number':
        if (typeof value !== 'number') {
          errors.push({
            path,
            message: `"${path}" must be a number`,
            code: 'wrong_type',
          });
        }
        break;
      case 'boolean':
        if (typeof value !== 'boolean') {
          errors.push({
            path,
            message: `"${path}" must be a boolean`,
            code: 'wrong_type',
          });
        }
        break;
      case 'array':
        if (!Array.isArray(value)) {
          errors.push({
            path,
            message: `"${path}" must be an array`,
            code: 'not_array',
          });
        } else {
          value.forEach((item, i) => {
            if (typeof item === 'object' && item !== null) {
              validateFields(
                field.properties,
                item as Record<string, unknown>,
                `${path}[${i}]`,
                errors
              );
            } else {
              errors.push({
                path: `${path}[${i}]`,
                message: `"${path}[${i}]" must be an object`,
                code: 'wrong_type',
              });
            }
          });
        }
        break;
    }
  }
}

// ────────────────────────────────────────────────────────────────
// Default Payload Generation
// ────────────────────────────────────────────────────────────────

/**
 * Generates a default payload object from a schema.
 * Used to pre-fill the payload values dialog.
 */
export function generateDefaultPayload(
  schema: PayloadSchema
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const field of schema.fields) {
    result[field.name] = defaultForField(field);
  }
  return result;
}

function defaultForField(field: PayloadSchemaField): unknown {
  if (field.defaultValue !== undefined) return field.defaultValue;
  switch (field.type) {
    case 'string':
      return '';
    case 'number':
      return 0;
    case 'boolean':
      return true;
    case 'array':
      return [generateDefaultItem(field.properties)];
  }
}

function generateDefaultItem(
  properties: PayloadSchemaField[]
): Record<string, unknown> {
  const item: Record<string, unknown> = {};
  for (const prop of properties) {
    item[prop.name] = defaultForField(prop);
  }
  return item;
}

// ────────────────────────────────────────────────────────────────
// Schema Extraction / Injection
// ────────────────────────────────────────────────────────────────

/**
 * Extracts the payloadSchema from raw TipTap JSONContent.
 * Returns undefined if no schema is present (legacy template).
 */
export function extractPayloadSchema(
  content: JSONContent
): PayloadSchema | undefined {
  const schema = (content as Record<string, unknown>).payloadSchema;
  if (!schema || typeof schema !== 'object') return undefined;
  const s = schema as Record<string, unknown>;
  if (s.version === 1 && Array.isArray(s.fields)) {
    return schema as PayloadSchema;
  }
  return undefined;
}

/**
 * Returns a copy of the content with payloadSchema removed.
 * Used before passing content to TipTap editor (which strips unknown keys).
 */
export function stripPayloadSchema(content: JSONContent): JSONContent {
  if (!('payloadSchema' in content)) return content;
  const copy = { ...content } as Record<string, unknown>;
  delete copy.payloadSchema;
  return copy as JSONContent;
}

/**
 * Returns a copy of the content with payloadSchema injected.
 * Used before serializing for save/preview/send.
 */
export function injectPayloadSchema(
  content: JSONContent,
  schema: PayloadSchema | undefined
): JSONContent {
  const copy = { ...content } as Record<string, unknown>;
  if (schema) {
    copy.payloadSchema = schema;
  }
  return copy as JSONContent;
}
