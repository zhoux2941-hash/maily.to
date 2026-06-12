import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.variants.$variantId.publish';
import { json } from '~/lib/response';

/**
 * POST: Publish the current variant content as a frozen snapshot.
 * Copies content -> published_content and sets published_at.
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

  // Fetch current variant
  const { data: variant } = await supabase
    .from('template_variants')
    .select('*')
    .eq('id', variantId)
    .eq('template_id', templateId)
    .single();

  if (!variant) {
    return json({ errors: [], message: 'Variant not found', status: 404 }, { status: 404 });
  }

  // Snapshot: copy content -> published_content
  const now = new Date().toISOString();
  const { error: publishError } = await supabase
    .from('template_variants')
    .update({
      published_content: variant.content,
      published_at: now,
      updated_at: now,
    })
    .eq('id', variantId);

  if (publishError) {
    return json({ errors: [], message: 'Failed to publish variant', status: 500 }, { status: 500 });
  }

  return { status: 'ok', publishedAt: now };
}
