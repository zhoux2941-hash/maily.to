import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.test-sends.$id';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';

export async function loader(args: Route.LoaderArgs) {
  const { request, params } = args;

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

  const paramsSchema = z.object({ id: z.string() });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { data, error } = await supabase
    .from('mail_test_sends')
    .select('*')
    .eq('id', paramsData.id)
    .eq('user_id', user.id)
    .single();

  if (error || !data) {
    return json(
      { status: 404, message: 'Test send not found', errors: [] },
      { status: 404, headers }
    );
  }

  return json({ testSend: data }, { headers });
}
