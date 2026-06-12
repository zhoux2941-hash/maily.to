import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.duplicate';
import { z } from 'zod';
import { serializeZodError } from '~/lib/errors';
import { json } from '~/lib/response';

export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (!['POST'].includes(request.method)) {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

  const headers = new Headers();
  const supabase = createSupabaseServerClient(request, headers);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return json(
      {
        status: 401,
        message: 'Unauthorized',
        errors: ['Unauthorized'],
      },
      {
        status: 401,
      }
    );
  }

  const paramsSchema = z.object({
    templateId: z.string(),
  });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { templateId } = paramsData;

  // Optional overrides let the client duplicate the current on-screen state
  // (e.g. after a restore) instead of the last-saved row. When absent we fall
  // back to copying the stored row as-is.
  let overrides: { title?: string; previewText?: string; content?: string } = {};
  try {
    const overrideSchema = z.object({
      title: z.string().trim().min(3).optional(),
      previewText: z.string().trim().optional(),
      content: z.string().optional(),
    });
    const parsed = overrideSchema.safeParse(await request.json());
    if (parsed.success) {
      overrides = parsed.data;
    }
  } catch {
    // No or invalid JSON body – duplicate the stored row.
  }

  const { data: template } = await supabase
    .from('mails')
    .select('*')
    .eq('id', templateId)
    .eq('user_id', user.id)
    .single();

  if (!template) {
    return json(
      { errors: [], message: 'Template not found', status: 404 },
      { status: 404 }
    );
  }

  const { data: duplicatedTemplate, error: duplicateError } = await supabase
    .from('mails')
    .insert({
      title: `[DUPLICATE] ${overrides.title ?? template.title}`,
      preview_text: overrides.previewText ?? template.preview_text,
      content: overrides.content ?? template.content,
      user_id: user.id,
    })
    .select()
    .single();

  if (duplicateError) {
    return json(
      {
        status: 500,
        message: 'Failed to duplicate template',
        errors: [duplicateError],
      },
      {
        status: 500,
      }
    );
  }

  return { template: duplicatedTemplate };
}
