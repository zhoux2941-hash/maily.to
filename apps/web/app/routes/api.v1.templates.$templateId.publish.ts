import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.publish';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';

// Publish the current draft as an immutable snapshot.
//
// Unlike the update route (which only mutates the draft), publish:
//   1. persists the submitted draft so the snapshot matches what was published,
//   2. inserts a frozen `mail_versions` row with the next version number,
//   3. points `mails.published_version_id` at that new version.
//
// `mail_versions` rows are never updated or deleted, so later draft edits can
// never pollute a published snapshot.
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
  });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { templateId } = paramsData;

  const body = await request.json();
  const schema = z.object({
    title: z.string().trim().min(3),
    previewText: z.string().trim().optional(),
    content: z.string(),
  });

  const { data, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { title, previewText, content } = data;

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

  // 1. Persist the submitted draft so the snapshot is exactly what was published.
  const { error: draftError } = await supabase
    .from('mails')
    .update({ title, preview_text: previewText, content })
    .eq('id', templateId)
    .eq('user_id', user.id);

  if (draftError) {
    return json(
      { errors: [], message: 'Failed to save draft', status: 500 },
      { status: 500 }
    );
  }

  // 2. Insert an immutable snapshot with the next per-template version number.
  //    The unique (mail_id, version) constraint guards against concurrent
  //    publishes; on collision we recompute the version and retry once.
  let published: { id: string; version: number } | null = null;
  for (let attempt = 0; attempt < 2 && !published; attempt++) {
    const { data: last } = await supabase
      .from('mail_versions')
      .select('version')
      .eq('mail_id', templateId)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVersion = (last?.version ?? 0) + 1;

    const { data: inserted, error: insertError } = await supabase
      .from('mail_versions')
      .insert({
        mail_id: templateId,
        user_id: user.id,
        version: nextVersion,
        title,
        preview_text: previewText,
        content,
      })
      .select('id, version')
      .single();

    if (insertError) {
      // 23505 = unique_violation: a concurrent publish took this version number.
      if (insertError.code === '23505' && attempt === 0) {
        continue;
      }
      return json(
        { errors: [], message: 'Failed to publish template', status: 500 },
        { status: 500 }
      );
    }

    published = inserted;
  }

  if (!published) {
    return json(
      { errors: [], message: 'Failed to publish template', status: 500 },
      { status: 500 }
    );
  }

  // 3. Point the template at the new published version.
  const { error: pointerError } = await supabase
    .from('mails')
    .update({ published_version_id: published.id })
    .eq('id', templateId)
    .eq('user_id', user.id);

  if (pointerError) {
    return json(
      {
        errors: [],
        message: 'Failed to update published version',
        status: 500,
      },
      { status: 500 }
    );
  }

  return { status: 'ok', version: published.version, versionId: published.id };
}
