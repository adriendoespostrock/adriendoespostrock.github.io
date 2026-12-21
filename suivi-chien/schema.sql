-- Compagnon : schéma privé, sans modification des autres tables du projet.
begin;

create table if not exists public.dog_med_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60)
);
create table if not exists public.dog_med_doses (
  id bigint generated always as identity primary key,
  medication text not null check (medication in ('drontal','simparica')),
  taken_on date not null,
  recorded_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique(medication,taken_on)
);
create index if not exists dog_med_doses_taken_on_idx on public.dog_med_doses(taken_on desc);

alter table public.dog_med_members enable row level security;
alter table public.dog_med_doses enable row level security;
revoke all on public.dog_med_members,public.dog_med_doses from anon,authenticated;
grant select on public.dog_med_members to authenticated;
grant select,insert,delete on public.dog_med_doses to authenticated;
grant usage on sequence public.dog_med_doses_id_seq to authenticated;

create or replace function public.dog_med_is_member()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.dog_med_members m where m.user_id=auth.uid()) $$;
revoke all on function public.dog_med_is_member() from public,anon;
grant execute on function public.dog_med_is_member() to authenticated;

drop policy if exists dog_med_members_read on public.dog_med_members;
create policy dog_med_members_read on public.dog_med_members for select to authenticated using (public.dog_med_is_member());

drop policy if exists dog_med_doses_read on public.dog_med_doses;
create policy dog_med_doses_read on public.dog_med_doses for select to authenticated using (public.dog_med_is_member());
drop policy if exists dog_med_doses_insert on public.dog_med_doses;
create policy dog_med_doses_insert on public.dog_med_doses for insert to authenticated with check (
  public.dog_med_is_member() and recorded_by=auth.uid() and taken_on<=(now() at time zone 'Europe/Paris')::date
);
drop policy if exists dog_med_doses_delete on public.dog_med_doses;
create policy dog_med_doses_delete on public.dog_med_doses for delete to authenticated using (public.dog_med_is_member());

commit;
-- Après création des deux comptes dans Authentication > Users, exécuter en SQL séparé :
-- insert into public.dog_med_members(user_id,display_name)
-- select id,'Adrien' from auth.users where lower(email)=lower('ADRESSE_ADRIEN');
-- insert into public.dog_med_members(user_id,display_name)
-- select id,'Fanny' from auth.users where lower(email)=lower('ADRESSE_FANNY');
