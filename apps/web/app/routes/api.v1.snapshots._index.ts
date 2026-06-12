import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.snapshots._index';
import { json } from '~/lib/response';

export async function loader(args: Route.LoaderArgs) {
  const { request } = args;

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

  const url = new URL(request.url);
  const templateId = url.searchParams.get('templateId');

  let query = supabase
    .from('mail_snapshots')
    .select('id, subject, preview_text, to_emails, from_email, template_id, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (templateId) {
    query = query.eq('template_id', templateId);
  }

  const { data: snapshots, error } = await query;

  if (error) {
    return json(
      { errors: [], message: 'Failed to fetch snapshots', status: 500 },
      { status: 500 }
    );
  }

  return { snapshots: snapshots || [] };
}
