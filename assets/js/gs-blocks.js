/* 근생 블록 페이지(shop-block-gs.html?b=블록코드). 필지·건물 자료는 gs-blocks-data.js(토지대장·건축물대장 조회 결과). */
(async function () {
  'use strict';
  var D = window.HITOP_GS_BLOCKS, $ = function (i) { return document.getElementById(i); };
  var qs = new URLSearchParams(location.search), OFF = (typeof OfficeConfig !== 'undefined' && OfficeConfig.id) || qs.get('office') || 'hitop';
  var B = D.blocks.find(function (b) { return b.id === qs.get('b'); }) || D.blocks[0];
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function py(m) { return (m / 3.305785).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '평<br><span class="sm">(' + m.toLocaleString('ko-KR') + '㎡)</span>'; }
  function href(b) { return 'shop-block-gs.html?b=' + b.id + '&office=' + encodeURIComponent(OFF); }
  $('backLink').href = 'shop-location.html?office=' + encodeURIComponent(OFF);
  document.title = B.name + ' | 근생 블록';
  document.querySelector('.top h1').textContent = B.name;
  var nm = document.querySelector('.hh-name'); if (nm) nm.textContent = '근생 블록 · ' + B.name;
  $('gsPick').innerHTML = D.areas.map(function (a) {
    return '<div class="gs-pick"><b>' + esc(a) + '</b>' + D.blocks.filter(function (b) { return b.area === a; }).map(function (b) {
      return '<a href="' + esc(href(b)) + '"' + (b === B ? ' aria-current="page"' : '') + '>' + esc(b.name) + '<i>' + (b.lots.length ? b.lots.length + '필지' : '지번 전') + '</i></a>';
    }).join('') + '</div>';
  }).join('');
  if (window.innerWidth <= 980) { var pk = $('gsPick'); pk.style.margin = '14px 0 0'; document.querySelector('.grid').after(pk); } // 휴대폰에서는 지도와 표를 먼저 보여 준다
  var s = await hitopAuthClient.auth.getSession(); if (s.error || !s.data.session) { hitopRedirectToLogin(); return; } hitopApplyAuthHeader(s.data.session);

  // 상가 자료관리에 등록된 건물은 주소 번지로 이어 준다.
  var reg = {};
  try {
    HitopResourceRooms.visible(await getDriveResources(), 'commercial').forEach(function (r) {
      var m = String(r.memo || '').match(/주소\s*:\s*([^\n]+)/), k = m && m[1].match(/([가-힣]+동)\s*(\d+(?:-\d+)?)/); if (k) reg[k[1] + ' ' + k[2]] = r;
    });
  } catch (e) { console.warn('자료관리 연결 생략', e); }
  var on = B.lots.filter(function (l) { return l.b; }), off = B.lots.filter(function (l) { return !l.b; }), rows = {}, pins = {};
  function sel(k, scroll) {
    Object.keys(rows).forEach(function (x) { rows[x].classList.toggle('sel', x === k); if (pins[x]) pins[x].classList.toggle('sel', x === k); });
    if (scroll && rows[k]) rows[k].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function add(body, l, html) {
    var tr = document.createElement('tr'); tr.innerHTML = html; if (!l.b) tr.className = 'lot'; rows[l.k] = tr; body.appendChild(tr);
    tr.addEventListener('mouseenter', function () { sel(l.k); });
    tr.addEventListener('click', function (e) { if (!e.target.closest('a')) { sel(l.k); if (map && l.p) map.panTo(new kakao.maps.LatLng(l.p[1], l.p[0])); } });
  }
  on.forEach(function (l) {
    var b = l.b, r = reg[l.k], name = r ? '<a class="bn" href="' + esc(HitopResourceRooms.detailUrl('building-detail.html', r.id, 'commercial')) + '"><b>' + esc(r.name) + '</b></a>' : (b.n ? '<b>' + esc(b.n) + '</b>' : '<span class="sm">이름 없음</span>') + (b.c > 1 ? ' <span class="sm">외 ' + (b.c - 1) + '동</span>' : '');
    add($('ovRows'), l, '<td><b>' + esc(l.k) + '</b></td><td class="addr">' + name + '<br><span class="sm">' + esc(b.u || '') + '</span></td><td>' + (l.a ? py(l.a) : '-') + '</td><td>' + (b.s ? py(b.s) : '-') + '</td><td>' + (b.t ? py(b.t) : '-') + '</td><td>' + (b.f ? '지상 ' + b.f + '층' + (b.d ? '/<br>지하 ' + b.d + '층' : '') : '-') + '</td><td>' + (b.o ? esc(b.o.replace(/-/g, '.')) : '-') + '</td>');
  });
  off.forEach(function (l) { add($('lotRows'), l, '<td><b>' + esc(l.k) + '</b></td><td>' + esc(l.t || '빈 부지') + '</td><td>' + (l.a ? py(l.a).replace('<br>', ' ') : '-') + '</td>'); });
  $('ovCount').textContent = on.length + '곳'; $('lotCount').textContent = off.length + '곳';
  $('gsOn').hidden = !on.length; $('gsOff').hidden = !off.length;
  $('count').textContent = B.lots.length ? '전체 ' + B.lots.length + '필지 · 건물 ' + on.length + '곳 · 빈 부지 ' + off.length + '곳' : '';
  if (B.note) { $('gsNote').hidden = false; $('gsNote').textContent = B.note; }
  $('gsSrc').textContent = B.lots.length ? '면적은 토지대장, 건물은 건축물대장 기준입니다(' + D.date + ' 조회). 빈 부지는 건축물대장이 없는 곳이라 공사 중인 곳이 섞여 있을 수 있습니다. 자료관리에 등록된 건물은 이름을 누르면 자료 페이지로 갑니다.' : '';

  var map = null;
  function init() {
    kakao.maps.load(function () {
      var P = B.lots.filter(function (l) { return l.p; }), bd = new kakao.maps.LatLngBounds();
      map = new kakao.maps.Map($('gsMap'), { center: new kakao.maps.LatLng(B.c[1], B.c[0]), level: 3 });
      P.forEach(function (l) {
        var pos = new kakao.maps.LatLng(l.p[1], l.p[0]), el = document.createElement('div'); bd.extend(pos);
        el.className = 'gs-pin' + (l.b ? '' : ' no'); el.innerHTML = esc(l.k.replace(/^\S+ /, '')) + '<small>' + (l.a ? Math.round(l.a / 3.305785).toLocaleString('ko-KR') + '평' : '') + '</small>';
        el.title = l.k + (l.b ? ' · ' + (l.b.n || '건물 있음') : ' · 빈 부지'); el.addEventListener('click', function () { sel(l.k, true); }); pins[l.k] = el;
        new kakao.maps.CustomOverlay({ map: map, position: pos, content: el, yAnchor: 0.5, clickable: true });
      });
      function fit() { if (P.length > 1) map.setBounds(bd, 50, 50, 50, 50); else map.setCenter(new kakao.maps.LatLng(B.c[1], B.c[0])); }
      fit();
      var sky = false, lot = false;
      document.querySelectorAll('.zb[data-t]').forEach(function (b) {
        b.addEventListener('click', function () {
          var t = b.dataset.t;
          if (t === 'lot') { lot = !lot; map[lot ? 'addOverlayMapTypeId' : 'removeOverlayMapTypeId'](kakao.maps.MapTypeId.USE_DISTRICT); b.setAttribute('aria-pressed', String(lot)); return; }
          sky = t === 'sky'; map.setMapTypeId(kakao.maps.MapTypeId[sky ? 'HYBRID' : 'ROADMAP']);
          document.querySelectorAll('.zb[data-t="road"],.zb[data-t="sky"]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.t === t)); });
        });
      });
      var mc = $('mapCard'); $('zBig').addEventListener('click', function () { var o = mc.classList.toggle('big'); this.textContent = o ? '닫기 ✕' : '크게 보기'; document.body.style.overflow = o ? 'hidden' : ''; map.relayout(); fit(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mc.classList.contains('big')) $('zBig').click(); });
    });
  }
  var sc = document.createElement('script'); sc.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + encodeURIComponent(window.HITOP_KAKAO_JS_KEY || '') + '&autoload=false';
  sc.onload = init; sc.onerror = function () { $('gsMap').innerHTML = '<p style="margin:0;padding:20px;color:#a33">카카오 지도를 불러오지 못했습니다. 새로고침해 주세요.</p>'; };
  document.head.appendChild(sc);
})();
