import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.versions.$versionId';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';

const paramsSchema = z.object({
  templateId: z.string(),
  versionId: z.string(),
});

// GET: fetch a single published snapshot (including its frozen content) so it can
// be previewed.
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

  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { templateId, versionId } = paramsData;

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

  return { version };
}

// POST: restore a published snapshot into the DRAFT.
//
// This copies the snapshot's title/preview_text/content onto `mails`. It does
// NOT change `published_version_id` and never mutates any `mail_versions` row --
// the published snapshot stays immutable; re-publish to make the restored draft
// live again.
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

  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { templateId, versionId } = paramsData;

  const { data: version } = await supabase
    .from('mail_versions')
    .select('title, preview_text, content')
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

  const { error: restoreError } = await supabase
    .from('mails')
    .update({
      title: version.title,
      preview_text: version.preview_text,
      content: version.content,
    })
    .eq('id', templateId)
    .eq('user_id', user.id);

  if (restoreError) {
    return json(
      { errors: [], message: 'Failed to restore version', status: 500 },
      { status: 500 }
    );
  }

  return {
    status: 'ok',
    title: version.title,
    previewText: version.preview_text,
    content: version.content,
  };
}
