import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.templates.$templateId.theme';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';

/**
 * POST: Update the shared theme on the template shell.
 * Theme is cross-locale shared — stored on the `templates` table.
 */
export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (request.method !== 'POST') {
    return json({ status: 405, message: 'Method Not Allowed', errors: [] }, { status: 405 });
  }

  const { templateId } = params;
  const headers = new Headers();
  const supabase = createSupabaseServerClient(request, headers);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return json({ status: 401, message: 'Unauthorized', errors: ['Unauthorized'] }, { status: 401 });
  }

  const body = await request.json();
  const schema = z.object({
    theme: z.string().nullable(),
  });

  const { data, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { error: updateError } = await supabase
    .from('templates')
    .update({
      theme: data.theme ? JSON.parse(data.theme) : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', templateId)
    .eq('user_id', user.id);

  if (updateError) {
    return json({ errors: [], message: 'Failed to update theme', status: 500 }, { status: 500 });
  }

  return { status: 'ok' };
}
