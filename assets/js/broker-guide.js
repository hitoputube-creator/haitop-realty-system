// 중개 가이드: 공장·창고 자료(factory)와 상가 자료(commercial) 맨 위에 주의사항·체크리스트·특약을
// 문서처럼 펼쳐 읽는 칸. 매물 자료(drive_resources)와 따로 broker_guides 표에서 읽고, 복사 버튼만 둔다.
// 하이탑은 자기 표에서, 케이탑은 하이탑 공유 서버(shared-reference-data)에서 같은 내용을 읽기만 한다. 2026-12-30 소장님 요청.
(function () {
  'use strict';
  if (typeof OfficeConfig === 'undefined') return;
  var IS_KTOP = OfficeConfig.id === 'ktop';
  var body = document.body;
  var scope = body && body.dataset.resourceScope;
  if (scope === 'commercial' && new URLSearchParams(location.search).get('scope') === 'all') return;
  if (scope !== 'factory' && scope !== 'commercial') return;
  var target = document.getElementById('driveContent');
  if (!target || typeof hitopAuthClient === 'undefined') return;

  var FACTORY_LIST_URL = 'https://hitoprealty.com/admin-factories.html';

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg) { if (typeof showToast === 'function') showToast(msg, 3000); }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {
      try {
        var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
        document.body.appendChild(ta); ta.select(); var done = document.execCommand('copy'); document.body.removeChild(ta); done ? ok() : no();
      } catch (e) { no(e); }
    });
  }

  var css = document.createElement('style');
  css.textContent = [
    '.bgd{border:1px solid #d6dfeb;border-radius:12px;background:#fff;padding:14px 18px;margin:0 0 16px}',
    '.bgd-h{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px}',
    '.bgd-h strong{font-size:1.02rem;color:#13294b;margin-right:auto}',
    '.bgd-h span{font-size:.82rem;color:#5d6b7c}',
    '.bgd-link{display:inline-flex;align-items:center;min-height:34px;padding:0 12px;border:1px solid #13294b;border-radius:8px;background:#13294b;color:#fff;font-weight:700;font-size:.85rem;text-decoration:none}',
    '.bgd-sec{border-top:1px solid #e6ecf3}',
    '.bgd-sec>summary{cursor:pointer;list-style:none;padding:11px 2px;font-weight:800;color:#13294b;font-size:.95rem}',
    '.bgd-sec>summary::-webkit-details-marker{display:none}',
    '.bgd-sec>summary::before{content:"▸";display:inline-block;width:16px;color:#5d6b7c}',
    '.bgd-sec[open]>summary::before{content:"▾"}',
    '.bgd-sec>summary small{font-weight:600;color:#5d6b7c;margin-left:6px}',
    '.bgd-it{margin:0 0 12px 16px;border:1px solid #e6ecf3;border-radius:10px;padding:10px 14px;background:#fafcfe}',
    '.bgd-it-h{display:flex;align-items:center;gap:8px;margin-bottom:6px}',
    '.bgd-it-h b{color:#13294b;font-size:.92rem;margin-right:auto}',
    '.bgd-btn{min-height:30px;padding:0 10px;border:1px solid #c9d6e6;border-radius:7px;background:#fff;color:#13294b;font:inherit;font-size:.8rem;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}',
    '.bgd-tx{white-space:pre-wrap;font-size:.88rem;line-height:1.65;color:#1f2a37;margin:0}',
    '.bgd-note{font-size:.82rem;color:#5d6b7c;margin:4px 0 0}'
  ].join('');
  document.head.appendChild(css);

  var box = document.createElement('section');
  box.className = 'bgd no-print';
  box.id = 'broker-guide';
  box.setAttribute('aria-label', '중개 가이드');
  box.innerHTML = '<div class="bgd-h"><strong>중개 가이드</strong>' +
    (scope === 'factory' && !IS_KTOP ? '<a class="bgd-link" href="' + FACTORY_LIST_URL + '" target="_blank" rel="noopener">산업단지 밖 등록공장 목록 보기</a>' : '') +
    '</div><p class="bgd-note">불러오는 중입니다.</p>';
  target.parentNode.insertBefore(box, target);

  var items = [];
  async function load() {
    var s = await hitopAuthClient.auth.getSession();
    if (!s.data || !s.data.session) { box.querySelector('.bgd-note').textContent = '로그인 후 볼 수 있어요.'; return; }
    if (IS_KTOP) {
      var r = await fetch('https://xaxbkdnrzsghsabkdvzj.supabase.co/functions/v1/shared-reference-data?table=broker_guides', {
        headers: { apikey: 'sb_publishable_gqNFRMHb6yYKvqFnQurPKQ_7gGhURVd', Authorization: 'Bearer ' + s.data.session.access_token }, signal: AbortSignal.timeout(25000)
      });
      if (!r.ok) { box.querySelector('.bgd-note').textContent = '중개 가이드를 불러오지 못했어요. 새로고침해 주세요.'; return; }
      var all = await r.json();
      items = (Array.isArray(all) ? all : []).filter(function (x) { return x.room === scope; }).sort(function (a, b) {
        return (a.section_order - b.section_order) || (a.sort_order - b.sort_order) || String(a.title).localeCompare(String(b.title), 'ko');
      });
    } else {
      var res = await hitopAuthClient.from('broker_guides').select('id,section,section_order,title,body,sort_order,doc_url').eq('room', scope)
        .order('section_order', { ascending: true }).order('sort_order', { ascending: true }).order('title', { ascending: true });
      if (res.error) { box.querySelector('.bgd-note').textContent = '중개 가이드를 불러오지 못했어요. 새로고침해 주세요.'; return; }
      items = res.data || [];
    }
    var sections = [];
    items.forEach(function (it) { var s = sections.find(function (x) { return x.name === it.section; }); if (!s) sections.push(s = { name: it.section, list: [] }); s.list.push(it); });
    var html = sections.map(function (s) {
      return '<details class="bgd-sec"><summary>' + esc(s.name) + '<small>' + s.list.length + '개</small></summary>' + s.list.map(function (it) {
        return '<div class="bgd-it"><div class="bgd-it-h"><b>' + esc(it.title) + '</b>' +
          '<button type="button" class="bgd-btn" data-bgd-copy="' + it.id + '">복사</button>' +
          (it.doc_url && /^https:\/\/docs\.google\.com\//.test(it.doc_url) ? '<a class="bgd-btn" href="' + esc(it.doc_url) + '" target="_blank" rel="noopener">문서</a>' : '') +
          '</div><p class="bgd-tx">' + esc(it.body) + '</p></div>';
      }).join('') + '</details>';
    }).join('');
    box.querySelector('.bgd-note').outerHTML = html || '<p class="bgd-note">아직 정리된 가이드가 없어요.</p>';
    // 매물관리 메인의 '중개 가이드' 버튼으로 들어오면 첫 묶음을 펼치고 가이드 칸으로 이동한다.
    if (location.hash === '#broker-guide') {
      var first = box.querySelector('.bgd-sec'); if (first) first.open = true;
      box.scrollIntoView({ block: 'start' });
    }
  }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-bgd-copy]'); if (!b) return;
    var it = items.find(function (x) { return String(x.id) === b.dataset.bgdCopy; }); if (!it) return;
    copyText(it.title + '\n' + it.body).then(function () { toast('복사했어요.'); b.textContent = '복사됨'; setTimeout(function () { b.textContent = '복사'; }, 1500); }, function () { toast('복사하지 못했어요. 글을 길게 눌러 복사해 주세요.'); });
  });
  load().catch(function () { var n = box.querySelector('.bgd-note'); if (n) n.textContent = '중개 가이드를 불러오지 못했어요. 새로고침해 주세요.'; });
})();
