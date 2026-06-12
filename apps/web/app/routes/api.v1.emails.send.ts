import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.preview';
import { serializeZodError } from '~/lib/errors';
import { apiConfigCookie } from '~/lib/api-config.server';
import { json } from '~/lib/response';
import { render, Maily } from '@maily-to/render';
import { Resend } from 'resend';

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
    // Optional variable payload keyed by the document's variable names. When
    // present it is validated against the derived schema before sending.
    payload: z.record(z.any()).optional(),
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

  const { content, previewText, from, to, replyTo, subject, payload } =
    bodyData;
  const jsonContent = JSON.parse(content);

  let html: string;
  if (payload) {
    // Validate the payload against the document's derived variable schema, so
    // missing required values are reported instead of silently rendering blanks.
    const maily = new Maily(jsonContent);
    if (previewText) {
      maily.setPreviewText(previewText);
    }

    const { variables } = maily.getVariableSchema();
    const missing = variables
      .filter((variable) => variable.required && !(variable.name in payload))
      .map((variable) => variable.name);
    if (missing.length > 0) {
      return json(
        {
          status: 400,
          message: `Missing required variables: ${missing.join(', ')}`,
          errors: missing.map((name) => `Missing required variable: ${name}`),
        },
        { status: 400 }
      );
    }

    for (const variable of variables) {
      const value = payload[variable.name];
      if (value === undefined) {
        continue;
      }
      if (variable.kind === 'string') {
        maily.setVariableValue(variable.name, String(value));
      } else {
        maily.setPayloadValue(variable.name, value);
      }
    }

    html = await maily.render();
  } else {
    html = await render(jsonContent, {
      preview: previewText,
    });
  }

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
