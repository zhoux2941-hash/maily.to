import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.send';
import { serializeZodError } from '~/lib/errors';
import { apiConfigCookie } from '~/lib/api-config.server';
import { json } from '~/lib/response';
import { Maily } from '@maily-to/render';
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
    templateId: z.string().optional(),
    theme: z.record(z.any()).optional(),
    locale: z
      .object({
        lang: z.string().optional(),
        dir: z.string().optional(),
      })
      .optional(),
    payloadProfile: z.record(z.any()).optional(),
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

  // Try to get authenticated user for snapshot storage
  const headers = new Headers();
  const supabase = createSupabaseServerClient(request, headers);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const {
    content,
    previewText,
    from,
    to,
    replyTo,
    subject,
    templateId,
    theme,
    locale,
    payloadProfile,
  } = bodyData;
  const jsonContent = JSON.parse(content);

  // Render HTML and plain text using Maily class
  const maily = new Maily(jsonContent);
  maily.setPreviewText(previewText);
  if (theme) {
    maily.setTheme(theme);
  }
  if (locale) {
    maily.setHtmlProps({
      lang: locale.lang || 'en',
      dir: (locale.dir as 'ltr' | 'rtl') || 'ltr',
    });
  }
  if (payloadProfile) {
    maily.setPayloadValues(payloadProfile);
  }

  const html = await maily.render();
  const text = await maily.render({ plainText: true });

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

  // Create snapshot if user is authenticated (best-effort, don't fail the send)
  if (user) {
    try {
      await supabase.from('mail_snapshots').insert({
        user_id: user.id,
        template_id: templateId || null,
        subject,
        preview_text: previewText || null,
        html,
        text,
        content: jsonContent,
        theme: theme || null,
        locale: locale || { lang: 'en', dir: 'ltr' },
        payload_profile: payloadProfile || null,
        from_email: from,
        reply_to: replyTo || null,
        to_emails: enrichedTo,
      });
    } catch (snapshotError) {
      // Log but don't fail the send
      console.error('Failed to create send snapshot:', snapshotError);
    }
  }

  return { status: 'ok' };
}
