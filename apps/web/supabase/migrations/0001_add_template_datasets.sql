-- Scenario datasets for templates.
--
-- Adds two columns to `public.mails`:
--   * datasets             - array of { id, name, payload } saved with the
--                            template, stored as JSONB. Defaults to an empty
--                            array so existing rows keep working unchanged.
--   * selected_dataset_id  - id of the dataset currently selected for preview
--                            and test-send. NULL means "no data (empty payload)".
--
-- These live on the template row so duplicating a template carries the datasets
-- and any future row-level version snapshot captures them automatically.

alter table public.mails
  add column if not exists datasets jsonb not null default '[]'::jsonb;

alter table public.mails
  add column if not exists selected_dataset_id text;
