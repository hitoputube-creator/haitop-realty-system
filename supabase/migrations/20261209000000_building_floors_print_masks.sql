-- 고객용 인쇄 시 도면 위 워터마크 등을 덮는 가리기 영역 (퍼센트 단위)
alter table public.building_floors add column if not exists print_masks jsonb not null default '[]'::jsonb;
comment on column public.building_floors.print_masks is '고객용 인쇄 시 도면 위 워터마크 등을 덮는 가리기 영역 목록 [{x,y,w,h,color}] (퍼센트 단위)';
