(function () {
  'use strict';
  const $ = id => document.getElementById(id), S = window.UnitSearch;
  const params = new URLSearchParams(location.search);
  const LIMIT = 40;
  let buildings = [], rows = [], unit = 'm2', active = null, planTurn = 0, shown = [];

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const floorLabel = key => key.startsWith('B') ? '지하' + key.slice(1) + '층' : key + '층';
  const floorSort = key => key.startsWith('B') ? -Number(key.slice(1)) : Number(key);
  const roomLabel = r => /호$/.test(r) ? r : r + '호';
  const roomsLabel = r => r.rooms ? r.rooms.map(roomLabel).join(' + ') : roomLabel(r.room);
  const both = v => v ? `${v.toFixed(2)}㎡ (${(v / S.PY).toFixed(2)}평)` : '자료 없음';
  const keyOf = r => r.bid + '|' + (r.rooms || [r.room]).join('+');

  async function load() {
    const { data, error } = await hitopAuthClient.auth.getSession();
    if (error || !data.session) { hitopRedirectToLogin(); return false; }
    hitopApplyAuthHeader(data.session);
    const [resources, floors, res] = await Promise.all([getDriveResources(), getAllBuildingFloors(),
      fetchWithTimeout(SUPABASE_URL + '/rest/v1/buildings?select=local_id,name,units', { headers }), getDriveCategories()]);
    if (!res.ok) throw new Error('건물 호실 조회 실패');
    const records = await res.json(), used = new Set(), norm = v => String(v || '').replace(/\s+/g, '');
    HitopResourceRooms.visible(resources, 'commercial').forEach(r => {
      const rec = records.find(x => x.local_id === r.id) || records.find(x => norm(x.name) === norm(r.name));
      if (!rec || used.has(rec.local_id) || !Array.isArray(rec.units) || !rec.units.length) return;
      used.add(rec.local_id);
      const b = { id: r.id, name: r.name, category: r.category || '기타', units: rec.units, floors: floors.filter(f => f.building_id === r.id) };
      buildings.push(b);
      rec.units.forEach(u => {
        const room = String(u.호수 || '').trim(), net = S.area(u, '전용'), gross = S.area(u, '분양');
        if (room && (net || gross)) rows.push({ bid: b.id, building: b.name, room, floor: S.floorOf(u), net, gross, u });
      });
    });
    return true;
  }

  function fillChoices() {
    const box = $('fBuilding'), groups = new Map();
    buildings.forEach(b => { if (!groups.has(b.category)) groups.set(b.category, []); groups.get(b.category).push(b); });
    [...groups.keys()].sort((a, b) => (b === '운정역 상가') - (a === '운정역 상가') || a.localeCompare(b, 'ko')).forEach(name => {
      const g = document.createElement('optgroup'); g.label = name;
      groups.get(name).sort((a, b) => a.name.localeCompare(b.name, 'ko')).forEach(b => g.append(new Option(b.name, b.id)));
      box.append(g);
    });
    const want = params.get('id'); if (want && buildings.some(b => b.id === want)) box.value = want;
    fillFloors(params.get('floor') || '');
  }
  function fillFloors(want) {
    const bid = $('fBuilding').value, keys = [...new Set(rows.filter(r => !bid || r.bid === bid).map(r => r.floor).filter(Boolean))].sort((a, b) => floorSort(a) - floorSort(b));
    $('fFloor').replaceChildren(new Option('전체 층', ''), ...keys.map(k => new Option(floorLabel(k), k)));
    if (keys.includes(want)) $('fFloor').value = want;
  }
  function setUnit(next) {
    unit = next;
    document.querySelectorAll('[data-unit]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.unit === unit)));
    document.querySelectorAll('.us-suffix').forEach(n => { n.textContent = unit === 'py' ? '평' : '㎡'; });
  }

  function badge(u) { const s = CleanPlan.occupancy(u); return el('span', 'us-badge ' + ({ 임차중: 'rent', 공실: 'vacant', 매매가능: 'sale' }[s] || ''), s); }
  function card(r) {
    const n = el('button', 'us-item'); n.type = 'button'; n.dataset.key = keyOf(r);
    const top = el('span', 'us-top'); top.append(el('strong', '', `${r.building} ${roomsLabel(r)}`), el('span', 'us-floor', r.floor ? floorLabel(r.floor) : ''));
    const units = r.parts ? r.parts.map(p => p.u) : [r.u];
    if (!r.parts) top.append(badge(r.u));
    const size = el('span', 'us-size', `전용 ${both(r.net)} · 분양 ${both(r.gross)}`);
    const biz = [...new Set(units.map(u => String(u.현업종 || '').trim()).filter(Boolean))].join(', ');
    n.append(top, size);
    if (biz || r.why) n.append(el('span', 'us-biz', [biz, r.why].filter(Boolean).join(' · ')));
    n.addEventListener('click', () => { select(r); if (matchMedia('(max-width:900px)').matches) $('planCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    return n;
  }
  function group(title, note, list) {
    if (!list.length) return;
    const box = el('section', 'us-group'), head = el('h2', '', title); head.append(el('span', '', `${list.length}개`));
    box.append(head); if (note) box.append(el('p', 'us-note', note));
    list.slice(0, LIMIT).forEach(r => box.append(card(r)));
    if (list.length > LIMIT) box.append(el('p', 'us-note', `가까운 순서로 ${LIMIT}개만 보여줍니다. 층이나 건물을 고르면 더 좁혀집니다.`));
    $('results').append(box);
  }
  function run() {
    const q = { bid: $('fBuilding').value, floor: $('fFloor').value, net: $('fNet').value.trim(), gross: $('fGross').value.trim(), unit, combine: $('fCombine').checked };
    $('results').replaceChildren(); shown = [];
    if (!S.range(q.net, unit) && !S.range(q.gross, unit)) {
      $('message').textContent = `${buildings.length}개 건물 ${rows.length.toLocaleString('ko-KR')}개 호실에서 찾습니다. 전용면적이나 계약면적을 넣어 주세요.`;
      clearPlan('면적을 넣으면 찾은 호실의 위치를 도면에 표시합니다.'); return;
    }
    const f = S.search(rows, q), few = f.match.length;
    const near = few ? [] : f.near.slice(0, 12), combo = f.combo.slice(0, 20);
    $('message').textContent = few === 1 ? (f.exact ? '한 호실로 좁혀졌습니다. 가장 유력한 호실입니다.' : '후보가 1개입니다. 소수점까지 넣으면 더 정확합니다.')
      : few > 1 ? `후보가 ${few}개입니다. ` + (f.exact ? '면적이 같은 호실이니 도면에서 위치를 확인하세요.' : '소수점까지 넣으면 더 좁혀집니다.')
      : f.part.length || near.length || combo.length ? '꼭 맞는 호실은 없습니다. 아래 비슷한 후보를 확인하세요.' : '맞는 호실이 없습니다. 층을 "전체 층"으로 바꾸거나 숫자를 확인해 주세요.';
    group('면적 일치', '', f.match);
    group('한쪽 면적만 일치', '광고마다 계약면적을 다르게 적는 경우가 있어 함께 보여줍니다.', few ? [] : f.part);
    group('비슷한 면적', '3% 안쪽으로 차이 나는 호실입니다.', near);
    group('여러 호실을 합친 면적', '번호가 이어진 2~5개 호실을 더한 값입니다. 통임대일 때 참고하세요.', combo);
    shown = [...f.match, ...(few ? [] : f.part), ...near, ...combo];
    const keep = shown.find(r => active && keyOf(r) === keyOf(active));
    if (shown.length) select(keep || shown[0]); else clearPlan('표시할 호실이 없습니다.');
  }

  function clearPlan(text) { active = null; planTurn++; $('planTitle').textContent = '도면 위치'; $('planLinks').replaceChildren(); $('plan').replaceChildren(el('p', 'us-empty', text)); $('planNote').textContent = ''; }
  async function select(r) {
    active = r; const turn = ++planTurn, b = buildings.find(x => x.id === r.bid);
    document.querySelectorAll('.us-item').forEach(n => { const on = n.dataset.key === keyOf(r); n.classList.toggle('on', on); n.setAttribute('aria-pressed', String(on)); });
    $('planTitle').textContent = `${r.building} ${r.floor ? floorLabel(r.floor) : ''} · ${roomsLabel(r)}`;
    const links = $('planLinks'), link = (text, href) => { const a = el('a', 'us-btn', text); a.href = href; links.append(a); };
    links.replaceChildren();
    const fl = b.floors.find(x => CleanPlan.keysOf(x.floor_number).includes(r.floor));
    if (fl) link('현황보기', 'floor-status.html?' + new URLSearchParams({ id: b.id, floorId: fl.id, floor: r.floor }));
    link('건물 상세', HitopResourceRooms.detailUrl('building-detail.html', b.id, 'commercial') + '#unitStatus');
    const lid = (r.parts ? r.parts.map(p => p.u) : [r.u]).map(u => u.listing_id).find(Boolean);
    if (lid) link('우리 매물보기', 'detail.html?id=' + encodeURIComponent(lid));
    const plan = await CleanPlan.find(b.name).catch(() => null); if (turn !== planTurn) return;
    const clean = CleanPlan.floorOf(plan, r.floor), rooms = r.rooms || [r.room];
    if (clean) {
      const same = shown.filter(x => !x.rooms && x.bid === r.bid && x.floor === r.floor).map(x => x.room).filter(x => !rooms.includes(x));
      $('plan').innerHTML = CleanPlan.markup(clean, { units: b.units, picks: rooms, marks: same, title: $('planTitle').textContent });
      $('planNote').textContent = same.length ? '진한 노란색이 고른 호실, 연한 노란색은 같은 층의 다른 후보입니다. 눌러서 바꿀 수 있습니다.' : '노란색이 찾은 호실입니다.';
      return;
    }
    $('planNote').textContent = '';
    if (!fl || !fl.cloudinary_url || /\.pdf(\?|$)/i.test(fl.cloudinary_url)) { $('plan').replaceChildren(el('p', 'us-empty', '이 층은 등록된 도면이 없습니다.')); return; }
    $('plan').replaceChildren(el('p', 'us-empty', '원본도면을 불러오는 중...'));
    try {
      const url = FloorImage.isDrive(fl.cloudinary_url) || FloorImage.isPrivate(fl.cloudinary_url) ? await FloorImage.resolve(fl) : fl.cloudinary_url;
      if (turn !== planTurn) return;
      const img = el('img'); img.src = url; img.alt = `${r.building} ${floorLabel(r.floor)} 원본도면`; $('plan').replaceChildren(img);
      $('planNote').textContent = '이 건물은 원본도면만 있어 호실 자리를 색으로 표시하지 못합니다.';
    } catch (e) { if (turn === planTurn) $('plan').replaceChildren(el('p', 'us-empty', '도면을 불러오지 못했습니다.')); }
  }

  function paste() {
    const p = S.parse($('fPaste').value, buildings.map(b => b.name));
    if (!p.net && !p.gross && !p.floor && !p.building) return;
    if (p.building) $('fBuilding').value = buildings.find(b => b.name === p.building).id;
    if (p.building || p.floor || p.net || p.gross) fillFloors(p.floor || ''); // 새 매물을 붙여넣으면 앞 매물의 층은 지운다
    if (p.net || p.gross) { setUnit(p.unit || 'm2'); $('fNet').value = p.net || ''; $('fGross').value = p.gross || ''; }
    run();
  }

  let timer = 0; const later = () => { clearTimeout(timer); timer = setTimeout(run, 180); };
  $('fPaste').addEventListener('input', paste);
  $('fBuilding').addEventListener('change', () => { fillFloors($('fFloor').value); run(); });
  $('fFloor').addEventListener('change', run); $('fCombine').addEventListener('change', run);
  $('fNet').addEventListener('input', later); $('fGross').addEventListener('input', later);
  document.querySelectorAll('[data-unit]').forEach(b => b.addEventListener('click', () => { setUnit(b.dataset.unit); run(); }));
  $('searchForm').addEventListener('submit', e => { e.preventDefault(); clearTimeout(timer); run(); });
  $('fReset').addEventListener('click', () => { $('searchForm').reset(); setUnit('m2'); fillFloors(''); run(); $('fPaste').focus(); });
  const pick = e => { const g = e.target.closest('.cp-room[data-room]'); if (!g || !active) return false; const r = shown.find(x => !x.rooms && x.bid === active.bid && x.room === g.dataset.room); if (r) select(r); return !!r; };
  $('plan').addEventListener('click', pick);
  $('plan').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && pick(e)) e.preventDefault(); });

  (async () => {
    try { if (!(await load())) return; fillChoices(); $('searchForm').inert = false; run(); if (matchMedia('(min-width:901px)').matches) $('fPaste').focus(); }
    catch (e) { $('message').textContent = '불러오지 못했습니다: ' + e.message; }
  })();
})();
