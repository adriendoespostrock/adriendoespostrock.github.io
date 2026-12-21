-- Compagnon : accès minimal et protégé utilisé uniquement par le rappel quotidien.
-- À exécuter APRÈS schema.sql. Aucun service_role n'est nécessaire.
begin;
create table if not exists public.dog_med_reminder_secret (
  singleton boolean primary key default true check(singleton),
  token_hash bytea not null
);
alter table public.dog_med_reminder_secret enable row level security;
revoke all on public.dog_med_reminder_secret from public,anon,authenticated;

create or replace function public.dog_med_reminder_status(p_token text)
returns table(medication text,last_taken date,due_on date)
language plpgsql stable security definer set search_path=''
as $$
begin
  if p_token is null or length(p_token)<>64 or not exists(
    select 1 from public.dog_med_reminder_secret
    where singleton and token_hash=sha256(convert_to(p_token,'UTF8'))
  ) then
    raise exception 'Accès refusé' using errcode='42501';
  end if;
  return query
    with meds(key,months) as (values ('drontal'::text,3),('simparica'::text,1)),
    dates as (
      select m.key,max(d.taken_on) as last_date,m.months
      from meds m left join public.dog_med_doses d on d.medication=m.key
      group by m.key,m.months
    ),
    due as (
      select key,last_date,(last_date+make_interval(months=>months))::date as due_date from dates
    )
    select key,last_date,due_date from due
    where due_date is null or due_date<=(now() at time zone 'Europe/Paris')::date
    order by key;
end;
$$;
revoke all on function public.dog_med_reminder_status(text) from public,anon,authenticated;
grant execute on function public.dog_med_reminder_status(text) to anon;
commit;

-- Génération d'un jeton dédié. COPIER le résultat directement vers les propriétés
-- privées du projet Apps Script (REMINDER_TOKEN). Ne pas le publier sur GitHub.
-- Relancer cette dernière requête révoque immédiatement l'ancien jeton.
with secret as (
  select replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','') as token
), saved as (
  insert into public.dog_med_reminder_secret(singleton,token_hash)
  select true,sha256(convert_to(token,'UTF8')) from secret
  on conflict(singleton) do update set token_hash=excluded.token_hash
  returning singleton
)
select token as reminder_token from secret cross join saved;
