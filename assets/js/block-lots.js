// 상가 블록 페이지: '건물 있는 곳' 표 아래에 '건물 없는 부지' 표를 붙인다(해오름마을과 같은 정리 방식).
// lots: { j: 번지, t: 구분, m: LH 공급공고 또는 소장님이 확인한 면적(㎡), p: 상가배치도 면적(평) } — 면적을 모르면 비워 둔다(추정값을 넣지 않는다).
(function () {
  'use strict';
  function area(l) {
    if (l.m) return (l.m / 3.305785).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '평 <span class="sm">(' + l.m.toLocaleString('ko-KR') + '㎡)</span>';
    if (l.p) return '약 ' + l.p.toLocaleString('ko-KR') + '평 <span class="sm">(약 ' + Math.round(l.p * 3.305785).toLocaleString('ko-KR') + '㎡)</span>';
    return '-';
  }
  window.HitopBlockLots = { render: function (lots) {
    var rows = document.getElementById('ovRows'), wrap = rows.closest('.ovwrap');
    document.getElementById('ovCount').textContent = rows.children.length + '곳';
    var notes = [];
    if (lots.some(function (l) { return l.p; })) notes.push(lots.some(function (l) { return l.m; }) ? "'약'이 붙은 면적은 상가배치도 기준이고, 나머지는 LH 공급공고 면적입니다." : '면적은 상가배치도 기준입니다.');
    else if (lots.some(function (l) { return l.m; })) notes.push('면적은 LH 공급공고와 직접 확인한 자료 기준입니다.');
    if (lots.some(function (l) { return !l.m && !l.p; })) notes.push("'-'는 아직 면적 자료가 없는 부지입니다.");
    var html = '<h2 style="font-size:16px;margin:18px 0 8px">건물 없는 부지 <span class="sub" id="lotCount">' + lots.length + '곳</span></h2>';
    html += lots.length ? '<div class="ovwrap lots"><table class="ov"><thead><tr><th>번지</th><th>구분</th><th>토지면적</th></tr></thead><tbody id="lotRows">' +
      lots.map(function (l) { return '<tr class="lot"><td><b>' + l.j + '</b></td><td>' + (l.t || '빈 부지') + '</td><td>' + area(l) + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + (notes.length ? '<div class="hint" style="margin-top:6px">' + notes.join(' ') + '</div>' : '')
      : '<div class="hint">이 블록에는 빈 부지가 없습니다.</div>';
    // '회색(미등록)' 안내는 건물 표에 딸린 글이라 그 아래에 이어 붙인다.
    var after = wrap.nextElementSibling && wrap.nextElementSibling.classList.contains('hint') ? wrap.nextElementSibling : wrap;
    after.insertAdjacentHTML('afterend', html);
  } };
})();
