// 중개 가이드: 공장·창고 자료(factory)와 상가 자료(commercial) 맨 위에 주의사항·체크리스트·특약을
// 문서처럼 펼쳐 읽는 칸. 매물 자료(drive_resources)와 따로 broker_guides 표에서 읽고, 복사 버튼만 둔다.
// 하이탑은 자기 표에서, 케이탑은 하이탑 공유 서버(shared-reference-data)에서 같은 내용을 읽기만 한다. 2026-12-30 소장님 요청.
(function () {
  'use strict';
  if (typeof OfficeConfig === 'undefined') return;
  var IS_KTOP = OfficeConfig.id === 'ktop';
  var body = document.body;
  var scope = body && body.dataset.resourceScope;
  if (scope === 'commercial' && new URLSearchParams(location.search).get('scope') === 'all') return;
  if (scope !== 'factory' && scope !== 'commercial') return;
  var target = document.getElementById('driveContent');
  if (!target || typeof hitopAuthClient === 'undefined') return;

  var FACTORY_LIST_URL = 'https://hitoprealty.com/admin-factories.html';

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg) { if (typeof showToast === 'function') showToast(msg, 3000); }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {
      try {
        var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
        document.body.appendChild(ta); ta.select(); var done = document.execCommand('copy'); document.body.removeChild(ta); done ? ok() : no();
      } catch (e) { no(e); }
    });
  }

  var css = document.createElement('style');
  css.textContent = [
    '.bgd{border:1px solid #d6dfeb;border-radius:12px;background:#fff;padding:14px 18px;margin:0 0 16px}',
    '.bgd-h{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px}',
    '.bgd-h strong{font-size:1.02rem;color:#13294b;margin-right:auto}',
    '.bgd-h span{font-size:.82rem;color:#5d6b7c}',
    '.bgd-link{display:inline-flex;align-items:center;min-height:34px;padding:0 12px;border:1px solid #13294b;border-radius:8px;background:#13294b;color:#fff;font-weight:700;font-size:.85rem;text-decoration:none}',
    '.bgd-sec{border-top:1px solid #e6ecf3}',
    '.bgd-sec>summary{cursor:pointer;list-style:none;padding:11px 2px;font-weight:800;color:#13294b;font-size:.95rem}',
    '.bgd-sec>summary::-webkit-details-marker{display:none}',
    '.bgd-sec>summary::before{content:"▸";display:inline-block;width:16px;color:#5d6b7c}',
    '.bgd-sec[open]>summary::before{content:"▾"}',
    '.bgd-sec>summary small{font-weight:600;color:#5d6b7c;margin-left:6px}',
    '.bgd-it{margin:0 0 12px 16px;border:1px solid #e6ecf3;border-radius:10px;padding:10px 14px;background:#fafcfe}',
    '.bgd-it-h{display:flex;align-items:center;gap:8px;margin-bottom:6px}',
    '.bgd-it-h b{color:#13294b;font-size:.92rem;margin-right:auto}',
    '.bgd-btn{min-height:30px;padding:0 10px;border:1px solid #c9d6e6;border-radius:7px;background:#fff;color:#13294b;font:inherit;font-size:.8rem;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}',
    '.bgd-tx{white-space:pre-wrap;font-size:.88rem;line-height:1.65;color:#1f2a37;margin:0}',
    '.bgd-note{font-size:.82rem;color:#5d6b7c;margin:4px 0 0}',
    '.bgd-ckbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 10px 16px}',
    '.bgd-ckbar input[type=text]{min-height:34px;min-width:220px;padding:0 10px;border:1px solid #c9d6e6;border-radius:8px;font:inherit;font-size:.88rem}',
    '.bgd-ckbar .bgd-prog{font-size:.85rem;font-weight:800;color:#157a52}',
    '.bgd-cl{list-style:none;margin:0;padding:0}',
    '.bgd-cl li{margin:2px 0}',
    '.bgd-cl label{display:flex;gap:8px;align-items:flex-start;padding:5px 4px;border-radius:6px;cursor:pointer;font-size:.88rem;line-height:1.5;color:#1f2a37}',
    '.bgd-cl label:hover{background:#eef4fa}',
    '.bgd-cl input{width:18px;height:18px;margin-top:2px;flex:none;accent-color:#157a52}',
    '.bgd-cl input:checked+span{color:#7b8794;text-decoration:line-through}',
    '.bgd-it-h small{font-weight:700;color:#5d6b7c}'
  ].join('');
  document.head.appendChild(css);

  var box = document.createElement('section');
  box.className = 'bgd no-print';
  box.id = 'broker-guide';
  box.setAttribute('aria-label', '중개 가이드');
  box.innerHTML = '<div class="bgd-h"><strong>중개 가이드</strong>' +
    (scope === 'factory' && !IS_KTOP ? '<a class="bgd-link" href="' + FACTORY_LIST_URL + '" target="_blank" rel="noopener">산업단지 밖 등록공장 목록 보기</a>' : '') +
    '</div><p class="bgd-note">불러오는 중입니다.</p>';
  target.parentNode.insertBefore(box, target);
  // 상가 자료: 위쪽 버튼줄의 '중개 가이드' 버튼으로 열고 닫는다(2026-12-30 소장님 요청). 공장·창고 자료는 그대로 펼쳐 둔다.
  var toggle = document.getElementById('brokerGuideBtn'), bar = toggle && toggle.closest('.resource-toolbar');
  function showGuide(on) { if (!toggle) return; box.style.display = on ? '' : 'none'; toggle.setAttribute('aria-expanded', String(on)); }
  if (bar) {
    bar.parentNode.insertBefore(box, bar.nextSibling);
    toggle.addEventListener('click', function () { showGuide(box.style.display === 'none'); });
    showGuide(location.hash === '#broker-guide');
  }

  var items = [];

  // ── 확인 체크리스트: 화면에서 체크(매물별로 이 기기에 저장) + A4 인쇄용
  var CHECK_SECTION = '확인 체크리스트';
  var STORE = 'brokerChecklist:' + scope;
  function linesOf(it) { return String(it.body || '').split('\n').filter(function (l) { return /^\s*☐/.test(l); }).map(function (l) { return l.replace(/^\s*☐\s*/, '').trim(); }); }
  function isChecklist(it) { return linesOf(it).length > 0; }
  // 하이탑: 체크 상태를 broker_checklist_states 표에 매물 이름별로 저장(어느 기기에서나 보임, 2026-12-30 소장님 선택).
  // 케이탑: 하이탑 서버 안 케이탑 전용 표(ktop_checklist_states)에 서버 함수 ktop-checklist로 저장한다.
  //   케이탑 로그인만 통과하고, 하이탑 체크와는 서로 안 보인다.
  var SERVER = true, serverCache = {};
  var KTOP_FN = 'https://xaxbkdnrzsghsabkdvzj.supabase.co/functions/v1/ktop-checklist';
  var HITOP_PUB = 'sb_publishable_gqNFRMHb6yYKvqFnQurPKQ_7gGhURVd';
  async function ktopCall(method, body) {
    var s = await hitopAuthClient.auth.getSession();
    if (!s.data || !s.data.session) throw new Error('login');
    var r = await fetch(KTOP_FN + (method === 'GET' ? '?room=' + scope : ''), {
      method: method, headers: { apikey: HITOP_PUB, Authorization: 'Bearer ' + s.data.session.access_token, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000)
    });
    if (!r.ok) throw new Error('http ' + r.status);
    return r.json();
  }
  function saveRow(name, checks) {
    if (IS_KTOP) return ktopCall('POST', { room: scope, name: name, checks: checks || {} }).then(function () { return {}; }, function () { return { error: true }; });
    return checks && Object.keys(checks).length
      ? hitopAuthClient.from('broker_checklist_states').upsert({ room: scope, name: name, checks: checks, updated_at: new Date().toISOString() }, { onConflict: 'room,name' })
      : hitopAuthClient.from('broker_checklist_states').delete().eq('room', scope).eq('name', name);
  }
  async function listRows() {
    if (IS_KTOP) { try { return { data: await ktopCall('GET') }; } catch (e) { return { error: e }; } }
    return hitopAuthClient.from('broker_checklist_states').select('name,checks').eq('room', scope);
  }
  function readLocal() { try { return JSON.parse((typeof OfficeStorage !== 'undefined' ? OfficeStorage.local.getItem(STORE) : localStorage.getItem(STORE)) || '{}') || {}; } catch (e) { return {}; } }
  function writeLocal(v) { try { var t = JSON.stringify(v); if (typeof OfficeStorage !== 'undefined') OfficeStorage.local.setItem(STORE, t); else localStorage.setItem(STORE, t); return true; } catch (e) { return false; } }
  function readStore() { return SERVER ? serverCache : readLocal(); }
  function writeStore(v, name) {
    if (!SERVER) return writeLocal(v);
    serverCache = v; persist(name); return true;
  }
  var saving = {};
  function persist(name) {
    var checks = serverCache[name];
    var run = (saving[name] || Promise.resolve()).then(function () {
      return Promise.resolve(saveRow(name, checks)).then(function (r) { if (r && r.error) toast('체크를 서버에 저장하지 못했어요. 다시 눌러 주세요.'); });
    }).catch(function () { toast('체크를 서버에 저장하지 못했어요. 다시 눌러 주세요.'); });
    saving[name] = run; return run;
  }
  async function loadServerChecks() {
    if (!SERVER) return;
    var r = await listRows();
    if (r.error) { SERVER = false; toast('서버 체크를 불러오지 못해 이 기기에 저장해요.'); return; }
    serverCache = {}; (r.data || []).forEach(function (x) { serverCache[x.name] = x.checks || {}; });
    // 이 기기에 먼저 저장해 둔 체크가 있으면 서버로 합치고 기기 쪽은 비운다.
    var local = readLocal(), names = Object.keys(local);
    if (!names.length) return;
    var ok = true;
    for (var i = 0; i < names.length; i++) {
      var n = names[i]; serverCache[n] = Object.assign({}, serverCache[n] || {}, local[n] || {});
      var w = await saveRow(n, serverCache[n]);
      if (w.error) ok = false;
    }
    if (ok) { try { (typeof OfficeStorage !== 'undefined' ? OfficeStorage.local : localStorage).removeItem(STORE); } catch (e) {} }
  }
  function curName() { var el = box.querySelector('#bgdCkName'); return (el && el.value.trim()) || '이름 없는 매물'; }
  function ckKey(it, i) { return it.title + '|' + i; }
  function checklistHtml(s) {
    var store = readStore(), names = Object.keys(store).filter(function (n) { return n !== '이름 없는 매물'; }).sort(function (a, b) { return a.localeCompare(b, 'ko'); });
    return '<details class="bgd-sec" data-bgd-checklist open><summary>' + esc(s.name) + '<small>' + s.list.length + '개</small></summary>' +
      '<div class="bgd-ckbar"><input type="text" id="bgdCkName" list="bgdCkNames" placeholder="매물 이름 (예: 월롱면 ○○공장)" aria-label="체크할 매물 이름" autocomplete="off">' +
      '<datalist id="bgdCkNames">' + names.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
      '<span class="bgd-prog" id="bgdCkProg"></span><button type="button" class="bgd-btn" data-bgd-reset>처음부터</button><button type="button" class="bgd-btn" data-bgd-print>인쇄용 A4</button></div>' +
      '<p class="bgd-note" style="margin:0 0 10px 16px">매물 이름을 넣고 체크하면 매물마다 따로 남아요. ' + (SERVER ? '체크는 ' + (IS_KTOP ? '케이탑' : '하이탑') + ' 전용 저장 칸에 저장돼 다른 컴퓨터·휴대폰에서도 보여요.' : '체크는 이 컴퓨터(브라우저)에만 저장돼요.') + '</p>' +
      s.list.map(function (it) {
        var ls = linesOf(it);
        if (!ls.length) return '<details class="bgd-it"><summary class="bgd-it-h" style="cursor:pointer"><b>' + esc(it.title) + '</b><small>펼치기</small></summary><p class="bgd-tx">' + esc(it.body) + '</p></details>';
        return '<div class="bgd-it"><div class="bgd-it-h"><b>' + esc(it.title) + '</b><small data-bgd-cnt="' + esc(it.title) + '"></small></div><ul class="bgd-cl">' +
          ls.map(function (l, i) { return '<li><label><input type="checkbox" data-bgd-ck="' + esc(ckKey(it, i)) + '"><span>' + esc(l) + '</span></label></li>'; }).join('') + '</ul></div>';
      }).join('') + '</details>';
  }
  function refreshChecks() {
    var wrap = box.querySelector('[data-bgd-checklist]'); if (!wrap) return;
    var saved = readStore()[curName()] || {}, boxes = wrap.querySelectorAll('[data-bgd-ck]'), done = 0;
    boxes.forEach(function (c) { c.checked = !!saved[c.dataset.bgdCk]; if (c.checked) done++; });
    wrap.querySelector('#bgdCkProg').textContent = '체크 ' + done + ' / ' + boxes.length;
    wrap.querySelectorAll('[data-bgd-cnt]').forEach(function (el) {
      var t = el.dataset.bgdCnt, cs = Array.prototype.filter.call(boxes, function (c) { return c.dataset.bgdCk.indexOf(t + '|') === 0; });
      el.textContent = cs.filter(function (c) { return c.checked; }).length + ' / ' + cs.length;
    });
  }
  function printChecklist() {
    var list = items.filter(function (it) { return it.section === CHECK_SECTION && isChecklist(it); });
    var nameEl = box.querySelector('#bgdCkName'), name = nameEl ? nameEl.value.trim() : '';
    var brand = OfficeConfig.id === 'hitop' ? '하이탑부동산 031-949-8969' : (OfficeConfig.label || '');
    var title = scope === 'factory' ? '공장·창고 중개 확인 체크리스트' : '상가 중개 확인 체크리스트';
    var w = window.open('', '_blank'); if (!w) { toast('팝업이 막혀 인쇄 화면을 열지 못했어요. 팝업 허용 뒤 다시 눌러 주세요.'); return; }
    w.document.write('<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>' +
      '@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font-family:"Pretendard","Malgun Gothic",sans-serif;color:#111;margin:0;font-size:9.6pt}' +
      'h1{font-size:15pt;margin:0 0 6px}.meta{display:grid;grid-template-columns:2fr 1fr 1fr;gap:8px;margin:0 0 8px}.meta div{border-bottom:1px solid #333;padding:4px 0;font-size:9.6pt}' +
      '.cols{columns:2;column-gap:8mm}.st{break-inside:avoid;margin:0 0 6px}.st h2{font-size:10.5pt;margin:0 0 3px;padding:2px 6px;background:#eef2f7;border-left:3px solid #13294b}' +
      'ul{list-style:none;margin:0;padding:0}li{display:flex;gap:5px;line-height:1.35;margin:0 0 2.5px}li i{flex:none;width:10px;height:10px;border:1.2px solid #222;margin-top:2px}' +
      '.memo{border:1px solid #999;height:20mm;margin-top:6px;padding:4px;font-size:8.5pt;color:#666}.ft{margin-top:6px;border-top:1.5px solid #13294b;padding-top:4px;text-align:center;font-weight:700;font-size:10pt}' +
      '.bar{margin:0 0 10px}.bar button{font:inherit;padding:6px 14px}@media print{.bar{display:none}}</style></head><body>' +
      '<div class="bar"><button onclick="print()">인쇄하기</button></div>' +
      '<h1>' + esc(title) + '</h1><div class="meta"><div>매물명: ' + esc(name) + '</div><div>날짜:</div><div>담당:</div></div><div class="cols">' +
      list.map(function (it) { return '<div class="st"><h2>' + esc(it.title) + '</h2><ul>' + linesOf(it).map(function (l) { return '<li><i></i><span>' + esc(l) + '</span></li>'; }).join('') + '</ul></div>'; }).join('') +
      '</div><div class="memo">메모</div><div class="ft">' + esc(brand) + '</div></body></html>');
    w.document.close();
  }
  box.addEventListener('change', function (e) {
    var c = e.target.closest('[data-bgd-ck]');
    if (c) { var st = readStore(), n = curName(); st[n] = st[n] || {}; if (c.checked) st[n][c.dataset.bgdCk] = true; else delete st[n][c.dataset.bgdCk]; if (!Object.keys(st[n]).length) delete st[n]; if (!writeStore(st, n)) toast('체크를 저장하지 못했어요.'); refreshChecks(); return; }
    if (e.target.id === 'bgdCkName') refreshChecks();
  });
  box.addEventListener('input', function (e) { if (e.target.id === 'bgdCkName') refreshChecks(); });
  async function load() {
    var s = await hitopAuthClient.auth.getSession();
    if (!s.data || !s.data.session) { box.querySelector('.bgd-note').textContent = '로그인 후 볼 수 있어요.'; return; }
    if (IS_KTOP) {
      var r = await fetch('https://xaxbkdnrzsghsabkdvzj.supabase.co/functions/v1/shared-reference-data?table=broker_guides', {
        headers: { apikey: 'sb_publishable_gqNFRMHb6yYKvqFnQurPKQ_7gGhURVd', Authorization: 'Bearer ' + s.data.session.access_token }, signal: AbortSignal.timeout(25000)
      });
      if (!r.ok) { box.querySelector('.bgd-note').textContent = '중개 가이드를 불러오지 못했어요. 새로고침해 주세요.'; return; }
      var all = await r.json();
      items = (Array.isArray(all) ? all : []).filter(function (x) { return x.room === scope; }).sort(function (a, b) {
        return (a.section_order - b.section_order) || (a.sort_order - b.sort_order) || String(a.title).localeCompare(String(b.title), 'ko');
      });
    } else {
      var res = await hitopAuthClient.from('broker_guides').select('id,section,section_order,title,body,sort_order,doc_url').eq('room', scope)
        .order('section_order', { ascending: true }).order('sort_order', { ascending: true }).order('title', { ascending: true });
      if (res.error) { box.querySelector('.bgd-note').textContent = '중개 가이드를 불러오지 못했어요. 새로고침해 주세요.'; return; }
      items = res.data || [];
    }
    if (items.some(function (it) { return it.section === CHECK_SECTION; })) await loadServerChecks();
    var sections = [];
    items.forEach(function (it) { var s = sections.find(function (x) { return x.name === it.section; }); if (!s) sections.push(s = { name: it.section, list: [] }); s.list.push(it); });
    var html = sections.map(function (s) {
      if (s.name === CHECK_SECTION && s.list.some(isChecklist)) return checklistHtml(s);
      return '<details class="bgd-sec"><summary>' + esc(s.name) + '<small>' + s.list.length + '개</small></summary>' + s.list.map(function (it) {
        return '<div class="bgd-it"><div class="bgd-it-h"><b>' + esc(it.title) + '</b>' +
          '<button type="button" class="bgd-btn" data-bgd-copy="' + it.id + '">복사</button>' +
          (it.doc_url && /^https:\/\/docs\.google\.com\//.test(it.doc_url) ? '<a class="bgd-btn" href="' + esc(it.doc_url) + '" target="_blank" rel="noopener">문서</a>' : '') +
          '</div><p class="bgd-tx">' + esc(it.body) + '</p></div>';
      }).join('') + '</details>';
    }).join('');
    box.querySelector('.bgd-note').outerHTML = html || '<p class="bgd-note">아직 정리된 가이드가 없어요.</p>';
    refreshChecks();
    // 매물관리 메인의 '중개 가이드' 버튼으로 들어오면 첫 묶음을 펼치고 가이드 칸으로 이동한다.
    if (location.hash === '#broker-guide') {
      var first = box.querySelector('.bgd-sec'); if (first) first.open = true;
      box.scrollIntoView({ block: 'start' });
    }
  }
  box.addEventListener('click', function (e) {
    if (e.target.closest('[data-bgd-print]')) { printChecklist(); return; }
    if (e.target.closest('[data-bgd-reset]')) { var n = curName(); if (!confirm("'" + n + "' 체크를 모두 지우고 처음부터 할까요?")) return; var st = readStore(); delete st[n]; writeStore(st, n); refreshChecks(); toast('처음부터 다시 체크할 수 있어요.'); return; }
    var b = e.target.closest('[data-bgd-copy]'); if (!b) return;
    var it = items.find(function (x) { return String(x.id) === b.dataset.bgdCopy; }); if (!it) return;
    copyText(it.title + '\n' + it.body).then(function () { toast('복사했어요.'); b.textContent = '복사됨'; setTimeout(function () { b.textContent = '복사'; }, 1500); }, function () { toast('복사하지 못했어요. 글을 길게 눌러 복사해 주세요.'); });
  });
  load().catch(function () { var n = box.querySelector('.bgd-note'); if (n) n.textContent = '중개 가이드를 불러오지 못했어요. 새로고침해 주세요.'; });
})();
