-- WinGram Alpha 0.2 — run this whole file in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-zA-Z0-9_]{3,24}$')
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  direct_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at desc);
create index if not exists conversation_members_user_idx
  on public.conversation_members (user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  chosen_username text;
  chosen_name text;
begin
  chosen_username := lower(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)));
  chosen_name := coalesce(new.raw_user_meta_data->>'display_name', chosen_username);
  insert into public.profiles (id, username, display_name)
  values (new.id, chosen_username, chosen_name);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.create_direct_conversation(p_username text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  other_id uuid;
  current_id uuid := auth.uid();
  pair_key text;
  conversation_uuid uuid;
begin
  if current_id is null then raise exception 'You must be signed in'; end if;

  select id into other_id
  from public.profiles
  where username = lower(trim(p_username));

  if other_id is null then raise exception 'Пользователь не найден'; end if;
  if other_id = current_id then raise exception 'Нельзя создать чат с самим собой'; end if;

  pair_key := least(current_id::text, other_id::text) || ':' || greatest(current_id::text, other_id::text);

  insert into public.conversations (direct_key)
  values (pair_key)
  on conflict (direct_key) do update set direct_key = excluded.direct_key
  returning id into conversation_uuid;

  insert into public.conversation_members (conversation_id, user_id)
  values (conversation_uuid, current_id), (conversation_uuid, other_id)
  on conflict do nothing;

  return conversation_uuid;
end;
$$;

create or replace function public.get_my_conversations()
returns table (
  conversation_id uuid,
  user_id uuid,
  username text,
  display_name text,
  last_message text,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select c.id,
         p.id,
         p.username,
         p.display_name,
         coalesce((select m.body from public.messages m
                   where m.conversation_id = c.id
                   order by m.created_at desc limit 1), ''),
         c.updated_at
  from public.conversations c
  join public.conversation_members mine
    on mine.conversation_id = c.id and mine.user_id = auth.uid()
  join public.conversation_members theirs
    on theirs.conversation_id = c.id and theirs.user_id <> auth.uid()
  join public.profiles p on p.id = theirs.user_id
  order by c.updated_at desc;
$$;

create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid()
  );
$;

create or replace function public.touch_conversation_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $
begin
  update public.conversations set updated_at = new.created_at where id = new.conversation_id;
  return new;
end;
$;

drop trigger if exists on_message_created on public.messages;
create trigger on_message_created
  after insert on public.messages
  for each row execute procedure public.touch_conversation_on_message();

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Profiles visible to signed-in users" on public.profiles;
create policy "Profiles visible to signed-in users"
  on public.profiles for select to authenticated using (true);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update to authenticated using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Members can view conversations" on public.conversations;
create policy "Members can view conversations"
  on public.conversations for select to authenticated
  using (public.is_conversation_member(id));

drop policy if exists "Members can view membership" on public.conversation_members;
create policy "Members can view membership"
  on public.conversation_members for select to authenticated
  using (public.is_conversation_member(conversation_id));

drop policy if exists "Members can read messages" on public.messages;
create policy "Members can read messages"
  on public.messages for select to authenticated
  using (public.is_conversation_member(messages.conversation_id));

drop policy if exists "Members can send messages as themselves" on public.messages;
create policy "Members can send messages as themselves"
  on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_conversation_member(messages.conversation_id)
  );

grant execute on function public.create_direct_conversation(text) to authenticated;
grant execute on function public.is_conversation_member(uuid) to authenticated;
grant execute on function public.get_my_conversations() to authenticated;
grant select on public.profiles, public.conversations, public.conversation_members, public.messages to authenticated;
grant insert on public.messages to authenticated;
grant update (display_name) on public.profiles to authenticated;

-- Enable Realtime updates for new messages.
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then
  null;
end $$;
