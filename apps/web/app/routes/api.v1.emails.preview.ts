import { z } from 'zod';
import type { Route } from './+types/api.v1.emails.preview';
import { Maily } from '@maily-to/render';
import { serializeZodError } from '~/lib/errors';
import { allowedFallbackFonts, allowedFontFormats } from '@maily-to/shared';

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

const datasetSchema = z.object({
  variableValues: z.record(z.string()).optional(),
  payloadValues: z.record(z.any()).optional(),
  linkValues: z.record(z.string()).optional(),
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
    dataset: datasetSchema.nullable().optional(),
    plainText: z.boolean().optional(),
  });

  const { data: bodyData, error } = schema.safeParse(body);
  if (error) {
    return serializeZodError(error);
  }

  const { content, previewText, dataset, plainText } = bodyData;

  const maily = new Maily(JSON.parse(content));
  maily.setPreviewText(previewText);
  if (bodyData.theme) {
    maily.setTheme(bodyData.theme);
  }

  if (dataset) {
    if (dataset.variableValues) {
      maily.setVariableValues(dataset.variableValues);
    }
    if (dataset.payloadValues) {
      maily.setPayloadValues(dataset.payloadValues);
    }
    if (dataset.linkValues) {
      maily.setLinkValues(dataset.linkValues);
    }
  }

  const html = await maily.render({
    pretty: true,
    plainText: plainText ?? false,
  });

  return { html };
}
