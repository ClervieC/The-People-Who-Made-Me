-- The People Who Made Me: schema, permissions and date enforcement.
--
-- Contributions and photographs arrive here already encrypted by the
-- participant's browser. Nothing in this database can decrypt them before the
-- reveal date: the vault's private key is stored only in time-locked form.

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.settings (
  id boolean primary key default true check (id),
  owner_name text not null default 'Clervie',
  timezone text not null default 'Europe/Paris',
  -- End of 30 November 2027 in Paris.
  deadline_at timestamptz not null default '2027-12-01 00:00:00+01',
  reveal_at timestamptz not null default '2027-12-25 09:00:00+01',
  email_subject_en text not null,
  email_body_en text not null,
  email_subject_fr text not null,
  email_body_fr text not null,
  keeper_setup_hash text,
  constraint reveal_not_before_deadline check (reveal_at >= deadline_at)
);

create table public.vault (
  id boolean primary key default true check (id),
  public_key text not null,          -- P-256 SPKI, base64url
  locked_key text not null,          -- private key, time-locked with drand
  drand_round bigint not null check (drand_round > 0),
  unlock_at timestamptz not null,
  created_at timestamptz not null default now(),
  released_key text,                 -- filled in only once reveal_at has passed
  released_at timestamptz
);

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  first_name text not null check (length(first_name) between 1 and 100),
  last_name text not null default '' check (length(last_name) <= 100),
  email text not null check (length(email) <= 254 and email = lower(email)),
  language text not null default 'en' check (language in ('en', 'fr')),
  created_at timestamptz not null default now(),
  reminded_at timestamptz,
  constraint participants_email_key unique (email)
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants (id) on delete cascade,
  auth_hash text not null unique,    -- SHA-256 of the link's login half
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  opened_at timestamptz,
  revoked_at timestamptz
);
create index invitations_participant_idx on public.invitations (participant_id);

create table public.contributions (
  participant_id uuid primary key references public.participants (id) on delete cascade,
  ciphertext text not null check (length(ciphertext) <= 4000000),
  wrapped_key text not null,         -- content key, locked with the personal link
  sealed_key text not null,          -- content key, sealed to the vault
  version integer not null default 1,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  uploaded_at timestamptz
);
create index photos_participant_idx on public.photos (participant_id);

create table public.letters (
  participant_id uuid primary key references public.participants (id) on delete cascade,
  choice text check (choice in ('yes', 'online', 'undecided')),
  status text check (status in ('planning', 'sent', 'unsure')),
  delivered_at timestamptz,
  -- Typed by the owner from the paper letter, after the reveal.
  transcript text
);

-- ---------------------------------------------------------------------------
-- Dates are enforced here with the database clock, so no route can forget them.

create function public.guard_deadline() returns trigger
language plpgsql set search_path = '' as $$
begin
  if now() >= (select deadline_at from public.settings) then
    raise exception 'DEADLINE_PASSED' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

create trigger contributions_deadline before insert or update or delete on public.contributions
  for each row execute function public.guard_deadline();
create trigger photos_deadline before insert or update or delete on public.photos
  for each row execute function public.guard_deadline();

create function public.guard_letters() returns trigger
language plpgsql set search_path = '' as $$
declare s public.settings;
begin
  select * into s from public.settings;
  if now() >= s.deadline_at and (
    (tg_op = 'INSERT' and (new.choice is not null or new.status is not null)) or
    (tg_op = 'UPDATE' and (new.choice is distinct from old.choice or new.status is distinct from old.status))
  ) then
    raise exception 'DEADLINE_PASSED' using errcode = 'P0001';
  end if;
  if new.transcript is not null and now() < s.reveal_at then
    raise exception 'NOT_REVEALED' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger letters_guard before insert or update on public.letters
  for each row execute function public.guard_letters();

