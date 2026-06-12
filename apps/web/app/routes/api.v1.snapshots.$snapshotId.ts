import { z } from 'zod';
import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.snapshots.$snapshotId';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';

export async function loader(args: Route.LoaderArgs) {
  const { request, params } = args;

  const paramsSchema = z.object({
    snapshotId: z.string().uuid(),
  });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);

  if (paramsError) {
    return serializeZodError(paramsError);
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

  const { snapshotId } = paramsData;

  const { data: snapshot, error } = await supabase
    .from('test_send_snapshots')
    .select('*')
    .eq('id', snapshotId)
    .eq('user_id', user.id)
    .single();

  if (error || !snapshot) {
    return json(
      { errors: [], message: 'Snapshot not found', status: 404 },
      { status: 404 }
    );
  }

  return { snapshot };
}
