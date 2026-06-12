import type { Json } from '~/types/database';
import type { RendererThemeOptions } from '@maily-to/shared';

// ---------------------------------------------------------------------------
// Template shell: fields shared across ALL locales
// ---------------------------------------------------------------------------
export interface TemplateShared {
  id: string;
  userId: string;
  title: string;
  defaultLocale: string;
  theme: RendererThemeOptions | null;
  payloadSchema: PayloadSchemaDefinition;
  createdAt: string | null;
  updatedAt: string | null;
}

// ---------------------------------------------------------------------------
// Template variant: locale-private content and configuration
// ---------------------------------------------------------------------------
export interface TemplateVariant {
  id: string;
  templateId: string;
  locale: string;
  subject: string | null;
  content: Json;
  previewText: string | null;
  sceneDatasets: Record<string, SceneDataset>;
  plainTextStrategy: PlainTextStrategy | null;
  publishedContent: Json | null;
  publishedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

// ---------------------------------------------------------------------------
// Composite: template with all its variants (returned by loaders/API)
// ---------------------------------------------------------------------------
export interface TemplateWithVariants {
  template: TemplateShared;
  variants: TemplateVariant[];
}

// ---------------------------------------------------------------------------
// Version history entry
// ---------------------------------------------------------------------------
export interface TemplateVariantVersion {
  id: string;
  variantId: string;
  version: number;
  content: Json;
  previewText: string | null;
  subject: string | null;
  sceneDatasets: Record<string, SceneDataset> | null;
  plainTextStrategy: PlainTextStrategy | null;
  changeSummary: string | null;
  createdAt: string | null;
}

// ---------------------------------------------------------------------------
// Payload schema: shared definition of variable names, types, defaults
// ---------------------------------------------------------------------------
export interface PayloadSchemaDefinition {
  properties: Record<
    string,
    {
      type: 'string' | 'number' | 'boolean' | 'array' | 'object';
      description?: string;
      default?: unknown;
    }
  >;
}

// ---------------------------------------------------------------------------
// Scene dataset: per-locale preview/test data in the target language
// ---------------------------------------------------------------------------
export interface SceneDataset {
  label: string;
  payload: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Plain text strategy: per-locale rendering hints for plain text output
// ---------------------------------------------------------------------------
export interface PlainTextStrategy {
  /** Line break character. Default: '\n' */
  lineBreak?: string;
  /** Section separator. Default: '---' */
  separator?: string;
  /** Enable CJK formatting (no spaces between words). Default: false */
  cjkFormatting?: boolean;
  /** List bullet character. Default: '-' */
  listBullet?: string;
  /** Max line width (0 = no wrap). Default: 0 */
  maxWidth?: number;
}

// ---------------------------------------------------------------------------
// Helper: get the active variant from a TemplateWithVariants
// ---------------------------------------------------------------------------
export function getActiveVariant(
  twv: TemplateWithVariants,
  locale: string
): TemplateVariant | undefined {
  return twv.variants.find((v) => v.locale === locale);
}

// ---------------------------------------------------------------------------
// Helper: list all available locales
// ---------------------------------------------------------------------------
export function getAvailableLocales(twv: TemplateWithVariants): string[] {
  return twv.variants.map((v) => v.locale);
}

// ---------------------------------------------------------------------------
// DB row mappers: convert snake_case DB rows to camelCase domain types
// ---------------------------------------------------------------------------
export function mapTemplateRow(
  row: Database['public']['Tables']['templates']['Row']
): TemplateShared {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    defaultLocale: row.default_locale,
    theme: row.theme as RendererThemeOptions | null,
    payloadSchema: (row.payload_schema as unknown as PayloadSchemaDefinition) || {
      properties: {},
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapVariantRow(
  row: Database['public']['Tables']['template_variants']['Row']
): TemplateVariant {
  return {
    id: row.id,
    templateId: row.template_id,
    locale: row.locale,
    subject: row.subject,
    content: row.content,
    previewText: row.preview_text,
    sceneDatasets: (row.scene_datasets as unknown as Record<string, SceneDataset>) || {},
    plainTextStrategy: row.plain_text_strategy as PlainTextStrategy | null,
    publishedContent: row.published_content,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapVersionRow(
  row: Database['public']['Tables']['template_variant_versions']['Row']
): TemplateVariantVersion {
  return {
    id: row.id,
    variantId: row.variant_id,
    version: row.version,
    content: row.content,
    previewText: row.preview_text,
    subject: row.subject,
    sceneDatasets: row.scene_datasets as unknown as Record<string, SceneDataset> | null,
    plainTextStrategy: row.plain_text_strategy as PlainTextStrategy | null,
    changeSummary: row.change_summary,
    createdAt: row.created_at,
  };
}

// Re-export Database for convenience
import type { Database } from '~/types/database';
export type { Database };
