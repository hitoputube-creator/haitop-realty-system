// 근생 블록 페이지(gs-blocks.js)의 '자료 등록'에서 넘어오면 등록 칸을 열고 건축물대장 내용을 미리 채운다. 저장은 사람이 누른다.
(function () {
  'use strict';
  var d; try { d = JSON.parse(sessionStorage.getItem('gs_new_building') || 'null'); sessionStorage.removeItem('gs_new_building'); } catch (e) { return; }
  if (!d || Date.now() - d.at > 60000) return;
  var $ = function (i) { return document.getElementById(i); }, card = $('driveRegisterCard'), memo = $('drive_memo_basic_reg');
  if (!card || !memo) return;
  if (card.style.display === 'none') $('driveRegisterToggleBtn').click();
  $('drive_name').value = d.name;
  var lines = memo.value.split('\n');
  Object.keys(d.fields).forEach(function (k) { if (!d.fields[k]) return; var i = lines.findIndex(function (l) { return l.split(':')[0].trim() === k; }), t = k + ': ' + d.fields[k]; if (i >= 0) lines[i] = t; else lines.push(t); });
  memo.value = lines.join('\n');
  // 폴더: 같은 동네 근생상가 폴더가 있으면 그것, 없으면 새 폴더 이름을 제안
  var tries = 0, tm = setInterval(function () {
    var s = $('drive_cat_select'); if (s.options.length < 2 && ++tries < 50) return; clearInterval(tm);
    var o = Array.from(s.options).find(function (x) { return x.value.indexOf('근생') >= 0 && x.value.indexOf(d.town) >= 0; });
    if (!o) { var v = '근생상가 (' + d.town + ')'; o = new Option(v + ' — 새 폴더', v); s.add(o); }
    s.value = o.value; $('drive_category').value = o.value;
  }, 200);
  card.scrollIntoView({ block: 'start' });
})();
