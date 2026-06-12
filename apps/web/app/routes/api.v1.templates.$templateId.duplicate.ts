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

  // Parse content and reset activeDatasetId
  let duplicatedContent = template.content;
  try {
    const parsed =
      typeof template.content === 'string'
        ? JSON.parse(template.content)
        : template.content;
    if (parsed?.__maily_meta?.datasets?.length > 0) {
      parsed.__maily_meta.activeDatasetId =
        parsed.__maily_meta.datasets[0]?.id || null;
    }
    duplicatedContent = JSON.stringify(parsed);
  } catch {
    // If parsing fails, use content as-is
  }

  const { data: duplicatedTemplate, error: duplicateError } = await supabase
    .from('mails')
    .insert({
      title: `[DUPLICATE] ${template.title}`,
      preview_text: template.preview_text,
      content: duplicatedContent,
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
