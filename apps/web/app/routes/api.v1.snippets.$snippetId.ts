import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.snippets.$snippetId';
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
      { status: 401 }
    );
  }

  const paramsSchema = z.object({ snippetId: z.string() });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { data: snippet, error } = await supabase
    .from('snippets')
    .select('*')
    .eq('id', paramsData.snippetId)
    .eq('user_id', user.id)
    .single();

  if (error || !snippet) {
    return json(
      { errors: [], message: 'Snippet not found', status: 404 },
      { status: 404 }
    );
  }

  return { snippet };
}

export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (!['DELETE'].includes(request.method)) {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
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

  const paramsSchema = z.object({ snippetId: z.string() });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const { error } = await supabase
    .from('snippets')
    .delete()
    .eq('id', paramsData.snippetId)
    .eq('user_id', user.id);

  if (error) {
    return json(
      { errors: [], message: 'Failed to delete snippet', status: 500 },
      { status: 500 }
    );
  }

  return { status: 'ok' };
}
