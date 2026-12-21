-- Migration initiale appliquée au projet Compagnon, ne pas rejouer en production.
-- Compagnon : schéma privé, sans modification des autres tables du projet.
create schema if not exists dog_med_private;
revoke all on schema dog_med_private from public,anon,authenticated;
grant usage on schema dog_med_private to authenticated;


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

create or replace function dog_med_private.dog_med_is_member()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.dog_med_members m where m.user_id=auth.uid()) $$;
revoke all on function dog_med_private.dog_med_is_member() from public,anon;
grant execute on function dog_med_private.dog_med_is_member() to authenticated;

drop policy if exists dog_med_members_read on public.dog_med_members;
create policy dog_med_members_read on public.dog_med_members for select to authenticated using (dog_med_private.dog_med_is_member());

drop policy if exists dog_med_doses_read on public.dog_med_doses;
create policy dog_med_doses_read on public.dog_med_doses for select to authenticated using (dog_med_private.dog_med_is_member());
drop policy if exists dog_med_doses_insert on public.dog_med_doses;
create policy dog_med_doses_insert on public.dog_med_doses for insert to authenticated with check (
  dog_med_private.dog_med_is_member() and recorded_by=auth.uid() and taken_on<=(now() at time zone 'Europe/Paris')::date
);
drop policy if exists dog_med_doses_delete on public.dog_med_doses;
create policy dog_med_doses_delete on public.dog_med_doses for delete to authenticated using (dog_med_private.dog_med_is_member());


-- Les invitations sont privées ; seuls le backend et l'administrateur peuvent les lire.
create table public.dog_med_invites (
 token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
 email text not null unique,
 display_name text not null,
 expires_at timestamptz not null default now() + interval '7 days',
 claimed_at timestamptz
);
alter table public.dog_med_invites enable row level security;
revoke all on public.dog_med_invites from public,anon,authenticated;
grant select,update on public.dog_med_invites to service_role;
grant select,insert,delete on public.dog_med_members to service_role;
-- Historique privé des rappels, pour éviter de répéter un envoi durant la même journée.
create table dog_med_private.reminder_log (
 reminder_date date not null,
 recipient_email text not null,
 sent_at timestamptz not null default now(),
 primary key (reminder_date,recipient_email)
);
alter table dog_med_private.reminder_log enable row level security;
revoke all on dog_med_private.reminder_log from public,anon,authenticated;

-- Restreindre l'outil automatique RLS créé lors du provisionnement.
revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
