/* 상단 메뉴 버튼 순서 바꾸기
   버튼을 마우스로 잡고 원하는 자리로 끌어다 놓으면 순서가 바뀌고 바로 저장된다.
   (살짝 누르기만 하면 원래처럼 페이지가 열린다.)
   순서는 이 브라우저에 저장되고 하이탑·케이탑 화면에 같이 적용된다. '↺'로 처음 순서로 되돌린다. */
(function () {
  'use strict';
  var KEY = 'hitop.topNavOrder.v1';
  var MOVE_PX = 6;
  function keyOf(el) {
    if (el.hasAttribute('data-office-switch')) return 'office-switch';
    if (el.hasAttribute('data-auth-logout')) return 'logout';
    return (el.textContent || '').trim();
  }
  function isItem(el, nav) { return !!el && el.parentNode === nav && !el.hasAttribute('data-navorder-tool'); }
  function items(nav) { return Array.prototype.filter.call(nav.children, function (c) { return isItem(c, nav); }); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { return null; } }
  function save(nav) { try { localStorage.setItem(KEY, JSON.stringify(items(nav).map(keyOf))); } catch (_) {} }
  function apply(nav) {
    var order = load();
    if (!order || !order.length) return;
    var list = items(nav);
    var rank = function (el) { var i = order.indexOf(keyOf(el)); return i < 0 ? 1000 + list.indexOf(el) : i; };
    var sorted = list.slice().sort(function (a, b) { return rank(a) - rank(b); });
    if (!sorted.some(function (el, i) { return el !== list[i]; })) return;
    var tool = nav.querySelector('[data-navorder-tool]');
    sorted.forEach(function (el) { nav.insertBefore(el, tool); });
  }
  function addStyle() {
    if (document.getElementById('navorder-style')) return;
    var st = document.createElement('style');
    st.id = 'navorder-style';
    st.textContent = ''
      + 'html:root body .top-actions button.navorder-reset{min-width:32px!important;padding:5px 8px!important}'
      + '.top-actions.navorder-moving>a,.top-actions.navorder-moving>button{outline:2px dashed rgba(255,255,255,.95);outline-offset:1px;cursor:grabbing!important;user-select:none;-webkit-user-select:none}'
      + '.top-actions .navorder-dragging{opacity:.5}'
      + '@media(max-width:760px){.top-actions .navorder-reset{display:none!important}}';
    document.head.appendChild(st);
  }
  function setup() {
    var nav = document.querySelector('nav.top-actions');
    if (!nav || nav.getAttribute('data-navorder-ready')) return;
    nav.setAttribute('data-navorder-ready', '1');
    addStyle();
    var reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'navorder-reset';
    reset.setAttribute('data-navorder-tool', '');
    reset.textContent = '↺';
    reset.title = '버튼 순서를 처음대로 되돌리기';
    reset.setAttribute('aria-label', reset.title);
    function updateReset() { reset.style.display = load() ? '' : 'none'; }
    reset.addEventListener('click', function () {
      if (!confirm('버튼 순서를 처음대로 되돌릴까요?')) return;
      try { localStorage.removeItem(KEY); } catch (_) {}
      location.reload();
    });
    nav.appendChild(reset);
    updateReset();
    apply(nav);

    var press = null, drag = null, blockClick = false;
    // 링크를 끌 때 브라우저 기본 '링크 끌기'가 시작되지 않게 막는다.
    nav.addEventListener('dragstart', function (e) { if (isItem(e.target.closest && e.target.closest('.top-actions > *'), nav)) e.preventDefault(); }, true);
    nav.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var el = e.target.closest('.top-actions > *');
      if (!isItem(el, nav)) return;
      press = { el: el, x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    nav.addEventListener('pointermove', function (e) {
      if (!press) return;
      if (!drag) {
        if (Math.abs(e.clientX - press.x) < MOVE_PX && Math.abs(e.clientY - press.y) < MOVE_PX) return;
        drag = press.el;
        drag.classList.add('navorder-dragging');
        nav.classList.add('navorder-moving');
        try { drag.setPointerCapture(press.id); } catch (_) {}
      }
      e.preventDefault();
      var hit = document.elementFromPoint(e.clientX, e.clientY);
      var over = hit && hit.closest && hit.closest('.top-actions > *');
      if (!isItem(over, nav) || over === drag) return;
      var r = over.getBoundingClientRect();
      var after = e.clientX > r.left + r.width / 2;
      nav.insertBefore(drag, after ? over.nextSibling : over);
    });
    function finish() {
      if (drag) {
        drag.classList.remove('navorder-dragging');
        nav.classList.remove('navorder-moving');
        drag = null;
        blockClick = true;
        setTimeout(function () { blockClick = false; }, 300);
        save(nav);
        updateReset();
      }
      press = null;
    }
    nav.addEventListener('pointerup', finish);
    nav.addEventListener('pointercancel', finish);
    // 끌어서 옮긴 직후에는 버튼 페이지가 열리지 않게 한다.
    nav.addEventListener('click', function (e) {
      if (blockClick) { e.preventDefault(); e.stopImmediatePropagation(); blockClick = false; }
    }, true);
    // '케이탑 보기'처럼 로그인 뒤에 늦게 붙는 버튼도 저장된 순서대로 맞춘다.
    new MutationObserver(function () { if (!drag) apply(nav); }).observe(nav, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup, { once: true });
  else setup();
})();
