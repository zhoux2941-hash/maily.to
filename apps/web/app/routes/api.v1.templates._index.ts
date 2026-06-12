import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates._index';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';
import { mapTemplateRow, mapVariantRow } from '~/lib/locale-boundary';

export async function action(args: Route.ActionArgs) {
  const { request } = args;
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
      {
        status: 401,
        message: 'Unauthorized',
        errors: ['Unauthorized'],
      },
      { status: 401 }
    );
  }

  const body = await request.json();
  const schema = z.object({
    title: z.string().trim().min(3),
    previewText: z.string().trim().optional(),
    content: z.string(),
    locale: z.string().trim().optional(), // optional: defaults to 'en'
  });

  const { data, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { title, previewText, content } = data;
  const locale = data.locale || 'en';

  // 1. Create the template shell (shared)
  const { error: templateError, data: templateData } = await supabase
    .from('templates')
    .insert({
      title,
      user_id: user.id,
      default_locale: locale,
    })
    .select()
    .single();

  if (templateError || !templateData) {
    return json(
      { errors: [], message: 'Failed to create template', status: 500 },
      { status: 500 }
    );
  }

  // 2. Create the default locale variant (locale-private)
  const { error: variantError, data: variantData } = await supabase
    .from('template_variants')
    .insert({
      template_id: templateData.id,
      locale,
      subject: title,
      content: JSON.parse(content),
      preview_text: previewText || null,
    })
    .select()
    .single();

  if (variantError || !variantData) {
    // Rollback: delete the template shell
    await supabase.from('templates').delete().eq('id', templateData.id);
    return json(
      { errors: [], message: 'Failed to create variant', status: 500 },
      { status: 500 }
    );
  }

  // 3. Create initial version entry
  await supabase.from('template_variant_versions').insert({
    variant_id: variantData.id,
    content: JSON.parse(content),
    preview_text: previewText || null,
    subject: title,
    change_summary: 'Initial creation',
  });

  return {
    template: mapTemplateRow(templateData),
    variant: mapVariantRow(variantData),
  };
}
