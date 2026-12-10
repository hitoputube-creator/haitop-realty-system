/* 호실 강조 표시 공통 모듈 (견적서 평면도 · 견적서 2장 인쇄 · 손님용 안내서가 같이 씁니다)
 * - 테두리는 항상 진한 빨강 3px 실선, 안쪽 색은 강조 단계(테두리만 / 옅게 / 보통)에 따라 다름
 * - 호실 번호 배지는 기본 '표시 안 함'. 켜면 영역 바깥 모서리에 흰 배경 작은 배지로 표시
 * - 층별 설정은 building_floors.highlight_style({label:boolean, strength:'border'|'light'|'medium'}) 에 저장
 * - 기존 plan_positions 값({x,y} 또는 {x,y,points})은 그대로 읽기만 하고 바꾸지 않음
 * - 화면 그리기만 담당하며 DB·이미지 쓰기는 없음 */
(function () {
  'use strict';
  if (window.FloorPlanHighlight) return;
  var BORDER = '#E23B2E';
  var STRENGTHS = {
    border: { text: '테두리만', alpha: 0 },
    light: { text: '옅게', alpha: 0.18 },
    medium: { text: '보통', alpha: 0.35 }
  };
  var DEFAULT_STYLE = { label: false, strength: 'light' };
  function clamp(v) { return Math.max(0, Math.min(100, Number(v) || 0)); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function parse(v) { if (typeof v === 'string') { try { return JSON.parse(v); } catch (_) { return null; } } return v; }
  function normalizeStyle(raw) {
    var v = parse(raw);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { label: DEFAULT_STYLE.label, strength: DEFAULT_STYLE.strength };
    return { label: v.label === true, strength: Object.prototype.hasOwnProperty.call(STRENGTHS, v.strength) ? v.strength : DEFAULT_STYLE.strength };
  }
  function hasStyle(floor) { var v = floor && parse(floor.highlight_style); return !!v && typeof v === 'object' && !Array.isArray(v); }
  /* 고객용 복사본에 설정이 없으면 원본 도면의 설정을 따른다 */
  function styleOf(floor, floors) {
    if (hasStyle(floor)) return normalizeStyle(floor.highlight_style);
    var source = floor && window.FloorPlanMasks ? window.FloorPlanMasks.customerOf(floor) : '';
    if (source && Array.isArray(floors)) {
      var original = floors.find(function (f) { return String(f.id) === String(source); });
      if (hasStyle(original)) return normalizeStyle(original.highlight_style);
    }
    return normalizeStyle(null);
  }
  /* 다각형({points}) 또는 예전 점 하나({x,y}) → 꼭짓점 목록. 점 하나는 기존 견적서와 같은 크기의 사각형으로 본다 */
  function points(pos) {
    if (!pos || typeof pos !== 'object') return null;
    var pts = Array.isArray(pos.points) ? pos.points : null;
    if (pts && pts.length >= 3 && pts.every(function (p) { return p && isFinite(Number(p.x)) && isFinite(Number(p.y)); }))
      return pts.map(function (p) { return { x: clamp(p.x), y: clamp(p.y) }; });
    if (!isFinite(Number(pos.x)) || !isFinite(Number(pos.y))) return null;
    var x = Number(pos.x), y = Number(pos.y);
    return [{ x: clamp(x - 4), y: clamp(y - 3) }, { x: clamp(x + 4), y: clamp(y - 3) }, { x: clamp(x + 4), y: clamp(y + 3) }, { x: clamp(x - 4), y: clamp(y + 3) }];
  }
  function bounds(pts) {
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    return { minX: Math.min.apply(null, xs), maxX: Math.max.apply(null, xs), minY: Math.min.apply(null, ys), maxY: Math.max.apply(null, ys) };
  }
  function fillOf(style) {
    var a = STRENGTHS[normalizeStyle(style).strength].alpha;
    return a ? 'rgba(226,59,46,' + a + ')' : 'none';
  }
  /* SVG polygon 속성 (viewBox 0 0 100 100). 인쇄에서도 보이도록 CSS가 아닌 속성으로 직접 지정 */
  function polygonAttrs(pos, style) {
    var pts = points(pos); if (!pts) return null;
    return {
      points: pts.map(function (p) { return p.x + ',' + p.y; }).join(' '),
      fill: fillOf(style), stroke: BORDER, 'stroke-width': '3', 'stroke-linejoin': 'round',
      'vector-effect': 'non-scaling-stroke', 'data-position': 'true', 'class': 'fph-region'
    };
  }
  /* 배지는 영역 위쪽 바깥 모서리. 위쪽 공간이 부족하면 아래쪽 바깥 */
  function badgePlace(pos) {
    var pts = points(pos); if (!pts) return null;
    var b = bounds(pts), below = b.minY < 7;
    var right = b.minX > 88;
    return {
      left: right ? b.maxX : b.minX, top: below ? b.maxY : b.minY, below: below, right: right,
      transform: 'translate(' + (right ? '-100%' : '0') + ',' + (below ? '3px' : 'calc(-100% - 3px)') + ')'
    };
  }
  /* 배지 HTML 문자열. opts.fontSize: 글자 크기(예: '3.2mm') */
  function badgeHtml(pos, text, opts) {
    opts = opts || {};
    var place = badgePlace(pos), label = String(text == null ? '' : text).trim();
    if (!place || !label) return '';
    return '<span class="fph-badge" data-fph-badge="true" style="position:absolute;z-index:3;left:' + place.left + '%;top:' + place.top + '%;transform:' + place.transform +
      ';background:#fff;color:#B3261E;border:1px solid ' + BORDER + ';border-radius:3px;padding:.12em .45em;font:700 ' + esc(opts.fontSize || '11px') +
      '/1.25 sans-serif;white-space:nowrap;pointer-events:none;-webkit-print-color-adjust:exact;print-color-adjust:exact">' + esc(label) + '</span>';
  }
  /* 안내서처럼 HTML 문자열로 조립하는 곳에서 쓰는 한 덩어리 (SVG + 배지) */
  function markup(pos, label, style, opts) {
    var attrs = polygonAttrs(pos, style); if (!attrs) return '';
    var st = normalizeStyle(style);
    var poly = '<polygon ' + Object.keys(attrs).map(function (k) { return k + '="' + esc(attrs[k]) + '"'; }).join(' ') + '></polygon>';
    var svg = '<svg class="fph-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible">' + poly + '</svg>';
    return svg + (st.label ? badgeHtml(pos, label, opts) : '');
  }
  window.FloorPlanHighlight = {
    BORDER: BORDER, STRENGTHS: STRENGTHS, DEFAULT_STYLE: DEFAULT_STYLE,
    normalizeStyle: normalizeStyle, hasStyle: hasStyle, styleOf: styleOf, points: points,
    polygonAttrs: polygonAttrs, badgePlace: badgePlace, badgeHtml: badgeHtml, markup: markup
  };
})();
