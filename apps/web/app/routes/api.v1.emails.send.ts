import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.preview';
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
    source: z.enum(['draft', 'published']).default('draft'),
    templateId: z.string().optional(),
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

  let { content, previewText } = bodyData;
  const { from, to, replyTo, subject } = bodyData;

  // When source is 'published', fetch immutable snapshot from DB
  if (bodyData.source === 'published') {
    if (!bodyData.templateId) {
      return json(
        { errors: [], message: 'templateId is required for published source', status: 400 },
        { status: 400 }
      );
    }

    const headers = new Headers();
    const supabase = createSupabaseServerClient(request, headers);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return json(
        { status: 401, message: 'Unauthorized', errors: ['Unauthorized'] },
        { status: 401 }
      );
    }

    const { data: mail } = await supabase
      .from('mails')
      .select('published_version_id')
      .eq('id', bodyData.templateId)
      .eq('user_id', user.id)
      .single();

    if (!mail?.published_version_id) {
      return json(
        { errors: [], message: 'No published version found', status: 404 },
        { status: 404 }
      );
    }

    const { data: version } = await supabase
      .from('mail_versions')
      .select('content, preview_text')
      .eq('id', mail.published_version_id)
      .eq('user_id', user.id)
      .single();

    if (!version) {
      return json(
        { errors: [], message: 'Published version not found', status: 404 },
        { status: 404 }
      );
    }

    content = JSON.stringify(version.content);
    previewText = version.preview_text ?? previewText;
  }

  const jsonContent = JSON.parse(content);
  const html = await render(jsonContent, {
    preview: previewText,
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
