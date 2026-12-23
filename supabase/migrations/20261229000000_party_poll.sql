-- A small question about the birthday party, for the people the owner picks.
-- Not sealed: she needs the answers to plan, and the page says so.
create table public.party_poll (
  participant_id uuid primary key references public.participants (id) on delete cascade,
  asked boolean not null default true,       -- unticking hides the question and keeps the answer
  choice text check (choice in ('january', 'summer')),
  ideas text not null default '',
  answered_at timestamptz
);
alter table public.party_poll enable row level security;
revoke all on public.party_poll from anon, authenticated;
