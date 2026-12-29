/* 상가 위치도: 지도의 상업지 블록을 누르면 그 블록 페이지로 이동 */
(function () {
  'use strict';
  var stage = document.getElementById('mapStage');
  if (!stage || document.body.dataset.resourceScope === 'residential') return;
  var office = (typeof OfficeConfig !== 'undefined' && OfficeConfig.id) || new URLSearchParams(location.search).get('office') || 'hitop';
  // x, y, w, h: 지도 그림 크기에 대한 % (확대해도 같은 자리)
  var BLOCKS = [
    { name: '운정역 F1 블록', label: '운정역 F1 상세 위치도', href: 'shop-block-f1.html', x: 65.9, y: 41.5, w: 3.1, h: 9.6 },
    { name: '법조타운 블록', href: 'shop-block-beopjo.html', x: 63.3, y: 41.35, w: 2.2, h: 4.23, side: 'left' },
    { name: '야당역 F4·F5 블록', href: 'shop-block-yadang.html', x: 64.06, y: 64.31, w: 3.6, h: 17.5, side: 'left' },
    { name: '산내마을 홈플러스 블록', href: 'shop-block-sannae.html', x: 38.38, y: 40.05, w: 4.64, h: 5.34 },
    { name: '한울마을 이마트 블록', href: 'shop-block-hanul.html', x: 49.33, y: 72.68, w: 2.02, h: 4.23, side: 'left' },
    { name: '해오름마을 F7·F3 블록', href: 'shop-block-haeoreum.html', x: 35.8, y: 31.18, w: 2.98, h: 2.44 },
    { name: '해오름마을 F7·F3 블록', href: 'shop-block-haeoreum.html', x: 32.71, y: 33.54, w: 2.93, h: 5.37, nolabel: true },
    { name: '초롱꽃마을 F5 블록', label: '초롱꽃마을 상가 상세 위치도', href: 'shop-block-chorong.html', x: 20.2, y: 70.8, w: 3.3, h: 2.3, side: 'left' },
    { name: '초롱꽃마을 F6·F8 블록', href: 'shop-block-chorong.html', x: 24.1, y: 70.0, w: 3.95, h: 2.5, nolabel: true },
    { name: '초롱꽃마을 근생상가', href: 'shop-block-chorong.html', x: 26.3, y: 76.6, w: 3.0, h: 1.05 }
  ];
  var style = document.createElement('style');
  style.textContent = '.block-hotspot{position:absolute;z-index:3;display:block;border:2px dashed #d6247f;background:rgba(214,36,127,.12);border-radius:6px;line-height:1;text-decoration:none}' +
    '.block-hotspot:hover,.block-hotspot:focus-visible{background:rgba(255,153,0,.28);border-color:#ff8a00}' +
    '.block-hotspot span{position:absolute;left:100%;top:50%;transform:translateY(-50%);margin-left:8px;white-space:nowrap;background:#12395f;color:#fff;font-size:12px;font-weight:700;padding:4px 9px;border-radius:6px;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.25)}' +
    '.gs-hotspot{z-index:2;border:2px solid #b35c00;background:rgba(255,170,0,.14);border-radius:4px}.gs-hotspot span{display:none;z-index:5;background:#7a3f00}.gs-hotspot:hover,.gs-hotspot:focus-visible{z-index:6}.gs-hotspot:hover span,.gs-hotspot:focus-visible span{display:block}' +
    '.map-stage.editing .block-hotspot{pointer-events:none;opacity:.3}';
  document.head.appendChild(style);
  BLOCKS.forEach(function (b) {
    var a = document.createElement('a');
    a.className = 'block-hotspot';
    a.href = b.href + '?office=' + encodeURIComponent(office);
    a.title = b.name + ' 자료 보기';
    a.setAttribute('aria-label', b.name + ' 자료 보기');
    a.style.left = b.x + '%'; a.style.top = b.y + '%'; a.style.width = b.w + '%'; a.style.height = b.h + '%';
    var s = document.createElement('span'); s.textContent = (b.label || b.name) + ' ▸'; if (b.nolabel) { s.style.display = 'none'; } if (b.side === 'left') { s.style.left = 'auto'; s.style.right = '100%'; s.style.marginLeft = '0'; s.style.marginRight = '8px'; } a.appendChild(s);
    stage.appendChild(a);
  });
  // 작은 근생 블록: 자료는 gs-blocks-data.js. 개수가 많아 이름표는 마우스를 올릴 때만 보인다. 초롱꽃마을(ni)은 위 근생상가 표시와 겹쳐 뺀다.
  ((window.HITOP_GS_BLOCKS || {}).blocks || []).forEach(function (b) {
    if (b.id === 'ni') return;
    var a = document.createElement('a'), pad = 0.12;
    a.className = 'block-hotspot gs-hotspot'; a.href = 'shop-block-gs.html?b=' + b.id + '&office=' + encodeURIComponent(office);
    a.title = b.name + ' 근생 블록'; a.setAttribute('aria-label', b.name + ' 근생 블록 자료 보기');
    a.style.left = (b.r[0] - pad) + '%'; a.style.top = (b.r[1] - pad) + '%'; a.style.width = (b.r[2] + pad * 2) + '%'; a.style.height = (b.r[3] + pad * 2) + '%';
    var s = document.createElement('span'), off = b.lots.filter(function (l) { return !l.b; }).length;
    s.textContent = b.name + (b.lots.length ? ' · 빈 부지 ' + off + '곳' : '') + ' ▸'; if (b.r[0] > 60) { s.style.left = 'auto'; s.style.right = '100%'; s.style.marginLeft = '0'; s.style.marginRight = '8px'; }
    a.appendChild(s); stage.appendChild(a);
  });
})();
