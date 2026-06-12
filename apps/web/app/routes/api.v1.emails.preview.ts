import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.preview';
import { render } from '@maily-to/render';
import { serializeZodError } from '~/lib/errors';
import { json } from '~/lib/response';
import { allowedFallbackFonts, allowedFontFormats } from '@maily-to/shared';
import { createSupabaseServerClient } from '~/lib/supabase/server';

export const DEFAULT_EDITOR_THEME_SCHEMA = z.object({
  container: z
    .object({
      backgroundColor: z.string().optional(),
      maxWidth: z.string().optional(),
      minWidth: z.string().optional(),

      paddingTop: z.string().optional(),
      paddingRight: z.string().optional(),
      paddingBottom: z.string().optional(),
      paddingLeft: z.string().optional(),

      borderRadius: z.string().optional(),
      borderWidth: z.string().optional(),
      borderColor: z.string().optional(),
    })
    .optional(),
  body: z
    .object({
      backgroundColor: z.string().optional(),
      paddingTop: z.string().optional(),
      paddingRight: z.string().optional(),
      paddingBottom: z.string().optional(),
      paddingLeft: z.string().optional(),
    })
    .optional(),
  button: z
    .object({
      backgroundColor: z.string().optional(),
      color: z.string().optional(),
      paddingTop: z.string().optional(),
      paddingRight: z.string().optional(),
      paddingBottom: z.string().optional(),
      paddingLeft: z.string().optional(),
    })
    .optional(),
  link: z
    .object({
      color: z.string().optional(),
    })
    .optional(),
  font: z
    .object({
      fontFamily: z.string(),
      fallbackFontFamily: z.enum(allowedFallbackFonts),
      webFont: z.object({
        url: z.string(),
        format: z.enum(allowedFontFormats),
      }),
    })
    .nullable(),
});

export async function action(args: Route.ActionArgs) {
  const { request } = args;
  if (request.method !== 'POST') {
    return { status: 405, message: 'Method Not Allowed', errors: [] };
  }

  const body = await request.json();
  const schema = z.object({
    previewText: z.string().optional(),
    content: z.any(),
    theme: DEFAULT_EDITOR_THEME_SCHEMA.optional(),
    source: z.enum(['draft', 'published']).default('draft'),
    templateId: z.string().optional(),
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  let { content, previewText } = bodyData;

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

  const html = await render(JSON.parse(content), {
    pretty: true,
    preview: previewText,
    theme: bodyData.theme,
  });

  return { html };
}
