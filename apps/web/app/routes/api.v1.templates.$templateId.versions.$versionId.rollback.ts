import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.versions.$versionId.rollback';
import { z } from 'zod';
import { serializeZodError } from '~/lib/errors';
import { json } from '~/lib/response';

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
    versionId: z.string(),
  });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { templateId, versionId } = paramsData;

  // Verify template ownership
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

  // Fetch the target version (with content)
  const { data: version } = await supabase
    .from('mail_versions')
    .select('*')
    .eq('id', versionId)
    .eq('mail_id', templateId)
    .eq('user_id', user.id)
    .single();

  if (!version) {
    return json(
      { errors: [], message: 'Version not found', status: 404 },
      { status: 404 }
    );
  }

  // Create safety snapshot of current state before rollback
  const { data: latestVersion } = await supabase
    .from('mail_versions')
    .select('version_number')
    .eq('mail_id', templateId)
    .order('version_number', { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextVersion = (latestVersion?.version_number || 0) + 1;

  await supabase.from('mail_versions').insert({
    mail_id: templateId,
    user_id: user.id,
    version_number: nextVersion,
    title: template.title,
    content: template.content,
    preview_text: template.preview_text,
    change_note: 'Auto-saved before rollback',
  });

  // Restore the template to the version state
  const { error: updateError } = await supabase
    .from('mails')
    .update({
      title: version.title,
      content: version.content,
      preview_text: version.preview_text,
    })
    .eq('id', templateId)
    .eq('user_id', user.id);

  if (updateError) {
    return json(
      { errors: [updateError.message], message: 'Failed to rollback', status: 500 },
      { status: 500 }
    );
  }

  return { status: 'ok' };
}
