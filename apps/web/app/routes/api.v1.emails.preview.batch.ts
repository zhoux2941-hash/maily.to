import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.preview.batch';
import { renderBatch } from '@maily-to/render';
import { serializeZodError } from '~/lib/errors';
import { DEFAULT_EDITOR_THEME_SCHEMA } from './api.v1.emails.preview';

export async function action(args: Route.ActionArgs) {
  const { request } = args;
  if (request.method !== 'POST') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

  const body = await request.json();

  const scenarioSchema = z.object({
    label: z.string().min(1, 'Scenario label is required'),
    payloads: z.record(z.any()).optional(),
    variableValues: z.record(z.string()).optional(),
    linkValues: z.record(z.string()).optional(),
  });

  const schema = z.object({
    content: z.any(),
    scenarios: z.array(scenarioSchema).min(1, 'At least one scenario is required'),
    previewText: z.string().optional(),
    theme: DEFAULT_EDITOR_THEME_SCHEMA.optional(),
    plainText: z.boolean().optional(),
    pretty: z.boolean().optional(),
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { content, scenarios, previewText, theme, plainText, pretty } = bodyData;

  let jsonContent;
  try {
    jsonContent = typeof content === 'string' ? JSON.parse(content) : content;
  } catch {
    return serializeZodError(
      new z.ZodError([
        {
          code: z.ZodIssueCode.custom,
          path: ['content'],
          message: 'Invalid JSON content',
        },
      ])
    );
  }

  const batchResult = await renderBatch(jsonContent, scenarios, {
    previewText,
    theme,
    plainText,
    pretty,
  });

  return batchResult;
}
