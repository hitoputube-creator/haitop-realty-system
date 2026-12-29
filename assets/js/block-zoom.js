/* 상가 블록 페이지(shop-block-*.html)와 상가자료 폴더(resources.html) 도면 확대·축소
 * - 마우스 휠: 가리킨 곳을 중심으로 확대·축소. 100%에서 아래로 굴리면 평소처럼 페이지가 내려간다.
 * - 확대하면 도면 칸 높이를 100%일 때 크기로 고정해, 페이지가 늘어나지 않고 칸 안에서 움직이게 한다. */
window.HitopBlockZoom = {
  // 배율을 바꾸는 apply()를 감싸서 칸 높이를 지킨다. apply는 바뀐 배율을 돌려준다.
  keep: function (sc, card, apply) {
    if (!card.classList.contains('big') && !sc.dataset.baseH) sc.dataset.baseH = sc.offsetHeight;
    var z = apply();
    if (card.classList.contains('big')) return;
    if (z > 1) sc.style.height = sc.dataset.baseH + 'px';
    else { sc.style.height = ''; delete sc.dataset.baseH; }
  },
  // 마우스로 끌어서 이동. 끌고 난 뒤의 클릭은 건물 열기로 이어지지 않게 막는다. (상가자료 폴더 도면용, 블록 페이지는 자체 코드 사용)
  pan: function (sc) {
    var down = false, moved = false, sx = 0, sy = 0, l0 = 0, t0 = 0;
    sc.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      var r = sc.getBoundingClientRect(); if (e.clientX - r.left > sc.clientWidth || e.clientY - r.top > sc.clientHeight) return;
      down = true; moved = false; sx = e.clientX; sy = e.clientY; l0 = sc.scrollLeft; t0 = sc.scrollTop;
    });
    window.addEventListener('mousemove', function (e) {
      if (!down) return; if (!e.buttons) { down = false; sc.style.cursor = ''; return; }
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 6) return;
      moved = true; sc.style.cursor = 'grabbing'; sc.scrollLeft = l0 - dx; sc.scrollTop = t0 - dy;
    });
    window.addEventListener('mouseup', function () { if (down) { down = false; sc.style.cursor = ''; setTimeout(function () { moved = false; }, 0); } });
    sc.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  },
  wheel: function (sc, getZ, setZ) {
    var lastZoom = 0, lastScroll = 0;
    window.addEventListener('scroll', function () { lastScroll = Date.now(); }, { passive: true }); // 페이지 스크롤만 본다(옆 표의 자동 스크롤은 제외)
    sc.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
      var now = Date.now(), z = getZ(), out = e.deltaY > 0;
      if (!e.ctrlKey && now - lastZoom > 250) {
        if (now - lastScroll < 200) return;   // 페이지를 내리거나 올리던 중이면 그대로 둔다
        if (z <= 1 && out) return;            // 더 줄일 수 없으면 페이지 스크롤
      }
      e.preventDefault(); lastZoom = now;
      var dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
      dy = Math.max(-150, Math.min(150, dy));
      var n = z * Math.exp(-dy * (e.ctrlKey && Math.abs(dy) < 50 ? 0.01 : 0.0015));
      if (out && n < 1.04) n = 1;
      if (Math.abs(n - z) < 0.01) n = z + (out ? -0.01 : 0.01);
      n = Math.max(1, Math.min(4, n));
      if (n === z) return;
      var el = [].filter.call(sc.children, function (c) { return c.offsetWidth; })[0]; if (!el) return;
      var a = el.getBoundingClientRect(), fx = (e.clientX - a.left) / a.width, fy = (e.clientY - a.top) / a.height;
      setZ(n);
      var b = el.getBoundingClientRect();
      sc.scrollLeft += b.left + fx * b.width - e.clientX;
      sc.scrollTop += b.top + fy * b.height - e.clientY;
    }, { passive: false });
  }
};
