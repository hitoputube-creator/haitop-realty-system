/* 운정역 상권분석 (내부용)
 * - buildings.units(상가자료)를 읽기만 합니다. 업종 분류만 shop_biz_categories 표에 저장합니다.
 * - 이 저장소는 공개이므로 상호·소유주·연락처는 이 파일에 적지 않습니다. 상호는 모두 로그인 뒤 DB에서 읽습니다.
 */
(function () {
  'use strict';
  // [상가자료 건물명, 와동동 지번, 위도, 경도]
  const BUILDINGS = [
    ['더운정퍼스트','1436',37.727779,126.762629],['월드플러스','1440',37.726538,126.762038],['송림로데오','1434',37.727717,126.762017],
    ['유은8차','1454-1',37.72865,126.761228],['월드10차','1423-2',37.724976,126.761516],['프라임타워','1469-1',37.728261,126.763612],
    ['송림메디컬','1450-1',37.726997,126.763176],['월드12차','1431-1',37.726069,126.761463],['명품3차','1466-1',37.728742,126.763672],
    ['월드로데오','1438',37.727349,126.762023],['유은 9차','1460',37.728574,126.761894],['클래스원','1454-2',37.728333,126.761259],
    ['아름터타워','1458-1',37.729259,126.763761],['월드15차','1462',37.728872,126.762223],['홍원빌딩','1437',37.727317,126.762614],
    ['월드9차','1426',37.724576,126.761918],['엠버418','1454',37.729104,126.761154],['현해프라자','1464-1',37.728216,126.762742],
    ['덕진프라자','1426-1',37.724518,126.762283],['월드스퀘어','1456-3',37.729315,126.76291],['SUN메디컬','1423-1',37.725271,126.761521],
    ['트윈타워 1차','1442',37.726054,126.762031],['트윈타워 2차','1443',37.72599,126.762419],['디에이블','1456-1',37.729356,126.762158],
    ['브릭스','1464',37.728425,126.762775],['남광하우스토리','1431',37.726522,126.76142],
    ['센트럴하이뷰','1433'],['레이크필드위버젠','1433-1'],['해품가','1458']
  ];
  const CATS = { 뷰티:['뷰티·관리','#FADCE6'], 사무:['사무실·기타','#E3E6EA'], 음식:['음식점','#FFE0C2'], 주점:['주점·노래·오락','#E4D7F5'],
    생활:['생활서비스','#D9EFE9'], 소매:['소매·편의','#FFF1B8'], 부동산:['부동산','#D6E4F7'], 카페:['카페·디저트','#EBDCCB'],
    금융:['금융·전문사무','#CFE3EE'], 운동:['운동·레저','#D5EDC4'], 의료:['병의원·약국','#F9CFCB'], 학원:['학원·교육','#CDE0FF'] };
  // 표에 없는 새 상호는 흔한 낱말로 먼저 짐작하고, 틀리면 화면에서 고칩니다.
  const GUESS = [['의료',/약국|한의원|치과|내과|외과|피부과|병원|의원/],['부동산',/부동산|공인중개/],['카페',/커피|카페|디저트|베이커리|케이크/],
    ['학원',/학원|교습|스터디|피아노|공방/],['운동',/필라테스|요가|골프|PT|휘트니스|피트니스|헬스|당구|태권도|댄스/i],
    ['주점',/노래|가라오케|클럽|홀덤|호프|포차|맥주|이자카야|PC방|오락/i],['뷰티',/네일|헤어|눈썹|뷰티|피부|에스테틱|왁싱|태닝|미용|테라피|마사지|두피|스파$/],
    ['금융',/세무|법무|노무|관세|보험|은행|금고|손해|화재|생명/],['소매',/편의점|마트|안경|휴대폰|핸드폰|꽃|전자담배|의류|정육|통신|복권/],
    ['음식',/식당|김밥|국밥|국수|우동|짬뽕|치킨|피자|갈비|고기|냉면|초밥|횟집|족발|보쌈|떡볶이|순대|음식점/],['생활',/세탁|빨래|사진|여행|상담|반려|애견|키즈/]];
  // 2026-12-22 현장 안내판 확인 이후에 고친 호실은 상가자료의 공실 표시를 그대로 믿습니다.
  const CHECKED_AT = Date.parse('2026-12-21T15:00:00Z');
  const BANDS = [['지하', f => f < 0], ['1층', f => f === 1], ['2층', f => f === 2], ['3~5층', f => f >= 3 && f <= 5], ['6층 이상', f => f >= 6]];
  const $ = id => document.getElementById(id);
  const REST = SUPABASE_URL + '/rest/v1/';
  let data = [], cats = new Map(), notes = new Map(), resources = [], pick = '', current = '', guest = false, map = null, overlays = [], editing = null;

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const clean = v => String(v == null ? '' : v).replace(/\s*\n\s*/g, ' ').trim();
  const catOf = name => cats.get(name) || (GUESS.find(g => g[1].test(name)) || ['사무'])[0];
  const floorOf = room => { const s = clean(room).toUpperCase(); const m = s.match(/\d+/); if (/^(B|지하|-)/.test(s)) return -1; return m ? Math.max(1, Math.floor(Number(m[0]) / 100)) : 1; };
  const floorName = f => f < 0 ? '지하' : f + '층';
  const roomName = r => /호$/.test(r) ? r : r + '호';
  const say = text => { $('anMessage').textContent = text; };

  function tenantKey(name, room) {   // 한 업체가 여러 호실·층을 쓰면 한 곳으로 셉니다.
    if (name === '사무실') return name + room;
    const base = name.replace(/[(（].*/, '').trim() || name, first = base.split(' ')[0];
    return first.length >= 4 ? first : base;   // 앞 낱말이 같은 지점·부속시설도 한 곳
  }
  function stateOf(u, name, building, floor) {
    const s = clean(u.공실여부), fresh = Date.parse(u.updated_at) >= CHECKED_AT;
    if (name && s !== '공실' && s && !/공실/.test(name)) return /예정/.test(name) ? 'plan' : /^관리실$/.test(name) ? 'office' : 'open';
    if (!s || notes.has(building + '|0') && !fresh || s === '임차중') return 'check';
    if (!fresh && (notes.has(building + '|' + floor) )) return 'check';
    return 'empty';
  }
  function build(records) {
    data = BUILDINGS.map(([name, lot, lat, lng]) => {
      const rec = records.find(r => r.name === name) || records.find(r => r.local_id === name);
      const units = (rec && Array.isArray(rec.units) ? rec.units : []).map(u => {
        const room = clean(u.호수), biz = clean(u.현업종), floor = floorOf(room);
        return { room, biz, floor, area: Number(u.전용_평) || 0, state: stateOf(u, biz, name, floor) };
      }).sort((a, b) => a.floor - b.floor || a.room.localeCompare(b.room, 'ko', { numeric: true }));
      return { name, lot, lat, lng, units };
    });
    tally();
  }
  function tally() {
    data.forEach(b => {
      const seen = new Map(); b.byFloor = {}; b.byCat = {}; b.count = { open: 0, empty: 0, check: 0, plan: 0, office: 0 };
      b.units.forEach(u => {
        b.count[u.state]++;
        if (u.state !== 'open') return;
        u.cat = catOf(u.biz);
        const key = tenantKey(u.biz, u.room);
        if (!seen.has(key)) seen.set(key, { cat: u.cat, floors: new Set() });
        seen.get(key).floors.add(u.floor);
      });
      seen.forEach(t => { b.byCat[t.cat] = (b.byCat[t.cat] || 0) + 1; t.floors.forEach(f => { (b.byFloor[f] = b.byFloor[f] || {})[t.cat] = (b.byFloor[f][t.cat] || 0) + 1; }); });
      b.total = seen.size;
    });
  }
  const totals = () => { const t = {}; Object.keys(CATS).forEach(c => { t[c] = data.reduce((n, b) => n + (b.byCat[c] || 0), 0); }); return t; };
  const ranked = o => Object.keys(o).filter(k => o[k]).sort((a, b) => o[b] - o[a]);

  function renderTop() {
    const t = totals(), order = ranked(t), sum = order.reduce((n, c) => n + t[c], 0);
    const count = k => data.reduce((n, b) => n + b.count[k], 0);
    const kpis = [[sum, '영업 업체', ''], [data.filter(b => b.total).length, '업체가 있는 건물', '']];
    if (guest) kpis.push([order.length ? CATS[order[0]][0] : '-', '가장 많은 업종', 'an-kpi-text']);
    else kpis.push([count('open'), '사용 중 호실', ''], [count('empty'), '공실 호실', 'an-kpi-vacant'], [count('check'), '확인 중 호실', 'an-kpi-check']);
    $('anKpis').replaceChildren(...kpis.map(([v, l, tone]) => { const d = el('div', 'an-kpi' + (tone ? ' ' + tone : '')); d.append(el('b', '', typeof v === 'number' ? v.toLocaleString() : v), el('span', '', l)); return d; }));
    $('anChips').replaceChildren(...[''].concat(order).map(c => { const b = el('button', '', c ? CATS[c][0] : '전체 업종'); b.type = 'button'; b.setAttribute('aria-pressed', String(pick === c)); b.onclick = () => choose(c); return b; }));
    const max = Math.max(1, ...order.map(c => t[c]));
    $('anBars').replaceChildren(...order.map((c, idx) => {
      const b = el('button', idx < 3 ? 'an-bar-top' : ''); b.type = 'button'; b.setAttribute('aria-pressed', String(pick === c)); b.onclick = () => choose(pick === c ? '' : c);
      const track = el('span', 'an-bar-track'), bar = el('i'); bar.style.width = t[c] / max * 100 + '%'; track.append(bar);
      b.append(el('span', 'an-bar-name', CATS[c][0]), track, el('em', '', t[c] + '곳 ' + Math.round(t[c] / sum * 100) + '%')); return b;
    }));
  }
  function choose(c) { pick = c; renderTop(); renderPins(); renderDetail(); }

  function row(cells, head) { const tr = el('tr'); cells.forEach(c => { const td = el(head ? 'th' : 'td'); if (c instanceof Node) td.append(c); else td.textContent = c; tr.append(td); }); return tr; }
  function renderTables() {
    const rows = BANDS.map(([label, test]) => {
      const s = {}; data.forEach(b => Object.keys(b.byFloor).forEach(f => { if (test(Number(f))) Object.keys(b.byFloor[f]).forEach(c => { s[c] = (s[c] || 0) + b.byFloor[f][c]; }); }));
      const r = ranked(s); return r.length ? row([label].concat([0, 1, 2, 3].map(i => r[i] ? CATS[r[i]][0] + ' ' + s[r[i]] : ''))) : null;
    }).filter(Boolean);
    const h1 = el('thead'), b1 = el('tbody'); h1.append(row(['층', '1위', '2위', '3위', '4위'], true)); b1.append(...rows); $('anFloorTable').replaceChildren(h1, b1);
    const h2 = el('thead'), b2 = el('tbody');
    h2.append(row(['건물', '업체'].concat(guest ? [] : ['호실', '사용 중', '공실', '확인 중'], ['많은 업종']), true));
    data.slice().sort((a, b) => b.total - a.total).forEach(b => {
      const link = el('button', '', b.name); link.type = 'button'; link.onclick = () => open(b.name);
      const tr = row([link, b.total].concat(guest ? [] : [b.units.length, b.count.open, b.count.empty, b.count.check], [ranked(b.byCat).slice(0, 2).map(c => CATS[c][0]).join(', ') || '-']));
      if (!guest) {
        if (b.count.empty > 0) tr.children[4].classList.add('num-vacant');
        if (b.count.check > 0) tr.children[5].classList.add('num-check');
      }
      b2.append(tr);
    });
    $('anList').replaceChildren(h2, b2);
  }

  function renderDetail() {
    const b = data.find(x => x.name === current); if (!b) return;
    $('anBuilding').value = b.name; $('anDetailTitle').textContent = b.name + ' 층별 배치';
    const memo = notes.get(b.name + '|0');
    $('anDetailInfo').textContent = '와동동 ' + b.lot + ' · 업체 ' + b.total + '곳' + (guest ? '' : ' · 공실 ' + b.count.empty + ' · 확인 중 ' + b.count.check + (memo ? ' · ' + memo : '') + ' · 칸은 호수 순서이며 실제 평면 모양과는 다릅니다.');
    const floors = [...new Set(b.units.map(u => u.floor))].sort((x, y) => y - x), out = [];
    floors.forEach(f => {
      const line = el('div', 'an-floor'); line.append(el('b', '', floorName(f)));
      if (guest) {
        const s = b.byFloor[f]; if (!s) return;
        const tags = el('div', 'an-tags');
        ranked(s).forEach(c => { const t = el('span', 'an-tag' + (pick && pick !== c ? ' dim' : ''), CATS[c][0] + ' ' + s[c]); t.style.background = CATS[c][1]; tags.append(t); });
        line.append(tags); out.push(line); return;
      }
      const cells = el('div', 'an-cells');
      b.units.filter(u => u.floor === f).forEach(u => {
        const c = el('button', 'an-cell' + (u.state === 'empty' ? ' empty' : u.state === 'check' ? ' check' : '') + (pick && u.cat !== pick ? ' dim' : '')); c.type = 'button';
        const body = u.state === 'empty' ? el('span', 'an-status-badge empty', '공실') : u.state === 'check' ? el('span', 'an-status-badge check', '확인 중') : document.createTextNode(u.biz);
        c.append(el('small', '', roomName(u.room) + (u.area ? ' · ' + u.area.toFixed(1) + '평' : '')), body);
        if (u.state === 'open') { c.style.background = CATS[u.cat][1]; c.title = CATS[u.cat][0]; }
        c.onclick = () => showUnit(b, u); cells.append(c);
      });
      line.append(cells);
      const note = notes.get(b.name + '|' + f); if (note) line.append(el('p', 'an-note', '호수 확인할 상호: ' + note));
      out.push(line);
    });
    if (!out.length) out.push(el('p', 'shop-help', guest ? '표시할 업종이 없습니다.' : '등록된 호실이 없습니다.'));
    $('anFloors').replaceChildren(...out);
  }
  function open(name, stay) { current = name; renderDetail(); renderPins(); if (!stay) $('anDetail').scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  function showUnit(b, u) {
    editing = u;
    $('anDlgTitle').textContent = b.name + ' ' + roomName(u.room);
    $('anDlgInfo').textContent = u.state === 'open' ? u.biz : u.state === 'empty' ? '공실' : u.state === 'check' ? '확인 중' + (u.biz ? ' (자료에 남은 상호: ' + u.biz + ')' : '') : u.biz;
    $('anCatLabel').hidden = $('anSave').hidden = u.state !== 'open'; if (u.cat) $('anCat').value = u.cat;
    $('anDlgMsg').textContent = '';
    const r = resources.find(x => x.name === b.name && /상가/.test(x.category || '')) || resources.find(x => x.name === b.name);
    $('anEdit').hidden = !r; if (r) $('anEdit').href = OfficeConfig.urlFor('building-detail.html?id=' + encodeURIComponent(r.id) + '&unit=' + encodeURIComponent(u.room));
    $('anDialog').showModal();
  }
  async function saveCategory(event) {
    event.preventDefault(); if (!editing || editing.state !== 'open') return;
    const name = editing.biz, category = $('anCat').value; $('anSave').disabled = true; $('anDlgMsg').textContent = '저장하는 중...';
    try {
      const res = await fetchWithTimeout(REST + 'shop_biz_categories?on_conflict=biz_name', { method: 'POST', headers: Object.assign({}, headers, { Prefer: 'resolution=merge-duplicates,return=minimal' }), body: JSON.stringify({ biz_name: name, category, updated_at: new Date().toISOString() }) });
      if (!res.ok) throw new Error();
      cats.set(name, category); tally(); renderAll(); $('anDialog').close(); say('업종을 저장했습니다: ' + name + ' → ' + CATS[category][0]);
    } catch (e) { $('anDlgMsg').textContent = '저장하지 못했습니다. 잠시 뒤 다시 눌러주세요.'; }
    $('anSave').disabled = false;
  }
  function search() {
    const q = $('anSearch').value.replace(/\s+/g, '').toLowerCase(), out = [];
    if (q) data.forEach(b => {
      b.units.forEach(u => { if (u.state !== 'empty' && u.biz.replace(/\s+/g, '').toLowerCase().includes(q)) out.push([b.name, b.name + ' ' + roomName(u.room) + ' · ' + u.biz + (u.cat ? ' · ' + CATS[u.cat][0] : '')]); });
      notes.forEach((v, k) => { const [n, f] = k.split('|'); if (n === b.name && f !== '0' && v.replace(/\s+/g, '').toLowerCase().includes(q)) out.push([n, n + ' ' + f + '층 · 호수 확인할 상호: ' + v]); });
    });
    $('anFound').replaceChildren(...(q && !out.length ? [el('span', '', '찾는 상호가 없습니다.')] : out.slice(0, 40).map(([n, t]) => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => open(n); return b; })));
    if (out.length > 40) $('anFound').append(el('span', '', '외 ' + (out.length - 40) + '건. 상호를 더 입력해 좁혀주세요.'));
  }

  function renderPins() {
    if (!map) return;
    overlays.forEach(o => o.setMap(null)); overlays = [];
    data.forEach(b => {
      if (!b.lat) return;
      const n = pick ? b.byCat[pick] || 0 : b.total, size = Math.round(22 + Math.sqrt(n) * (pick ? 4 : 2.2));
      const p = el('button', 'an-pin' + (n ? '' : ' zero') + (b.name === current ? ' on' : '')); p.type = 'button'; p.title = b.name;
      const i = el('i', '', n); i.style.width = i.style.height = size + 'px'; p.append(i, el('span', '', b.name)); p.onclick = () => open(b.name);
      overlays.push(new kakao.maps.CustomOverlay({ map, position: new kakao.maps.LatLng(b.lat, b.lng), content: p, clickable: true, yAnchor: .5, zIndex: b.name === current ? 9 : 2 }));
    });
  }
  function startMap() {
    const key = String(window.HITOP_KAKAO_JS_KEY || '').trim();
    const fail = () => { $('anMap').classList.add('off'); $('anMap').textContent = '카카오맵을 불러오지 못했습니다. 아래 건물 비교 표에서 건물을 누르면 같은 내용을 볼 수 있습니다.'; $('anMapNote').hidden = true; };
    if (!key) return fail();
    const s = document.createElement('script'); s.onerror = fail;
    s.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + encodeURIComponent(key) + '&libraries=services&autoload=false';
    s.onload = () => kakao.maps.load(() => {
      map = new kakao.maps.Map($('anMap'), { center: new kakao.maps.LatLng(37.72692, 126.76245), level: 3 });
      map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
      const names = () => $('anMap').classList.toggle('names', map.getLevel() <= 2);   // 크게 볼 때만 건물 이름을 모두 표시
      kakao.maps.event.addListener(map, 'zoom_changed', names); names(); renderPins();
      const geo = new kakao.maps.services.Geocoder();
      data.filter(b => !b.lat).forEach(b => geo.addressSearch('경기 파주시 와동동 ' + b.lot, (r, st) => { if (st === kakao.maps.services.Status.OK && r[0]) { b.lat = Number(r[0].y); b.lng = Number(r[0].x); renderPins(); } }));
    });
    document.head.appendChild(s);
  }
  function setMode(on) {
    guest = on; document.body.classList.toggle('guest', on);
    $('modeAll').setAttribute('aria-pressed', String(!on)); $('modeGuest').setAttribute('aria-pressed', String(on));
    $('modeHelp').textContent = on ? '상호·호수·공실을 감춘 화면입니다. 손님께 보여주셔도 됩니다.' : '상호와 공실이 보이는 내부용 화면입니다.';
    $('sheetLink').hidden = on || !$('sheetLink').href; if (on) say(''); renderAll();
  }
  function renderAll() { renderTop(); renderTables(); renderDetail(); renderPins(); search(); }

  async function get(path) { const r = await fetchWithTimeout(REST + path, { headers }); if (!r.ok) throw new Error('자료를 불러오지 못했습니다.'); return r.json(); }
  async function init() {
    document.querySelectorAll('.shop-nav a').forEach(a => { a.href = OfficeConfig.urlFor(a.getAttribute('href')); });
    if (OfficeConfig.id !== 'hitop') { say('운정역 상권분석은 하이탑부동산 상가자료로 만든 화면입니다. 하이탑으로 들어오시면 볼 수 있습니다.'); return; }
    try {
      const { data: auth, error } = await hitopAuthClient.auth.getSession();
      if (error || !auth.session) { hitopRedirectToLogin(); return; }
      hitopApplyAuthHeader(auth.session);
      const names = encodeURIComponent('(' + BUILDINGS.map(b => '"' + b[0] + '"').join(',') + ')');
      const [records, c, n, res] = await Promise.all([get('buildings?select=local_id,name,units&name=in.' + names), get('shop_biz_categories?select=biz_name,category&limit=5000'), get('shop_analysis_notes?select=building_name,floor,note'), getDriveResources().catch(() => [])]);
      if (!records.length) throw new Error('상가자료를 볼 권한이 없거나 자료가 없습니다.');
      c.forEach(x => cats.set(x.biz_name, x.category)); n.forEach(x => notes.set(x.building_name + '|' + x.floor, x.note)); resources = res;
      const sheet = res.find(x => /상권 호수배치도/.test(x.name || '') && /^https:\/\/docs\.google\.com\//.test(x.url || '')); if (sheet) $('sheetLink').href = sheet.url;
      build(records);
      $('anBuilding').replaceChildren(...data.map(b => new Option(b.name, b.name))); $('anBuilding').onchange = e => open(e.target.value, true);
      $('anCat').replaceChildren(...Object.keys(CATS).map(k => new Option(CATS[k][0], k)));
      $('modeAll').onclick = () => setMode(false); $('modeGuest').onclick = () => setMode(true);
      $('anSearch').oninput = search; $('anForm').onsubmit = saveCategory; $('anClose').onclick = () => $('anDialog').close();
      current = data[0].name; $('anBody').hidden = false; say(''); setMode(false); startMap();
    } catch (e) { say((e && e.message) || '자료를 불러오지 못했습니다. 새로고침해 주세요.'); }
  }
  init();
})();
