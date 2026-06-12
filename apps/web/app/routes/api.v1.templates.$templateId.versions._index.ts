import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.versions._index';
import { z } from 'zod';
import { serializeZodError } from '~/lib/errors';
import { json } from '~/lib/response';

export async function loader(args: Route.LoaderArgs) {
  const { request, params } = args;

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
      { status: 401 }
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

  // Verify ownership
  const { data: template } = await supabase
    .from('mails')
    .select('id')
    .eq('id', templateId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!template) {
    return json(
      { errors: [], message: 'Template not found', status: 404 },
      { status: 404 }
    );
  }

  // Fetch versions (without content to keep response small)
  const { data: versions, error } = await supabase
    .from('mail_versions')
    .select('id, version_number, title, change_note, created_at')
    .eq('mail_id', templateId)
    .eq('user_id', user.id)
    .order('version_number', { ascending: false });

  if (error) {
    return json(
      { errors: [error.message], message: 'Failed to fetch versions', status: 500 },
      { status: 500 }
    );
  }

  return { versions: versions || [] };
}
