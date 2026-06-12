import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.versions.$versionId';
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

  const paramsSchema = z.object({
    templateId: z.string(),
    versionId: z.string(),
  });
  const { data: paramsData, error: paramsError } = paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { templateId, versionId } = paramsData;

  const { data: version, error } = await supabase
    .from('mail_versions')
    .select('*')
    .eq('id', versionId)
    .eq('mail_id', templateId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (error || !version) {
    return json(
      { errors: [], message: 'Version not found', status: 404 },
      { status: 404 }
    );
  }

  return { version };
}
