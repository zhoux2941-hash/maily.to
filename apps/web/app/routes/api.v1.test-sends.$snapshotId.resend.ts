import { z } from 'zod';
import { Resend } from 'resend';
import type { Route } from './+types/api.v1.test-sends.$snapshotId.resend';
import { createSupabaseServerClient } from '~/lib/supabase/server';
import { apiConfigCookie } from '~/lib/api-config.server';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';

export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (request.method !== 'POST') {
    return json(
      { status: 405, message: 'Method Not Allowed', errors: [] },
      { status: 405 }
    );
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

  const paramsSchema = z.object({ snapshotId: z.string() });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }
  const { snapshotId } = paramsData;

  const cookie = await apiConfigCookie.parse(request.headers.get('Cookie'));
  const apiKey = cookie?.apiKey || '';
  const provider = cookie?.provider || 'resend';
  if (!apiKey) {
    return json(
      { status: 401, message: 'Unauthorized', errors: ['Unauthorized'] },
      { status: 401 }
    );
  }

  // Load the frozen snapshot. Independent of the template, so this still works
  // after the template has been edited or deleted (template_id may be null).
  const { data: snapshot } = await supabase
    .from('email_test_snapshots')
    .select('*')
    .eq('id', snapshotId)
    .eq('user_id', user.id)
    .single();

  if (!snapshot) {
    return json(
      { status: 404, message: 'Snapshot not found', errors: [] },
      { status: 404 }
    );
  }

  const resend = new Resend(apiKey);
  const enrichedTo = snapshot.to_email
    .split(',')
    .map((email) => email.trim())
    .filter(Boolean);
  const { error: sendError } = await resend.emails.send({
    to: enrichedTo,
    from: snapshot.from_email,
    replyTo: snapshot.reply_to || undefined,
    subject: snapshot.subject,
    html: snapshot.html,
    text: snapshot.text || undefined,
  });

  // A re-send is itself a send: record it as a new independent snapshot,
  // copying the frozen content.
  const { data: newSnapshot, error: insertError } = await supabase
    .from('email_test_snapshots')
    .insert({
      user_id: user.id,
      template_id: snapshot.template_id,
      template_title: snapshot.template_title,
      subject: snapshot.subject,
      preview_text: snapshot.preview_text,
      html: snapshot.html,
      text: snapshot.text,
      payload: snapshot.payload,
      profile_name: snapshot.profile_name,
      theme: snapshot.theme,
      locale: snapshot.locale,
      from_email: snapshot.from_email,
      to_email: snapshot.to_email,
      reply_to: snapshot.reply_to,
      status: sendError ? 'failed' : 'sent',
      error_message: sendError?.message ?? null,
      provider,
    })
    .select()
    .single();

  if (sendError) {
    return json(
      { status: 500, message: sendError.message, errors: [sendError.message] },
      { status: 500 }
    );
  }

  if (insertError) {
    return json(
      {
        status: 500,
        message: 'Email re-sent but failed to record the snapshot',
        errors: [insertError.message],
      },
      { status: 500 }
    );
  }

  return { status: 'ok', snapshot: newSnapshot };
}
