import { queryOptions } from '@tanstack/react-query';
import { httpGet, httpPost, httpDelete } from '~/lib/http';
import type {
  TemplateWithVariants,
  TemplateVariant,
  TemplateVariantVersion,
} from '~/lib/locale-boundary';

/**
 * TanStack Query options for fetching a template with all its variants.
 */
export function templateWithVariantsQueryOptions(templateId: string) {
  return queryOptions({
    queryKey: ['template-with-variants', templateId],
    queryFn: () =>
      httpGet<TemplateWithVariants>(
        `/api/v1/templates/${templateId}/variants`
      ),
  });
}

/**
 * TanStack Query options for fetching version history of a variant.
 */
export function variantVersionsQueryOptions(
  templateId: string,
  variantId: string
) {
  return queryOptions({
    queryKey: ['variant-versions', templateId, variantId],
    queryFn: () =>
      httpGet<{ versions: TemplateVariantVersion[] }>(
        `/api/v1/templates/${templateId}/variants/${variantId}/versions`
      ),
  });
}

// ---------------------------------------------------------------------------
// Mutation helpers (used with useMutation)
// ---------------------------------------------------------------------------

export async function addVariant(
  templateId: string,
  data: { locale: string; subject?: string; content?: string }
): Promise<{ variant: TemplateVariant }> {
  return httpPost<{ variant: TemplateVariant }>(
    `/api/v1/templates/${templateId}/variants`,
    data
  );
}

export async function updateVariant(
  templateId: string,
  variantId: string,
  data: {
    subject?: string;
    content?: string;
    previewText?: string;
    sceneDatasets?: string;
    plainTextStrategy?: string;
  }
): Promise<{ status: string }> {
  return httpPost<{ status: string }>(
    `/api/v1/templates/${templateId}/variants/${variantId}`,
    data
  );
}

export async function deleteVariant(
  templateId: string,
  variantId: string
): Promise<{ status: string }> {
  return httpDelete<{ status: string }>(
    `/api/v1/templates/${templateId}/variants/${variantId}`
  );
}

export async function publishVariant(
  templateId: string,
  variantId: string
): Promise<{ status: string }> {
  return httpPost<{ status: string }>(
    `/api/v1/templates/${templateId}/variants/${variantId}/publish`,
    {}
  );
}

export async function rollbackVariant(
  templateId: string,
  variantId: string,
  version: number
): Promise<{ status: string }> {
  return httpPost<{ status: string }>(
    `/api/v1/templates/${templateId}/variants/${variantId}/rollback`,
    { version }
  );
}

export async function updateSharedTheme(
  templateId: string,
  theme: string
): Promise<{ status: string }> {
  return httpPost<{ status: string }>(
    `/api/v1/templates/${templateId}/theme`,
    { theme }
  );
}

export async function updateSharedPayloadSchema(
  templateId: string,
  payloadSchema: string
): Promise<{ status: string }> {
  return httpPost<{ status: string }>(
    `/api/v1/templates/${templateId}/payload-schema`,
    { payloadSchema }
  );
}
