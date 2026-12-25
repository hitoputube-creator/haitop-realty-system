(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const buildingId = params.get('id');
  const floorId = params.get('floorId');
  let building;
  let floor;
  let address = '';
  let buildingName = '';
  let units = [];
  let floorKey = '';
  let availableFloors = [];
  let selectedRoom = '';
  let detailEditing = false;
  let editing = false;
  let zoom = 1;
  let pinch = null;
  let suppressClickUntil = 0;
  const squareMetersPerPyeong = 3.30579;
  const changes = new Map();
  let masks = [];
  let masksDirty = false;
  let masking = false;
  let maskDraft = null;
  let cleanPlan = null;

  // 기본도면이 있는 건물·층이고 '기본도면'을 고른 상태일 때만 그 층의 기본도면을 돌려준다.
  function cleanFloor() {
    return cleanPlan && window.CleanPlan.mode() === 'clean' ? window.CleanPlan.floorOf(cleanPlan, floorKey) : null;
  }
  function renderCleanPlan() {
    const plan = cleanFloor(), box = $('cleanPlan');
    document.querySelector('.status-page').classList.toggle('clean-mode', Boolean(plan));
    $('planCaption').textContent = plan ? '호실을 누르면 오른쪽에 자세한 내용이 나옵니다. 보기 쉽게 정리한 도면이라 치수는 원본도면에서 확인해 주세요.'
      : `${floor.floor_number} 평면도 · ${floorKey}층 호실 현황. 위치를 지정하지 않은 호실은 오른쪽 목록에 표시됩니다.`;
    $('planToggle').hidden = !(cleanPlan && window.CleanPlan.floorOf(cleanPlan, floorKey));
    if (!plan) { box.replaceChildren(); return; }
    box.innerHTML = window.CleanPlan.markup(plan, { units: sameFloorUnits(), selected: selectedRoom, title: `${buildingName} ${floorKey}층 기본도면` });
  }
  function defaultZoom() {
    const phone = window.matchMedia('(max-width:900px)').matches;
    return cleanFloor() ? (phone ? 1.6 : 1) : (phone ? 1 : .75);
  }
  function renderFloorTabs() {
    const tabs = $('floorTabs'), options = [...$('floorChoice').options];
    tabs.replaceChildren();
    options.forEach(option => {
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = option.textContent;
      button.setAttribute('aria-pressed', String(option.value === $('floorChoice').value));
      button.addEventListener('click', () => {
        if (option.value === $('floorChoice').value) return;
        $('floorChoice').value = option.value; $('floorChoice').dispatchEvent(new Event('change'));
      });
      tabs.appendChild(button);
    });
    const usable = options.length > 1 && options.length <= 14;
    tabs.hidden = !usable;
    document.querySelectorAll('#floorChoice,label[for="floorChoice"]').forEach(node => { node.hidden = usable; });
  }

  function message(text) { $('statusMessage').textContent = text; }
  function roomId(unit) { return String(unit.호수 || '').trim(); }

  function floorOfRoom(room) {
    const s = String(room || '').trim();
    const basement = s.match(/^[Bb](\d+)/);
    if (basement) return 'B' + Math.floor(Number(basement[1]) / 100 || Number(basement[1]));
    const number = s.match(/^(\d+)/);
    if (!number) return '';
    const n = Number(number[1]);
    return String(n >= 100 ? Math.floor(n / 100) : n);
  }

  function floorKeys(label) {
    const s = String(label || '').trim();
    const basement = s.match(/(?:지하|[Bb])\s*(\d+)/);
    if (basement) return ['B' + basement[1]];
    const list = s.match(/^\d+\s*층?(?:\s*[.,·/]\s*\d+\s*층?)+$/); // "5.7.8층", "5층,7층,8층"
    if (list) return s.match(/\d+/g);
    const range = s.match(/(\d+)\s*[~～\-]\s*(\d+)/);
    if (range) {
      const first = Number(range[1]), last = Number(range[2]);
      if (last >= first && last - first <= 30) {
        return Array.from({ length:last - first + 1 }, (_, i) => String(first + i));
      }
    }
    const one = s.match(/(\d+)/);
    return one ? [one[1]] : [];
  }

  function isImageFloor(item) {
    return Boolean(item.cloudinary_url) && !/\.pdf(?:\?|$)/i.test(item.cloudinary_url || item.file_name || '');
  }

  function floorSortNumber(key) {
    const basement = String(key).match(/^B(\d+)$/i);
    if (basement) return -Number(basement[1]);
    const number = Number(key);
    return Number.isFinite(number) ? number : Infinity;
  }

  function floorsForBuilding(id) {
    return availableFloors.filter(item => item.building_id === id)
      .sort((a, b) => floorSortNumber(floorKeys(a.floor_number)[0]) -
                      floorSortNumber(floorKeys(b.floor_number)[0]));
  }

  function fillFloorChoice(id) {
    const select = $('floorChoice');
    select.replaceChildren();
    const choices = floorsForBuilding(id)
      .flatMap(item => floorKeys(item.floor_number).map(key => ({ item, key })))
      .sort((a, b) => floorSortNumber(a.key) - floorSortNumber(b.key));
    choices.forEach(({ item, key }) => {
      const option = document.createElement('option');
      option.value = item.id + '|' + key;
      option.textContent = key + '층';
      option.dataset.floorId = item.id;
      option.dataset.floorKey = key;
      select.appendChild(option);
    });
  }

  function navigateTo(nextBuildingId, nextFloor, key) {
    if (detailEditing && !confirm('저장하지 않은 호실 현황 수정을 취소하고 이동할까요?')) return false;
    if (changes.size && !confirm('저장하지 않은 위치 변경을 버리고 이동할까요?')) return false;
    changes.clear();
    const query = new URLSearchParams({ id: nextBuildingId, floorId: nextFloor.id, floor: key });
    location.href = 'floor-status.html?' + query.toString();
    return true;
  }

  function sameFloorUnits() {
    const plan = cleanPlan && window.CleanPlan.floorOf(cleanPlan, floorKey);
    if (plan && plan.all) return units.filter(u => window.CleanPlan.roomsOf(u).some(r => plan.rooms[r]));
    return units.filter(u => floorOfRoom(u.호수) === floorKey);
  }

  function existingPosition(unit) {
    return unit.plan_positions && unit.plan_positions[floor.id] && unit.plan_positions[floor.id][floorKey];
  }

  function positionOf(unit) {
    const key = roomId(unit);
    return changes.has(key) ? changes.get(key) : existingPosition(unit);
  }

  function validPosition(position) {
    return position && Number.isFinite(Number(position.x)) && Number.isFinite(Number(position.y)) &&
      Number(position.x) >= 0 && Number(position.x) <= 100 && Number(position.y) >= 0 && Number(position.y) <= 100;
  }

  function statusOf(unit) { return window.CleanPlan ? window.CleanPlan.occupancy(unit) : (unit.공실여부 || '미확인'); }
  function businessOf(unit) {
    return unit.현업종 || (/^(공실|미확인)$/.test(statusOf(unit)) ? statusOf(unit) : '업종 미입력');
  }
  function displayPrice(current, original) {
    const amount = current !== null && current !== undefined && current !== '' ? current : original;
    if (amount === null || amount === undefined || amount === '') return '—';
    const n = Number(amount);
    return Number.isFinite(n) ? n.toLocaleString('ko-KR') + '만 원' : '—';
  }

  function displayArea(pyeong) {
    if (pyeong === null || pyeong === undefined || pyeong === '') return '—';
    const value = Number(pyeong);
    if (!Number.isFinite(value)) return '—';
    return `${(value * squareMetersPerPyeong).toLocaleString('ko-KR', { minimumFractionDigits:2, maximumFractionDigits:2 })}㎡ (${value.toLocaleString('ko-KR', { minimumFractionDigits:2, maximumFractionDigits:2 })}평)`;
  }

  function renderPins() {
    const layer = $('planPins');
    layer.replaceChildren();
    sameFloorUnits().forEach(unit => {
      const position = positionOf(unit);
      if (!validPosition(position)) return;
      const room = roomId(unit);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'unit-pin' + (statusOf(unit) === '공실' ? ' vacant' :
        statusOf(unit) === '매매가능' ? ' sale' : statusOf(unit) === '미확인' ? ' unknown' : '') + (room === selectedRoom ? ' selected' : '');
      button.style.left = Number(position.x) + '%';
      button.style.top = Number(position.y) + '%';
      button.title = `${room}호 · ${businessOf(unit)} · ${statusOf(unit)}`;
      const number = document.createElement('strong');
      number.textContent = room.endsWith('호') ? room : room + '호';
      const business = document.createElement('span');
      business.textContent = businessOf(unit);
      button.append(number, business);
      button.addEventListener('click', event => { event.stopPropagation(); selectRoom(room); });
      layer.appendChild(button);
    });
  }

  function renderRooms() {
    const list = $('roomList');
    list.replaceChildren();
    const floorUnits = sameFloorUnits();
    if (!floorUnits.length) {
      list.textContent = '이 층의 호실이 아직 등록되지 않았습니다.';
      return;
    }
    floorUnits.forEach(unit => {
      const room = roomId(unit);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'status-room' + (selectedRoom === room ? ' selected' : '');
      const label = document.createElement('strong');
      label.textContent = room.endsWith('호') ? room : room + '호';
      const hint = document.createElement('small');
      hint.textContent = businessOf(unit);
      button.append(label, hint);
      if (!validPosition(positionOf(unit))) {
        const locationHint = document.createElement('small');
        locationHint.className = 'no-position';
        locationHint.textContent = '위치 미설정';
        button.appendChild(locationHint);
      }
      button.addEventListener('click', () => selectRoom(room));
      list.appendChild(button);
    });
  }

  function appendDetail(label, value) {
    const line = document.createElement('div');
    line.className = 'line';
    line.textContent = `${label}: ${value}`;
    $('roomDetail').appendChild(line);
  }

  function rentalFields(unit) { return CommercialPriceCore.status(unit,true)==='분양중' ? {deposit:'보증금',rent:'월차임',label:'분양'} : {deposit:'현_보증금',rent:'현_월세',label:'현재'}; }
  const editableFields = ['현업종', '공실여부', '소유주', '연락처', '분양상태', '보증금', '월차임', '현_보증금', '현_월세', '현_매매가격', '현_매매_VAT', '전용_평', '분양_평'];
  function editableSnapshot(unit) {
    return editableFields.map(key => unit[key] ?? null);
  }
  function editField(form, label, name, value, options) {
    const wrapper = document.createElement('label');
    wrapper.textContent = label;
    const input = document.createElement(options ? 'select' : 'input');
    input.name = name;
    if (options) {
      options.forEach(item => {
        const option = document.createElement('option');
        option.value = item;
        option.textContent = item;
        input.appendChild(option);
      });
    } else if (['보증금','월차임','현_보증금','현_월세','현_매매가격'].includes(name)) {
      input.type = 'number';
      input.min = '0';
      input.step = '1';
      input.placeholder = '비우면 기존 가격 표시';
    } else input.type = name === '연락처' ? 'tel' : 'text';
    input.value = value == null ? '' : String(value);
    wrapper.appendChild(input);
    form.appendChild(wrapper);
  }

  function editArea(form, label, name, value) {
    const wrapper = document.createElement('div');
    wrapper.className = 'status-area-field';
    const title = document.createElement('span');
    title.textContent = label;
    const pair = document.createElement('div');
    pair.className = 'status-area-pair';
    const meters = document.createElement('input');
    meters.type = 'number'; meters.min = '0'; meters.step = 'any';
    meters.name = name + '_m2'; meters.placeholder = '㎡'; meters.setAttribute('aria-label', label + ' 제곱미터');
    const pyeong = document.createElement('input');
    pyeong.type = 'number'; pyeong.min = '0'; pyeong.step = 'any';
    pyeong.name = name; pyeong.placeholder = '평'; pyeong.setAttribute('aria-label', label + ' 평');
    if (value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))) {
      pyeong.value = Number(value).toFixed(2);
      meters.value = (Number(pyeong.value) * squareMetersPerPyeong).toFixed(2);
    }
    meters.addEventListener('input', () => { pyeong.value = meters.value === '' ? '' : (Number(meters.value) / squareMetersPerPyeong).toFixed(2); });
    pyeong.addEventListener('input', () => { meters.value = pyeong.value === '' ? '' : (Number(pyeong.value) * squareMetersPerPyeong).toFixed(2); });
    pair.append(meters, pyeong);
    wrapper.append(title, pair);
    form.appendChild(wrapper);
  }

  function renderEditForm(unit) {
    const box = $('roomDetail');
    const form = document.createElement('form');
    form.className = 'status-edit-form';
    editField(form, '업종', '현업종', unit.현업종);
    editField(form, '상태', '공실여부', statusOf(unit), [...new Set(['임차중', '공실', '매매가능', '미확인', statusOf(unit)])]);
    editField(form, '소유주', '소유주', unit.소유주);
    editField(form, '연락처', '연락처', unit.연락처);
    const rentalKeys = rentalFields(unit);
    editField(form, rentalKeys.label+' 보증금 (만원)', rentalKeys.deposit, unit[rentalKeys.deposit]);
    editField(form, rentalKeys.label+' 월세 (만원)', rentalKeys.rent, unit[rentalKeys.rent]);
    editField(form, '매매가 (만원) · 비우면 분양가 기준', '현_매매가격', unit.현_매매가격);
    editField(form, '매매가 부가세', '현_매매_VAT', unit.현_매매_VAT || '', ['', '별도', '포함']);
    editArea(form, '전용면적', '전용_평', unit.전용_평);
    editArea(form, '분양면적', '분양_평', unit.분양_평);
    const actions = document.createElement('div');
    actions.className = 'status-edit-actions';
    const save = document.createElement('button');
    save.type = 'submit';
    save.className = 'status-button';
    save.textContent = '저장';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'status-button';
    cancel.textContent = '취소';
    cancel.addEventListener('click', () => { detailEditing = false; renderDetail(); });
    actions.append(save, cancel);
    form.appendChild(actions);
    form.addEventListener('submit', event => { event.preventDefault(); saveUnitDetails(unit, form, save); });
    box.appendChild(form);
  }

  // 매물리스트와 연결된 호실이면 매물 쪽에도 같은 내용을 반영한다(자료실 호실 수정 저장과 같은 방식).
  async function syncLinkedListing(unit) {
    if (!unit.listing_id) return false;
    const existing = await getListingById(unit.listing_id);
    if (!existing) return false;
    const money = value => {
      const n = CommercialPriceCore.number(value);
      return n===null ? '' : (n * 10000).toLocaleString('ko-KR');
    };
    const area = value => Number(value) ? Math.round(Number(value) * 100) / 100 : null;
    const data = {
      ...existing,
      shop_status: unit.공실여부 === '공실' || unit.공실여부 === '임차중' ? unit.공실여부 : (existing.shop_status || ''),
      deposit: money(CommercialPriceCore.rental(unit,true).deposit),
      monthlyRent: money(CommercialPriceCore.rental(unit,true).rent),
      owner_name: unit.소유주 || '',
      owner_phone1: unit.연락처 || '',
      exclusiveAreaPy: area(unit.전용_평),
      exclusiveAreaM2: unit.전용_평 ? Math.round(Number(unit.전용_평) * squareMetersPerPyeong * 100) / 100 : null,
      supplyAreaPy: area(unit.분양_평),
      supplyAreaM2: unit.분양_평 ? Math.round(Number(unit.분양_평) * squareMetersPerPyeong * 100) / 100 : null,
      detailDescription: existing.detailDescription || unit.현업종 || '',
      import_unit_snapshot: { ...unit }
    };
    await updateListing(unit.listing_id, data);
    return true;
  }

  async function saveUnitDetails(original, form, saveButton) {
    const room = roomId(original);
    const data = Object.fromEntries(new FormData(form).entries());
    const amount = key => {
      const value = String(data[key] || '').trim();
      if (!value) return null;
      const number = Number(value);
      if (!Number.isFinite(number) || number < 0) throw new Error('금액과 면적은 0 이상의 숫자로 입력해 주세요.');
      return number;
    };
    const area = key => {
      const number = amount(key);
      return number === null ? null : Math.round(number * 100) / 100;
    };
    let values;
    try {
      values = {
        현업종: data.현업종.trim() || null,
        공실여부: data.공실여부 === '미확인' ? null : data.공실여부,
        소유주: data.소유주.trim() || null,
        연락처: data.연락처.trim() || null,
        [rentalFields(original).deposit]: amount(rentalFields(original).deposit),
        [rentalFields(original).rent]: amount(rentalFields(original).rent),
        현_매매가격: amount('현_매매가격'),
        현_매매_VAT: data.현_매매_VAT || null,
        전용_평: area('전용_평'),
        분양_평: area('분양_평')
      };
    } catch (error) { message(error.message); return; }
    saveButton.disabled = true;
    message(`${room}호 내용을 저장하는 중...`);
    try {
      const record = await getBuildingRecord(buildingName);
      if (!record || !Array.isArray(record.units)) throw new Error('건물 호실 데이터를 찾을 수 없습니다.');
      const current = record.units.find(unit => roomId(unit) === room);
      if (!current) throw new Error(`${room}호를 다시 찾을 수 없습니다. 새로고침해 주세요.`);
      if (JSON.stringify(editableSnapshot(current)) !== JSON.stringify(editableSnapshot(original))) {
        units = record.units;
        detailEditing = false;
        render();
        throw new Error('다른 화면에서 이 호실이 수정됐습니다. 새 내용을 확인한 뒤 다시 수정해 주세요.');
      }
      const updated = record.units.map(unit => roomId(unit) === room
        ? { ...unit, ...values, updated_at: new Date().toISOString() } : unit);
      await saveBuildingUnits(record.local_id, record.name || buildingName, updated);
      const saved = await getBuildingRecord(buildingName);
      const savedUnit = saved && Array.isArray(saved.units) && saved.units.find(unit => roomId(unit) === room);
      if (!savedUnit || Object.keys(values).some(key => (savedUnit[key] ?? null) !== (values[key] ?? null)))
        throw new Error('저장한 내용을 다시 확인하지 못했습니다. 새로고침 후 확인해 주세요.');
      units = saved.units;
      detailEditing = false;
      render();
      let listingNote = '';
      if (savedUnit.listing_id) {
        try { listingNote = (await syncLinkedListing(savedUnit)) ? ' 연동된 매물리스트에도 반영했습니다.' : ' (연결된 매물을 찾지 못해 매물리스트는 그대로입니다.)'; }
        catch (error) { listingNote = ' 단, 매물리스트 반영에 실패했습니다: ' + error.message; }
        render();
      }
      message(`${room}호 현황을 저장했습니다.${listingNote}`);
    } catch (error) { message('저장 실패: ' + error.message); }
    finally { saveButton.disabled = false; }
  }

  function renderDetail() {
    const box = $('roomDetail');
    box.replaceChildren();
    const unit = sameFloorUnits().find(u => roomId(u) === selectedRoom);
    $('removePosition').disabled = !unit || !validPosition(positionOf(unit));
    if (!unit) { box.textContent = '호실을 선택해 주세요.'; return; }
    const title = document.createElement('h3');
    title.textContent = roomId(unit) + (roomId(unit).endsWith('호') ? '' : '호');
    box.appendChild(title);
    if (detailEditing) { renderEditForm(unit); return; }
    appendDetail('업종', businessOf(unit));
    appendDetail('상태', statusOf(unit));
    const presale = window.CommercialPriceCore ? window.CommercialPriceCore.status(unit, true) : (unit.분양상태 || '—');
    appendDetail('분양상태', presale);
    const linkLine = document.createElement('div');
    linkLine.className = 'line';
    linkLine.textContent = '매물리스트: ' + (unit.listing_id ? '확인 중...' : '연결 없음');
    box.appendChild(linkLine);
    if (unit.listing_id) {
      getListingById(unit.listing_id).then(listing => {
        if (!linkLine.isConnected) return;
        if (!listing) { linkLine.textContent = '매물리스트: 연결된 매물을 찾을 수 없음'; return; }
        const vacancy = listing.shop_status || '—';
        const differs = listing.shop_status && listing.shop_status !== statusOf(unit);
        linkLine.textContent = `매물리스트: 연결됨 · ${listing.status || '—'} · ${vacancy}` + (differs ? ' (호실 상태와 다름)' : '');
      }).catch(() => { if (linkLine.isConnected) linkLine.textContent = '매물리스트: 확인하지 못했습니다'; });
    }
    appendDetail('소유주', unit.소유주 || '—');
    appendDetail('연락처', unit.연락처 || '—');
    appendDetail('전용면적', displayArea(unit.전용_평));
    appendDetail('분양면적', displayArea(unit.분양_평));
    const sale = CommercialPriceCore.price(unit, true);
    if (sale.amount !== null) appendDetail(sale.label + '가', displayPrice(sale.amount, null) + (unit.현_매매_VAT === '별도' && sale.label === '매매' ? ' (부가세 별도)' : ''));
    appendDetail('보증금', displayPrice(CommercialPriceCore.rental(unit,true).deposit, null));
    appendDetail('월세', displayPrice(CommercialPriceCore.rental(unit,true).rent, null));
    const actions = document.createElement('div');
    actions.className = 'status-detail-actions';
    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'status-button';
    editButton.textContent = '호실 현황 수정';
    editButton.addEventListener('click', () => { detailEditing = true; renderDetail(); });
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'status-button registry';
    button.textContent = '건축물대장정보 확인';
    button.addEventListener('click', () => openBuildingRegisterInfo(address, roomId(unit)));
    actions.append(editButton, button);
    box.appendChild(actions);
  }

  function renderMasks() {
    const layer = $('planMasks');
    layer.replaceChildren();
    masks.forEach((m, index) => {
      const box = document.createElement('i');
      box.className = 'status-mask';
      Object.assign(box.style, { left:m.x + '%', top:m.y + '%', width:m.w + '%', height:m.h + '%', background:m.color || '#ffffff' });
      box.title = '눌러서 이 가리기 삭제';
      box.addEventListener('click', event => {
        if (!masking) return;
        event.stopPropagation();
        masks.splice(index, 1); masksDirty = true; renderMasks();
        message('가리기 1개를 지웠습니다. 가리기 저장을 누르면 반영됩니다.');
      });
      layer.appendChild(box);
    });
    $('undoMask').disabled = !masks.length;
  }

  function render() {
    renderPins(); renderRooms(); renderDetail(); renderStatusTable(); renderMasks(); renderCleanPlan();
    $('printBriefing').disabled = !building || !floor;
  }
  function selectRoom(room) {
    if (room === selectedRoom && detailEditing) return;
    if (room !== selectedRoom && detailEditing && !confirm('저장하지 않은 호실 현황 수정을 취소할까요?')) return;
    if (room !== selectedRoom) detailEditing = false;
    selectedRoom = room;
    render();
  }

  function setEditing(on) {
    editing = on;
    $('editPositions').textContent = on ? '위치 설정 끝내기' : '위치 설정';
    $('removePosition').hidden = !on;
    $('savePositions').hidden = !on;
    $('planStage').classList.toggle('editing', on);
    $('positionHelp').textContent = on
      ? '호실을 선택하고 도면의 해당 위치를 클릭하세요. 다시 클릭하면 위치를 옮길 수 있습니다. 마지막에 위치 저장을 누르세요.'
      : '호실을 선택하면 업종과 상태를 볼 수 있습니다.';
  }

  function setFloor(key) {
    floorKey = key;
    selectedRoom = '';
    detailEditing = false;
    $('floorChoice').value = floor.id + '|' + key;
    $('otherBuildings').href = 'floor-status-overview.html?floor=' + encodeURIComponent(key);
    $('otherBuildings').textContent = `다른 건물 ${key}층 현황`;
    renderFloorTabs();
    render();
    message(sameFloorUnits().length ? `${key}층 호실 ${sameFloorUnits().length}개` : '이 층에 등록된 호실이 없습니다.');
  }

  function setZoom(value) {
    zoom = Math.max(.5, Math.min(2.5, value));
    $('planStage').style.width = Math.round(zoom * 100) + '%';
    $('planStage').style.minWidth = '0';
    $('zoomLabel').textContent = Math.round(zoom * 100) + '%';
  }

  function changeZoom(delta) { setZoom(zoom + delta); }

  function touchDistance(first, second) {
    return Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
  }

  const planScroll = $('planScroll');
  planScroll.addEventListener('touchstart', event => {
    if (event.touches.length !== 2) return;
    const [first, second] = event.touches;
    const stage = $('planStage').getBoundingClientRect();
    const distance = touchDistance(first, second);
    if (!stage.width || !stage.height || !distance) return;
    const centerX = (first.clientX + second.clientX) / 2;
    const centerY = (first.clientY + second.clientY) / 2;
    pinch = {
      distance, zoom,
      x: (centerX - stage.left) / stage.width,
      y: (centerY - stage.top) / stage.height
    };
    suppressClickUntil = Date.now() + 500;
    event.preventDefault();
  }, { passive:false });
  planScroll.addEventListener('touchmove', event => {
    if (!pinch || event.touches.length !== 2) return;
    event.preventDefault();
    const [first, second] = event.touches;
    setZoom(pinch.zoom * touchDistance(first, second) / pinch.distance);
    const bounds = planScroll.getBoundingClientRect();
    const centerX = (first.clientX + second.clientX) / 2;
    const centerY = (first.clientY + second.clientY) / 2;
    const stage = $('planStage');
    planScroll.scrollLeft = pinch.x * stage.offsetWidth - (centerX - bounds.left);
    planScroll.scrollTop = pinch.y * stage.offsetHeight - (centerY - bounds.top);
    suppressClickUntil = Date.now() + 500;
  }, { passive:false });
  function endPinch(event) {
    if (event.touches.length < 2) pinch = null;
  }
  planScroll.addEventListener('touchend', endPinch);
  planScroll.addEventListener('touchcancel', endPinch);
  planScroll.addEventListener('gesturestart', event => event.preventDefault());
  $('planStage').addEventListener('click', event => {
    if (Date.now() >= suppressClickUntil) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  async function savePositions() {
    if (!changes.size) { message('저장할 위치 변경이 없습니다.'); return; }
    const btn = $('savePositions');
    btn.disabled = true;
    message('호실 위치를 저장하는 중...');
    try {
      // 저장 직전에 최신 호실을 읽어 업종·가격 등 다른 수정사항을 유지한다.
      const record = await getBuildingRecord(buildingName);
      if (!record || !Array.isArray(record.units)) throw new Error('건물 호실 데이터를 찾을 수 없습니다.');
      const latest = record.units;
      for (const room of changes.keys()) {
        if (!latest.some(unit => roomId(unit) === room)) throw new Error(`${room}호를 다시 찾을 수 없습니다. 화면을 새로고침해 주세요.`);
      }
      const updated = latest.map(unit => {
        const room = roomId(unit);
        if (!changes.has(room)) return unit;
        const plans = { ...(unit.plan_positions || {}) };
        const floorPositions = { ...(plans[floor.id] || {}) };
        const position = changes.get(room);
        if (position) floorPositions[floorKey] = position;
        else delete floorPositions[floorKey];
        if (Object.keys(floorPositions).length) plans[floor.id] = floorPositions;
        else delete plans[floor.id];
        return { ...unit, plan_positions: plans };
      });
      await saveBuildingUnits(record.local_id, record.name || buildingName, updated);
      const saved = await getBuildingRecord(buildingName);
      if (!saved || !Array.isArray(saved.units)) throw new Error('저장한 위치를 다시 읽지 못했습니다.');
      for (const [room, position] of changes) {
        const savedUnit = saved.units.find(unit => roomId(unit) === room);
        const savedPosition = savedUnit && savedUnit.plan_positions &&
          savedUnit.plan_positions[floor.id] && savedUnit.plan_positions[floor.id][floorKey];
        if (JSON.stringify(savedPosition || null) !== JSON.stringify(position))
          throw new Error(`${room}호 위치가 저장되지 않았습니다. 다시 시도해 주세요.`);
      }
      units = saved.units;
      changes.clear();
      setEditing(false);
      render();
      message('호실 위치를 저장했습니다. 업종과 상태는 호실 수정 내용에 따라 자동으로 바뀝니다.');
    } catch (error) { message('저장 실패: ' + error.message); }
    finally { btn.disabled = false; }
  }

  // ===== 도면 이미지 불러오기: 저장 위치별(일반 주소 · Supabase 비공개 · Drive)로 알맞게 불러온다 =====
  function hidePlanError() { const box = $('planError'); if (box) box.hidden = true; }
  function showPlanError(reason) {
    let box = $('planError');
    if (!box) {
      box = document.createElement('div');
      box.id = 'planError';
      box.setAttribute('role', 'alert');
      box.style.cssText = 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:14px 16px;background:#fff4f1;color:#9a3412;font-size:14px;font-weight:600;border-bottom:1px solid #f1c4b8';
      const text = document.createElement('span');
      text.id = 'planErrorText';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'status-button';
      retry.textContent = '다시 시도';
      retry.addEventListener('click', () => loadPlanImage());
      const original = document.createElement('a');
      original.id = 'planErrorLink';
      original.className = 'status-button';
      original.target = '_blank'; original.rel = 'noopener noreferrer';
      original.textContent = '드라이브에서 원본 열기';
      box.append(text, retry, original);
      const plan = $('planStage').closest('.status-plan') || $('planStage').parentElement;
      plan.prepend(box);
    }
    if ($('planErrorLink')) {
      const drive = FloorImage.isDrive(floor && floor.cloudinary_url);
      $('planErrorLink').hidden = !drive;
      if (drive) $('planErrorLink').href = floor.cloudinary_url;
    }
    $('planImage').style.display = 'none';
    $('planErrorText').textContent = '도면을 불러오지 못했습니다' + (reason ? ' · ' + reason : '');
    box.hidden = false;
    message('도면을 불러오지 못했습니다 · 다시 시도를 눌러 주세요.');
  }
  let planLoadToken = 0;
  async function loadPlanImage() {
    const token = ++planLoadToken;
    const image = $('planImage');
    hidePlanError();
    $('planImage').style.display = '';
    try {
      const url = await FloorImage.resolve(floor);
      if (token !== planLoadToken) return;
      await new Promise((ok, fail) => {
        image.onload = ok;
        image.onerror = () => fail(new Error('이미지를 열지 못했습니다'));
        image.src = url;
      });
      if (token === planLoadToken) hidePlanError();
    } catch (error) {
      if (token === planLoadToken) showPlanError(error && error.message);
    }
  }

  async function init() {
    $('backLink').href = 'building-detail.html?id=' + encodeURIComponent(buildingId || '');
    if (!buildingId || !floorId) { message('건물 또는 평면도 주소가 없습니다.'); return; }
    try {
      const { data, error } = await hitopAuthClient.auth.getSession();
      if (error || !data.session) { hitopRedirectToLogin(); return; }
      hitopApplyAuthHeader(data.session);
      const [resources, floors] = await Promise.all([getDriveResources(), getAllBuildingFloors()]);
      building = resources.find(item => item.id === buildingId);
      floor = floors.find(item => item.id === floorId);
      masks = floor && Array.isArray(floor.print_masks) ? floor.print_masks.slice() : [];
      renderHighlightTool();
      if (!building || !floor) throw new Error('건물 또는 평면도 자료를 찾을 수 없습니다.');
      if (/\.pdf(?:\?|$)/i.test(floor.cloudinary_url || floor.file_name || ''))
        throw new Error('PDF 평면도는 이미지로 등록한 후 현황보기를 사용할 수 있습니다.');
      availableFloors = floors.filter(item => isImageFloor(item) && floorKeys(item.floor_number).length);
      resources.filter(item => floorsForBuilding(item.id).length).forEach(item => {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = item.name;
        $('buildingChoice').appendChild(option);
      });
      $('buildingChoice').value = buildingId;
      fillFloorChoice(buildingId);
      buildingName = building.name;
      const addressLine = String(building.memo || '').split('\n').find(line => /^주소\s*:/.test(line));
      address = addressLine ? addressLine.replace(/^주소\s*:/, '').trim() : '';
      const record = await getBuildingRecord(buildingName);
      units = Array.isArray(record && record.units) ? record.units : [];
      cleanPlan = window.CleanPlan ? await window.CleanPlan.find(buildingName) : null;
      $('statusTitle').textContent = `${buildingName} · ${floor.floor_number} 현황`;
      $('statusAddress').textContent = address;
      document.title = `하이탑부동산 | ${buildingName} ${floor.floor_number} 현황`;
      const keys = floorKeys(floor.floor_number);
      if (!keys.length) throw new Error('평면도에 층 번호가 없습니다. 층 이름을 확인해 주세요.');
      const image = $('planImage');
      image.alt = `${buildingName} ${floor.floor_number} 평면도`;
      loadPlanImage();
      const requestedKey = params.get('floor');
      setFloor(requestedKey && keys.includes(requestedKey) ? requestedKey : keys[0]);
      setZoom(defaultZoom());
    } catch (error) { message('불러오기 실패: ' + error.message); }
  }

  $('planStage').addEventListener('click', event => {
    if (!editing || event.target.closest('.unit-pin')) return;
    if (detailEditing) { message('호실 현황 수정을 저장하거나 취소한 후 위치를 지정해 주세요.'); return; }
    if (!selectedRoom) { message('오른쪽 목록에서 호실을 먼저 선택해 주세요.'); return; }
    const bounds = $('planStage').getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const x = (event.clientX - bounds.left) / bounds.width * 100;
    const y = (event.clientY - bounds.top) / bounds.height * 100;
    if (x < 0 || x > 100 || y < 0 || y > 100) return;
    changes.set(selectedRoom, { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
    render();
    message(`${selectedRoom}호 위치를 지정했습니다. 위치 저장을 누르면 반영됩니다.`);
  });
  if (window.CleanPlan) {
    window.CleanPlan.toggle($('planToggle'), () => {
      if (detailEditing || changes.size || masksDirty || editing || masking) { message('수정 중인 내용을 저장하거나 취소한 뒤 도면을 바꿔 주세요.'); return false; }
    });
    $('planToggle').onpaint = () => { render(); setZoom(defaultZoom()); };
    const pick = event => {
      const room = event.target.closest('.cp-room[role="button"]');
      if (!room || (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault(); selectRoom(room.dataset.room);
    };
    $('cleanPlan').addEventListener('click', pick);
    $('cleanPlan').addEventListener('keydown', pick);
  }
  $('floorChoice').addEventListener('change', event => {
    const option = event.target.selectedOptions[0];
    const nextFloor = availableFloors.find(item => item.id === option.dataset.floorId);
    if (!nextFloor) return;
    if (nextFloor.id !== floor.id) {
      if (!navigateTo(buildingId, nextFloor, option.dataset.floorKey)) event.target.value = floor.id + '|' + floorKey;
      return;
    }
    if (detailEditing && !confirm('저장하지 않은 호실 현황 수정을 취소하고 층을 바꿀까요?')) {
      event.target.value = floor.id + '|' + floorKey;
      return;
    }
    if (changes.size && !confirm('저장하지 않은 위치 변경을 버리고 층을 바꿀까요?')) {
      event.target.value = floor.id + '|' + floorKey;
      return;
    }
    changes.clear();
    setFloor(option.dataset.floorKey);
  });
  $('buildingChoice').addEventListener('change', event => {
    const id = event.target.value;
    const choices = floorsForBuilding(id);
    const match = choices.find(item => floorKeys(item.floor_number).includes(floorKey));
    const target = match || choices[0];
    if (!target || !navigateTo(id, target, match ? floorKey : floorKeys(target.floor_number)[0]))
      event.target.value = buildingId;
  });
  $('editPositions').addEventListener('click', () => {
    if (detailEditing) { message('호실 현황 수정을 저장하거나 취소한 후 위치를 설정해 주세요.'); return; }
    if (editing && changes.size && !confirm('저장하지 않은 위치 변경을 버릴까요?')) return;
    if (editing) changes.clear();
    setEditing(!editing);
    render();
  });
  $('removePosition').addEventListener('click', () => {
    if (detailEditing) { message('호실 현황 수정을 저장하거나 취소한 후 위치를 삭제해 주세요.'); return; }
    if (!selectedRoom) return;
    changes.set(selectedRoom, null);
    render();
    message(`${selectedRoom}호 위치를 삭제 대상으로 표시했습니다. 위치 저장을 누르면 반영됩니다.`);
  });
  $('savePositions').addEventListener('click', savePositions);
  $('zoomOut').addEventListener('click', () => changeZoom(-.25));
  $('zoomIn').addEventListener('click', () => changeZoom(.25));
  window.addEventListener('beforeunload', event => {
    if (!changes.size && !masksDirty) return;
    event.preventDefault();
    event.returnValue = '';
  });

  // ===== 도면 가리기: 드래그한 영역을 주변 바탕색으로 덮어 워터마크를 지운다 (원본 이미지는 그대로) =====
  let sampleCanvas = null;
  function loadSampleCanvas() {
    if (sampleCanvas !== null) return Promise.resolve(sampleCanvas);
    return new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = img.naturalWidth; c.height = img.naturalHeight;
          const g = c.getContext('2d', { willReadFrequently:true });
          g.drawImage(img, 0, 0);
          g.getImageData(0, 0, 1, 1);
          sampleCanvas = c;
        } catch (e) { sampleCanvas = false; }
        resolve(sampleCanvas);
      };
      img.onerror = () => { sampleCanvas = false; resolve(false); };
      img.src = $('planImage').src;
    });
  }
  // 사각형 테두리 바로 바깥의 픽셀 중 가장 많이 나온 색 = 바탕색
  async function sampleColor(rect) {
    const c = await loadSampleCanvas();
    if (!c) return '#ffffff';
    const g = c.getContext('2d');
    const W = c.width, H = c.height;
    const x0 = Math.max(0, Math.floor(rect.x / 100 * W) - 3), y0 = Math.max(0, Math.floor(rect.y / 100 * H) - 3);
    const x1 = Math.min(W - 1, Math.ceil((rect.x + rect.w) / 100 * W) + 3), y1 = Math.min(H - 1, Math.ceil((rect.y + rect.h) / 100 * H) + 3);
    const counts = new Map();
    const add = (x, y) => {
      const d = g.getImageData(x, y, 1, 1).data;
      const key = [d[0], d[1], d[2]].map(v => Math.round(v / 6) * 6).join(',');
      counts.set(key, (counts.get(key) || 0) + 1);
    };
    const stepX = Math.max(1, Math.floor((x1 - x0) / 60)), stepY = Math.max(1, Math.floor((y1 - y0) / 60));
    for (let x = x0; x <= x1; x += stepX) { add(x, y0); add(x, y1); }
    for (let y = y0; y <= y1; y += stepY) { add(x0, y); add(x1, y); }
    let best = '255,255,255', max = 0;
    counts.forEach((n, key) => { if (n > max) { max = n; best = key; } });
    return '#' + best.split(',').map(v => Math.min(255, Number(v)).toString(16).padStart(2, '0')).join('');
  }
  function stagePercent(event) {
    const b = $('planStage').getBoundingClientRect();
    return { x: Math.max(0, Math.min(100, (event.clientX - b.left) / b.width * 100)),
             y: Math.max(0, Math.min(100, (event.clientY - b.top) / b.height * 100)) };
  }
  function setMasking(on) {
    masking = on;
    $('editMasks').textContent = on ? '가리기 끝내기' : '도면 가리기';
    $('saveMasks').hidden = !on;
    $('undoMask').hidden = !on;
    $('editPositions').disabled = on;
    $('planStage').classList.toggle('masking', on);
    $('positionHelp').textContent = on
      ? '도면에서 워터마크·다른 부동산 글씨를 마우스로 드래그해 덮으세요. 주변 바탕색이 자동으로 칠해집니다. 덮은 영역을 누르면 지워집니다. 마지막에 가리기 저장을 누르세요.'
      : '호실을 선택하면 업종과 상태를 볼 수 있습니다.';
    if (on) { loadSampleCanvas(); message('가리기 모드: 덮을 부분을 드래그하세요.'); }
  }
  $('editMasks').addEventListener('click', async () => {
    if (editing || detailEditing) { message('위치 설정이나 호실 수정을 먼저 끝내 주세요.'); return; }
    if (masking && masksDirty) {
      if (!confirm('저장하지 않은 가리기를 버릴까요?')) return;
      masks = Array.isArray(floor.print_masks) ? floor.print_masks.slice() : [];
      masksDirty = false; renderMasks();
    }
    setMasking(!masking);
  });
  $('undoMask').addEventListener('click', () => {
    if (!masks.length) return;
    masks.pop(); masksDirty = true; renderMasks();
    message('마지막 가리기를 취소했습니다.');
  });
  $('saveMasks').addEventListener('click', async () => {
    const btn = $('saveMasks');
    btn.disabled = true;
    message('가리기를 저장하는 중...');
    try {
      const saved = await updateBuildingFloor(floor.id, { print_masks: masks });
      floor.print_masks = Array.isArray(saved.print_masks) ? saved.print_masks : masks.slice();
      masks = floor.print_masks.slice();
      masksDirty = false;
      setMasking(false);
      renderMasks();
      message('가리기를 저장했습니다. 화면과 인쇄물 모두 깨끗한 도면으로 나옵니다. (원본 이미지는 그대로 보관)');
    } catch (error) { message('저장 실패: ' + error.message); }
    finally { btn.disabled = false; }
  });
  $('planStage').addEventListener('pointerdown', event => {
    if (!masking || event.button !== 0 || event.target.closest('.status-mask')) return;
    event.preventDefault();
    const start = stagePercent(event);
    const draft = document.createElement('div');
    draft.className = 'status-mask-draft';
    $('planStage').appendChild(draft);
    maskDraft = { start, draft, rect:null };
    $('planStage').setPointerCapture(event.pointerId);
  });
  $('planStage').addEventListener('pointermove', event => {
    if (!maskDraft) return;
    const p = stagePercent(event), s = maskDraft.start;
    const rect = { x:Math.min(s.x, p.x), y:Math.min(s.y, p.y), w:Math.abs(p.x - s.x), h:Math.abs(p.y - s.y) };
    maskDraft.rect = rect;
    Object.assign(maskDraft.draft.style, { left:rect.x + '%', top:rect.y + '%', width:rect.w + '%', height:rect.h + '%' });
  });
  async function finishMaskDraft() {
    if (!maskDraft) return;
    const { draft, rect } = maskDraft;
    maskDraft = null;
    draft.remove();
    if (!rect || rect.w < 0.8 || rect.h < 0.8) return;
    const round = v => Math.round(v * 100) / 100;
    const box = { x:round(rect.x), y:round(rect.y), w:round(rect.w), h:round(rect.h) };
    box.color = await sampleColor(box);
    masks.push(box); masksDirty = true; renderMasks();
    message(sampleCanvas ? '덮었습니다. 색이 어색하면 영역을 눌러 지우고 다시 드래그하세요.' : '덮었습니다. (이 도면은 바탕색을 읽을 수 없어 흰색으로 덮었습니다)');
  }
  $('planStage').addEventListener('pointerup', finishMaskDraft);
  $('planStage').addEventListener('pointercancel', () => { if (maskDraft) { maskDraft.draft.remove(); maskDraft = null; } });

  // ===== 호실 강조 표시 설정 (층별 저장: 견적서 · 손님용 안내서 인쇄와 같은 설정) =====
  let highlightSaving = false;
  function renderHighlightTool() {
    const api = window.FloorPlanHighlight;
    const tool = $('highlightTool');
    if (!tool || !api || !floor) return;
    const style = api.normalizeStyle(floor.highlight_style);
    const available = Object.prototype.hasOwnProperty.call(floor, 'highlight_style');
    $('hlLabel').checked = style.label;
    tool.querySelectorAll('[data-hl]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.hl === style.strength)));
    [$('hlLabel'), ...tool.querySelectorAll('[data-hl]')].forEach(node => { node.disabled = !available || highlightSaving; });
    $('hlNote').textContent = available ? '이 층의 설정은 견적서와 손님용 안내서 인쇄에 같이 적용됩니다.' : '이 사무소 DB에는 강조 설정 칸이 아직 없어 저장할 수 없습니다.';
  }
  async function saveHighlightStyle(next) {
    if (highlightSaving || !floor) return;
    highlightSaving = true; renderHighlightTool();
    try {
      const saved = await updateBuildingFloor(floor.id, { highlight_style: next });
      floor.highlight_style = saved.highlight_style || next;
      message('호실 강조 설정을 저장했습니다.');
    } catch (error) { message('강조 설정 저장 실패: ' + error.message); }
    highlightSaving = false; renderHighlightTool();
  }
  if ($('highlightTool')) {
    $('hlLabel').addEventListener('change', () => {
      const cur = window.FloorPlanHighlight.normalizeStyle(floor && floor.highlight_style);
      saveHighlightStyle({ label: $('hlLabel').checked, strength: cur.strength });
    });
    $('highlightTool').querySelectorAll('[data-hl]').forEach(button => button.addEventListener('click', () => {
      const cur = window.FloorPlanHighlight.normalizeStyle(floor && floor.highlight_style);
      saveHighlightStyle({ label: cur.label, strength: button.dataset.hl });
    }));
  }

  // ===== 호실 브리핑 인쇄 (고객용) =====
  $('printBriefing').addEventListener('click', () => {
    if (detailEditing || changes.size || masksDirty) { message('수정 중인 내용을 저장하거나 취소한 뒤 인쇄해 주세요.'); return; }
    if (!selectedRoom) { message('브리핑할 호실을 오른쪽 목록이나 도면에서 먼저 선택해 주세요.'); return; }
    const plan = cleanFloor();
    if (plan) {
      window.CleanPlan.briefing(plan, sameFloorUnits(), selectedRoom).then(result => UnitBriefingPrint.print({
        buildingName, address, floorLabel: floorKey + '층', selectedRoom, units: sameFloorUnits(),
        imageUrl: result.url, masks: [], positionOf: result.positionOf, onError: text => message(text)
      })).catch(error => message(error.message));
      return;
    }
    const image = $('planImage');
    if (!image.complete || !image.naturalWidth) { message('도면을 아직 불러오지 못했습니다. 잠시 후 다시 눌러 주세요.'); return; }
    const target = sameFloorUnits().find(u => roomId(u) === selectedRoom);
    if (!validPosition(positionOf(target))) message(`${selectedRoom}호 도면 위치가 없어 강조 표시 없이 인쇄합니다. '위치 설정'으로 지정하면 도면에 강조됩니다.`);
    UnitBriefingPrint.print({
      buildingName, address, floorLabel: floorKey + '층', selectedRoom,
      units: sameFloorUnits(), imageUrl: image.currentSrc || image.src, masks,
      positionOf: unit => { const p = positionOf(unit); return validPosition(p) ? p : null; },
      onError: text => message(text)
    });
  });

  function renderStatusTable() {
    const body = $('statusTableBody');
    if (!body) return;
    body.replaceChildren();
    const rows = sameFloorUnits().slice().sort((a,b) => roomId(a).localeCompare(roomId(b), 'ko', {numeric:true}));
    $('statusTableTitle').textContent = buildingName ? buildingName + ' · ' + floorKey + '층 호실 현황표' : '호실 현황표';
    $('statusTableMeta').textContent = '총 ' + rows.length + '개 호실 · 출력 기준: ' + new Date().toLocaleDateString('ko-KR');
    rows.forEach(unit => {
      const row = document.createElement('tr');
      const rental = CommercialPriceCore.rental(unit,true);
      const values = [roomId(unit) + (roomId(unit).endsWith('호') ? '' : '호'), unit.현업종 || '미입력', statusOf(unit), unit.분양상태 || '미확인', displayArea(unit.전용_평), displayArea(unit.분양_평), displayPrice(rental.deposit, null), displayPrice(rental.rent, null), unit.소유주 || '—', unit.연락처 || '—'];
      values.forEach((value,index) => {
        const cell = document.createElement(index===0 ? 'th' : 'td');
        if (index===0) cell.scope = 'row';
        if (index>=8) cell.className = 'status-private';
        const area = index===4 || index===5 ? String(value).match(/^(.*?) \((.*?)\)$/) : null;
        if (area) {
          const meters = document.createElement('span'); meters.className='area-value'; meters.textContent=area[1];
          const py = document.createElement('span'); py.className='area-sub'; py.textContent='('+area[2]+')';
          cell.append(meters,py);
        } else cell.textContent = value;
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
    if (!rows.length) {
      const row = document.createElement('tr'); const cell = document.createElement('td');
      cell.colSpan = $('printIncludeContacts').checked ? 10 : 8;
      cell.textContent='이 층에 등록된 호실이 없습니다.'; row.appendChild(cell); body.appendChild(row);
    }
    document.querySelector('.status-page').classList.toggle('print-contacts', $('printIncludeContacts').checked);
    document.querySelector('.status-page').classList.toggle('print-no-plan', !$('printIncludePlan').checked);
    $('printStatus').disabled = !building || !floor;
  }
  if ($('printStatus')) {
  $('printIncludePlan').addEventListener('change', renderStatusTable);
  $('printIncludeContacts').addEventListener('change', renderStatusTable);
  $('printStatus').addEventListener('click', () => {
    if (detailEditing || changes.size) { message('수정 중인 호실 정보나 위치를 저장하거나 취소한 뒤 인쇄해 주세요.'); return; }
    if (!building || !floor) { message('현황을 불러온 뒤 인쇄해 주세요.'); return; }
    const image = $('planImage');
    if (!cleanFloor() && $('printIncludePlan').checked && (!image.complete || !image.naturalWidth)) { message('도면을 불러오지 못했습니다. 도면 포함을 해제하면 현황표만 인쇄할 수 있습니다.'); return; }
    renderStatusTable();
    window.print();
  });
  window.addEventListener('beforeprint', renderStatusTable);
  }

  init();
})();
