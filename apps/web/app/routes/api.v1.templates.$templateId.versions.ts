import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.versions';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';

export async function loader(args: Route.LoaderArgs) {
  const { request, params } = args;

  const headers = new Headers();
  const supabase = createSupabaseServerClient(request, headers);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return json(
      { status: 401, message: 'Unauthorized', errors: ['Unauthorized'] },
      { status: 401 }
    );
  }

  const paramsSchema = z.object({ templateId: z.string() });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { templateId } = paramsData;

  // Verify template ownership
  const { data: template } = await supabase
    .from('mails')
    .select('id')
    .eq('id', templateId)
    .eq('user_id', user.id)
    .single();

  if (!template) {
    return json(
      { errors: [], message: 'Template not found', status: 404 },
      { status: 404 }
    );
  }

  // Fetch all versions (content excluded for performance)
  const { data: versions, error: versionsError } = await supabase
    .from('mail_versions')
    .select('id, version, title, preview_text, published_at')
    .eq('mail_id', templateId)
    .eq('user_id', user.id)
    .order('version', { ascending: false });

  if (versionsError) {
    return json(
      { errors: [], message: 'Failed to fetch versions', status: 500 },
      { status: 500 }
    );
  }

  return json({ versions });
}
