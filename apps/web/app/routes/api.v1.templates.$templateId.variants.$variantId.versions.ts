import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.variants.$variantId.versions';
import { json } from '~/lib/response';
import { mapVersionRow } from '~/lib/locale-boundary';

/**
 * GET: Fetch version history for a specific variant.
 * Returns versions in descending order (newest first).
 */
export async function loader(args: Route.LoaderArgs) {
  const { request, params } = args;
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

  // Verify variant belongs to template
  const { data: variant } = await supabase
    .from('template_variants')
    .select('id')
    .eq('id', variantId)
    .eq('template_id', templateId)
    .single();

  if (!variant) {
    return json({ errors: [], message: 'Variant not found', status: 404 }, { status: 404 });
  }

  const { data: versions, error: versionsError } = await supabase
    .from('template_variant_versions')
    .select('*')
    .eq('variant_id', variantId)
    .order('version', { ascending: false });

  if (versionsError) {
    return json({ errors: [], message: 'Failed to fetch versions', status: 500 }, { status: 500 });
  }

  return {
    versions: (versions || []).map(mapVersionRow),
  };
}
