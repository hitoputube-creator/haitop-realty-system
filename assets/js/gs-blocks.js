/* 근생 블록 페이지(shop-block-gs.html?b=블록코드). 필지·건물 자료는 gs-blocks-data.js(토지대장·건축물대장 조회 결과). */
(async function () {
  'use strict';
  var D = window.HITOP_GS_BLOCKS, $ = function (i) { return document.getElementById(i); };
  var qs = new URLSearchParams(location.search), OFF = (typeof OfficeConfig !== 'undefined' && OfficeConfig.id) || qs.get('office') || 'hitop';
  var B = D.blocks.find(function (b) { return b.id === qs.get('b'); });
  if (!B) { location.replace('shop-location.html?office=' + encodeURIComponent(OFF)); return; } // 블록은 상가 위치도에서 눌러서만 연다
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function py(m) { return (m / 3.305785).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '평<br><span class="sm">(' + m.toLocaleString('ko-KR') + '㎡)</span>'; }
  $('backLink').href = 'shop-location.html?office=' + encodeURIComponent(OFF);
  document.title = B.name + ' | 근생 블록';
  document.querySelector('.top h1').textContent = B.name;
  var nm = document.querySelector('.hh-name'); if (nm) nm.textContent = '근생 블록 · ' + B.name;
  if (B.w) document.querySelector('.grid').classList.add('wide');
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
    tr.addEventListener('click', function (e) { if (!e.target.closest('a')) sel(l.k); });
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

  // 위치도(assets/images/land/blocks/gs/블록.svg): 필지 모양은 지적도 기준
  var z = 1, mc = $('mapCard'), sc = $('mapScroll'), st = $('station');
  function setZ(n) { HitopBlockZoom.keep(sc, mc, function () { z = Math.max(1, Math.min(4, Math.round(n * 100) / 100)); st.style.width = 'calc(' + z + ' * max(100%, ' + (B.w ? Math.min(B.vw, 1100) : 420) + 'px))'; $('zVal').textContent = Math.round(z * 100) + '%'; return z; }); }
  setZ(1);
  $('zIn').onclick = function () { setZ(z + 0.25); }; $('zOut').onclick = function () { setZ(z - 0.25); }; $('zVal').onclick = function () { setZ(1); };
  $('zBig').onclick = function () { var o = mc.classList.toggle('big'); this.textContent = o ? '닫기 ✕' : '크게 보기'; document.body.style.overflow = o ? 'hidden' : ''; setZ(1); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mc.classList.contains('big')) $('zBig').click(); });
  HitopBlockZoom.wheel(sc, function () { return z; }, setZ); HitopBlockZoom.pan(sc); sc.style.cursor = 'grab'; sc.style.userSelect = 'none';
  try {
    var r = await fetch('assets/images/land/blocks/gs/' + B.id + '.svg?v=20261229c'); if (!r.ok) throw new Error(r.status);
    st.innerHTML = await r.text();
    st.querySelectorAll('g[data-k]').forEach(function (g) {
      var k = g.dataset.k; if (!k) return; pins[k] = g; g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', k);
      g.addEventListener('mouseenter', function () { sel(k); }); g.addEventListener('click', function () { sel(k, true); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel(k, true); } });
    });
  } catch (e) { st.innerHTML = '<p style="margin:0;padding:20px;color:#a33">위치도를 불러오지 못했습니다. 새로고침해 주세요.</p>'; }
})();
