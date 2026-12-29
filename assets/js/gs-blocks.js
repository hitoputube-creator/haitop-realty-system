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
  var res = [], reg = {};
  function norm(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }
  try {
    res = HitopResourceRooms.visible(await getDriveResources(), 'commercial');
    res.forEach(function (r) {
      String(r.memo || '').split('\n').forEach(function (ln) { // '주소'와 '지번주소' 둘 다 본다(도로명만 있는 자료가 있다)
        var m = ln.match(/^\s*(?:지번)?주소\s*:\s*(.+)/), k = m && m[1].match(/([가-힣]+동)\s*(\d+(?:-\d+)?)/); if (k && !reg[k[1] + ' ' + k[2]]) reg[k[1] + ' ' + k[2]] = r;
      });
    });
  } catch (e) { console.warn('자료관리 연결 생략', e); }
  function find(l) { // 번지가 먼저, 없으면 건물 이름이 똑같은 자료 하나일 때만
    var d = l.k.split(' ')[0], r = l.k.slice(d.length + 1).split(', ').map(function (j) { return reg[d + ' ' + j]; }).find(Boolean); if (r) return r;
    var s = l.b && l.b.n ? res.filter(function (x) { return norm(x.name) === norm(l.b.n); }) : []; return s.length === 1 ? s[0] : null;
  }
  function pageOf(r) { return HitopResourceRooms.detailUrl('building-detail.html', r.id, 'commercial'); }
  function link(r) { return '<a class="bn" href="' + esc(pageOf(r)) + '"><b>' + esc(r.name) + '</b></a>'; }
  // 자료관리에 없는 건물: 등록 화면으로 넘기면서 대장 내용을 미리 채운다(저장은 직접 누른다).
  function register(l) {
    var b = l.b, m2 = function (v) { return v ? (v / 3.305785).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '평 (' + v.toLocaleString('ko-KR') + '㎡)' : ''; }, town = (B.name.match(/[가-힣]+마을/) || [l.k.split(' ')[0]])[0];
    try {
      sessionStorage.setItem('gs_new_building', JSON.stringify({ at: Date.now(), town: town, name: b.n || l.k, fields: { '주소': '경기도 파주시 ' + l.k, '토지면적': m2(l.a), '건축면적': m2(b.s), '연면적': m2(b.t), '규모': b.f ? '지상 ' + b.f + '층' + (b.d ? '/지하 ' + b.d + '층' : '') : '', '사용승인일': (b.o || '').replace(/-/g, '.') } }));
    } catch (e) {}
    location.href = 'resources.html?office=' + encodeURIComponent(OFF);
  }
  function open(l) { var r = find(l); if (r) location.href = pageOf(r); else sel(l.k, true); }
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
    var b = l.b, r = find(l), name = r ? link(r) : (b.n ? '<b>' + esc(b.n) + '</b>' : '<span class="sm">이름 없음</span>') + ' <a class="gs-add" href="#" data-add="' + esc(l.k) + '">자료 등록</a>';
    if (b.c > 1) name += ' <span class="sm">외 ' + (b.c - 1) + '동</span>';
    add($('ovRows'), l, '<td><b>' + esc(l.k) + '</b></td><td class="addr">' + name + '<br><span class="sm">' + esc(b.u || '') + '</span>' + (l.ck ? '<br><span class="gs-ck">' + esc(l.ck) + '</span>' : '') + '</td><td>' + (l.a ? py(l.a) : '-') + '</td><td>' + (b.s ? py(b.s) : '-') + '</td><td>' + (b.t ? py(b.t) : '-') + '</td><td>' + (b.f ? '지상 ' + b.f + '층' + (b.d ? '/<br>지하 ' + b.d + '층' : '') : '-') + '</td><td>' + (b.o ? esc(b.o.replace(/-/g, '.')) : '-') + '</td>');
  });
  off.forEach(function (l) { add($('lotRows'), l, '<td><b>' + esc(l.k) + '</b></td><td>' + (find(l) ? link(find(l)) + ' 부지' : esc(l.t || '빈 부지')) + '</td><td>' + (l.a ? py(l.a).replace('<br>', ' ') : '-') + '</td>'); });
  $('ovRows').addEventListener('click', function (e) { var a = e.target.closest('[data-add]'); if (!a) return; e.preventDefault(); register(on.find(function (l) { return l.k === a.dataset.add; })); });
  $('ovCount').textContent = on.length + '곳'; $('lotCount').textContent = off.length + '곳';
  $('gsOn').hidden = !on.length; $('gsOff').hidden = !off.length;
  $('count').textContent = B.lots.length ? '전체 ' + B.lots.length + '필지 · 건물 ' + on.length + '곳 · 빈 부지 ' + off.length + '곳' : '';
  if (B.note) { $('gsNote').hidden = false; $('gsNote').textContent = B.note; }
  $('gsSrc').textContent = B.lots.length ? '면적은 토지대장, 건물은 건축물대장 기준입니다(' + D.date + ' 조회). 빈 부지는 건축물대장이 없는 곳이라 공사 중인 곳이 섞여 있을 수 있습니다. 건물명을 누르면 건물자료 페이지로 갑니다. 자료가 없는 건물은 \'자료 등록\'을 누르면 대장 내용이 채워진 등록 화면이 열립니다.' : '';

  // 위치도(assets/images/land/blocks/gs/블록.svg): 필지 모양은 지적도 기준
  var z = 1, mc = $('mapCard'), sc = $('mapScroll'), st = $('station');
  // 100%일 때 도면 전체가 화면 높이에 들어오게 맞춘다(세로로 긴 블록이 화면을 넘지 않게). 줄어든 만큼 글자는 키워 읽히게 한다. 휴대폰은 예전처럼 폭에 맞춘다.
  function fitH() {
    var big = mc.classList.contains('big'), sv = st.querySelector('svg'); if (!sv || (!big && innerWidth <= 980)) return 0;
    var v = sv.viewBox.baseVal, w = sc.clientWidth, key = document.querySelector('#mapCard .us-k');
    var room = big ? sc.clientHeight : innerHeight - (sc.getBoundingClientRect().top + scrollY) - (key ? key.offsetHeight + 8 : 0) - 86; // 86: 카드 여백과 하단 메뉴
    return Math.round(Math.min(w * v.height / v.width, Math.max(420, room)));
  }
  function textScale(h) {
    var sv = st.querySelector('svg'); if (!sv) return;
    var v = sv.viewBox.baseVal, s = h ? h / v.height : 1, k = h ? Math.max(1, Math.min(1.9, 0.86 / s)) : 1;
    sv.querySelectorAll('g[data-k],svg > text,svg > g[transform]').forEach(function (g) {
      if (g.dataset.t == null) g.dataset.t = g.getAttribute('transform') || '';
      if (g.dataset.t) { g.setAttribute('transform', g.dataset.t + (k > 1.02 ? ' scale(' + Math.min(k, g.tagName === 'g' ? 1.4 : 9).toFixed(3) + ')' : '')); return; } // 도로명·방위표: 자기 자리에서 키운다
      var ts = g.tagName === 'text' ? [g] : [].slice.call(g.querySelectorAll('text')); if (!ts.length) return;
      var cx = 0, cy = 0; ts.forEach(function (t) { cx += +t.getAttribute('x') / ts.length; cy += (+t.getAttribute('y') - 4) / ts.length; });
      ts.forEach(function (t) { if (t.dataset.t == null) t.dataset.t = t.getAttribute('transform') || ''; if (t.dataset.t) return; if (k > 1.02) t.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + k.toFixed(3) + ') translate(' + -cx + ' ' + -cy + ')'); else t.removeAttribute('transform'); });
    });
  }
  function setZ(n) { HitopBlockZoom.keep(sc, mc, function () {
    z = Math.max(1, Math.min(4, Math.round(n * 100) / 100)); var sv = st.querySelector('svg'), h = fitH();
    st.style.width = h ? z * 100 + '%' : 'calc(' + z + ' * max(100%, ' + (B.w ? Math.min(B.vw, 1100) : 420) + 'px))';
    if (sv) sv.style.height = h ? h * z + 'px' : ''; if (z === 1) textScale(h);
    $('zVal').textContent = Math.round(z * 100) + '%'; return z; }); }
  setZ(1);
  $('zIn').onclick = function () { setZ(z + 0.25); }; $('zOut').onclick = function () { setZ(z - 0.25); }; $('zVal').onclick = function () { setZ(1); };
  $('zBig').onclick = function () { var o = mc.classList.toggle('big'); this.textContent = o ? '닫기 ✕' : '크게 보기'; document.body.style.overflow = o ? 'hidden' : ''; setZ(1); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mc.classList.contains('big')) $('zBig').click(); });
  HitopBlockZoom.wheel(sc, function () { return z; }, setZ); HitopBlockZoom.pan(sc); sc.style.cursor = 'grab'; sc.style.userSelect = 'none';
  try {
    var r = await fetch('assets/images/land/blocks/gs/' + B.id + '.svg?v=20261230a'); if (!r.ok) throw new Error(r.status);
    st.innerHTML = await r.text();
    setZ(1); window.addEventListener('resize', function () { if (z === 1) setZ(1); });
    st.querySelectorAll('g[data-k]').forEach(function (g) {
      var k = g.dataset.k; if (!k) return; pins[k] = g; g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', k);
      g.addEventListener('mouseenter', function () { sel(k); });
      var l = B.lots.find(function (x) { return x.k === k; }), go = function () { open(l); }; if (find(l)) { g.classList.add('go'); g.setAttribute('role', 'link'); g.setAttribute('aria-label', find(l).name + ' 자료 열기'); }
      g.addEventListener('click', go);
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  } catch (e) { st.innerHTML = '<p style="margin:0;padding:20px;color:#a33">위치도를 불러오지 못했습니다. 새로고침해 주세요.</p>'; }
})();
