import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.preview';
import { render } from '@maily-to/render';
import {
  extractPayloadSchema,
  validatePayload,
} from '@maily-to/render';
import { serializeZodError } from '~/lib/errors';
import { json } from '~/lib/response';
import { allowedFallbackFonts, allowedFontFormats } from '@maily-to/shared';

export const DEFAULT_EDITOR_THEME_SCHEMA = z.object({
  container: z
    .object({
      backgroundColor: z.string().optional(),
      maxWidth: z.string().optional(),
      minWidth: z.string().optional(),

      paddingTop: z.string().optional(),
      paddingRight: z.string().optional(),
      paddingBottom: z.string().optional(),
      paddingLeft: z.string().optional(),

      borderRadius: z.string().optional(),
      borderWidth: z.string().optional(),
      borderColor: z.string().optional(),
    })
    .optional(),
  body: z
    .object({
      backgroundColor: z.string().optional(),
      paddingTop: z.string().optional(),
      paddingRight: z.string().optional(),
      paddingBottom: z.string().optional(),
      paddingLeft: z.string().optional(),
    })
    .optional(),
  button: z
    .object({
      backgroundColor: z.string().optional(),
      color: z.string().optional(),
      paddingTop: z.string().optional(),
      paddingRight: z.string().optional(),
      paddingBottom: z.string().optional(),
      paddingLeft: z.string().optional(),
    })
    .optional(),
  link: z
    .object({
      color: z.string().optional(),
    })
    .optional(),
  font: z
    .object({
      fontFamily: z.string(),
      fallbackFontFamily: z.enum(allowedFallbackFonts),
      webFont: z.object({
        url: z.string(),
        format: z.enum(allowedFontFormats),
      }),
    })
    .nullable(),
});

export async function action(args: Route.ActionArgs) {
  const { request } = args;
  if (request.method !== 'POST') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

  const body = await request.json();
  const schema = z.object({
    previewText: z.string().optional(),
    content: z.any(),
    theme: DEFAULT_EDITOR_THEME_SCHEMA.optional(),
    payloadValues: z.record(z.unknown()).optional(),
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { content, previewText, payloadValues } = bodyData;
  const jsonContent = JSON.parse(content);

  // ── Server-side schema validation ────────────────────────────
  const payloadSchema = extractPayloadSchema(jsonContent);

  if (payloadSchema && payloadValues) {
    const validationErrors = validatePayload(payloadSchema, payloadValues);
    if (validationErrors.length > 0) {
      return json(
        {
          status: 422,
          message: `Payload validation failed: ${validationErrors.map((e) => e.message).join(', ')}`,
          errors: validationErrors,
        },
        { status: 422 }
      );
    }
  }

  const html = await render(jsonContent, {
    pretty: true,
    preview: previewText,
    theme: bodyData.theme,
    payloadValues: payloadValues as Record<string, any> | undefined,
  });

  return { html };
}
