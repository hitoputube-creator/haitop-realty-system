/* 기본도면(가격·글자를 걷어낸 평면도) 공통 모듈 · 하이탑/케이탑 같은 파일
 * - 바탕 그림과 호실 칸 위치: assets/floor-plans/<건물>/ (손님·금액 정보 없음)
 * - 업종·평수·임차/공실 색: 각 사무소 호실 현황에서 화면에 그릴 때만 얹는다. DB·원본 도면은 바꾸지 않는다.
 * - 새 건물은 index.json에 "건물 이름": "폴더"를 더하고 plan.json과 그림을 넣으면 모든 화면에서 자동으로 쓰인다. */
(function () {
  'use strict';
  if (window.CleanPlan) return;
  var ROOT = 'assets/floor-plans/', VER = '20261225-7', KEY = 'realty_plan_view';
  var indexPromise = null, plans = {}, memory = '';
  var COLOR = { '임차중': ['#eaf6ef', '#1f7a4d'], '공실': ['#fde9e6', '#c0392b'], '매매가능': ['#e6effb', '#2456a6'], '': ['#f3f5f8', '#64748b'] };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(v) { return String(v || '').replace(/\s+/g, ''); }
  function json(path) { return fetch(ROOT + path + '?v=' + VER).then(function (r) { if (!r.ok) throw new Error('기본도면을 불러오지 못했습니다'); return r.json(); }); }
  /** 건물 이름으로 기본도면 묶음을 찾는다. 없거나 실패하면 null → 원본 도면을 그대로 쓴다. */
  function find(name) {
    indexPromise = indexPromise || json('index.json').catch(function () { indexPromise = null; return {}; });
    return indexPromise.then(function (index) {
      var hit = Object.keys(index).find(function (k) { return norm(k) === norm(name); });
      if (!hit) return null;
      var dir = index[hit];
      plans[dir] = plans[dir] || json(dir + '/plan.json').then(function (p) { p.dir = dir; return p; }).catch(function () { delete plans[dir]; return null; });
      return plans[dir];
    });
  }
  function floorOf(plan, key) {
    var f = plan && plan.floors && plan.floors[String(key)];
    return f ? Object.assign({ url: ROOT + plan.dir + '/' + f.src + '?v=' + VER }, f) : null;
  }
  function keyOf(label) { var m = String(label || '').trim(), b = m.match(/^(?:지하|[Bb])\s*(\d+)\s*(?:층|[Ff])?$/); if (b) return 'B' + b[1]; if (/지하|^[Bb]\d/.test(m) || /[~～\-]/.test(m)) return ''; m = m.match(/\d+/); return m ? m[0] : ''; }
  /** 여러 층이 함께 쓰는 도면("3-4층", "5.7.8층")은 그 층들을 모두 돌려준다. */
  function keysOf(label) {
    var s = String(label || '').trim(); if (/룸|타입/.test(s)) return []; var one = keyOf(s), r = s.match(/^(\d+)\s*[~～\-]\s*(\d+)\s*층?$/), out = [];
    if (r) { for (var n = +r[1]; n <= +r[2] && out.length < 30; n++) out.push(String(n)); return out; }
    if (/^\d+\s*층?(\s*[.,·/]\s*\d+\s*층?)+$/.test(s)) return s.match(/\d+/g);
    return one ? [one] : [];
  }
  function mode(next) {
    if (next) { memory = next; try { localStorage.setItem(KEY, next); } catch (e) {} }
    if (memory) return memory;
    try { memory = localStorage.getItem(KEY) || ''; } catch (e) {}
    return memory === 'original' ? 'original' : 'clean';
  }
  // 지하 호실(B101, 지하101호)은 지상 101호와 섞이지 않게 'B101'로, 나눠 쓰는 호실은 '103-1'도 함께 찾는다.
  function roomsOf(unit) {
    return (String(unit && unit.호수 || '').match(/(?:[Bb]|지하)?\s*\d{3,4}/g) || []).map(function (s) { var d = s.match(/\d+/)[0]; return /[Bb지]/.test(s) ? 'B' + d : d; }).concat(String(unit && unit.호수 || '').match(/\d{3,4}\s*-\s*\d{1,2}(?!\d)/g) || []).map(function (s) { return s.replace(/\s/g, ''); });
  }
  /** 임대현황이 비어 있으면 공실로 단정하지 않는다: 상호가 있으면 임차중, 없으면 '미확인'(건물 상세 목록과 같은 기준). */
  function occupancy(unit) {
    if (!unit) return '';
    if (unit.공실여부) return unit.공실여부;
    var biz = String(unit.현업종 || '').trim();
    return biz && !/^(-|없음|미확인)$|공실/.test(biz) ? '임차중' : '미확인';
  }
  var status = occupancy;
  function business(unit) { return unit ? (unit.현업종 || (/^(공실|미확인)$/.test(status(unit)) ? status(unit) : '업종 미입력')) : ''; }
  function pyeong(unit) { var n = Number(unit && unit.전용_평); return n ? n.toFixed(2) + '평' : ''; }
  function mapUnits(units) { var m = {}; (units || []).forEach(function (u) { roomsOf(u).forEach(function (r) { if (!m[r]) m[r] = u; }); }); return m; }
  function box(poly) { var x = poly.map(function (p) { return p[0]; }), y = poly.map(function (p) { return p[1]; }); return [Math.min.apply(0, x), Math.min.apply(0, y), Math.max.apply(0, x), Math.max.apply(0, y)]; }
  function center(f, room) {
    if (f.center && f.center[room]) return f.center[room];
    var b = box(f.rooms[room]); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  }
  /** 칸 너비에 맞춰 글자 크기를 정하고, 그래도 넘치면 줄인다. */
  function fit(text, width, max, min) {
    var units = 0, s = String(text); for (var i = 0; i < s.length; i++) units += /[\u3131-\uD79D]/.test(s[i]) ? .92 : .6;
    var size = Math.min(max, width / Math.max(units, 1)), cut = s.search(/[(（]/);
    if (size < min * 1.2 && cut > 1) return fit(s.slice(0, cut).trim(), width, max, min);
    if (size >= min) return [s, size];
    var keep = Math.max(2, Math.floor(s.length * size / min) - 1); return [s.slice(0, keep) + '…', min];
  }
  function viewBox(f) { var p = f.pad || [10, 10, 10, 10]; return [-p[0], -p[1], f.w + p[0] + p[2], f.h + p[1] + p[3]]; }
  function points(poly) { return poly.map(function (p) { return p.join(','); }).join(' '); }
  /** opts: units, selected, simple(호수만), title, picks(찾은 호실: 진한 노랑)·marks(다른 후보: 연한 노랑) = 호수 목록 */
  function markup(f, opts) {
    opts = opts || {};
    var map = mapUnits(opts.units), v = viewBox(f), out = [], A = 'var(--nb-1,#1E3A5F)';
    out.push('<svg class="clean-plan" xmlns="http://www.w3.org/2000/svg" viewBox="' + v.join(' ') + '" role="group" aria-label="' + esc(opts.title || '기본도면') + '" font-family="Pretendard,sans-serif">');
    out.push('<image href="' + esc(f.url) + '" x="0" y="0" width="' + f.w + '" height="' + f.h + '"/>');
    Object.keys(f.rooms).forEach(function (room) {
      var u = map[room], c = COLOR[status(u)] || COLOR[''], on = opts.selected && u && String(u.호수).trim() === opts.selected;
      var poly = f.rooms[room], b = box(poly), at = center(f, room), x = at[0], y = at[1], w = (f.width && f.width[room]) || (b[2] - b[0] - 36);
      out.push('<g class="cp-room' + (on ? ' is-on' : '') + '" data-room="' + esc(u ? String(u.호수).trim() : '') + '"' + (u && !opts.simple ? ' tabindex="0" role="button" aria-label="' + esc(room + '호 ' + business(u) + ' ' + status(u)) + '"' : '') + '>');
      var own = u ? String(u.호수).trim() : '', pick = own && opts.picks && opts.picks.indexOf(own) >= 0, mark = own && opts.marks && opts.marks.indexOf(own) >= 0;
      out.push('<polygon points="' + points(poly) + '" fill="' + (pick ? '#ffe27a' : mark ? '#fff6d6' : c[0]) + '"' + (pick ? ' stroke="#c9971c" stroke-width="12" stroke-linejoin="round"' : '') + ' style="mix-blend-mode:multiply"/>');
      var k = (f.size && f.size[room]) || 1;
      function put(dy, size, weight, color, text) { out.push('<text x="' + x + '" y="' + (y + dy * k).toFixed(1) + '" text-anchor="middle" font-size="' + size.toFixed(1) + '" font-weight="' + weight + '" fill="' + color + '">' + esc(text) + '</text>'); }
      if (opts.simple) put(24, Math.min(72 * k, w / 1.9), 700, u ? c[1] : '#33445c', room);
      else {
        put(u ? -26 : 16, 52 * k, 700, '#17263c', room);
        if (u) {
          var name = business(u), t = fit(name, w, 39 * k, 25 * k), lines = [t], half = Math.ceil(name.length / 2);
          // 좁고 긴 칸은 글자를 줄이지 않고 두 줄로 나눈다. 비스듬한 칸(size 지정)은 한 줄로 둔다.
          var two = k === 1 || (f.two && f.two.indexOf(room) >= 0);
          if (two && t[1] < 30 * k && b[3] - b[1] > 300 * k && name.length > 4) lines = [fit(name.slice(0, half), w, 36 * k, 25 * k), fit(name.slice(half), w, 36 * k, 25 * k)];
          lines.forEach(function (l, n) { put(22 + n * 41, l[1], 600, c[1], l[0]); });
          put(65 + (lines.length - 1) * 41, 33 * k, 400, '#4f5f75', pyeong(u));
        }
      }
      out.push('</g>');
    });
    if (opts.selected) Object.keys(f.rooms).forEach(function (room) {
      if (map[room] && String(map[room].호수).trim() === opts.selected) out.push('<polygon points="' + points(f.rooms[room]) + '" fill="none" stroke="' + A + '" stroke-width="13" stroke-linejoin="round" pointer-events="none"/>');
    });
    if (!opts.simple) {
      out.push('<g pointer-events="none" text-anchor="middle">');
      f.core.forEach(function (c) { c[2].forEach(function (t, i) { out.push('<text x="' + c[0] + '" y="' + (c[1] + 9 + (i - (c[2].length - 1) / 2) * 29) + '" font-size="25" fill="#4a5a70">' + esc(t) + '</text>'); }); });
      f.text.forEach(function (t) { out.push('<text transform="translate(' + t[0] + ',' + t[1] + ') rotate(' + (t[3] || 0) + ')" font-size="33" font-weight="600" fill="#5a4a2c" stroke="#fff" stroke-width="8" stroke-linejoin="round" paint-order="stroke">' + esc(t[2]) + '</text>'); });
      f.doors.forEach(function (d) {
        out.push('<path d="M-19 -12L0 9L19 -12" transform="translate(' + d[0] + ',' + d[1] + ') rotate(' + d[2] + ')" fill="none" stroke="' + A + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>');
        out.push('<text x="' + d[3] + '" y="' + d[4] + '" text-anchor="' + d[6] + '" font-size="36" font-weight="600" fill="' + A + '">' + esc(d[5]) + '</text>');
      });
      out.push('</g>');
    }
    if (f.north) out.push('<g pointer-events="none" transform="translate(' + f.north.join(',') + ') scale(2.8)"><path d="M0 -20L10 12L0 5L-10 12Z" fill="' + A + '"/><text y="28" text-anchor="middle" font-size="13" font-weight="700" fill="' + A + '">N</text></g>');
    out.push('</svg>');
    return out.join('');
  }
  /** 고객용 브리핑 인쇄: 호수만 있는 깨끗한 도면 그림과, 업종 표시를 얹을 위치(%)를 돌려준다. */
  function briefing(f, units, selected) {
    return new Promise(function (ok, fail) {
      var img = new Image();
      img.onerror = function () { fail(new Error('기본도면 그림을 열지 못했습니다')); };
      img.onload = function () {
        var v = viewBox(f), c = document.createElement('canvas'), g = c.getContext('2d'), map = mapUnits(units);
        c.width = v[2]; c.height = v[3]; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.translate(-v[0], -v[1]);
        g.drawImage(img, 0, 0, f.w, f.h);
        Object.keys(f.rooms).forEach(function (room) {
          var on = map[room] && String(map[room].호수).trim() === selected, poly = f.rooms[room], at = center(f, room);
          g.beginPath(); poly.forEach(function (p, i) { g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); g.closePath();
          g.globalCompositeOperation = 'multiply'; g.fillStyle = on ? '#ffe3cc' : '#f5f7fa'; g.fill(); g.globalCompositeOperation = 'source-over';
          var k = (f.size && f.size[room]) || 1; g.fillStyle = '#17263c'; g.font = '700 ' + 50 * k + 'px Pretendard, sans-serif'; g.textAlign = 'center'; g.fillText(room, at[0], at[1] - 40 * k);
        });
        g.fillStyle = '#4a5a70'; g.font = '600 32px Pretendard, sans-serif';
        f.doors.forEach(function (d) { g.textAlign = { middle: 'center', end: 'right', start: 'left' }[d[6]]; g.fillText(d[5], d[3], d[4]); });
        ok({ url: c.toDataURL('image/png'), positionOf: function (u) {
          var r = roomsOf(u).find(function (x) { return f.rooms[x]; }); if (!r) return null;
          var at = center(f, r); return { x: (at[0] - v[0]) / v[2] * 100, y: (at[1] + 12 - v[1]) / v[3] * 100 };
        } });
      };
      img.src = f.url;
    });
  }
  /** [기본도면] [원본도면] 버튼 */
  function toggle(host, onChange) {
    host.className = (host.className + ' cp-toggle').trim(); host.setAttribute('role', 'group'); host.setAttribute('aria-label', '도면 종류');
    host.innerHTML = '<button type="button" data-cp="clean">기본도면</button><button type="button" data-cp="original">원본도면</button>';
    function paint() { host.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cp === mode())); }); }
    host.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cp]'); if (!b || b.dataset.cp === mode()) return;
      if (onChange && onChange(b.dataset.cp) === false) return;
      mode(b.dataset.cp); paint(); if (host.onpaint) host.onpaint();
    });
    paint();
  }
  window.CleanPlan = { find: find, floorOf: floorOf, keyOf: keyOf, keysOf: keysOf, roomsOf: roomsOf, occupancy: occupancy, mode: mode, markup: markup, briefing: briefing, toggle: toggle, COLOR: COLOR };
})();
