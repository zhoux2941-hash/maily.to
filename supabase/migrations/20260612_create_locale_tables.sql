-- Multi-locale template variant system
-- Creates 3 new tables: templates, template_variants, template_variant_versions
-- Migrates existing data from `mails` table

-- ============================================================
-- 1. Template shell: ONLY cross-locale shared data
-- ============================================================
CREATE TABLE templates (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,                  -- internal name, not locale-specific
  default_locale  TEXT NOT NULL DEFAULT 'en',
  -- SHARED: Theme (branding consistency across locales)
  theme           JSONB,                          -- RendererThemeOptions | null
  -- SHARED: Payload schema (variables are structural, not language-specific)
  payload_schema  JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_templates_user ON templates(user_id);

-- ============================================================
-- 2. Per-locale content + config
-- ============================================================
CREATE TABLE template_variants (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id         UUID NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
  locale              TEXT NOT NULL,              -- BCP 47: 'en', 'fr', 'ja', 'ar', etc.
  -- LOCALE-PRIVATE: email subject (can differ per locale)
  subject             TEXT,
  -- LOCALE-PRIVATE: TipTap JSON content
  content             JSONB NOT NULL DEFAULT '{}'::jsonb,
  preview_text        TEXT,
  -- LOCALE-PRIVATE: scene datasets (preview/test data in target language)
  scene_datasets      JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- LOCALE-PRIVATE: plain text rendering strategy
  plain_text_strategy JSONB DEFAULT NULL,
  -- LOCALE-PRIVATE: publish snapshot (frozen content for production)
  published_content   JSONB DEFAULT NULL,
  published_at        TIMESTAMPTZ DEFAULT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(template_id, locale)
);

CREATE INDEX idx_variants_template ON template_variants(template_id);

-- ============================================================
-- 3. Per-locale version history (rollback that preserves locale)
-- ============================================================
CREATE TABLE template_variant_versions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id          UUID NOT NULL REFERENCES template_variants(id) ON DELETE CASCADE,
  version             INTEGER NOT NULL,           -- monotonically increasing per variant
  content             JSONB NOT NULL,
  preview_text        TEXT,
  subject             TEXT,
  scene_datasets      JSONB,
  plain_text_strategy JSONB,
  change_summary      TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(variant_id, version)
);

CREATE INDEX idx_versions_variant ON template_variant_versions(variant_id);

-- ============================================================
-- 4. RLS policies
-- ============================================================
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE template_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE template_variant_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "templates_isolation" ON templates
  USING (auth.uid() = user_id);

CREATE POLICY "variants_isolation" ON template_variants
  USING (
    EXISTS (
      SELECT 1 FROM templates
      WHERE templates.id = template_variants.template_id
        AND templates.user_id = auth.uid()
    )
  );

CREATE POLICY "versions_isolation" ON template_variant_versions
  USING (
    EXISTS (
      SELECT 1 FROM template_variants tv
      JOIN templates t ON t.id = tv.template_id
      WHERE tv.id = template_variant_versions.variant_id
        AND t.user_id = auth.uid()
    )
  );

-- ============================================================
-- 5. Migrate existing `mails` data
-- ============================================================
INSERT INTO templates (id, user_id, title, default_locale, theme, payload_schema, created_at, updated_at)
SELECT
  id,
  user_id,
  title,
  'en',
  NULL,
  '{}'::jsonb,
  created_at,
  updated_at
FROM mails;

INSERT INTO template_variants (template_id, locale, subject, content, preview_text, scene_datasets, plain_text_strategy, created_at, updated_at)
SELECT
  id,
  'en',
  title,        -- mails.title doubles as subject
  content,
  preview_text,
  '{}'::jsonb,
  NULL,
  created_at,
  updated_at
FROM mails;

-- ============================================================
-- 6. Auto-increment version trigger for template_variant_versions
-- ============================================================
CREATE OR REPLACE FUNCTION set_next_version()
RETURNS TRIGGER AS $$
BEGIN
  SELECT COALESCE(MAX(version), 0) + 1
  INTO NEW.version
  FROM template_variant_versions
  WHERE variant_id = NEW.variant_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_set_next_version
  BEFORE INSERT ON template_variant_versions
  FOR EACH ROW
  EXECUTE FUNCTION set_next_version();
