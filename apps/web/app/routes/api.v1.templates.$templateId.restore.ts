import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.restore';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';

export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (request.method !== 'POST') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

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

  const body = await request.json();
  const bodySchema = z.object({ versionId: z.string() });
  const { data: bodyData, error: bodyError } = bodySchema.safeParse(body);
  if (bodyError) {
    return serializeZodError(bodyError);
  }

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

  // Fetch the target version (must belong to this template + user)
  const { data: version } = await supabase
    .from('mail_versions')
    .select('*')
    .eq('id', bodyData.versionId)
    .eq('mail_id', templateId)
    .eq('user_id', user.id)
    .single();

  if (!version) {
    return json(
      { errors: [], message: 'Version not found', status: 404 },
      { status: 404 }
    );
  }

  // Overwrite draft with snapshot content (does NOT change published_version_id)
  const { error: updateError } = await supabase
    .from('mails')
    .update({
      title: version.title,
      preview_text: version.preview_text,
      content: version.content,
    })
    .eq('id', templateId)
    .eq('user_id', user.id);

  if (updateError) {
    return json(
      { errors: [], message: 'Failed to restore version', status: 500 },
      { status: 500 }
    );
  }

  return json({ status: 'ok' });
}
