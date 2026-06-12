import type { ZodError } from 'zod';
import type { SchemaValidationResult } from '@maily-to/shared';
import { json } from './response';

export function serializeZodError(error: ZodError) {
  return json(
    {
      status: 400,
      message: error.errors?.map((e) => e.message)?.join(', '),
      errors: error?.errors || [],
    },
    {
      status: 400,
    }
  );
}

export function serializeSchemaErrors(result: SchemaValidationResult) {
  return json(
    {
      status: 422,
      message: result.errors.map((e) => e.message).join(', '),
      errors: result.errors,
    },
    {
      status: 422,
    }
  );
}