create function public.guard_vault() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and exists (select 1 from public.contributions)
     and (tg_op = 'DELETE' or new.public_key <> old.public_key) then
    -- Existing contributions are sealed to this key; replacing it would lose them.
    raise exception 'VAULT_IN_USE' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if new.released_key is not null and now() < (select reveal_at from public.settings) then
    raise exception 'NOT_REVEALED' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger vault_guard before insert or update or delete on public.vault
  for each row execute function public.guard_vault();

create function public.guard_settings() returns trigger
language plpgsql set search_path = '' as $$
declare v public.vault;
begin
  select * into v from public.vault;
  if found and (new.reveal_at is distinct from old.reveal_at) then
    if v.released_key is not null then
      raise exception 'ALREADY_REVEALED' using errcode = 'P0001';
    end if;
    if new.reveal_at < v.unlock_at then
      raise exception 'BEFORE_TIME_LOCK' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger settings_guard before update on public.settings
  for each row execute function public.guard_settings();

-- ---------------------------------------------------------------------------
-- Row Level Security. The browser never queries these tables directly.
-- Even a signed-in administrator can read only names and participation status.

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()))
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.admin_users enable row level security;
alter table public.settings enable row level security;
alter table public.vault enable row level security;
alter table public.participants enable row level security;
alter table public.invitations enable row level security;
alter table public.contributions enable row level security;
alter table public.photos enable row level security;
alter table public.letters enable row level security;

revoke all on public.admin_users, public.settings, public.vault, public.participants,
  public.invitations, public.contributions, public.photos, public.letters
  from anon, authenticated;

grant select on public.participants to authenticated;
grant select (participant_id, choice, status, delivered_at) on public.letters to authenticated;

create policy "admin reads participants" on public.participants
  for select to authenticated using ((select public.is_admin()));
create policy "admin reads letter status" on public.letters
  for select to authenticated using ((select public.is_admin()));
-- Deliberately no policy and no grant on contributions, photos, invitations or vault.

-- ---------------------------------------------------------------------------
-- Private bucket, encrypted files only. No storage policies: access is only
-- possible through short-lived signed URLs created by the server.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photographs', 'photographs', false, 31457280, array['application/octet-stream'])
on conflict (id) do nothing;

insert into public.settings (email_subject_en, email_body_en, email_subject_fr, email_body_fr) values (
'A little something I’d love you to be part of ❤️',
'Hi {{first_name}},

I’m putting together something special for my 30th birthday: a book filled with memories, stories, photographs and messages from people who have been part of my life.

I’d really love for you to contribute a little piece of your story with me.

I’ve created a private page where you can share your memories, write a message and upload a few photographs. You can also choose to send a handwritten letter if you’d prefer.

There’s no pressure to write a lot. Just share whatever feels right to you.

You can access your personal page here:
{{link}}

This link is yours alone, so please keep this email: you’ll need it to come back to your page.

Please submit your contribution by {{deadline}}.

Thank you for being part of my life and my story.

{{my_name}}',
'Un petit projet auquel j’aimerais que tu participes ❤️',
'Bonjour {{first_name}},

Je prépare quelque chose de spécial pour mes 30 ans : un livre rempli de souvenirs, d’histoires, de photos et de messages des personnes qui ont fait partie de ma vie.

J’aimerais beaucoup que tu y ajoutes un petit morceau de notre histoire.

J’ai créé une page privée où tu peux partager tes souvenirs, écrire un message et ajouter quelques photos. Tu peux aussi choisir d’envoyer une lettre manuscrite si tu préfères.

Pas besoin d’écrire beaucoup. Partage simplement ce qui te vient.

Ta page personnelle est ici :
{{link}}

Ce lien n’appartient qu’à toi. Garde bien cet e-mail : il te servira à revenir sur ta page.

Merci d’envoyer ta contribution avant la fin du {{deadline}}.

Merci de faire partie de ma vie et de mon histoire.

{{my_name}}');
