-- 광고관리(광고전담 페이지) — 하이탑 프로젝트
-- 매물 × 채널(부동산포스·유튜브·인스타·스레드·페이스북·네이버클립) 광고 현황, 문의 기록.
-- 홈페이지는 매물의 is_public(홈페이지 공개)을 그대로 쓰므로 별도 행을 만들지 않는다.
-- 부동산포스 채널은 기존 매물관리의 '네이버광고' 체크(listings.data.naver_ad_on)와 양방향으로 맞춘다.

create table if not exists public.ad_posts (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.listings(id) on delete cascade,
  channel text not null check (channel in ('pos','youtube','instagram','threads','facebook','clip')),
  status text not null default 'live' check (status in ('todo','live','take_down','ended')),
  url text,
  posted_at date,
  ends_at date,
  cost integer,
  price_snapshot text,
  memo text,
  takedown_requested_at timestamptz,
  notice_at date,
  removed_at timestamptz,
  proof_url text,
  takedown_diary_id uuid references public.work_diary(id) on delete set null,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (listing_id, channel)
);
create index if not exists ad_posts_status_idx on public.ad_posts(status);
create index if not exists ad_posts_diary_idx on public.ad_posts(takedown_diary_id);

create table if not exists public.ad_inquiries (
  id uuid primary key default gen_random_uuid(),
  listing_id text references public.listings(id) on delete set null,
  listing_title text,
  channel text not null check (channel in ('pos','homepage','youtube','instagram','threads','facebook','clip','other')),
  inquiry_date date not null default ((now() at time zone 'Asia/Seoul')::date),
  customer_name text,
  memo text,
  diary_id uuid references public.work_diary(id) on delete set null,
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists ad_inquiries_listing_idx on public.ad_inquiries(listing_id);
create index if not exists ad_inquiries_diary_idx on public.ad_inquiries(diary_id);

alter table public.ad_posts enable row level security;
alter table public.ad_inquiries enable row level security;
revoke all on public.ad_posts, public.ad_inquiries from anon, authenticated;
grant select, insert, update, delete on public.ad_posts, public.ad_inquiries to authenticated;
create policy staff_ad_posts on public.ad_posts for all to authenticated
  using ((select public.is_hitop_approved_staff())) with check ((select public.is_hitop_approved_staff()));
create policy staff_ad_inquiries on public.ad_inquiries for all to authenticated
  using ((select public.is_hitop_approved_staff())) with check ((select public.is_hitop_approved_staff()));

-- ===== 공용 도우미 =====
create or replace function public.ad_today() returns date language sql stable set search_path to ''
as $$ select (now() at time zone 'Asia/Seoul')::date $$;

create or replace function public.ad_channel_label(p text) returns text language sql immutable set search_path to ''
as $$ select case p when 'pos' then '부동산포스' when 'homepage' then '홈페이지' when 'youtube' then '유튜브'
  when 'instagram' then '인스타' when 'threads' then '스레드' when 'facebook' then '페이스북'
  when 'clip' then '네이버클립' else '기타' end $$;

create or replace function public.ad_price_snapshot(d jsonb) returns text language sql immutable set search_path to ''
as $$ select nullif(concat_ws('/', nullif(d->>'salePrice',''), nullif(d->>'deposit',''), nullif(d->>'monthlyRent',''), nullif(d->>'premium','')), '') $$;

-- 잘못된 날짜 글자가 있어도 매물 저장이 멈추지 않게 한다
create or replace function public.ad_safe_date(p text) returns date language plpgsql stable set search_path to ''
as $$ begin return (p::timestamptz at time zone 'Asia/Seoul')::date; exception when others then return null; end $$;
create or replace function public.ad_iso(p date) returns text language sql immutable set search_path to ''
as $$ select to_char(p::timestamp, 'YYYY-MM-DD"T"00:00:00"+09:00"') $$;

-- ===== ad_posts 저장 전: 날짜·가격 기록 =====
create or replace function public.ad_posts_before() returns trigger language plpgsql security definer set search_path to ''
as $$
declare v_data jsonb;
begin
  new.updated_at := now();
  if new.status = 'live' and (tg_op = 'INSERT' or old.status is distinct from 'live') then
    if tg_op = 'UPDATE' and old.status = 'ended' and new.posted_at is not distinct from old.posted_at then new.posted_at := public.ad_today();
    elsif new.posted_at is null then new.posted_at := public.ad_today(); end if;
    select l.data into v_data from public.listings l where l.id = new.listing_id;
    new.price_snapshot := public.ad_price_snapshot(v_data);
    new.removed_at := null;
  end if;
  if new.status = 'ended' and new.removed_at is null and tg_op = 'UPDATE' and old.status in ('live','take_down') then
    new.removed_at := now();
  end if;
  return new;
end $$;
drop trigger if exists ad_posts_before on public.ad_posts;
create trigger ad_posts_before before insert or update on public.ad_posts for each row execute function public.ad_posts_before();

-- 내릴 광고(채널·홈페이지 공개)가 모두 정리되면 '광고 내리기' 업무일지를 완료로 바꾼다
create or replace function public.ad_try_close_takedown(p_listing_id text) returns void language plpgsql security definer set search_path to ''
as $$
begin
  if exists (select 1 from public.ad_posts where listing_id = p_listing_id and status = 'take_down') then return; end if;
  if exists (select 1 from public.listings where id = p_listing_id and coalesce(is_public,false)) then return; end if;
  update public.work_diary set status = 'done', completed_at = now(),
         content = content || E'\n✅ 모든 광고 내림 완료 (' || to_char(now() at time zone 'Asia/Seoul','MM.DD HH24:MI') || ')'
   where listing_id = p_listing_id and title = '📢 광고 내리기' and writer = '광고관리' and status <> 'done';
end $$;

-- ===== ad_posts 저장 후: 네이버광고 체크 동기화, 업무일지 완료 처리 =====
create or replace function public.ad_posts_after() returns trigger language plpgsql security definer set search_path to ''
as $$
declare v_on boolean;
begin
  if pg_trigger_depth() > 1 then return new; end if;
  if new.channel = 'pos' then
    v_on := new.status in ('live','take_down');
    update public.listings l set data = case when v_on
        then coalesce(l.data,'{}'::jsonb) || jsonb_build_object('naver_ad_on', true, 'naver_ad_at', coalesce(l.data->>'naver_ad_at', public.ad_iso(coalesce(new.posted_at, public.ad_today()))))
        else (coalesce(l.data,'{}'::jsonb) - 'naver_ad_at') || jsonb_build_object('naver_ad_on', false) end
     where l.id = new.listing_id and (l.data->'naver_ad_on') is distinct from to_jsonb(v_on);
  end if;
  if tg_op = 'UPDATE' and old.status = 'take_down' and new.status = 'ended' then
    perform public.ad_try_close_takedown(new.listing_id);
  end if;
  return new;
end $$;
drop trigger if exists ad_posts_after on public.ad_posts;
create trigger ad_posts_after after insert or update on public.ad_posts for each row execute function public.ad_posts_after();

-- ===== 매물 변경: 거래완료 → 모든 광고 '내려야 함' + 업무일지, 네이버광고 체크 → 포스 채널 =====
create or replace function public.ad_listing_changed() returns trigger language plpgsql security definer set search_path to ''
as $$
declare v_channels text; v_diary uuid; v_on boolean; v_old_on boolean;
begin
  if pg_trigger_depth() > 1 then return new; end if;

  -- 네이버광고 체크(매물관리 화면) → 부동산포스 채널
  v_on := case new.data->'naver_ad_on' when 'true'::jsonb then true when 'false'::jsonb then false end;
  v_old_on := case old.data->'naver_ad_on' when 'true'::jsonb then true when 'false'::jsonb then false end;
  if v_on is distinct from v_old_on and v_on is not null then
    if v_on then
      insert into public.ad_posts(listing_id, channel, status, posted_at, updated_by)
      values (new.id, 'pos', 'live', coalesce(public.ad_safe_date(new.data->>'naver_ad_at'), public.ad_today()), '매물관리')
      on conflict (listing_id, channel) do update set status = 'live', updated_by = '매물관리'
       where public.ad_posts.status not in ('live','take_down');
    else
      update public.ad_posts set status = 'ended', updated_by = '매물관리'
       where listing_id = new.id and channel = 'pos' and status in ('live','take_down','todo');
    end if;
  end if;

  -- 거래완료 매물의 홈페이지 공개를 끄면 업무일지 정리
  if new.status = '거래완료' and coalesce(old.is_public,false) and not coalesce(new.is_public,false) then
    perform public.ad_try_close_takedown(new.id);
  end if;

  -- 거래완료 → 광고 내림 요청
  if new.status = '거래완료' and old.status is distinct from '거래완료' then
    update public.ad_posts set status = 'ended', updated_by = '거래완료'
     where listing_id = new.id and status = 'todo';
    select string_agg(public.ad_channel_label(channel), ', ' order by channel) into v_channels
      from (select channel from public.ad_posts where listing_id = new.id and status = 'live'
            union all select 'homepage' where coalesce(new.is_public, false)) c;
    if v_channels is not null then
      insert into public.work_diary(title, content, status, date, writer, listing_id, tags)
      values ('📢 광고 내리기', '거래완료 매물 광고를 내려주세요: ' || coalesce(nullif(new.title,''), new.id) || E'\n채널: ' || v_channels,
              'important', public.ad_today(), '광고관리', new.id, array['광고'])
      returning id into v_diary;
      update public.ad_posts set status = 'take_down', takedown_requested_at = now(), takedown_diary_id = v_diary, updated_by = '거래완료'
       where listing_id = new.id and status = 'live';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists ad_listing_changed on public.listings;
create trigger ad_listing_changed after update of status, data, is_public on public.listings for each row execute function public.ad_listing_changed();

-- ===== 문의 기록 → 업무일지 =====
create or replace function public.ad_inquiry_before() returns trigger language plpgsql security definer set search_path to ''
as $$
declare v_title text;
begin
  if new.listing_id is not null then
    select coalesce(nullif(l.title,''), l.id) into v_title from public.listings l where l.id = new.listing_id;
    new.listing_title := coalesce(v_title, new.listing_title);
  end if;
  insert into public.work_diary(title, content, status, date, writer, listing_id, customer_name, tags)
  values ('📞 광고 보고 문의',
          '[' || public.ad_channel_label(new.channel) || '] ' || coalesce(new.listing_title, '매물 미지정')
            || coalesce(E'\n' || nullif(btrim(new.memo),''), ''),
          'normal', new.inquiry_date, coalesce(nullif(new.created_by,''), '광고관리'), new.listing_id,
          nullif(btrim(new.customer_name),''), array['광고문의'])
  returning id into new.diary_id;
  return new;
end $$;
drop trigger if exists ad_inquiry_before on public.ad_inquiries;
create trigger ad_inquiry_before before insert on public.ad_inquiries for each row execute function public.ad_inquiry_before();

-- ===== 광고담당 AI 전용 (고객·소유주 정보 없이) =====
create or replace function public.ai_ad_board() returns jsonb language plpgsql stable security definer set search_path to ''
as $$
begin
  perform public.hitop_ai_require();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', l.id, 'title', l.title, 'type', l.type, 'status', l.status,
      'category1', coalesce(l.category1, l.data->>'category1'), 'category2', coalesce(l.category2, l.data->>'category2'),
      'address', coalesce(nullif(l.display_address,''), l.data->>'publicAddress', ''),
      'dealType', l.data->>'dealType', 'salePrice', l.data->>'salePrice', 'deposit', l.data->>'deposit',
      'monthlyRent', l.data->>'monthlyRent', 'premium', l.data->>'premium',
      'areaPy', coalesce(l.data->>'exclusiveAreaPy', l.data->>'areaPy'), 'floorInfo', l.data->>'floorInfo',
      'imageCount', coalesce(jsonb_array_length(case when jsonb_typeof(l.data->'publicImageUrls') = 'array' then l.data->'publicImageUrls' end), 0),
      'is_public', coalesce(l.is_public, false), 'created_at', l.created_at,
      'priceNow', public.ad_price_snapshot(l.data),
      'ads', coalesce((select jsonb_agg(to_jsonb(p) - 'takedown_diary_id') from public.ad_posts p where p.listing_id = l.id), '[]'::jsonb),
      'inquiries', (select count(*) from public.ad_inquiries i where i.listing_id = l.id)
    ) order by l.created_at desc)
    from public.listings l
    where coalesce(l.data->>'listingKind','') <> '명단'
      and (l.status <> '거래완료' or exists (select 1 from public.ad_posts p where p.listing_id = l.id and p.status = 'take_down'))
  ), '[]'::jsonb);
