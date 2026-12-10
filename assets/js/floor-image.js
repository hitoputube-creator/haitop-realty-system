/* 도면 이미지 불러오기·올리기 공통 모듈 (하이탑·케이탑 같은 파일)
 * 저장 위치별로 알맞게 불러옵니다. 기존 주소는 읽기만 하고 바꾸지 않습니다.
 *  - Cloudinary · GitHub 등 일반 주소: 주소 그대로
 *  - Supabase 비공개 저장소: 기존 공통 서명 함수(resolveBuildingMaterialUrls) 사용
 *  - Google Drive: 도면 전용 통로(로그인 확인 후 이미지를 받아옴)
 * 새 도면 이미지는 Drive 전용 통로로만 올립니다(긴 변 2500px로 줄임). */
(function () {
  'use strict';
  if (window.FloorImage) return;
  var GATEWAY = 'https://script.google.com/macros/s/AKfycbyxbxcP8jKPwqep6nr3HQ8cM4SJ0PrwarerE3tKSvo6fg9OptBwVBh0lradOPwpRQ5lGA/exec';
  var MAX_SIDE = 2500;
  var cache = new Map(), driveQueue = [], driveActive = 0;
  function office() { return typeof OfficeConfig !== 'undefined' && OfficeConfig && OfficeConfig.id === 'ktop' ? 'ktop' : 'hitop'; }
  function isDrive(url) { return /^https:\/\/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?)/i.test(String(url || '')); }
  function isPrivate(url) { return typeof SUPABASE_URL !== 'undefined' && String(url || '').indexOf(SUPABASE_URL + '/storage/v1/object/authenticated/building-materials/') === 0; }
  function isRaster(file) { return !!file && /^image\/(jpeg|png|gif|webp|bmp)$/i.test(file.type || '') || /\.(jpe?g|png|gif|webp|bmp)$/i.test((file && file.name) || ''); }
  async function accessToken() {
    var r = await hitopAuthClient.auth.getSession();
    if (r.error || !r.data.session) throw new Error('로그인이 필요합니다. 다시 로그인해 주세요.');
    return r.data.session.access_token;
  }
  async function gateway(action, payload) {
    var res = await fetch(GATEWAY, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: action, office: office(), accessToken: await accessToken() }, payload || {})) });
    var j = await res.json().catch(function () { return null; });
    if (!j || !j.ok) {
      var msg = { UNAUTHENTICATED: '로그인 시간이 지났습니다. 새로고침 후 다시 시도해 주세요.', FORBIDDEN: '이 사무소 직원 확인에 실패했습니다.', TOO_LARGE: '이미지가 너무 큽니다.', THUMBNAIL_NOT_READY: '도면 준비 중입니다. 잠시 후 다시 눌러 주세요.' }[j && j.code];
      throw new Error(msg || (j && j.error) || '도면 통로 오류');
    }
    return j;
  }
  function runDrive(task) {
    return new Promise(function (ok, fail) {
      driveQueue.push({ task: task, ok: ok, fail: fail });
      pump();
    });
  }
  function pump() {
    while (driveActive < 2 && driveQueue.length) {
      var item = driveQueue.shift(); driveActive++;
      item.task().then(item.ok, item.fail).then(function () { driveActive--; pump(); });
    }
  }
  /** 화면에 넣을 수 있는 이미지 주소를 돌려줍니다. 실패하면 오류를 던집니다(캐시하지 않음). */
  function resolve(floor) {
    var url = floor && floor.cloudinary_url;
    if (!url) return Promise.reject(new Error('도면 주소가 없습니다.'));
    if (!isDrive(url) && !isPrivate(url)) return Promise.resolve(url);
    var key = floor.id + '|' + url, hit = cache.get(key);
    if (hit && Date.now() - hit.at < 50 * 60 * 1000) return hit.promise;
    var promise;
    if (isDrive(url)) {
      promise = runDrive(function () { return gateway('read', { floorId: floor.id }).then(function (r) { return r.dataUrl; }); });
    } else {
      promise = resolveBuildingMaterialUrls([Object.assign({}, floor)]).then(function (rows) { return rows[0].cloudinary_url; });
    }
    cache.set(key, { at: Date.now(), promise: promise });
    promise.catch(function () { cache.delete(key); });
    return promise;
  }
  /** 인쇄용: 목록에서 Drive 도면만 화면용 주소로 바꾼 새 목록을 돌려줍니다. */
  async function resolveFloors(floors) {
    return Promise.all((floors || []).map(async function (f) {
      if (!f || !isDrive(f.cloudinary_url)) return f;
      try { return Object.assign({}, f, { cloudinary_url: await resolve(f) }); } catch (_) { return Object.assign({}, f, { cloudinary_url: '' }); }
    }));
  }
  async function shrink(file) {
    var bmp = await createImageBitmap(file);
    var scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * scale)); c.height = Math.max(1, Math.round(bmp.height * scale));
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    var blob = await new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.9); });
    if (!blob) throw new Error('이미지를 줄이지 못했습니다.');
    var buf = new Uint8Array(await blob.arrayBuffer()), bin = '';
    for (var i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { data: btoa(bin), mimeType: 'image/jpeg', width: c.width, height: c.height };
  }
  /** 새 도면 이미지를 Drive(하이탑_상가도면/원본도면)에 올리고 Drive 주소를 돌려줍니다. DB 행은 호출한 화면이 기존 방식으로 만듭니다. */
  async function uploadImage(file, options) {
    if (!isRaster(file)) throw new Error('도면은 JPG, PNG, WEBP, GIF 이미지만 올릴 수 있습니다.');
    var img = await shrink(file);
    var r = await gateway('upload', { resourceId: options.resourceId, floorKey: String(options.floorKey || '도면'), customer: false, createRow: false, fileName: file.name, data: img.data, mimeType: img.mimeType });
    return r.url;
  }
  window.FloorImage = { isDrive: isDrive, isPrivate: isPrivate, isRaster: isRaster, resolve: resolve, resolveFloors: resolveFloors, uploadImage: uploadImage, MAX_SIDE: MAX_SIDE };
})();
