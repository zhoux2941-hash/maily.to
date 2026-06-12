import { createSupabaseServerClient } from '~/lib/supabase/server';
import type { Route } from './+types/api.v1.test-sends.$id.resend';
import { z } from 'zod';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';
import { apiConfigCookie } from '~/lib/api-config.server';
import {
  fingerprintContent,
  insertSnapshot,
  renderSnapshot,
  sendViaResend,
  type Dataset,
  type PlainTextStrategy,
} from '~/lib/test-send.server';
import type { JSONContent } from '@maily-to/render';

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
      { status: 401, message: 'Unauthorized', errors: ['Unauthorized'] },
      { status: 401, headers }
    );
  }

  const cookieHeader = request.headers.get('Cookie');
  const cookie = await apiConfigCookie.parse(cookieHeader);
  const apiKey = cookie?.apiKey || '';
  if (!apiKey) {
    return json(
      { status: 401, message: 'Missing API key', errors: ['Missing API key'] },
      { status: 401, headers }
    );
  }

  const paramsSchema = z.object({ id: z.string() });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }

  const body = await request.json();
  const bodySchema = z.object({ mode: z.enum(['snapshot', 'current']) });
  const { data: bodyData, error: bodyError } = bodySchema.safeParse(body);
  if (bodyError) {
    return serializeZodError(bodyError);
  }

  // Load the original snapshot (user-scoped).
  const { data: original, error: loadError } = await supabase
    .from('mail_test_sends')
    .select('*')
    .eq('id', paramsData.id)
    .eq('user_id', user.id)
    .single();

  if (loadError || !original) {
    return json(
      { status: 404, message: 'Test send not found', errors: [] },
      { status: 404, headers }
    );
  }

  if (bodyData.mode === 'snapshot') {
    // Byte-for-byte replay: re-send the stored HTML/text WITHOUT re-rendering.
    const { messageId, error: sendError } = await sendViaResend({
      apiKey,
      from: original.from_email,
      to: original.to_emails,
      replyTo: original.reply_to ?? undefined,
      subject: original.subject,
      html: original.rendered_html,
      text: original.rendered_text,
    });

    const { id: newId } = await insertSnapshot(supabase, {
      user_id: user.id,
      template_id: original.template_id,
      template_title: original.template_title,
      subject: original.subject,
      preview_text: original.preview_text,
      from_email: original.from_email,
      to_emails: original.to_emails,
      reply_to: original.reply_to,
      plain_text_strategy: original.plain_text_strategy,
      template_content: original.template_content,
      template_fingerprint: original.template_fingerprint,
      dataset: original.dataset,
      rendered_html: original.rendered_html,
      rendered_text: original.rendered_text,
      status: sendError ? 'failed' : 'success',
      error_message: sendError,
      provider_message_id: messageId,
      source: 'resend_snapshot',
      resent_from_id: original.id,
    });

    if (sendError) {
      return json(
        { status: 500, message: sendError, errors: [sendError], snapshotId: newId },
        { status: 500, headers }
      );
    }
    return json({ status: 'ok', snapshotId: newId }, { headers });
  }

  // mode === 'current': render fresh from the CURRENT template content, reusing
  // the snapshot's dataset / subject / strategy / recipients.
  if (!original.template_id) {
    return json(
      {
        status: 409,
        message:
          'This snapshot is not linked to a template, so it can only be resent as a snapshot.',
        errors: ['No linked template'],
      },
      { status: 409, headers }
    );
  }

  const { data: template } = await supabase
    .from('mails')
    .select('title, content, preview_text')
    .eq('id', original.template_id)
    .eq('user_id', user.id)
    .single();

  if (!template) {
    return json(
      {
        status: 409,
        message:
          'The template no longer exists; only snapshot resend is available.',
        errors: ['Template not found'],
      },
      { status: 409, headers }
    );
  }

  const currentContent = template.content as JSONContent;
  const { html, text } = await renderSnapshot({
    content: currentContent,
    previewText: original.preview_text ?? undefined,
    dataset: original.dataset as Dataset,
    plainTextStrategy: original.plain_text_strategy as PlainTextStrategy,
  });

  const { messageId, error: sendError } = await sendViaResend({
    apiKey,
    from: original.from_email,
    to: original.to_emails,
    replyTo: original.reply_to ?? undefined,
    subject: original.subject,
    html,
    text,
  });

  const { id: newId } = await insertSnapshot(supabase, {
    user_id: user.id,
    template_id: original.template_id,
    template_title: template.title,
    subject: original.subject,
    preview_text: original.preview_text,
    from_email: original.from_email,
    to_emails: original.to_emails,
    reply_to: original.reply_to,
    plain_text_strategy: original.plain_text_strategy,
    template_content: currentContent,
    template_fingerprint: fingerprintContent(currentContent),
    dataset: original.dataset,
    rendered_html: html,
    rendered_text: text,
    status: sendError ? 'failed' : 'success',
    error_message: sendError,
    provider_message_id: messageId,
    source: 'resend_current',
    resent_from_id: original.id,
  });

  if (sendError) {
    return json(
      { status: 500, message: sendError, errors: [sendError], snapshotId: newId },
      { status: 500, headers }
    );
  }
  return json({ status: 'ok', snapshotId: newId }, { headers });
}
