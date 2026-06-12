import type { Route } from './+types/api.v1.emails.send';
import { serializeZodError } from '~/lib/errors';
import { apiConfigCookie } from '~/lib/api-config.server';
import { json } from '~/lib/response';
import { createSupabaseServerClient } from '~/lib/supabase/server';
import {
  fingerprintContent,
  insertSnapshot,
  normalizeEmails,
  renderSnapshot,
  sendViaResend,
  testSendInputSchema,
} from '~/lib/test-send.server';
import type { JSONContent } from '@maily-to/render';

export async function action(args: Route.ActionArgs) {
  const { request } = args;
  if (request.method !== 'POST') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

  const body = await request.json();
  const { data: bodyData, error } = testSendInputSchema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const cookieHeader = request.headers.get('Cookie');
  const cookie = await apiConfigCookie.parse(cookieHeader);
  const apiKey = cookie?.apiKey || '';

  if (!apiKey) {
    return json(
      { message: 'Unauthorized', errors: ['Unauthorized'] },
      { status: 401 }
    );
  }

  const {
    content,
    previewText,
    from,
    to,
    replyTo,
    subject,
    templateId,
    plainTextStrategy,
    dataset,
  } = bodyData;

  const jsonContent = JSON.parse(content) as JSONContent;

  // Snapshot recording is scoped to a logged-in user. Unauthenticated sends
  // (e.g. the public playground) still send but are not recorded.
  const headers = new Headers();
  const supabase = createSupabaseServerClient(request, headers);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { html, text } = await renderSnapshot({
    content: jsonContent,
    previewText,
    dataset,
    plainTextStrategy,
  });

  const { messageId, error: sendError } = await sendViaResend({
    apiKey,
    from,
    to,
    replyTo,
    subject,
    html,
    text,
  });

  let snapshotId: string | null = null;
  if (user) {
    let templateTitle: string | null = null;
    if (templateId) {
      const { data: template } = await supabase
        .from('mails')
        .select('title')
        .eq('id', templateId)
        .eq('user_id', user.id)
        .single();
      templateTitle = template?.title ?? null;
    }

    const { id } = await insertSnapshot(supabase, {
      user_id: user.id,
      template_id: templateId ?? null,
      template_title: templateTitle,
      subject,
      preview_text: previewText ?? null,
      from_email: from,
      to_emails: normalizeEmails(to),
      reply_to: replyTo ?? null,
      plain_text_strategy: plainTextStrategy,
      template_content: jsonContent,
      template_fingerprint: fingerprintContent(jsonContent),
      dataset: dataset ?? {},
      rendered_html: html,
      rendered_text: text,
      status: sendError ? 'failed' : 'success',
      error_message: sendError,
      provider_message_id: messageId,
      source: 'manual',
    });
    snapshotId = id;
  }

  if (sendError) {
    return json(
      { status: 500, message: sendError, errors: [sendError], snapshotId },
      { status: 500 }
    );
  }

  return { status: 'ok', snapshotId };
}
