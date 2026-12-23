-- Automatic reminder emails before the deadline.
create table public.reminders (
  send_on date primary key,
  audience text not null check (audience in ('everyone', 'unfinished'))
);
insert into public.reminders values
  ('2027-11-01', 'everyone'),
  ('2027-11-15', 'unfinished'),
  ('2027-11-29', 'unfinished');

-- One row per person and reminder, so nobody is emailed twice.
create table public.reminder_deliveries (
  send_on date not null references public.reminders (send_on) on update cascade on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (send_on, participant_id)
);
create index reminder_deliveries_participant_idx on public.reminder_deliveries (participant_id);

alter table public.reminders enable row level security;
alter table public.reminder_deliveries enable row level security;
revoke all on public.reminders, public.reminder_deliveries from anon, authenticated;
