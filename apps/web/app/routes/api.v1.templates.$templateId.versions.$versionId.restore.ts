import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.versions.$versionId.restore';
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

  const paramsSchema = z.object({
    templateId: z.string(),
    versionId: z.string(),
  });
  const { data: paramsData, error: paramsError } = paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { templateId, versionId } = paramsData;

  // 1. Verify template ownership
  const { data: template } = await supabase
    .from('mails')
    .select('*')
    .eq('id', templateId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!template) {
    return json(
      { errors: [], message: 'Template not found', status: 404 },
      { status: 404 }
    );
  }

  // 2. Fetch the version snapshot
  const { data: version, error: versionError } = await supabase
    .from('mail_versions')
    .select('*')
    .eq('id', versionId)
    .eq('mail_id', templateId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (versionError || !version) {
    return json(
      { errors: [], message: 'Version not found', status: 404 },
      { status: 404 }
    );
  }

  // 3. Update the mails row with the snapshot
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

  // 4. Create a new version entry for this restore (audit trail)
  const { data: latestVersion } = await supabase
    .from('mail_versions')
    .select('version')
    .eq('mail_id', templateId)
    .eq('user_id', user.id)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextVersion = (latestVersion?.version ?? 0) + 1;

  const { error: insertError } = await supabase
    .from('mail_versions')
    .insert({
      mail_id: templateId,
      user_id: user.id,
      version: nextVersion,
      title: version.title,
      preview_text: version.preview_text,
      content: version.content,
      theme: version.theme,
    });

  if (insertError) {
    // Non-fatal: the restore succeeded, just the audit entry failed
    console.error('Failed to create restore audit version:', insertError);
  }

  // 5. Return the updated template
  return {
    template: {
      ...template,
      title: version.title,
      preview_text: version.preview_text,
      content: version.content,
    },
    restoredFromVersion: version.version,
  };
}
