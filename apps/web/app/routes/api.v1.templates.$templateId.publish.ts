import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.publish';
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

  // 1. Fetch the current draft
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

  // Validate draft has content
  if (!template.content) {
    return json(
      { errors: [], message: 'Cannot publish an empty template', status: 400 },
      { status: 400 }
    );
  }

  // 2. Get the current max version number
  const { data: maxVersionRow } = await supabase
    .from('mail_versions')
    .select('version')
    .eq('mail_id', templateId)
    .eq('user_id', user.id)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextVersion = (maxVersionRow?.version ?? 0) + 1;

  // 3. Insert an immutable snapshot
  const { data: newVersion, error: insertError } = await supabase
    .from('mail_versions')
    .insert({
      mail_id: templateId,
      user_id: user.id,
      version: nextVersion,
      title: template.title,
      preview_text: template.preview_text,
      content: template.content,
    })
    .select()
    .single();

  if (insertError) {
    return json(
      { errors: [], message: 'Failed to publish snapshot', status: 500 },
      { status: 500 }
    );
  }

  // 4. Point the mail's published_version_id to the new snapshot
  const { error: updateError } = await supabase
    .from('mails')
    .update({ published_version_id: newVersion.id })
    .eq('id', templateId)
    .eq('user_id', user.id);

  if (updateError) {
    return json(
      {
        errors: [],
        message: 'Failed to update published version reference',
        status: 500,
      },
      { status: 500 }
    );
  }

  return json({ version: newVersion });
}
