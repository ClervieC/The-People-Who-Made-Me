-- Someone invited by WhatsApp or SMS gives their own email when they open their link.
alter table public.participants alter column email drop not null;

-- Links the owner sends by WhatsApp or SMS. Reminder emails must not replace these.
alter table public.invitations add column by_message boolean not null default false;

-- A gentle nudge before the summer holidays, for anyone who hasn't finished.
alter table public.reminders drop constraint reminders_audience_check;
alter table public.reminders add constraint reminders_audience_check check (audience in ('everyone', 'unfinished', 'letters', 'summer'));
insert into public.reminders values ('2027-06-15', 'summer') on conflict do nothing;
