/* 호실 브리핑 인쇄 (고객용 A4 세로 한 장)
 * - 선택한 호실만 도면에서 강조하고, 다른 호실은 업종만 표시
 * - 소유주·연락처·다른 호실 금액은 절대 넣지 않음
 * - 하단에는 사무소 상호·전화번호 고정
 */
(function () {
  'use strict';

  var SHEET_ID = 'unitBriefingSheet';
  var PAGE_STYLE_ID = 'unitBriefingPage';

  var COMPANY = {
    hitop: { name: '하이탑부동산', full: '하이탑부동산공인중개사사무소', phone: '031-949-8969', rep: '주현희', addr: '경기도 파주시 책향기로 830, 1층', reg: '41480-2016-00026', accent: '#1f5f57', soft: '#eef6f4', warm: '#c2410c' },
    ktop: { name: '케이탑부동산', full: '케이탑부동산', phone: '031-943-8000', rep: '주세진', addr: '경기 파주시 양지로 112 단지내상가 108', reg: '41480-2024-00005', accent: '#1767d2', soft: '#eef4fe', warm: '#c2410c' }
  };
  function officeId() {
    try { if (window.OfficeConfig && OfficeConfig.id) return OfficeConfig.id; } catch (e) {}
    return document.documentElement.dataset.officeTheme === 'ktop' ? 'ktop' : 'hitop';
  }
  function company() { return COMPANY[officeId()] || COMPANY.hitop; }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v) { return window.CommercialPriceCore ? CommercialPriceCore.number(v) : (Number(v) || null); }

  /* 만원 단위 → "7억 5,000만 원" */
  function won(man) {
    if (man === null || man === undefined || !Number.isFinite(Number(man))) return '—';
    var n = Math.round(Number(man));
    var eok = Math.floor(n / 10000), rest = n % 10000;
    if (!eok) return rest.toLocaleString('ko-KR') + '만 원';
    return eok + '억' + (rest ? ' ' + rest.toLocaleString('ko-KR') + '만' : '') + ' 원';
  }
  function area(py) {
    var v = num(py);
    if (v === null) return null;
    return { m2: (v * 3.30579).toFixed(2), py: v.toFixed(2) };
  }
  function room(unit) { var r = String(unit.호수 || '').trim(); return r.endsWith('호') ? r : r + '호'; }
  function business(unit) {
    if ((unit.공실여부 || '') === '공실' && !unit.현업종) return '공실';
    return unit.현업종 || '—';
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.';
  }

  function economics(unit) {
    var core = window.CommercialPriceCore;
    var e = core.economics(unit, true);
    var isPresale = e.status === '분양중';
    var vatRaw = isPresale ? unit.분양_VAT : (unit.현_매매_VAT || unit.분양_VAT);
    var vat = vatRaw === '별도' ? '부가세 별도' : vatRaw === '포함' ? '부가세 포함' : '';
    var original = e.original;
    var amount = e.amount;
    var discount = !isPresale && original && amount && original > amount ? original - amount : null;
    var invest = amount !== null && e.deposit !== null ? amount - e.deposit : null;
    var supply = num(unit.분양_평);
    return {
      label: isPresale ? '분양가' : '매매가',
      amount: amount, original: original, discount: discount,
      discountRate: discount ? (discount / original * 100) : null,
      vat: vat, deposit: e.deposit, rent: e.rent,
      annual: e.rent !== null ? e.rent * 12 : null,
      invest: invest, yield: e.yield,
      perPy: amount && supply ? amount / supply : null
    };
  }

  function planBlock(ctx, target) {
    var masks = (ctx.masks || []).map(function (m) {
      return '<i class="ub-mask" style="left:' + m.x + '%;top:' + m.y + '%;width:' + m.w + '%;height:' + m.h + '%;background:' + esc(m.color || '#ffffff') + '"></i>';
    }).join('');
    var chips = '', spot = '';
    ctx.units.forEach(function (unit) {
      var pos = ctx.positionOf(unit);
      if (!pos) return;
      var x = Number(pos.x), y = Number(pos.y);
      if (unit === target) {
        spot = '<i class="ub-spot" style="background:radial-gradient(ellipse 15% 17% at ' + x + '% ' + y + '%, transparent 0 92%, rgba(255,255,255,.62) 100%)"></i>' +
          '<i class="ub-ring" style="left:' + x + '%;top:' + y + '%"></i>' +
          '<b class="ub-target" style="left:' + x + '%;top:' + y + '%">' + esc(room(unit)) + ' 브리핑 매물</b>';
      } else {
        chips += '<span class="ub-chip" style="left:' + x + '%;top:' + y + '%">' + esc(business(unit)) + '</span>';
      }
    });
    return '<div class="ub-plan"><div class="ub-stage"><img class="ub-img" alt="" src="' + esc(ctx.imageUrl) + '">' +
      masks + spot + chips + '</div></div>';
  }

  function build(ctx) {
    var co = company();
    var target = ctx.units.find(function (u) { return String(u.호수 || '').trim() === ctx.selectedRoom; });
    var ec = economics(target);
    var ex = area(target.전용_평), sp = area(target.분양_평);
    var leased = (target.공실여부 || '') === '임차중';
    var hasRent = ec.deposit !== null || ec.rent !== null;

    var kpis = [];
    if (hasRent) kpis.push(['보증금 / 월세', won(ec.deposit).replace(/ 원$/, '') + ' / ' + won(ec.rent).replace(/ 원$/, ''), leased ? '현 임차조건 (단위: 원)' : '임대조건 (단위: 원)']);
    if (ec.invest !== null && hasRent) kpis.push(['실투자금', won(ec.invest), '매매가 − 보증금']);
    if (ec.annual !== null) kpis.push(['연 임대수익', won(ec.annual), '월세 × 12개월']);
    if (ec.yield !== null) kpis.push(['수익률', ec.yield.toFixed(2) + '%', '실투자금 기준 · 대출 미적용', true]);

    var floorList = ctx.units.slice().sort(function (a, b) {
      return String(a.호수).localeCompare(String(b.호수), 'ko', { numeric: true });
    }).map(function (u) {
      var on = u === target;
      return '<li' + (on ? ' class="on"' : '') + '><b>' + esc(room(u)) + '</b><span>' + esc(on ? '브리핑 매물' : business(u)) + '</span></li>';
    }).join('');

    var sheet = document.createElement('section');
    sheet.id = SHEET_ID;
    sheet.setAttribute('aria-hidden', 'true');
    sheet.style.setProperty('--ub-accent', co.accent);
    sheet.style.setProperty('--ub-soft', co.soft);
    sheet.style.setProperty('--ub-warm', co.warm);
    sheet.innerHTML =
      '<header class="ub-head">' +
        '<div class="ub-brand"><span class="ub-mark">' + esc(co.name.charAt(0)) + '</span><div><b>' + esc(co.name) + '</b><small>COMMERCIAL PROPERTY BRIEFING</small></div></div>' +
        '<div class="ub-date">' + esc(today()) + ' 기준</div>' +
      '</header>' +
      '<div class="ub-title">' +
        '<p class="ub-kicker">' + esc([ctx.floorLabel, business(target) !== '—' ? '현 업종 ' + business(target) : ''].filter(Boolean).join(' · ')) + '</p>' +
        '<h1>' + esc(ctx.buildingName) + ' <em>' + esc(room(target)) + '</em></h1>' +
        (ctx.address ? '<p class="ub-addr">' + esc(ctx.address) + '</p>' : '') +
        (leased ? '<span class="ub-badge">임차 완료 · 월세 수익 발생 중</span>' : '') +
      '</div>' +
      '<div class="ub-hero">' +
        '<div class="ub-price"><span class="ub-label">' + esc(ec.label) + (ec.vat ? ' <small>(' + esc(ec.vat) + ')</small>' : '') + '</span>' +
          '<strong>' + esc(won(ec.amount)) + '</strong>' +
          (ec.discount ? '<p class="ub-was"><s>분양가 ' + esc(won(ec.original)) + '</s><mark>' + esc(won(ec.discount)) + ' 할인 · ' + ec.discountRate.toFixed(1) + '%↓</mark></p>' : '') +
        '</div>' +
        '<dl class="ub-areas">' +
          (ex ? '<div><dt>전용면적</dt><dd>' + ex.m2 + '㎡ <small>(' + ex.py + '평)</small></dd></div>' : '') +
          (sp ? '<div><dt>분양면적</dt><dd>' + sp.m2 + '㎡ <small>(' + sp.py + '평)</small></dd></div>' : '') +
          (ec.perPy ? '<div><dt>분양평당가</dt><dd>약 ' + Math.round(ec.perPy).toLocaleString('ko-KR') + '만 원</dd></div>' : '') +
        '</dl>' +
      '</div>' +
      (kpis.length ? '<div class="ub-kpis">' + kpis.map(function (k) {
        return '<div class="ub-kpi' + (k[3] ? ' hot' : '') + '"><span>' + esc(k[0]) + '</span><strong>' + esc(k[1]) + '</strong><small>' + esc(k[2]) + '</small></div>';
      }).join('') + '</div>' : '') +
      '<div class="ub-section-title"><h2>' + esc(ctx.floorLabel) + ' 평면도</h2><span>강조 표시가 브리핑 호실입니다</span></div>' +
      planBlock(ctx, target) +
      '<ul class="ub-floor">' + floorList + '</ul>' +
      '<p class="ub-note">본 자료는 상담 참고용이며, 면적·금액·임대조건은 계약 시 공부서류 및 계약서를 기준으로 최종 확인합니다.</p>' +
      '<footer class="ub-foot">' +
        '<div class="ub-foot-main"><b>' + esc(co.name) + '</b><strong>' + esc(co.phone) + '</strong></div>' +
        '<p>' + esc(co.full) + ' · 대표 ' + esc(co.rep) + ' · 등록번호 ' + esc(co.reg) + ' · ' + esc(co.addr) + '</p>' +
      '</footer>';
    return sheet;
  }

  function cleanup() {
    document.body.classList.remove('briefing-printing');
    var s = document.getElementById(SHEET_ID); if (s) s.remove();
    var p = document.getElementById(PAGE_STYLE_ID); if (p) p.remove();
  }

  function print(ctx) {
    cleanup();
    var sheet = build(ctx);
    var page = document.createElement('style');
    page.id = PAGE_STYLE_ID;
    /* 여백 0 → 브라우저 머리글·바닥글(날짜·주소)이 찍히지 않음. 안쪽 여백은 시트에서 처리 */
    page.textContent = '@media print{@page{size:A4 portrait;margin:0}}';
    document.head.appendChild(page);
    document.body.appendChild(sheet);
    document.body.classList.add('briefing-printing');
    var img = sheet.querySelector('.ub-img');
    var go = function () {
      window.addEventListener('afterprint', cleanup, { once: true });
      setTimeout(function () { window.print(); }, 60);
    };
    if (img.complete && img.naturalWidth) go();
    else { img.onload = go; img.onerror = function () { cleanup(); if (ctx.onError) ctx.onError('도면 이미지를 불러오지 못했습니다.'); }; }
  }

  window.UnitBriefingPrint = { print: print, won: won };
})();
