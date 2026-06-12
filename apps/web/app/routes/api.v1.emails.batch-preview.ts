import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.batch-preview';
import { renderBatch } from '@maily-to/render';
import { serializeZodError } from '~/lib/errors';
import { DEFAULT_EDITOR_THEME_SCHEMA } from './api.v1.emails.preview';

export async function action(args: Route.ActionArgs) {
  const { request } = args;
  if (request.method !== 'POST') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

  const body = await request.json();
  const schema = z.object({
    content: z.any(),
    previewText: z.string().optional(),
    theme: DEFAULT_EDITOR_THEME_SCHEMA.optional(),
    pretty: z.boolean().optional(),
    plainText: z.boolean().optional(),
    scenarios: z
      .array(
        z.object({
          name: z.string().optional(),
          payloadValues: z.record(z.any()).optional(),
          variableValues: z.record(z.string()).optional(),
        })
      )
      .min(1, 'Please provide at least one scenario'),
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { content, previewText, theme, scenarios, pretty, plainText } =
    bodyData;

  // The shared config is applied identically to every scenario, so the theme,
  // locale and plain text strategy stay consistent across the whole batch. A
  // single failing dataset is reported in `errors` while the rest still render.
  const result = await renderBatch(JSON.parse(content), scenarios, {
    theme,
    preview: previewText,
    pretty: pretty ?? true,
    plainText: plainText ?? false,
    shouldReplaceVariableValues: true,
  });

  return result;
}
