import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.variants._index';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';
import { mapTemplateRow, mapVariantRow } from '~/lib/locale-boundary';

export async function loader(args: Route.LoaderArgs) {
  const { request, params } = args;
  const { templateId } = params;

  const headers = new Headers();
  const supabase = createSupabaseServerClient(request, headers);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return json({ status: 401, message: 'Unauthorized', errors: ['Unauthorized'] }, { status: 401 });
  }

  // Fetch template with all variants
  const { data: template, error: templateError } = await supabase
    .from('templates')
    .select('*')
    .eq('id', templateId)
    .eq('user_id', user.id)
    .single();

  if (templateError || !template) {
    return json({ errors: [], message: 'Template not found', status: 404 }, { status: 404 });
  }

  const { data: variants, error: variantsError } = await supabase
    .from('template_variants')
    .select('*')
    .eq('template_id', templateId)
    .order('locale');

  if (variantsError) {
    return json({ errors: [], message: 'Failed to fetch variants', status: 500 }, { status: 500 });
  }

  return {
    template: mapTemplateRow(template),
    variants: (variants || []).map(mapVariantRow),
  };
}

export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (request.method !== 'POST') {
    return json({ status: 405, message: 'Method Not Allowed', errors: [] }, { status: 405 });
  }

  const { templateId } = params;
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

  const body = await request.json();
  const schema = z.object({
    locale: z.string().trim().min(1),
    subject: z.string().trim().optional(),
    content: z.string().optional(),
  });

  const { data, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  // Check if variant already exists for this locale
  const { data: existing } = await supabase
    .from('template_variants')
    .select('id')
    .eq('template_id', templateId)
    .eq('locale', data.locale)
    .maybeSingle();

  if (existing) {
    return json(
      { errors: [`Variant for locale "${data.locale}" already exists`], message: 'Locale already exists', status: 409 },
      { status: 409 }
    );
  }

  const { data: variant, error: insertError } = await supabase
    .from('template_variants')
    .insert({
      template_id: templateId,
      locale: data.locale,
      subject: data.subject || null,
      content: data.content ? JSON.parse(data.content) : {},
    })
    .select()
    .single();

  if (insertError) {
    return json({ errors: [], message: 'Failed to create variant', status: 500 }, { status: 500 });
  }

  return { variant: mapVariantRow(variant) };
}
