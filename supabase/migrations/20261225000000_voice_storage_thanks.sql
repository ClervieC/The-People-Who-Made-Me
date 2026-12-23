-- A nudge for paper letters, early enough for the post.
alter table public.reminders drop constraint reminders_audience_check;
alter table public.reminders add constraint reminders_audience_check check (audience in ('everyone', 'unfinished', 'letters'));
insert into public.reminders values ('2027-10-25', 'letters') on conflict do nothing;

-- One encrypted voice message per person, stored next to their photographs.
create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  uploaded_at timestamptz
);
create index recordings_participant_idx on public.recordings (participant_id);
create trigger recordings_deadline before insert or update or delete on public.recordings
  for each row execute function public.guard_deadline();

-- Which "storage is filling up" emails have gone out.
create table public.storage_alerts (
  percent integer primary key,
  sent_at timestamptz not null default now()
);

-- Who has received the thank-you, so nobody gets it twice.
create table public.thanks_deliveries (
  participant_id uuid primary key references public.participants (id) on delete cascade,
  sent_at timestamptz not null default now()
);

alter table public.recordings enable row level security;
alter table public.storage_alerts enable row level security;
alter table public.thanks_deliveries enable row level security;
revoke all on public.recordings, public.storage_alerts, public.thanks_deliveries from anon, authenticated;
