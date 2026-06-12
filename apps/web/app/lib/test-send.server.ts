import { createHash } from 'node:crypto';
import { z } from 'zod';
import { Resend } from 'resend';
import { render } from '@maily-to/render';
import type { JSONContent, PayloadValue } from '@maily-to/render';
import type { Database } from '~/types/database';
import type { createSupabaseServerClient } from '~/lib/supabase/server';

export type SupabaseServerClient = ReturnType<typeof createSupabaseServerClient>;

export type MailTestSendInsert =
  Database['public']['Tables']['mail_test_sends']['Insert'];
export type MailTestSendRow =
  Database['public']['Tables']['mail_test_sends']['Row'];

export const PLAIN_TEXT_STRATEGIES = ['html_only', 'html_plus_text'] as const;
export type PlainTextStrategy = (typeof PLAIN_TEXT_STRATEGIES)[number];

export const plainTextStrategySchema = z.enum(PLAIN_TEXT_STRATEGIES);

export const datasetSchema = z.object({
  variableValues: z.record(z.string()).optional(),
  payloadValues: z.record(z.any()).optional(),
});
export type Dataset = z.infer<typeof datasetSchema>;

/**
 * Input for a manual test send (POST /api/v1/emails/send).
 */
export const testSendInputSchema = z.object({
  subject: z.string().min(1, 'Please provide a subject'),
  from: z.string().min(1, 'Please provide a valid email'),
  replyTo: z.string().optional(),
  to: z.string().min(1, 'Please provide a valid email'),
  previewText: z.string().optional(),
  content: z.string().min(1, 'Please provide a content'),
  templateId: z.string().optional(),
  plainTextStrategy: plainTextStrategySchema.optional().default('html_only'),
  dataset: datasetSchema.optional(),
});
export type TestSendInput = z.infer<typeof testSendInputSchema>;

/** Normalize a recipient string ("a@b.com, c@d.com") or array into an array. */
export function normalizeEmails(to: string | string[]): string[] {
  if (Array.isArray(to)) {
    return to.map((email) => email.trim()).filter(Boolean);
  }
  return to
    .split(',')
    .map((email) => email.trim())
    .filter(Boolean);
}

/** Stable sha256 fingerprint of the template content JSON. */
export function fingerprintContent(content: JSONContent): string {
  return createHash('sha256').update(JSON.stringify(content)).digest('hex');
}

/**
 * Render the final HTML (and, for `html_plus_text`, the plain-text part) for a
 * given template content + dataset. This is the single source of truth for how
 * a snapshot is produced.
 */
export async function renderSnapshot(options: {
  content: JSONContent;
  previewText?: string;
  dataset?: Dataset;
  plainTextStrategy: PlainTextStrategy;
}): Promise<{ html: string; text: string | null }> {
  const { content, previewText, dataset, plainTextStrategy } = options;

  const baseConfig = {
    preview: previewText,
    variableValues: dataset?.variableValues,
    payloadValues: dataset?.payloadValues as
      | Record<string, PayloadValue>
      | undefined,
  };

  const html = await render(content, baseConfig);
  const text =
    plainTextStrategy === 'html_plus_text'
      ? await render(content, { ...baseConfig, plainText: true })
      : null;

  return { html, text };
}

/**
 * Send an already-rendered email via Resend. Returns the provider message id on
 * success or an error message on failure (never throws on a provider error).
 */
export async function sendViaResend(options: {
  apiKey: string;
  from: string;
  to: string | string[];
  replyTo?: string;
  subject: string;
  html: string;
  text?: string | null;
}): Promise<{ messageId: string | null; error: string | null }> {
  const { apiKey, from, to, replyTo, subject, html, text } = options;
  const resend = new Resend(apiKey);

  const { data, error } = await resend.emails.send({
    from,
    to: normalizeEmails(to),
    replyTo,
    subject,
    html,
    ...(text ? { text } : {}),
  });

  if (error) {
    return { messageId: null, error: error.message };
  }
  return { messageId: data?.id ?? null, error: null };
}

/**
 * Persist a test send snapshot row and return its id.
 */
export async function insertSnapshot(
  supabase: SupabaseServerClient,
  row: MailTestSendInsert
): Promise<{ id: string | null; error: string | null }> {
  const { data, error } = await supabase
    .from('mail_test_sends')
    .insert(row)
    .select('id')
    .single();

  if (error) {
    return { id: null, error: error.message };
  }
  return { id: data?.id ?? null, error: null };
}