end $$;

create or replace function public.ai_ad_set(p_listing_id text, p_channel text, p_status text,
  p_url text default null, p_posted_at date default null, p_ends_at date default null,
  p_memo text default null, p_proof_url text default null, p_notice_at date default null)
returns uuid language plpgsql security definer set search_path to ''
as $$
declare v_name text := public.hitop_ai_require(); v_id uuid;
begin
  if not exists (select 1 from public.listings where id = p_listing_id) then raise exception '매물을 찾지 못했습니다'; end if;
  insert into public.ad_posts(listing_id, channel, status, url, posted_at, ends_at, memo, proof_url, notice_at, updated_by)
  values (p_listing_id, p_channel, p_status, nullif(p_url,''), p_posted_at, p_ends_at, p_memo, nullif(p_proof_url,''), p_notice_at, v_name)
  on conflict (listing_id, channel) do update set
    status = excluded.status,
    url = coalesce(excluded.url, public.ad_posts.url),
    posted_at = coalesce(excluded.posted_at, public.ad_posts.posted_at),
    ends_at = coalesce(excluded.ends_at, public.ad_posts.ends_at),
    memo = coalesce(excluded.memo, public.ad_posts.memo),
    proof_url = coalesce(excluded.proof_url, public.ad_posts.proof_url),
    notice_at = coalesce(excluded.notice_at, public.ad_posts.notice_at),
    updated_by = v_name
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.ai_ad_board(), public.ai_ad_set(text,text,text,text,date,date,text,text,date) from public, anon;
grant execute on function public.ai_ad_board(), public.ai_ad_set(text,text,text,text,date,date,text,text,date) to authenticated;
revoke all on function public.ad_try_close_takedown(text), public.ad_posts_before(), public.ad_posts_after(), public.ad_listing_changed(), public.ad_inquiry_before() from public, anon, authenticated;

-- ===== 기존 네이버광고 체크를 부동산포스 채널로 옮겨 담기 =====
insert into public.ad_posts(listing_id, channel, status, posted_at, updated_by)
select l.id, 'pos', case when l.status = '거래완료' then 'take_down' else 'live' end,
       coalesce(public.ad_safe_date(l.data->>'naver_ad_at'), (l.created_at at time zone 'Asia/Seoul')::date),
       '기존 네이버광고 체크'
  from public.listings l
 where l.data->'naver_ad_on' = 'true'::jsonb
on conflict (listing_id, channel) do nothing;
