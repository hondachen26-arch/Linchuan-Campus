-- Legacy rows have no proof of ownership and remain readable.
create schema linchuan_private;
revoke all on schema linchuan_private from public;
grant usage on schema linchuan_private to anon;
create table linchuan_private.owners (
 message_id bigint primary key references public.linchuan_messages(id) on delete cascade,
 browser bytea not null
);
create index owners_browser on linchuan_private.owners(browser);
alter table linchuan_private.owners enable row level security;
revoke all on linchuan_private.owners from public,anon,authenticated;
revoke insert(year,"group",teacher,author,message) on public.linchuan_messages from anon;
drop policy campus_submit on public.linchuan_messages;

create function linchuan_private.board(p_token text, p_action text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 k bytea;
 mid bigint;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
  raise exception 'Invalid browser token' using errcode='PT400';
 end if;
 k:=sha256(convert_to(p_token,'UTF8'));
 if p_action='list' or p_action='mine' then
  return (select coalesce(jsonb_agg(q order by q.id desc),'[]'::jsonb) from (
   select m.*, o.message_id is not null as mine
   from public.linchuan_messages m
   left join linchuan_private.owners o on o.message_id=m.id and o.browser=k
   where p_action='list' or o.message_id is not null
   order by m.id desc limit 21 offset coalesce((p_data->>'offset')::integer,0)
  ) q);
 end if;
 if p_action='delete' then
  delete from public.linchuan_messages m using linchuan_private.owners o
   where m.id=(p_data->>'id')::bigint and m.id=o.message_id and o.browser=k;
  if not found then raise exception 'Not found' using errcode='PT404'; end if;
 elsif p_action='write' then
  perform pg_advisory_xact_lock(hashtextextended(encode(k,'hex'),0));
  if (select count(*) from linchuan_private.owners where browser=k)>=3 then
   raise exception 'Message limit' using errcode='PT409';
  end if;
  insert into public.linchuan_messages(year,"group",teacher,author,message)
  values ((p_data->>'year')::smallint,p_data->>'group',p_data->>'teacher',p_data->>'author',p_data->>'message')
  returning id into mid;
  insert into linchuan_private.owners values(mid,k);
 else
  raise exception 'Unknown action' using errcode='PT400';
 end if;
 return 'true'::jsonb;
end $$;

create function public.linchuan_board(p_token text,p_action text,p_data jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select linchuan_private.board(p_token,p_action,p_data)
$$;
revoke execute on function public.linchuan_board(text,text,jsonb),linchuan_private.board(text,text,jsonb) from public,authenticated;
grant execute on function public.linchuan_board(text,text,jsonb),linchuan_private.board(text,text,jsonb) to anon;
