-- Test send snapshots
--
-- Every authenticated test send freezes a self-contained snapshot of what was sent
-- (subject, preview text, rendered html/text, payload values, theme, locale, recipients).
-- Snapshots are owned by a user and optionally linked to a template. The template link is
-- nullable with ON DELETE SET NULL so a snapshot stays readable and re-sendable after its
-- template is deleted; `template_title` is denormalized so the record stays labeled.

create table public.email_test_snapshots (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null references auth.users (id) on delete cascade,
  template_id uuid references public.mails (id) on delete set null,
  template_title text,

  subject text not null,
  preview_text text,
  html text not null,
  text text,

  -- frozen variable/payload values used for this send ("payload profile") + optional label
  payload jsonb,
  profile_name text,

  -- frozen editor theme (EditorThemeOptions). metadata-only locale (does not drive rendering yet)
  theme jsonb,
  locale text,

  from_email text not null,
  to_email text not null,
  reply_to text,

  status text not null default 'sent',
  error_message text,
  provider text default 'resend',

  created_at timestamptz default now()
);

create index email_test_snapshots_user_created_idx
  on public.email_test_snapshots (user_id, created_at desc);

create index email_test_snapshots_template_idx
  on public.email_test_snapshots (template_id);

-- Row level security: a user may only access their own snapshots.
alter table public.email_test_snapshots enable row level security;

create policy "Users can read their own test send snapshots"
  on public.email_test_snapshots
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own test send snapshots"
  on public.email_test_snapshots
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own test send snapshots"
  on public.email_test_snapshots
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own test send snapshots"
  on public.email_test_snapshots
  for delete
  using (auth.uid() = user_id);
