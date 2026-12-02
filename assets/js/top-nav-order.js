/* 상단 메뉴 버튼 순서 바꾸기
   '⇄' 버튼 → 버튼을 끌어서 옮기기 → '완료'.
   순서는 이 브라우저에 저장되고 하이탑·케이탑 화면에 같이 적용된다. */
(function () {
  'use strict';
  var KEY = 'hitop.topNavOrder.v1';
  function keyOf(el) {
    if (el.hasAttribute('data-office-switch')) return 'office-switch';
    if (el.hasAttribute('data-auth-logout')) return 'logout';
    return (el.textContent || '').trim();
  }
  function isItem(el, nav) { return el && el.parentNode === nav && !el.hasAttribute('data-navorder-tool'); }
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
      + '.top-actions .navorder-tool{display:inline-flex;align-items:center;gap:6px}'
      + 'html:root body .top-actions .navorder-tool button{min-width:32px!important;padding:5px 8px!important}'
      + 'html:root body .top-actions .navorder-tool button{font-weight:600}'
      + 'html:root body .top-actions .navorder-tool button.navorder-done{background:#fff!important;font-weight:700!important}'
      + '.top-actions.navorder-editing>a,.top-actions.navorder-editing>button{cursor:grab!important;outline:2px dashed rgba(255,255,255,.95);outline-offset:1px;touch-action:none;user-select:none;-webkit-user-select:none}'
      + '.top-actions .navorder-dragging{opacity:.5;cursor:grabbing!important}'
      + '@media(max-width:760px){.top-actions .navorder-tool{display:none!important}}';
    document.head.appendChild(st);
  }
  function setup() {
    var nav = document.querySelector('nav.top-actions');
    if (!nav || nav.querySelector('[data-navorder-tool]')) return;
    addStyle();
    var tool = document.createElement('span');
    tool.className = 'navorder-tool';
    tool.setAttribute('data-navorder-tool', '');
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = '⇄';
    toggle.title = '버튼 순서 바꾸기';
    var reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = '↺';
    reset.title = '처음 순서로 되돌리기';
    reset.style.display = 'none';
    tool.appendChild(reset);
    tool.appendChild(toggle);
    nav.appendChild(tool);
    apply(nav);

    var editing = false, drag = null;
    function setEditing(on) {
      editing = on;
      nav.classList.toggle('navorder-editing', on);
      toggle.textContent = on ? '완료' : '⇄';
      toggle.title = on ? '순서 저장하고 끝내기' : '버튼 순서 바꾸기';
      toggle.classList.toggle('navorder-done', on);
      reset.style.display = on ? '' : 'none';
      if (!on) save(nav);
    }
    toggle.addEventListener('click', function () { setEditing(!editing); });
    reset.addEventListener('click', function () {
      if (!confirm('버튼 순서를 처음대로 되돌릴까요?')) return;
      try { localStorage.removeItem(KEY); } catch (_) {}
      location.reload();
    });
    // 순서 바꾸는 중에는 버튼을 눌러도 페이지가 열리지 않게 막는다.
    nav.addEventListener('click', function (e) {
      if (editing && !e.target.closest('[data-navorder-tool]')) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    nav.addEventListener('dragstart', function (e) { if (editing) e.preventDefault(); }, true);
    nav.addEventListener('pointerdown', function (e) {
      if (!editing) return;
      var el = e.target.closest('.top-actions > *');
      if (!isItem(el, nav)) return;
      e.preventDefault();
      drag = el;
      el.classList.add('navorder-dragging');
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
    });
    nav.addEventListener('pointermove', function (e) {
      if (!drag) return;
      e.preventDefault();
      var hit = document.elementFromPoint(e.clientX, e.clientY);
      var over = hit && hit.closest('.top-actions > *');
      if (!isItem(over, nav) || over === drag) return;
      var r = over.getBoundingClientRect();
      var after = e.clientX > r.left + r.width / 2;
      nav.insertBefore(drag, after ? over.nextSibling : over);
    });
    function endDrag() {
      if (!drag) return;
      drag.classList.remove('navorder-dragging');
      drag = null;
      save(nav);
    }
    nav.addEventListener('pointerup', endDrag);
    nav.addEventListener('pointercancel', endDrag);
    // '케이탑 보기'처럼 로그인 뒤에 늦게 붙는 버튼도 저장된 순서대로 맞춘다.
    new MutationObserver(function () { if (!drag && !editing) apply(nav); }).observe(nav, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup, { once: true });
  else setup();
})();
