// 상가자료 '운정역 상가' 같은 지역 폴더 옆에 건물 위치도를 보여주고, 페이지 위쪽에는 strip()으로 모든 위치도를 가로 버튼으로 늘어놓는다(2026-12-30 소장님 요청, '위치도 모음' 폴더 대신). 건물을 누르면 그 건물 자료로 간다.
// 도면: assets/images/land/blocks/unjeong-station-buildings.svg (건물 이름은 data-name, 번지는 data-jibun)
// 상가 위치도의 블록 페이지(shop-block-f1.html, shop-block-haeoreum.html, shop-block-yadang.html)도 block()으로 같은 도면을 쓴다. 해오름마을은 opt.map='haeoreum', 야당역은 'yadang', 초롱꽃마을은 'chorong'.
// 도면을 더할 때는 MAPS에 한 줄을 넣고 svg·인쇄용 파일을 같은 이름 규칙으로 올린다.
// 인쇄용 PDF·이미지에는 하이탑 상호가 있어 케이탑에서는 내려받기 버튼을 보이지 않는다.
(function () {
  'use strict';
  var MAPS = {
    haeoreum: { short: '해오름마을', folders: ['해오름마을상가(f3,f7)'], v: '20261229ay', key: 'haeoreumMapClosed', wide: true, title: '해오름마을 건물 위치도', svg: 'haeoreum-buildings', file: 'haeoreum-buildings-hitop', save: '해오름마을 상가 건물 위치도',
      legend: [['#f6cdbd', '상가'], ['#bfdbe3', '오피스텔 상가'], ['#fff;box-shadow:inset 0 0 0 1px #93a19c', '건물 없는 부지(점선)']] },
    haeoreumV: { folders: [], v: '20261229ay', svg: 'haeoreum-buildings-v' },  // 블록 페이지용 세로 도면(F3 위, F7 아래로 이어짐)
    station: { short: '운정역', folders: ['운정역상가'], v: '20261229a', key: 'unjeongStationMapClosed', title: '운정역 건물 위치도', svg: 'unjeong-station-buildings', file: 'unjeong-station-buildings-hitop', save: '운정역 중심상업지 건물 위치도',
      legend: [['#f6cdbd', '상가'], ['#bfdbe3', '오피스텔 상가'], ['#f3e3b0', '공사 중']] },
    sannae: { short: '산내마을', folders: ['산내마을상가(홈플러스)'], v: '20261229y', key: 'sannaeMapClosed', title: '산내마을 건물 위치도', svg: 'sannae-buildings', file: 'sannae-buildings-hitop', save: '산내마을 상가 건물 위치도',
      legend: [['#f6cdbd', '상가'], ['#bfdbe3', '대형마트'], ['#e6e9e7', '주차장 건물']] },
    hanul: { short: '한울마을', folders: ['한울마을상가(이마트)'], v: '20261229x', key: 'hanulMapClosed', title: '한울마을 건물 위치도', svg: 'hanul-buildings', file: 'hanul-buildings-hitop', save: '한울마을 상가 건물 위치도',
      legend: [['#f6cdbd', '상가'], ['#bfdbe3', '대형마트'], ['#e6e9e7', '주차장 건물'], ['#fff;box-shadow:inset 0 0 0 1px #93a19c', '나대지(점선)']] },
    yadang: { short: '야당역', folders: ['야당역상가(f4,f5-1,f5-2)'], v: '20261229q', key: 'yadangStationMapClosed', title: '야당역 건물 위치도', svg: 'yadang-station-buildings', file: 'yadang-station-buildings-hitop', save: '야당역 상업지 건물 위치도',
      legend: [['#f6cdbd', '상가'], ['#bfdbe3', '오피스텔 상가'], ['#dccfec', '숙박시설 상가'], ['#e6e9e7', '나대지']] },
    chorong: { short: '초롱꽃마을', folders: ['초롱꽃마을일반상가(f5,f6)', '초롱꽃마을근생상가'], v: '20261230a', key: 'chorongMapClosed', title: '초롱꽃마을 건물 위치도', svg: 'chorong-buildings', file: 'chorong-buildings-hitop', save: '초롱꽃마을 상가 건물 위치도',
      legend: [['#f6cdbd', '상가'], ['#fff;box-shadow:inset 0 0 0 1px #93a19c', '건축물대장 없는 부지(점선)'], ['#e6e9e7', '주차장·공공청사']] }
  };
  var ALIAS = { '브릿지10': '브릿지(bridge)10', '운정스파': '이타워4', '이타워1차': '이타워3', '삼융프라자1차': '삼융프라자1', '동보타워': '동보빌딩' };
  var svgText = {};
  var norm = function (s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); };
  var css = '.us-wrap{display:grid;grid-template-columns:minmax(0,470px) minmax(0,1fr);gap:18px;align-items:start}.us-wrap>*{min-width:0}' +
    '.us-wide{margin-bottom:16px!important}.us-map .us-b{overflow:auto;border-radius:9px;cursor:grab;user-select:none;-webkit-user-select:none}.us-zg{display:inline-flex;gap:6px}.us-h .us-zb{min-width:28px;justify-content:center;padding:0 7px}.us-h .us-zb[hidden]{display:none}' +
    '.us-map{margin:0;padding:12px;border:1px solid #cbd5d3;border-radius:12px;background:#fff}' +
    '.us-h{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:8px}.us-h strong{margin-right:auto;font-size:15px;color:#1d2b28}' +
    '.us-h a,.us-h button{display:inline-flex;align-items:center;box-sizing:border-box;min-height:28px;padding:0 9px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#475569;font-family:inherit;font-size:12px;font-weight:600;line-height:1;text-decoration:none;cursor:pointer}' +
    '.us-b svg{display:block;width:100%;height:auto;background:#f3f5f1;border-radius:9px}.us-b[hidden]{display:none}' +
    '.us-b polygon,.us-b path.g{stroke:#fff;stroke-width:2.2;stroke-linejoin:round}.us-b path.g{stroke:none}' +
    '.us-b .g{fill:#cfe0c4}.us-b .shop{fill:#f6cdbd}.us-b .offi{fill:#bfdbe3}.us-b .none{fill:#e6e9e7}.us-b .plan{fill:#f3e3b0}.us-b .stay{fill:#dccfec}.us-b .riv{fill:#cfe6f1;stroke:none}.us-b .rail{fill:none;stroke:#aab4b1;stroke-width:7}.us-b .rail2{fill:none;stroke:#fff;stroke-width:4;stroke-dasharray:14 14}.us-b .stn circle{fill:#fff;stroke:#1f7a8c;stroke-width:5}.us-b .ap{fill:#f3e7d3;stroke:none}.us-b .sc{fill:#d9ece8;stroke:none}.us-b .sep{stroke:#c3cdc9;stroke-width:1.5;stroke-dasharray:6 5}.us-b .bk{font-weight:800;fill:#c2452d}.us-maps{display:grid;gap:14px}' +
    '.us-b text{text-anchor:middle;font-family:inherit;fill:#1d2b28}.us-b .nm{font-weight:800;letter-spacing:-.4px}.us-b .no{font-size:9px;font-weight:500;fill:#3f4e49}.us-b .ns{font-size:8px;fill:#5b6965}.us-b .rd{font-size:12px;font-weight:600;fill:#5b6965}.us-b .st{font-size:14px;font-weight:800}' +
    '.us-b g.go{cursor:pointer;outline:none}.us-b g.go:hover polygon,.us-b g.go:focus-visible polygon,.us-b g.go.sel polygon{stroke:#1d2b28;stroke-width:2.6;filter:brightness(.94)}' +
    '.us-k{display:flex;flex-wrap:wrap;gap:4px 12px;margin:8px 0 0;font-size:13px;color:#4c5d58}.us-k i{display:inline-block;width:12px;height:12px;margin-right:5px;border-radius:3px;vertical-align:-1px}' +
    '.us-strip{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 12px;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#fff}.us-strip>strong{margin-right:6px;font-size:13.5px;color:#1e293b}' +
    '.us-strip>button{box-sizing:border-box;height:30px;padding:0 12px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#475569;font-family:inherit;font-size:12.5px;font-weight:700;line-height:1;cursor:pointer}.us-strip>button:hover{border-color:var(--rp-accent,#1E3A5F);color:var(--rp-accent,#1E3A5F)}.us-strip>button[aria-expanded=true]{background:var(--rp-accent,#1E3A5F)!important;border-color:var(--rp-accent,#1E3A5F)!important;color:#fff!important}' +
    '.us-strip>.us-map{flex:1 1 100%;box-sizing:border-box;min-width:0;margin:6px 0 0!important;padding:10px 0 0;border:0;border-top:1px solid #e2e8f0;border-radius:0}.us-strip>.us-map:not(.us-wide)>*{max-width:600px}' +
    '@media(max-width:1000px){.us-wrap{grid-template-columns:minmax(0,1fr)}.us-map{padding:9px}}';
  function closed(key) { try { return localStorage.getItem(key) === '1'; } catch (e) { return false; } }
  function addCss() { if (!document.getElementById('usMapCss')) { var st = document.createElement('style'); st.id = 'usMapCss'; st.textContent = css; document.head.appendChild(st); } }
  function draw(box, resources, open, opt) {
    box.innerHTML = svgText[opt.map];
    box.querySelectorAll('g[data-name]').forEach(function (g) {
      var n = norm(g.dataset.name); if (!n) return;
      var r = resources.find(function (x) { return norm(x.name) === n; }) || resources.find(function (x) { return norm(x.name) === ALIAS[n]; });
      if (!r) {
        if (opt.miss) { g.classList.add('miss'); g.addEventListener('click', function () { opt.miss(g.dataset.name, g.dataset.jibun); }); }
        return;
      }
      g.classList.add('go'); g.setAttribute('tabindex', '0'); g.setAttribute('role', 'link'); g.setAttribute('aria-label', r.name + ' 자료 열기');
      g.addEventListener('click', function () { open(r); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(r); } });
      if (opt.each) opt.each(r, g);
    });
  }
  // 위치도를 가로 버튼으로 늘어놓고, 누른 것 하나만 바로 아래에 펼친다. 다시 누르면 접힌다. getResources는 누를 때 읽는다.
  function strip(host, getResources, open) {
    if (!host || host.firstChild) return;
    addCss(); host.className = 'us-strip'; host.setAttribute('role', 'group'); host.setAttribute('aria-label', '건물 위치도');
    var t = document.createElement('strong'); t.textContent = '건물 위치도'; host.appendChild(t);
    var btns = Object.keys(MAPS).filter(function (id) { return MAPS[id].short; }).map(function (id) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = MAPS[id].short; b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', function () {
        var was = b.getAttribute('aria-expanded') === 'true', old = host.querySelector('.us-map'); if (old) old.remove();
        btns.forEach(function (x) { x.setAttribute('aria-expanded', 'false'); });
        if (was) return;
        b.setAttribute('aria-expanded', 'true'); panel(id, MAPS[id], null, getResources(), open, host);
      });
      host.appendChild(b); return b;
    });
  }
  window.HitopUnjeongMap = { strip: strip, mount: function (container, category, resources, open) {
    var ids = Object.keys(MAPS).filter(function (id) { return MAPS[id].folders.indexOf(norm(category)) >= 0; });
    var list = container.querySelector('#driveResourceResults'); if (!ids.length || !list || container.querySelector('.us-map')) return;
    addCss();
    ids.forEach(function (id) { panel(id, MAPS[id], list, resources, open); });
  }, block: function (box, resources, open, opt) { addCss(); box.classList.add('us-b'); load(box, resources, open, Object.assign({ map: 'station' }, opt)); } };
  function panel(id, m, list, resources, open, host) {
    var hitop = typeof OfficeConfig === 'undefined' || OfficeConfig.id !== 'ktop', F = 'assets/files/' + m.file + '.';
    var sec = document.createElement('section'); sec.className = 'us-map' + (m.wide ? ' us-wide' : ''); sec.setAttribute('aria-label', m.title);
    sec.innerHTML = '<div class="us-h"><strong>' + m.title + '</strong>' + '<span class="us-zg"><button type="button" class="us-zb" title="축소" aria-label="축소">−</button><button type="button" class="us-zb" title="누르면 100%">100%</button><button type="button" class="us-zb" title="확대" aria-label="확대">＋</button></span>' +
      '<button type="button" class="us-fold" aria-expanded="true">접기</button>' + (hitop ? '<span class="us-zg"><a href="' + F + 'pdf?v=' + m.v + '" target="_blank" rel="noopener">인쇄용 PDF</a><a href="' + F + 'png?v=' + m.v + '" download="' + m.save + '.png">이미지 저장</a></span>' : '') + '</div><div class="us-b"><div class="us-z"><p style="margin:0;padding:20px 0;color:#4c5d58">위치도를 불러오는 중입니다.</p></div></div>' +
      '<p class="us-k">' + m.legend.map(function (l) { return '<span><i style="background:' + l[0] + '"></i>' + l[1] + '</span>'; }).join('') + '<span>건물을 누르면 자료가 열립니다. 마우스 휠로 확대·축소, 끌어서 이동.</span></p>';
    var wrap = null;
    if (host) host.appendChild(sec);
    else if (m.wide) list.parentNode.insertBefore(sec, list);
    else if (list.parentNode.classList.contains('us-wrap')) { wrap = list.parentNode; wrap.firstChild.appendChild(sec); }
    else { wrap = document.createElement('div'); wrap.className = 'us-wrap'; var col = document.createElement('div'); col.className = 'us-maps'; list.parentNode.insertBefore(wrap, list); col.appendChild(sec); wrap.appendChild(col); wrap.appendChild(list); }
    var box = sec.querySelector('.us-b'), key = sec.querySelector('.us-k'), btn = sec.querySelector('.us-fold'), inner = sec.querySelector('.us-z'), zb = sec.querySelectorAll('.us-zb'), Z = window.HitopBlockZoom, z = 1;
    if (m.wide) inner.style.minWidth = '1080px';
    var set = function (c) { box.hidden = c; zb.forEach(function (b) { b.hidden = c || !Z; }); key.style.display = c ? 'none' : ''; btn.textContent = c ? '펼치기' : '접기'; btn.setAttribute('aria-expanded', String(!c)); if (wrap) wrap.style.gridTemplateColumns = wrap.querySelector('.us-b:not([hidden])') ? '' : 'minmax(0,1fr)'; };
    if (host) btn.style.display = 'none';
    set(!host && closed(m.key));
    btn.addEventListener('click', function () { var c = !box.hidden; set(c); try { localStorage.setItem(m.key, c ? '1' : '0'); } catch (e) {} });
    if (Z) {
      var setZ = function (n) {
        if (!inner.querySelector('svg')) return;
        Z.keep(box, sec, function () {
          z = Math.max(1, Math.min(4, Math.round(n * 100) / 100));
          inner.style.width = z * 100 + '%'; if (m.wide) inner.style.minWidth = z * 1080 + 'px';
          zb[1].textContent = Math.round(z * 100) + '%'; return z;
        });
      };
      zb[0].addEventListener('click', function () { setZ(z - 0.25); });
      zb[1].addEventListener('click', function () { setZ(1); });
      zb[2].addEventListener('click', function () { setZ(z + 0.25); });
      Z.wheel(box, function () { return z; }, setZ); Z.pan(box);
    }
    load(inner, resources, open, { map: id });
  }
  function load(box, resources, open, opt) {
    var m = MAPS[opt.map];
    if (svgText[opt.map]) { draw(box, resources, open, opt); return; }
    fetch('assets/images/land/blocks/' + m.svg + '.svg?v=' + m.v).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (t) { svgText[opt.map] = t; draw(box, resources, open, opt); })
      .catch(function () { box.innerHTML = '<p style="margin:0;padding:20px 0;color:#a33">위치도를 불러오지 못했습니다. 새로고침해 주세요.</p>'; });
  }
})();
