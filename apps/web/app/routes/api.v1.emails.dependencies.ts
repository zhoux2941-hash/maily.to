import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.dependencies';
import { getDependencies } from '@maily-to/render';
import { serializeZodError } from '~/lib/errors';
import { DEFAULT_EDITOR_THEME_SCHEMA } from './api.v1.emails.preview';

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
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { content, previewText } = bodyData;
  const report = await getDependencies(JSON.parse(content), {
    preview: previewText,
    theme: bodyData.theme,
  });

  return {
    dependencies: report.dependencies,
    warnings: report.warnings,
  };
}
