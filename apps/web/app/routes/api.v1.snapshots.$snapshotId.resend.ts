import { z } from 'zod';
import type { Route } from './+types/api.v1.snapshots.$snapshotId.resend';
import { serializeZodError } from '~/lib/errors';
import { apiConfigCookie } from '~/lib/api-config.server';
import { json } from '~/lib/response';
import { render } from '@maily-to/render';
import { Resend } from 'resend';
import { createSupabaseServerClient } from '~/lib/supabase/server';

export async function action(args: Route.ActionArgs) {
  const { request, params } = args;
  if (request.method !== 'POST') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

  // validate params
  const paramsSchema = z.object({
    snapshotId: z.string().uuid(),
  });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);

  if (paramsError) {
    return serializeZodError(paramsError);
  }

  // validate body
  const bodySchema = z.object({
    mode: z.enum(['snapshot', 'current']),
    to: z.string().min(1, 'Please provide a valid email'),
    from: z.string().min(1, 'Please provide a valid email'),
    replyTo: z.string().optional(),
  });

  const body = await request.json();
  const { data: bodyData, error: bodyError } = bodySchema.safeParse(body);

  if (bodyError) {
    return serializeZodError(bodyError);
  }

  // check API key
  const cookieHeader = request.headers.get('Cookie');
  const cookie = await apiConfigCookie.parse(cookieHeader);
  const apiKey = cookie?.apiKey || '';

  if (!apiKey) {
    return json(
      { message: 'Unauthorized', errors: ['Unauthorized'] },
      { status: 401 }
    );
  }

  // authenticate user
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
  const { mode, to, from, replyTo } = bodyData;

  // fetch original snapshot
  const { data: snapshot, error: snapshotError } = await supabase
    .from('test_send_snapshots')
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

  let html: string;
  let plainText: string;
  let templateContent: any;
  let subject = snapshot.subject;

  if (mode === 'snapshot') {
    // use stored rendered output directly
    html = snapshot.rendered_html as string;
    plainText = snapshot.rendered_plain_text as string;
    templateContent = snapshot.template_content;
  } else {
    // mode === 'current': re-render from current template
    const { data: currentTemplate } = await supabase
      .from('mails')
      .select('*')
      .eq('id', snapshot.template_id)
      .eq('user_id', user.id)
      .single();

    if (!currentTemplate) {
      return json(
        {
          errors: [],
          message:
            'Template not found (may have been deleted). Use "Resend from Snapshot" instead.',
          status: 404,
        },
        { status: 404 }
      );
    }

    templateContent =
      typeof currentTemplate.content === 'string'
        ? JSON.parse(currentTemplate.content)
        : currentTemplate.content;
    subject = currentTemplate.title;

    html = await render(templateContent, {
      preview: currentTemplate.preview_text || undefined,
    });
    plainText = await render(templateContent, {
      preview: currentTemplate.preview_text || undefined,
      plainText: true,
    });
  }

  // send via Resend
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

  // record this resend as a new snapshot
  await supabase.from('test_send_snapshots').insert({
    user_id: user.id,
    template_id: snapshot.template_id,
    template_content: templateContent,
    template_title: subject,
    template_preview_text: snapshot.template_preview_text,
    payload_values: snapshot.payload_values || {},
    subject,
    plain_text_strategy: 'auto',
    rendered_html: html,
    rendered_plain_text: plainText,
    send_to: enrichedTo,
    send_from: from,
    send_reply_to: replyTo || null,
    send_status: sendError ? 'failed' : 'sent',
    send_error: sendError?.message || null,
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
