-- Which envelopes the owner has opened after the reveal, so she can stop and carry on later, on any device.
create table public.openings (
  participant_id uuid primary key references public.participants (id) on delete cascade,
  opened_at timestamptz not null default now()
);
alter table public.openings enable row level security;
revoke all on public.openings from anon, authenticated;
