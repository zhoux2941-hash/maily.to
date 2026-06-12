-- Publish snapshot: immutable published versions for templates (`mails`).
--
-- NOTE: this repo has no migration runner wired up; apply this SQL manually
-- against the Supabase project (SQL editor or `supabase db` tooling).
--
-- Model:
--   - `mails.content` remains the editable DRAFT.
--   - each publish inserts an immutable row into `mail_versions` (a frozen
--     snapshot of title + preview_text + content).
--   - `mails.published_version_id` points at the current published version
--     (NULL = never published).

create table if not exists public.mail_versions (
  id uuid primary key default gen_random_uuid(),
  mail_id uuid not null references public.mails (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  version integer not null,
  title text not null,
  preview_text text,
  content jsonb not null,
  published_at timestamptz not null default now(),
  unique (mail_id, version)
);

create index if not exists mail_versions_mail_id_idx
  on public.mail_versions (mail_id);

alter table public.mails
  add column if not exists published_version_id uuid
  references public.mail_versions (id) on delete set null;

-- Row level security: a user can read and create their own versions only.
-- There is intentionally NO update or delete policy -- published snapshots are
-- immutable from the client and are removed only via the ON DELETE CASCADE from
-- `mails`.
alter table public.mail_versions enable row level security;

create policy "Users can view their own mail versions"
  on public.mail_versions for select
  using (auth.uid() = user_id);

create policy "Users can insert their own mail versions"
  on public.mail_versions for insert
  with check (auth.uid() = user_id);
