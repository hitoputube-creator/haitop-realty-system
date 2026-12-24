/* 호실 찾기 계산부: 층 + 전용·계약(분양)면적으로 호실을 거꾸로 찾는다. 화면·통신과 분리된 순수 계산이다(하이탑·케이탑 같은 파일).
 * 네이버 등 외부 사이트에 접속하거나 자료를 가져오지 않는다. 사람이 넣은 숫자를 사무소 자료와 비교만 한다. */
(function (root) {
  'use strict';
  var PY = 3.305785;
  function num(v) { if (v === null || v === undefined || v === '') return null; var n = Number(String(v).replace(/,/g, '')); return isFinite(n) && n > 0 ? n : null; }
  /** 저장된 ㎡가 있으면 그 값, 없으면 평을 ㎡로 바꾼다. */
  function area(u, base) { var m = num(u[base + '_m2']); if (m) return m; var p = num(u[base + '_평']); return p ? p * PY : null; }
  function floorOf(u) {
    var s = String(u.호수 || '').trim(), b = /^(?:[Bb]|지하)/.test(s), d = s.match(/\d{3,4}/);
    if (d) return (b ? 'B' : '') + d[0].slice(0, -2);
    var f = String(u.층 || '').match(/(지하|[Bb])?\s*(\d+)/); return f ? (f[1] ? 'B' : '') + f[2] : '';
  }
  function baseNo(room) { var m = String(room).match(/\d{3,4}/); return m ? Number(m[0]) : null; }
  function decimals(text) { var m = String(text).trim().match(/\.(\d+)$/); return m ? m[1].length : 0; }
  /** 입력한 숫자의 자릿수만큼만 믿는다. 46.59 → ±0.035㎡, 46 → 45.5~47㎡(반올림·버림 모두). */
  function range(text, unit) {
    var v = num(text); if (!v) return null;
    var d = decimals(text), step = Math.pow(10, -Math.min(d, 2)), k = unit === 'py' ? PY : 1;
    return { v: v * k, lo: (v - step / 2) * k - .03, hi: (v + (d === 0 ? step : step / 2)) * k + .03, exact: d >= 2 };
  }
  /** 붙여넣은 글에서 층·면적·건물 이름을 읽는다. 금액(3,000/180)은 단위가 없으므로 면적으로 읽지 않는다. */
  function parse(text, names) {
    var s = String(text || '').replace(/m²|m2|제곱미터/gi, '㎡').replace(/(\d),(?=\d{3})/g, '$1').trim(), out = {};
    var f = s.match(/(지하|[Bb])?\s*(\d{1,2})\s*(?:층|[Ff])?\s*\/\s*(?:총\s*)?\d{1,2}\s*층/) || s.match(/(지하|[Bb])\s*(\d)\s*층?/) || s.match(/()(\d{1,2})\s*층/);
    if (f) { out.floor = (f[1] ? 'B' : '') + Number(f[2]); s = s.replace(f[0], ' '); }
    var N = '(\\d+(?:\\.\\d+)?)', pair = s.match(new RegExp(N + '\\s*(㎡|평)?\\s*/\\s*(?:전용\\s*)?' + N + '\\s*(㎡|평)')) || s.match(new RegExp('^\\s*' + N + '()\\s*/\\s*' + N + '()\\s*$'));
    if (pair) { var a = pair[1], b = pair[3]; out.unit = (pair[4] || pair[2]) === '평' ? 'py' : 'm2'; if (Number(a) < Number(b)) { var t = a; a = b; b = t; } out.gross = a; out.net = b; }
    else {
      var n = s.match(new RegExp('전용(?:면적)?\\s*[:：]?\\s*' + N + '\\s*(㎡|평)?')), g = s.match(new RegExp('(?:계약|분양|공급)(?:면적)?\\s*[:：]?\\s*' + N + '\\s*(㎡|평)?'));
      if (n) { out.net = n[1]; out.unit = n[2] === '평' ? 'py' : 'm2'; }
      if (g) { out.gross = g[1]; out.unit = out.unit || (g[2] === '평' ? 'py' : 'm2'); }
      if (!n && !g) { var one = s.match(new RegExp(N + '\\s*(㎡|평)')); if (one) { out.net = one[1]; out.unit = one[2] === '평' ? 'py' : 'm2'; } }
    }
    var flat = s.replace(/\s+/g, '');
    (names || []).slice().sort(function (x, y) { return y.length - x.length; }).some(function (x) { var k = x.replace(/\s+/g, ''); if (k.length >= 3 && flat.indexOf(k) >= 0) { out.building = x; return true; } return false; });
    return out;
  }
  function inside(v, r, scale) { var pad = (scale || 1) - 1; var w = r.hi - r.lo; return v >= r.lo - pad * w / 2 && v <= r.hi + pad * w / 2; }
  function gap(row, net, gross) { return (net && row.net ? Math.abs(row.net - net.v) : 0) + (gross && row.gross ? Math.abs(row.gross - gross.v) / 2 : 0); }
  /** rows: [{bid, building, room, floor, net, gross, u}] · q: {bid, floor, net, gross(글자), unit, combine} */
  function search(rows, q) {
    var net = range(q.net, q.unit), gross = range(q.gross, q.unit), out = { match: [], part: [], near: [], combo: [], exact: !!((net && net.exact) || (gross && gross.exact)) };
    if (!net && !gross) return out;
    var pool = rows.filter(function (r) { return (!q.bid || r.bid === q.bid) && (!q.floor || r.floor === q.floor); });
    pool.forEach(function (r) {
      var n = net ? (r.net ? inside(r.net, net) : null) : true, g = gross ? (r.gross ? inside(r.gross, gross) : null) : true;
      if (n && g) return out.match.push(Object.assign({ gap: gap(r, net, gross) }, r));
      if (net && gross && n) return out.part.push(Object.assign({ gap: gap(r, net, gross), why: g === null ? '분양면적 자료 없음' : '분양면적 다름' }, r));
      if (net && gross && g && n === null) return out.part.push(Object.assign({ gap: gap(r, net, gross), why: '전용면적 자료 없음' }, r));
      var close = function (v, x) { return !x || (v && Math.abs(v - x.v) <= Math.max(1, x.v * .03)); };
      if (close(r.net, net) && close(r.gross, gross)) out.near.push(Object.assign({ gap: gap(r, net, gross) }, r));
    });
    if (q.combine || !out.match.length) out.combo = combos(pool, net, gross);
    var by = function (a, b) { return a.gap - b.gap || a.building.localeCompare(b.building, 'ko') || a.room.localeCompare(b.room, 'ko', { numeric: true }); };
    ['match', 'part', 'near', 'combo'].forEach(function (k) { out[k].sort(by); });
    return out;
  }
  /** 번호가 이어지는 2~5개 호실을 합친 면적(통임대). */
  function combos(pool, net, gross) {
    var groups = {}, out = [];
    pool.forEach(function (r) { var k = r.bid + '|' + r.floor; (groups[k] = groups[k] || []).push(r); });
    Object.keys(groups).forEach(function (k) {
      var g = groups[k].slice().sort(function (a, b) { return a.room.localeCompare(b.room, 'ko', { numeric: true }); });
      for (var i = 0; i < g.length; i++) {
        var sn = g[i].net || 0, sg = g[i].gross || 0, hasN = !!g[i].net, hasG = !!g[i].gross;
        for (var j = i + 1; j < g.length && j < i + 5; j++) {
          if (baseNo(g[j].room) === null || baseNo(g[j].room) - baseNo(g[j - 1].room) > 1) break;
          hasN = hasN && !!g[j].net; hasG = hasG && !!g[j].gross; sn += g[j].net || 0; sg += g[j].gross || 0;
          var n = j - i + 1, nOk = !net || (hasN && inside(sn, net, n)), gOk = !gross || (hasG ? inside(sg, gross, n) : !!net);
          if (nOk && gOk && (net ? hasN : hasG)) out.push({ bid: g[i].bid, building: g[i].building, floor: g[i].floor, room: g[i].room, rooms: g.slice(i, j + 1).map(function (r) { return r.room; }), parts: g.slice(i, j + 1), net: hasN ? sn : null, gross: hasG ? sg : null, gap: gap({ net: hasN ? sn : null, gross: hasG ? sg : null }, net, gross) });
        }
      }
    });
    return out;
  }
  root.UnitSearch = { PY: PY, area: area, floorOf: floorOf, parse: parse, range: range, search: search };
})(typeof window !== 'undefined' ? window : globalThis);
