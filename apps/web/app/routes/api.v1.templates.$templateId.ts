import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';

export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (!['POST', 'DELETE'].includes(request.method)) {
    return json({ status: 405, message: 'Method Not Allowed', errors: [] }, { status: 405 });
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
  });
  const { data: paramsData, error: paramsError } = paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { templateId } = paramsData;

  if (request.method === 'POST') {
    const body = await request.json();
    const schema = z.object({
      // Shared fields (template shell)
      title: z.string().trim().min(3),
      // Locale-private fields
      locale: z.string().trim().optional(),
      subject: z.string().trim().optional(),
      previewText: z.string().trim().optional(),
      content: z.string(),
    });

    const { data, error } = schema.safeParse(body);
    if (error) {
      return serializeZodError(error);
    }

    // 1. Verify template ownership
    const { data: template } = await supabase
      .from('templates')
      .select('*')
      .eq('id', templateId)
      .eq('user_id', user.id)
      .single();

    if (!template) {
      return json({ errors: [], message: 'Template not found', status: 404 }, { status: 404 });
    }

    // 2. Update shared fields on template shell
    const { error: templateError } = await supabase
      .from('templates')
      .update({
        title: data.title,
        updated_at: new Date().toISOString(),
      })
      .eq('id', templateId)
      .eq('user_id', user.id);

    if (templateError) {
      return json({ errors: [], message: 'Failed to update template', status: 500 }, { status: 500 });
    }

    // 3. Update locale-private fields on the variant
    const locale = data.locale || template.default_locale;

    const { data: variant } = await supabase
      .from('template_variants')
      .select('*')
      .eq('template_id', templateId)
      .eq('locale', locale)
      .single();

    if (variant) {
      const variantUpdate: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
        content: JSON.parse(data.content),
      };
      if (data.subject !== undefined) variantUpdate.subject = data.subject;
      if (data.previewText !== undefined) variantUpdate.preview_text = data.previewText;

      const { error: variantError } = await supabase
        .from('template_variants')
        .update(variantUpdate)
        .eq('id', variant.id);

      if (variantError) {
        return json({ errors: [], message: 'Failed to update variant', status: 500 }, { status: 500 });
      }

      // Create version entry
      await supabase.from('template_variant_versions').insert({
        variant_id: variant.id,
        content: JSON.parse(data.content),
        preview_text: data.previewText ?? variant.preview_text,
        subject: data.subject ?? variant.subject,
        scene_datasets: variant.scene_datasets,
        plain_text_strategy: variant.plain_text_strategy,
        change_summary: 'Manual update',
      });
    }

    return { status: 'ok' };
  } else if (request.method === 'DELETE') {
    // DELETE: cascading delete via FK handles variants and versions
    const { error } = await supabase
      .from('templates')
      .delete()
      .eq('id', templateId)
      .eq('user_id', user.id);

    if (error) {
      return json({ errors: [], message: 'Failed to delete template', status: 500 }, { status: 500 });
    }

    return { status: 'ok' };
  }
}
