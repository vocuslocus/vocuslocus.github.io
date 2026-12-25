-- Visitor feedback for vocuslocus.github.io, in its own Supabase project "site-feedback".
-- The tables sit in a schema the API does not expose. Visitors only reach feedback_challenge and
-- feedback_send; reading and deleting need the owner's key. Only its hash is stored, set by hand:
--   update site.secret set owner = extensions.digest('<key>', 'sha256');
create schema site;
revoke all on schema site from public;

create table site.secret (one boolean primary key default true check (one), salt text not null, owner bytea);
insert into site.secret (salt) values (encode(extensions.gen_random_bytes(32), 'hex'));
create table site.challenges (
  id uuid primary key default gen_random_uuid(),
  answer int not null,
  who text not null,
  created_at timestamptz not null default now()
);
create index on site.challenges (created_at);
create table site.feedback (
  id uuid primary key default gen_random_uuid(),
  about text not null check (about in ('site','wadi','warsha','mersal')),
  body text not null check (char_length(body) between 3 and 3000),
  name text check (char_length(name) <= 60),
  contact text check (char_length(contact) <= 120),
  who text not null,
  created_at timestamptz not null default now()
);
create index on site.feedback (created_at);
alter table site.secret enable row level security;
alter table site.challenges enable row level security;
alter table site.feedback enable row level security;

-- Salted hash of the caller's address: enough to limit abuse without keeping the address.
create function site.who() returns text language sql stable security definer set search_path = '' as $$
  select encode(extensions.digest(s.salt || coalesce(h->>'cf-connecting-ip', h->>'x-forwarded-for', ''), 'sha256'), 'hex')
  from site.secret s, (select nullif(current_setting('request.headers', true), '')::jsonb as h) x;
$$;

create function site.is_owner(p_key text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select owner = extensions.digest(coalesce(p_key, ''), 'sha256') from site.secret), false);
$$;

-- Robot check: the browser must find the number behind the hash. The answer is checked in feedback_send.
create function public.feedback_challenge() returns jsonb language plpgsql security definer set search_path = '' as $$
declare w text := site.who(); c site.challenges;
begin
  delete from site.challenges where created_at < now() - interval '30 minutes';
  if (select count(*) from site.challenges where who = w) >= 30 then return '{"error":"slow_down"}'; end if;
  insert into site.challenges (answer, who)
    values ((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 60000)::int, w) returning * into c;
  return jsonb_build_object('id', c.id, 'max', 60000, 'hash', encode(extensions.digest(c.id || ':' || c.answer, 'sha256'), 'hex'));
end $$;

create function public.feedback_send(p_id uuid, p_answer int, p_about text, p_body text, p_name text default null, p_contact text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare w text := site.who(); b text := trim(coalesce(p_body, '')); ok boolean;
begin
  if char_length(b) not between 3 and 3000 or char_length(p_name) > 60 or char_length(p_contact) > 120
    or p_about is null or p_about not in ('site','wadi','warsha','mersal') then return '{"error":"bad_input"}'; end if;
  -- Single use: a wrong answer burns the challenge too. Not tied to the address, which can change on a phone.
  delete from site.challenges where id = p_id and created_at > now() - interval '30 minutes' returning answer = p_answer into ok;
  if ok is not true then return '{"error":"robot"}'; end if;
  perform pg_advisory_xact_lock(hashtext('site.feedback'));
  if (select count(*) from site.feedback where who = w and created_at > now() - interval '1 hour') >= 5
    or (select count(*) from site.feedback where created_at > now() - interval '1 day') >= 300 then return '{"error":"slow_down"}'; end if;
  insert into site.feedback (about, body, name, contact, who)
    values (p_about, b, nullif(trim(p_name), ''), nullif(trim(p_contact), ''), w);
  return '{"ok":true}';
end $$;

create function public.feedback_list(p_key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not site.is_owner(p_key) then return '{"error":"forbidden"}'; end if;
  return jsonb_build_object('list', coalesce((select jsonb_agg(to_jsonb(x)) from (
    select id, about, body, name, contact, created_at from site.feedback order by created_at desc limit 500) x), '[]'));
end $$;
create function public.feedback_delete(p_key text, p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not site.is_owner(p_key) then return '{"error":"forbidden"}'; end if;
  delete from site.feedback where id = p_id;
  return '{}';
end $$;

revoke all on function site.who(), site.is_owner(text) from public;
revoke all on function public.feedback_challenge(), public.feedback_send(uuid,int,text,text,text,text), public.feedback_list(text), public.feedback_delete(text,uuid) from public, anon, authenticated;
grant execute on function public.feedback_challenge(), public.feedback_send(uuid,int,text,text,text,text), public.feedback_list(text), public.feedback_delete(text,uuid) to anon;
