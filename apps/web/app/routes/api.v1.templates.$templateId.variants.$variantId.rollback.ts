import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.variants.$variantId.rollback';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';

/**
 * POST: Rollback a variant to a specific version.
 * Body: { version: number }
 * Copies the version data back into the variant and creates a new version entry.
 */
export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (request.method !== 'POST') {
    return json({ status: 405, message: 'Method Not Allowed', errors: [] }, { status: 405 });
  }

  const { templateId, variantId } = params;
  const headers = new Headers();
  const supabase = createSupabaseServerClient(request, headers);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return json({ status: 401, message: 'Unauthorized', errors: ['Unauthorized'] }, { status: 401 });
  }

  // Verify template ownership
  const { data: template } = await supabase
    .from('templates')
    .select('id')
    .eq('id', templateId)
    .eq('user_id', user.id)
    .single();

  if (!template) {
    return json({ errors: [], message: 'Template not found', status: 404 }, { status: 404 });
  }

  const body = await request.json();
  const schema = z.object({
    version: z.number().int().positive(),
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  // Fetch the target version
  const { data: targetVersion } = await supabase
    .from('template_variant_versions')
    .select('*')
    .eq('variant_id', variantId)
    .eq('version', bodyData.version)
    .single();

  if (!targetVersion) {
    return json({ errors: [], message: 'Version not found', status: 404 }, { status: 404 });
  }

  // Restore the variant from the version
  const { error: restoreError } = await supabase
    .from('template_variants')
    .update({
      content: targetVersion.content,
      preview_text: targetVersion.preview_text,
      subject: targetVersion.subject,
      scene_datasets: targetVersion.scene_datasets || {},
      plain_text_strategy: targetVersion.plain_text_strategy,
      updated_at: new Date().toISOString(),
    })
    .eq('id', variantId);

  if (restoreError) {
    return json({ errors: [], message: 'Failed to rollback variant', status: 500 }, { status: 500 });
  }

  // Create a new version entry marking the rollback
  await supabase.from('template_variant_versions').insert({
    variant_id: variantId,
    content: targetVersion.content,
    preview_text: targetVersion.preview_text,
    subject: targetVersion.subject,
    scene_datasets: targetVersion.scene_datasets,
    plain_text_strategy: targetVersion.plain_text_strategy,
    change_summary: `Rollback to version ${bodyData.version}`,
  });

  return { status: 'ok' };
}
