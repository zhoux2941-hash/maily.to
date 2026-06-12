import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.send';
import { serializeZodError } from '~/lib/errors';
import { apiConfigCookie } from '~/lib/api-config.server';
import { json } from '~/lib/response';
import { render } from '@maily-to/render';
import { Resend } from 'resend';
import { createSupabaseServerClient } from '~/lib/supabase/server';

export async function action(args: Route.ActionArgs) {
  const { request } = args;
  if (request.method !== 'POST') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

  const body = await request.json();
  const schema = z.object({
    previewText: z.string().optional(),
    subject: z.string().min(1, 'Please provide a subject'),
    from: z.string().min(1, 'Please provide a valid email'),
    replyTo: z.string(),
    to: z.string().min(1, 'Please provide a valid email'),
    content: z.string().min(1, 'Please provide a content'),
    templateId: z.string().uuid().optional(),
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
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

  const {
    content,
    previewText,
    from,
    to,
    replyTo,
    subject,
    templateId,
  } = bodyData;
  const jsonContent = JSON.parse(content);

  // authenticate user when recording a snapshot (saved template)
  let supabase: ReturnType<typeof createSupabaseServerClient> | null = null;
  let userId: string | null = null;

  if (templateId) {
    const headers = new Headers();
    supabase = createSupabaseServerClient(request, headers);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return json(
        { status: 401, message: 'Unauthorized', errors: ['Unauthorized'] },
        { status: 401 }
      );
    }
    userId = user.id;
  }

  // render HTML and plain text
  const html = await render(jsonContent, { preview: previewText });
  const plainText = await render(jsonContent, {
    preview: previewText,
    plainText: true,
  });

  const resend = new Resend(apiKey);
  const enrichedTo = Array.isArray(to)
    ? to
    : to.split(',').map((email) => email.trim());

  const { error: sendError } = await resend.emails.send({
    to: enrichedTo,
    from,
    replyTo,
    subject,
    html,
  });

  // record snapshot for saved templates (even on send failure)
  let snapshotId: string | null = null;

  if (supabase && userId && templateId) {
    const insertData = {
      user_id: userId,
      template_id: templateId,
      template_content: jsonContent,
      template_title: subject,
      template_preview_text: previewText || null,
      payload_values: {},
      subject,
      plain_text_strategy: 'auto',
      rendered_html: html,
      rendered_plain_text: plainText,
      send_to: enrichedTo,
      send_from: from,
      send_reply_to: replyTo || null,
      send_status: sendError ? 'failed' : 'sent',
      send_error: sendError?.message || null,
    };

    const { data: snapshotRow } = await supabase
      .from('test_send_snapshots')
      .insert(insertData)
      .select('id')
      .single();

    snapshotId = snapshotRow?.id || null;
  }

  if (sendError) {
    return json(
      {
        status: 500,
        message: sendError?.message,
        errors: [sendError.message],
        snapshotId,
      },
      { status: 500 }
    );
  }

  return { status: 'ok', snapshotId };
}
