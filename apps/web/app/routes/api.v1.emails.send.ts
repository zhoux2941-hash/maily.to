import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.preview';
import { serializeZodError } from '~/lib/errors';
import { apiConfigCookie } from '~/lib/api-config.server';
import { json } from '~/lib/response';
import { render } from '@maily-to/render';
import { Resend } from 'resend';
import type { JSONContent } from '@tiptap/core';

const ITEM_ALIAS_REGEX = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

/**
 * Walk the JSON content tree and validate all repeat blocks.
 * Returns an array of error messages (empty if valid).
 */
function validateRepeatBlocks(
  node: JSONContent,
  path: string = 'root'
): string[] {
  const errors: string[] = [];

  if (node.type === 'repeat') {
    const attrs = node.attrs || {};
    const { each, itemAlias, fallbackMode, maxCount } = attrs;

    // 1. `each` must be non-empty
    if (!each || !String(each).trim()) {
      errors.push(`Repeat block at "${path}": "each" field is empty.`);
    }

    // 2. `itemAlias` must be a valid identifier if provided
    if (itemAlias && !ITEM_ALIAS_REGEX.test(itemAlias)) {
      errors.push(
        `Repeat block at "${path}": item alias "${itemAlias}" is not a valid identifier.`
      );
    }

    // 3. `maxCount` must be a positive integer if provided
    if (
      maxCount !== null &&
      maxCount !== undefined &&
      (!Number.isInteger(maxCount) || maxCount < 1)
    ) {
      errors.push(
        `Repeat block at "${path}": max count must be a positive integer.`
      );
    }

    // 4. If fallbackMode is 'placeholder', emptyFallback child should exist
    if (fallbackMode === 'placeholder') {
      const hasEmptyFallback =
        node.content?.some((c: JSONContent) => c.type === 'emptyFallback') ??
        false;
      if (!hasEmptyFallback) {
        errors.push(
          `Repeat block at "${path}": fallback mode is "placeholder" but no empty state content is defined.`
        );
      }
    }
  }

  // Recurse into children
  if (node.content) {
    for (let i = 0; i < node.content.length; i++) {
      errors.push(
        ...validateRepeatBlocks(node.content[i], `${path}.content[${i}]`)
      );
    }
  }

  return errors;
}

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

  const { content, previewText, from, to, replyTo, subject } = bodyData;
  const jsonContent = JSON.parse(content);

  // Validate repeat blocks before rendering
  const repeatErrors = validateRepeatBlocks(jsonContent);
  if (repeatErrors.length > 0) {
    return json(
      {
        message: 'Repeat block validation failed',
        errors: repeatErrors,
      },
      { status: 400 }
    );
  }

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
