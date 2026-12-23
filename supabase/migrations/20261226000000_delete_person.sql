-- After the deadline nobody can change a contribution, but the owner can still
-- delete a whole person. By the time the cascade gets here, their row is gone.
create or replace function public.guard_deadline() returns trigger
language plpgsql set search_path = '' as $$
begin
  if now() >= (select deadline_at from public.settings)
     and not (tg_op = 'DELETE' and not exists (select 1 from public.participants where id = old.participant_id)) then
    raise exception 'DEADLINE_PASSED' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
