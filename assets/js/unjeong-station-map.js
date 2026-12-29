// 상가자료 '운정역 상가'와 '위치도 모음' 폴더에 건물 위치도를 기본으로 보여준다. 건물을 누르면 그 건물 자료로 간다.
// 도면: assets/images/land/blocks/unjeong-station-buildings.svg (건물 이름은 data-name, 번지는 data-jibun)
// 상가 위치도의 운정역 F1 블록 페이지(shop-block-f1.html)도 block()으로 같은 도면을 쓴다.
// 인쇄용 PDF·이미지에는 하이탑 상호가 있어 케이탑에서는 내려받기 버튼을 보이지 않는다.
(function () {
  'use strict';
  var FOLDERS = ['운정역상가', '위치도모음'], V = '20261229a', KEY = 'unjeongStationMapClosed';
  var ALIAS = { '브릿지10': '브릿지(bridge)10' };
  var svgText = null;
  var norm = function (s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); };
  var css = '.us-wrap{display:grid;grid-template-columns:minmax(0,470px) minmax(0,1fr);gap:18px;align-items:start}.us-wrap>*{min-width:0}' +
    '.us-map{margin:0;padding:12px;border:1px solid #cbd5d3;border-radius:12px;background:#fff}' +
    '.us-h{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:8px}.us-h strong{margin-right:auto;font-size:15px;color:#1d2b28}' +
    '.us-h a,.us-h button{display:inline-flex;align-items:center;min-height:36px;padding:0 11px;border:1px solid #b9c7c3;border-radius:8px;background:#fff;color:#1d2b28;font-family:inherit;font-size:13px;font-weight:600;line-height:1;text-decoration:none;cursor:pointer}' +
    '.us-b svg{display:block;width:100%;height:auto;background:#f3f5f1;border-radius:9px}.us-b[hidden]{display:none}' +
    '.us-b polygon,.us-b path.g{stroke:#fff;stroke-width:2.2;stroke-linejoin:round}.us-b path.g{stroke:none}' +
    '.us-b .g{fill:#cfe0c4}.us-b .shop{fill:#f6cdbd}.us-b .offi{fill:#bfdbe3}.us-b .none{fill:#e6e9e7}.us-b .plan{fill:#f3e3b0}' +
    '.us-b text{text-anchor:middle;font-family:inherit;fill:#1d2b28}.us-b .nm{font-weight:800;letter-spacing:-.4px}.us-b .no{font-size:9px;font-weight:500;fill:#3f4e49}.us-b .ns{font-size:8px;fill:#5b6965}.us-b .rd{font-size:12px;font-weight:600;fill:#5b6965}.us-b .st{font-size:14px;font-weight:800}' +
    '.us-b g.go{cursor:pointer;outline:none}.us-b g.go:hover polygon,.us-b g.go:focus-visible polygon,.us-b g.go.sel polygon{stroke:#1d2b28;stroke-width:2.6;filter:brightness(.94)}' +
    '.us-k{display:flex;flex-wrap:wrap;gap:4px 12px;margin:8px 0 0;font-size:13px;color:#4c5d58}.us-k i{display:inline-block;width:12px;height:12px;margin-right:5px;border-radius:3px;vertical-align:-1px}' +
    '@media(max-width:1000px){.us-wrap{grid-template-columns:minmax(0,1fr)}.us-map{padding:9px}}';
  function closed() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function addCss() { if (!document.getElementById('usMapCss')) { var st = document.createElement('style'); st.id = 'usMapCss'; st.textContent = css; document.head.appendChild(st); } }
  function draw(box, resources, open, opt) {
    opt = opt || {};
    box.innerHTML = svgText;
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
  window.HitopUnjeongMap = { mount: function (container, category, resources, open) {
    if (FOLDERS.indexOf(norm(category)) < 0) return;
    var list = container.querySelector('#driveResourceResults'); if (!list || container.querySelector('.us-map')) return;
    addCss();
    var hitop = typeof OfficeConfig === 'undefined' || OfficeConfig.id !== 'ktop', F = 'assets/files/unjeong-station-buildings-hitop.', N = '운정역 중심상업지 건물 위치도.';
    var wrap = document.createElement('div'); wrap.className = 'us-wrap';
    var sec = document.createElement('section'); sec.className = 'us-map'; sec.setAttribute('aria-label', '운정역 건물 위치도');
    sec.innerHTML = '<div class="us-h"><strong>운정역 건물 위치도</strong>' + (hitop ? '<a href="' + F + 'pdf?v=' + V + '" target="_blank" rel="noopener">인쇄용 PDF</a><a href="' + F + 'png?v=' + V + '" download="' + N + 'png">이미지 저장</a>' : '') +
      '<button type="button" aria-expanded="true">접기</button></div><div class="us-b"><p style="margin:0;padding:20px 0;color:#4c5d58">위치도를 불러오는 중입니다.</p></div>' +
      '<p class="us-k"><span><i style="background:#f6cdbd"></i>상가</span><span><i style="background:#bfdbe3"></i>오피스텔 상가</span><span><i style="background:#f3e3b0"></i>공사 중</span><span>건물을 누르면 자료가 열립니다</span></p>';
    list.parentNode.insertBefore(wrap, list); wrap.appendChild(sec); wrap.appendChild(list);
    var box = sec.querySelector('.us-b'), key = sec.querySelector('.us-k'), btn = sec.querySelector('button');
    var set = function (c) { box.hidden = c; key.style.display = c ? 'none' : ''; btn.textContent = c ? '펼치기' : '접기'; btn.setAttribute('aria-expanded', String(!c)); wrap.style.gridTemplateColumns = c ? 'minmax(0,1fr)' : ''; };
    set(closed());
    btn.addEventListener('click', function () { var c = !box.hidden; set(c); try { localStorage.setItem(KEY, c ? '1' : '0'); } catch (e) {} });
    load(box, resources, open);
  }, block: function (box, resources, open, opt) { addCss(); box.classList.add('us-b'); load(box, resources, open, opt); } };
  function load(box, resources, open, opt) {
    if (svgText) { draw(box, resources, open, opt); return; }
    fetch('assets/images/land/blocks/unjeong-station-buildings.svg?v=' + V).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (t) { svgText = t; draw(box, resources, open, opt); })
      .catch(function () { box.innerHTML = '<p style="margin:0;padding:20px 0;color:#a33">위치도를 불러오지 못했습니다. 새로고침해 주세요.</p>'; });
  }
})();
