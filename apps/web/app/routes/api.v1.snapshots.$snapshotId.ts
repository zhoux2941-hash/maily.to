import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.snapshots.$snapshotId';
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
      {
        status: 401,
        message: 'Unauthorized',
        errors: ['Unauthorized'],
      },
      { status: 401 }
    );
  }

  const paramsSchema = z.object({
    snapshotId: z.string(),
  });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { snapshotId } = paramsData;

  const { data: snapshot, error } = await supabase
    .from('mail_snapshots')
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

export async function action(args: Route.ActionArgs) {
  const { request, params } = args;

  if (request.method !== 'DELETE') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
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
    snapshotId: z.string(),
  });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { snapshotId } = paramsData;

  const { error } = await supabase
    .from('mail_snapshots')
    .delete()
    .eq('id', snapshotId)
    .eq('user_id', user.id);

  if (error) {
    return json(
      { errors: [], message: 'Failed to delete snapshot', status: 500 },
      { status: 500 }
    );
  }

  return { status: 'ok' };
}
