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
      { status: 401, message: 'Unauthorized', errors: ['Unauthorized'] },
      { status: 401 }
    );
  }

  const url = new URL(request.url);
  const templateId = url.searchParams.get('templateId');

  if (!templateId) {
    return json(
      {
        status: 400,
        message: 'templateId is required',
        errors: ['templateId is required'],
      },
      { status: 400 }
    );
  }

  const { data: snapshots, error } = await supabase
    .from('test_send_snapshots')
    .select(
      'id, subject, send_to, send_from, send_status, send_error, created_at, template_title'
    )
    .eq('template_id', templateId)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return json(
      { errors: [], message: 'Failed to fetch snapshots', status: 500 },
      { status: 500 }
    );
  }

  return { snapshots };
}
