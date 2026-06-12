import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.snippets._index';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';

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

  const { data, error } = await supabase
    .from('snippets')
    .select('id, name, content, schema, version, created_at, updated_at')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false });

  if (error) {
    return json(
      { errors: [], message: 'Failed to load snippets', status: 500 },
      { status: 500 }
    );
  }

  return { snippets: data ?? [] };
}

export async function action(args: Route.ActionArgs) {
  const { request } = args;
  if (!['POST'].includes(request.method)) {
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

  const body = await request.json();
  const schema = z.object({
    name: z.string().trim().min(1),
    // The section fragment, stored verbatim as jsonb.
    content: z.record(z.any()),
    // The derived variable schema. Optional: legacy snippets are saved without
    // one and the schema is re-derived at insert time.
    schema: z.object({ variables: z.array(z.any()) }).optional(),
    version: z.number().int().positive().optional(),
  });

  const { data, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { name, content, schema: variableSchema, version } = data;
  const { error: insertError, data: insertData } = await supabase
    .from('snippets')
    .insert({
      name,
      content,
      schema: variableSchema ?? null,
      version: version ?? 1,
      user_id: user.id,
    })
    .select()
    .single();
  if (insertError) {
    return json(
      { errors: [], message: 'Failed to insert snippet', status: 500 },
      { status: 500 }
    );
  }

  return { snippet: insertData };
}
