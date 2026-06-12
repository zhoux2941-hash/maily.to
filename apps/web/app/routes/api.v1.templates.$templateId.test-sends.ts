import { z } from 'zod';
import { Resend } from 'resend';
import { Maily } from '@maily-to/render';
import type { Route } from './+types/api.v1.templates.$templateId.test-sends';
import { createSupabaseServerClient } from '~/lib/supabase/server';
import { apiConfigCookie } from '~/lib/api-config.server';
import { json } from '~/lib/response';
import { serializeZodError } from '~/lib/errors';
import { DEFAULT_EDITOR_THEME_SCHEMA } from './api.v1.emails.preview';
import type { Json } from '~/types/database';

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

  const paramsSchema = z.object({ templateId: z.string() });
  const { data: paramsData, error: paramsError } =
    paramsSchema.safeParse(params);
  if (paramsError) {
    return serializeZodError(paramsError);
  }
  const { templateId } = paramsData;

  const body = await request.json();
  const schema = z.object({
    subject: z.string().trim().min(1, 'Please provide a subject'),
    previewText: z.string().optional(),
    from: z.string().trim().min(1, 'Please provide a valid from email'),
    to: z.string().trim().min(1, 'Please provide a recipient'),
    replyTo: z.string().optional().default(''),
    content: z.string().min(1, 'Please provide a content'),
    theme: DEFAULT_EDITOR_THEME_SCHEMA.optional(),
    payload: z.record(z.any()).optional(),
    profileName: z.string().trim().optional(),
    locale: z.string().trim().optional(),
  });

  const { data, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const cookie = await apiConfigCookie.parse(request.headers.get('Cookie'));
  const apiKey = cookie?.apiKey || '';
  const provider = cookie?.provider || 'resend';
  if (!apiKey) {
    return json(
      { status: 401, message: 'Unauthorized', errors: ['Unauthorized'] },
      { status: 401 }
    );
  }

  // Verify the template belongs to the user (ownership + denormalized title).
  const { data: template } = await supabase
    .from('mails')
    .select('id, title')
    .eq('id', templateId)
    .eq('user_id', user.id)
    .single();

  if (!template) {
    return json(
      { status: 404, message: 'Template not found', errors: [] },
      { status: 404 }
    );
  }

  const {
    subject,
    previewText,
    from,
    to,
    replyTo,
    content,
    theme,
    payload,
    profileName,
    locale,
  } = data;

  // Render the frozen html + text from the exact editor state being sent.
  let html: string;
  let text: string;
  try {
    const jsonContent = JSON.parse(content);
    const maily = new Maily(jsonContent);
    maily.setPreviewText(previewText);
    maily.setTheme(theme ?? {});
    Object.entries(payload ?? {}).forEach(([key, value]) => {
      maily.setPayloadValue(key, value);
    });
    html = await maily.render();
    text = await maily.render({ plainText: true });
  } catch (renderError) {
    return json(
      {
        status: 400,
        message: 'Failed to render email',
        errors: [String(renderError)],
      },
      { status: 400 }
    );
  }

  const resend = new Resend(apiKey);
  const enrichedTo = to
    .split(',')
    .map((email) => email.trim())
    .filter(Boolean);
  const { error: sendError } = await resend.emails.send({
    to: enrichedTo,
    from,
    replyTo: replyTo || undefined,
    subject,
    html,
    text,
  });

  // Record every attempt (success and failure) as an independent snapshot.
  const { data: snapshot, error: insertError } = await supabase
    .from('email_test_snapshots')
    .insert({
      user_id: user.id,
      template_id: template.id,
      template_title: template.title,
      subject,
      preview_text: previewText ?? null,
      html,
      text,
      payload: (payload ?? null) as Json,
      profile_name: profileName ?? null,
      theme: (theme ?? null) as Json,
      locale: locale ?? null,
      from_email: from,
      to_email: to,
      reply_to: replyTo || null,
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
        message: 'Email sent but failed to record the snapshot',
        errors: [insertError.message],
      },
      { status: 500 }
    );
  }

  return { status: 'ok', snapshot };
}
