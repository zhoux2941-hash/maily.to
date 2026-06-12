import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.test-sends._index';
import { json } from '~/lib/response';

const SUMMARY_COLUMNS =
  'id, subject, status, created_at, template_id, template_title, plain_text_strategy, source, template_fingerprint, resent_from_id, provider_message_id, error_message, to_emails';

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
      { status: 401, headers }
    );
  }

  const url = new URL(request.url);
  const templateId = url.searchParams.get('templateId');

  let query = supabase
    .from('mail_test_sends')
    .select(SUMMARY_COLUMNS)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100);

  if (templateId) {
    query = query.eq('template_id', templateId);
  }

  const { data, error } = await query;
  if (error) {
    return json(
      { status: 500, message: 'Failed to load test sends', errors: [] },
      { status: 500, headers }
    );
  }

  return json({ testSends: data ?? [] }, { headers });
}
