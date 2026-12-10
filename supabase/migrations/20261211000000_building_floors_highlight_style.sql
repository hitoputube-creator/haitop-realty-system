-- 호실 강조 표시 설정 (층별): {"label":false,"strength":"light"}  label=호실 번호 배지 표시, strength=border|light|medium
-- 비어 있으면(null) 기본값(번호 표시 안 함, 옅게)으로 그린다. 기존 plan_positions / print_masks 는 건드리지 않는다.
alter table public.building_floors add column if not exists highlight_style jsonb;
alter table public.building_floors drop constraint if exists building_floors_highlight_style_check;
alter table public.building_floors add constraint building_floors_highlight_style_check check (
  highlight_style is null or (
    jsonb_typeof(highlight_style) = 'object'
    and (highlight_style - 'label' - 'strength') = '{}'::jsonb
    and (not (highlight_style ? 'label') or jsonb_typeof(highlight_style->'label') = 'boolean')
    and (not (highlight_style ? 'strength') or (highlight_style->>'strength') in ('border','light','medium'))
  )
);
comment on column public.building_floors.highlight_style is '호실 강조 표시 설정 {label:boolean, strength:border|light|medium}. null 이면 기본값(번호 표시 안 함, 옅게)';
