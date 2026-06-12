-- Test send snapshots: a self-contained record of every test email send.
-- Each row captures the inputs (subject, recipients, dataset, plain-text
-- strategy), the exact template content used at send time, and the final
-- rendered HTML/text. Rows are independent of the live `mails` template so
-- history can be replayed and compared even after the template is edited or
-- deleted.

create table if not exists public.mail_test_sends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Soft reference to the source template. Kept as SET NULL (not cascade) so a
  -- deleted template does not delete its send history.
  template_id uuid references public.mails (id) on delete set null,
  -- Snapshot of the template title at send time (survives template deletion).
  template_title text,

  subject text not null,
  preview_text text,

  from_email text not null,
  to_emails text[] not null,
  reply_to text,

  -- 'html_only' | 'html_plus_text'
  plain_text_strategy text not null default 'html_only'
    check (plain_text_strategy in ('html_only', 'html_plus_text')),

  -- Full editor JSON at send time -- this is the captured "version".
  template_content jsonb not null,
  -- sha256 of template_content, used to detect drift / compare snapshots.
  template_fingerprint text not null,

  -- { variableValues: {...}, payloadValues: {...} }
  dataset jsonb not null default '{}'::jsonb,

  -- Final rendered output snapshots.
  rendered_html text not null,
  rendered_text text,

  -- 'success' | 'failed'
  status text not null check (status in ('success', 'failed')),
  error_message text,

  provider text not null default 'resend',
  provider_message_id text,

  -- How this send was initiated.
  -- 'manual' | 'resend_snapshot' | 'resend_current'
  source text not null default 'manual'
    check (source in ('manual', 'resend_snapshot', 'resend_current')),

  -- Lineage: which snapshot this resend originated from.
  resent_from_id uuid references public.mail_test_sends (id) on delete set null,

  created_at timestamptz not null default now()
);

create index if not exists mail_test_sends_user_id_created_at_idx
  on public.mail_test_sends (user_id, created_at desc);
create index if not exists mail_test_sends_template_id_idx
  on public.mail_test_sends (template_id);

alter table public.mail_test_sends enable row level security;

create policy "Users can view their own test sends"
  on public.mail_test_sends for select
  using (auth.uid() = user_id);

create policy "Users can insert their own test sends"
  on public.mail_test_sends for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own test sends"
  on public.mail_test_sends for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own test sends"
  on public.mail_test_sends for delete
  using (auth.uid() = user_id);
