import { z } from 'zod';
import type { Route } from './+types/api.v1.snapshots.$snapshotId.resend';
import { serializeZodError } from '~/lib/errors';
import { apiConfigCookie } from '~/lib/api-config.server';
import { json } from '~/lib/response';
import { Resend } from 'resend';
import { createSupabaseServerClient } from '~/lib/supabase/server';

export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (request.method !== 'POST') {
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

  // Fetch the snapshot from the database
  const { data: snapshot, error: snapshotError } = await supabase
    .from('mail_snapshots')
    .select('*')
    .eq('id', snapshotId)
    .eq('user_id', user.id)
    .single();

  if (snapshotError || !snapshot) {
    return json(
      { errors: [], message: 'Snapshot not found', status: 404 },
      { status: 404 }
    );
  }

  // Parse the request body for overrides
  const body = await request.json();
  const schema = z.object({
    to: z.string().min(1, 'Please provide a valid email'),
    from: z.string().min(1, 'Please provide a valid email'),
    replyTo: z.string().optional(),
  });

  const { data: bodyData, error: bodyError } = schema.safeParse(body);
  if (bodyError) {
    return serializeZodError(bodyError);
  }

  const cookieHeader = request.headers.get('Cookie');
  const cookie = await apiConfigCookie.parse(cookieHeader);
  const apiKey = cookie?.apiKey || '';

  if (!apiKey) {
    return json(
      {
        message: 'Unauthorized',
        errors: ['Unauthorized'],
      },
      { status: 401 }
    );
  }

  // Use stored HTML directly — no re-rendering
  const resend = new Resend(apiKey);
  const enrichedTo = Array.isArray(bodyData.to)
    ? bodyData.to
    : bodyData.to.split(',').map((email) => email.trim());

  const { error: sendError } = await resend.emails.send({
    to: enrichedTo,
    from: bodyData.from,
    replyTo: bodyData.replyTo || snapshot.reply_to || undefined,
    subject: snapshot.subject,
    html: snapshot.html,
  });

  if (sendError) {
    return json(
      {
        status: 500,
        message: sendError?.message,
        errors: [sendError.message],
      },
      { status: 500 }
    );
  }

  return { status: 'ok' };
}
