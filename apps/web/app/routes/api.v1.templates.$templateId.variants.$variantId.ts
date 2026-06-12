import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.variants.$variantId';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';
import { mapVariantRow } from '~/lib/locale-boundary';
import type { Json } from '~/types/database';

export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (!['POST', 'DELETE'].includes(request.method)) {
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
    .select('*')
    .eq('id', templateId)
    .eq('user_id', user.id)
    .single();

  if (!template) {
    return json({ errors: [], message: 'Template not found', status: 404 }, { status: 404 });
  }

  // Verify variant belongs to this template
  const { data: variant } = await supabase
    .from('template_variants')
    .select('*')
    .eq('id', variantId)
    .eq('template_id', templateId)
    .single();

  if (!variant) {
    return json({ errors: [], message: 'Variant not found', status: 404 }, { status: 404 });
  }

  if (request.method === 'POST') {
    // UPDATE variant
    const body = await request.json();
    const schema = z.object({
      subject: z.string().trim().optional(),
      content: z.string().optional(),
      previewText: z.string().trim().optional(),
      sceneDatasets: z.string().optional(),
      plainTextStrategy: z.string().nullable().optional(),
    });

    const { data: bodyData, error } = schema.safeParse(body);
    if (error) {
      return serializeZodError(error);
    }

    // Build update object with only provided fields
    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (bodyData.subject !== undefined) updateData.subject = bodyData.subject;
    if (bodyData.previewText !== undefined) updateData.preview_text = bodyData.previewText;
    if (bodyData.content !== undefined) updateData.content = JSON.parse(bodyData.content);
    if (bodyData.sceneDatasets !== undefined) updateData.scene_datasets = JSON.parse(bodyData.sceneDatasets);
    if (bodyData.plainTextStrategy !== undefined) {
      updateData.plain_text_strategy = bodyData.plainTextStrategy
        ? JSON.parse(bodyData.plainTextStrategy)
        : null;
    }

    const { data: updated, error: updateError } = await supabase
      .from('template_variants')
      .update(updateData)
      .eq('id', variantId)
      .select()
      .single();

    if (updateError) {
      return json({ errors: [], message: 'Failed to update variant', status: 500 }, { status: 500 });
    }

    // Also create a version entry for history
    const versionContent = bodyData.content
      ? JSON.parse(bodyData.content)
      : variant.content;
    const versionPreviewText = bodyData.previewText ?? variant.preview_text;
    const versionSubject = bodyData.subject ?? variant.subject;
    const versionSceneDatasets = bodyData.sceneDatasets
      ? JSON.parse(bodyData.sceneDatasets)
      : variant.scene_datasets;
    const versionPlainText = bodyData.plainTextStrategy !== undefined
      ? (bodyData.plainTextStrategy ? JSON.parse(bodyData.plainTextStrategy) : null)
      : variant.plain_text_strategy;

    await supabase.from('template_variant_versions').insert({
      variant_id: variantId,
      content: versionContent,
      preview_text: versionPreviewText,
      subject: versionSubject,
      scene_datasets: versionSceneDatasets,
      plain_text_strategy: versionPlainText,
      change_summary: 'Manual update',
    });

    return { status: 'ok', variant: mapVariantRow(updated) };
  } else if (request.method === 'DELETE') {
    // Prevent deleting the default locale variant
    if (variant.locale === template.default_locale) {
      return json(
        {
          errors: ['Cannot delete the default locale variant'],
          message: 'Cannot delete default locale',
          status: 400,
        },
        { status: 400 }
      );
    }

    const { error: deleteError } = await supabase
      .from('template_variants')
      .delete()
      .eq('id', variantId);

    if (deleteError) {
      return json({ errors: [], message: 'Failed to delete variant', status: 500 }, { status: 500 });
    }

    return { status: 'ok' };
  }
}
