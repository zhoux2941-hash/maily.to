import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.duplicate';
import { z } from 'zod';
import { serializeZodError } from '~/lib/errors';
import { json } from '~/lib/response';
import { mapTemplateRow, mapVariantRow } from '~/lib/locale-boundary';

export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (!['POST'].includes(request.method)) {
    return json({ status: 405, message: 'Method Not Allowed', errors: [] }, { status: 405 });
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
  const { data: paramsData, error: paramsError } = paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { templateId } = paramsData;

  // 1. Fetch source template shell
  const { data: template } = await supabase
    .from('templates')
    .select('*')
    .eq('id', templateId)
    .eq('user_id', user.id)
    .single();

  if (!template) {
    return json({ errors: [], message: 'Template not found', status: 404 }, { status: 404 });
  }

  // 2. Create new template shell (copy shared fields)
  const { data: newTemplate, error: newTemplateError } = await supabase
    .from('templates')
    .insert({
      title: `[DUPLICATE] ${template.title}`,
      user_id: user.id,
      default_locale: template.default_locale,
      theme: template.theme,
      payload_schema: template.payload_schema,
    })
    .select()
    .single();

  if (newTemplateError || !newTemplate) {
    return json(
      { status: 500, message: 'Failed to duplicate template', errors: [newTemplateError] },
      { status: 500 }
    );
  }

  // 3. Fetch ALL source variants
  const { data: sourceVariants } = await supabase
    .from('template_variants')
    .select('*')
    .eq('template_id', templateId);

  // 4. Bulk-insert new variants (copy all locale-private data, EXCEPT published snapshot)
  if (sourceVariants && sourceVariants.length > 0) {
    const newVariants = sourceVariants.map((v) => ({
      template_id: newTemplate.id,
      locale: v.locale,
      subject: v.subject,
      content: v.content,
      preview_text: v.preview_text,
      scene_datasets: v.scene_datasets,
      plain_text_strategy: v.plain_text_strategy,
      // Duplicates start unpublished
      published_content: null,
      published_at: null,
    }));

    const { data: insertedVariants, error: variantsError } = await supabase
      .from('template_variants')
      .insert(newVariants)
      .select();

    if (variantsError) {
      // Rollback: delete the new template
      await supabase.from('templates').delete().eq('id', newTemplate.id);
      return json(
        { status: 500, message: 'Failed to duplicate variants', errors: [variantsError] },
        { status: 500 }
      );
    }

    // 5. Create initial version entries for each duplicated variant
    if (insertedVariants) {
      const versionEntries = insertedVariants.map((v) => ({
        variant_id: v.id,
        content: v.content,
        preview_text: v.preview_text,
        subject: v.subject,
        scene_datasets: v.scene_datasets,
        plain_text_strategy: v.plain_text_strategy,
        change_summary: 'Duplicated from original template',
      }));

      await supabase.from('template_variant_versions').insert(versionEntries);
    }

    return {
      template: mapTemplateRow(newTemplate),
      variants: (insertedVariants || []).map(mapVariantRow),
    };
  }

  return {
    template: mapTemplateRow(newTemplate),
    variants: [],
  };
}
