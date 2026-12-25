// 하이탑 기본 디자인은 공통 CSS 원본에서 화이트로 관리합니다. 별도 테마 주입 없음.
// 화면·인쇄물의 상호만 변경한다. 고객/매물 데이터의 이름은 변경하지 않는다.
const officeCompanyName = OfficeConfig.id === 'ktop' ? 'KTOP부동산' : '하이탑부동산';
const officeManagementTitle = officeCompanyName + ' 매물관리';

function officeBrandText(text) {
  return String(text).replace(/하이탑부동산공인중개사사무소|하이탑부동산|케이탑부동산|HITOP\s*부동산|KTOP\s*부동산/g, officeCompanyName);
}
function officeUpdateDocumentTitle() {
  if (document.title.startsWith(officeManagementTitle)) return;
  const detail = officeBrandText(document.title).replaceAll(officeCompanyName, '')
    .replace(/^[\s|·—-]+|[\s|·—-]+$/g, '');
  const plain = ['매물관리', '매물관리 메인', '매물 목록', '매물관리 로그인'].includes(detail);
  const next = detail === '매물관리 목록' ? officeManagementTitle + ' 목록' : officeManagementTitle + (detail && !plain ? ' | ' + detail : '');
  if (document.title !== next) document.title = next;
}
function officeUpdateBranding(root) {
  const selectors = '.logo-main, .brand-name, #officeBrand, .ph-name, .contact-company, .ctrl-title, [data-office-brand]';
  const nodes = [...root.querySelectorAll(selectors)];
  if (root.matches && root.matches(selectors)) nodes.unshift(root);
  nodes.forEach(node => {
    const original = node.textContent;
    let next = officeBrandText(original);
    if (node.matches('.logo-main, .brand-name, #officeBrand')) {
      const detail = next.replace(officeCompanyName, '').trim();
      next = officeManagementTitle + (detail === '매물관리 목록' ? ' 목록' : detail && detail !== '매물관리' ? ' · ' + detail : '');
      if (original.startsWith(officeManagementTitle)) next = original;
    }
    if (node.matches('[data-office-company-footer]')) next = officeCompanyName;
    if (next !== original) node.textContent = next;
  });
  root.querySelectorAll('.brand-mark, .ph-logo').forEach(node => {
    const next = OfficeConfig.id === 'ktop' ? (node.matches('.ph-logo') ? 'KT' : 'K') : (node.matches('.ph-logo') ? 'HT' : 'H');
    if (node.textContent !== next) node.textContent = next;
  });
  if (OfficeConfig.id === 'ktop') root.querySelectorAll('[data-hitop-company-details]').forEach(node => { node.hidden = true; });
}
officeUpdateDocumentTitle();
const officeTitleNode = document.querySelector('title');
if (officeTitleNode) new MutationObserver(officeUpdateDocumentTitle)
  .observe(officeTitleNode, { childList: true, characterData: true, subtree: true });
document.addEventListener('DOMContentLoaded', () => {
  officeUpdateBranding(document);
  new MutationObserver(records => {
    for (const record of records) {
      // 제목을 동적으로 바꾸는 자료실·상세화면도 반영한다.
      if (record.target.nodeType === 1) officeUpdateBranding(record.target);
    }
  }).observe(document.body, { childList: true, subtree: true });
});

// 매물관리 홈(집 모양)과 매물관리 리스트(가로 세 줄)를 아이콘으로 구분한다. 클래스 ico-home / ico-list
(function () {
  if (document.getElementById("mgmt-ico-style")) return;
  const st = document.createElement("style");
  st.id = "mgmt-ico-style";
  st.textContent = ".ico-home::before,.ico-list::before{content:\"\";display:inline-block;width:1.05em;height:1.05em;margin-right:.4em;vertical-align:-.13em;background:currentColor;-webkit-mask:var(--ico) center/contain no-repeat;mask:var(--ico) center/contain no-repeat}.ico-home{--ico:url(\"data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%222.4%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M3%2011.5%2012%204l9%207.5%22%2F%3E%3Cpath%20d%3D%22M5.5%2010v9.5h13V10%22%2F%3E%3Cpath%20d%3D%22M10%2019.5v-5h4v5%22%2F%3E%3C%2Fsvg%3E\")}.ico-list{--ico:url(\"data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%222.6%22%20stroke-linecap%3D%22round%22%3E%3Cpath%20d%3D%22M4%206.5h16M4%2012h16M4%2017.5h16%22%2F%3E%3C%2Fsvg%3E\")}";
  (document.head || document.documentElement).appendChild(st);
})();

// 모든 상단 네이비바의 로고를 같은 모양(둥근 네모 + 하이탑 H / 케이탑 K)으로 통일한다
(function () {
  if (document.getElementById("office-logo-style")) return;
  const letter = OfficeConfig.id === "ktop" ? "K" : "H";
  const P0 = "html:root body ";
  const sels = suffix => [".header .logo-icon", ".topbar .logo-icon", ".topbar .logo"].map(s => P0 + s + suffix).join(",");
  const css = sels("") + "{display:grid!important;place-items:center!important;width:40px!important;height:40px!important;min-width:40px!important;flex:0 0 40px!important;border:1px solid rgba(255,255,255,.35)!important;border-radius:11px!important;background:rgba(255,255,255,.13)!important;box-shadow:none!important;position:relative!important;overflow:hidden!important}"
    + sels("::before") + "{content:\"" + letter + "\"!important;position:static!important;display:block!important;width:auto!important;height:auto!important;background:none!important;border-radius:0!important;color:#fff!important;font-size:22px!important;font-weight:750!important;line-height:1!important}"
    + sels("::after") + "{display:none!important}"
    + P0 + ".topbar .brand-mark{width:40px!important;height:40px!important;min-width:40px!important;border-radius:11px!important;font-size:22px!important;font-weight:750!important}";
  const st = document.createElement("style");
  st.id = "office-logo-style";
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
})();

// 상단 로고를 사무실별 로고 이미지(금색 바탕에 남색 글자, 하이탑 HT / 케이탑 KT)로 바꾼다.
(function () {
  if (document.getElementById("hitop-logo-image-style")) return;
  const LOGO = "https://hitoputube-creator.github.io/haitop-realty-system/assets/images/" + (OfficeConfig.id === "ktop" ? "ktop-logo.png?v=20261224" : "hitop-logo.png?v=20261201");
  const P0 = "html:root body ";
  const list = [".header .logo-icon", ".topbar .logo-icon", ".topbar .logo", ".brand-mark", ".topbar .brand-mark", ".ph-logo"];
  const sels = suffix => list.map(s => P0 + s + suffix).join(",");
  const css = sels("") + "{background:url('" + LOGO + "') center/cover no-repeat!important;border:0!important;box-shadow:none!important;color:transparent!important;font-size:0!important;overflow:hidden!important}"
    + sels("::before") + "{content:none!important;display:none!important}"
    + sels("::after") + "{display:none!important}";
  const st = document.createElement("style");
  st.id = "hitop-logo-image-style";
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
  const setIcon = () => {
    const head = document.head; if (!head) return;
    head.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach(n => n.remove());
    [["icon", "image/png"], ["apple-touch-icon", ""]].forEach(([rel, type]) => {
      const l = document.createElement("link"); l.rel = rel; if (type) l.type = type; l.href = LOGO; head.appendChild(l);
    });
  };
  if (document.head) setIcon(); else document.addEventListener("DOMContentLoaded", setIcon);
})();

// 모든 관리 화면의 상단을 56px 풀와이드 고정 네이비 바로 통일한다(하이탑 #1E3A5F, 케이탑 #152960). 로그인·인쇄 화면은 제외.
(function () {
  const isKtop = OfficeConfig.id === "ktop";
  const pre = isKtop ? "office" : "hitop";
  if (/(login|reset-password|property-print|content-studio|scheduler-app)\.html$/i.test(location.pathname)) return;
  if (isKtop) document.documentElement.classList.add("ktop-navy-bar");
  else if (!document.documentElement.dataset.officeTheme) document.documentElement.dataset.officeTheme = "hitop";

  if (!document.getElementById(pre + "-unified-header-css")) {
    const link = document.createElement("link");
    link.id = pre + "-unified-header-css";
    link.rel = "stylesheet";
    link.href = isKtop ? "assets/css/ktop-unified-header.css?v=20261224-kt1" : "assets/css/hitop-unified-header.css?v=20261224-bar2";
    (document.head || document.documentElement).appendChild(link);
  }

  function unifyHeader() {
    if (!document.body || document.documentElement.classList.contains("customer-embedded")) return;
    if (document.querySelector("header.hh-bar, header#commonHeader, header.an-topbar")) return;
    const hdr = document.querySelector("header.header, header.topbar, header.shop-header, header.status-header, main > header, .page > header, body > header");
    if (!hdr || hdr.classList.contains(pre + "-slim-bar")) return;

    // 헤더 안에 전역 고객검색바(#globalPropertySearchToolbar)가 들어있는 경우 본문 최상단으로 분리
    const gps = hdr.querySelector("#globalPropertySearchToolbar");
    const container = hdr.parentElement;
    if (gps && container && container !== document.body) {
      const wrap = document.createElement("div");
      wrap.className = pre + "-detached-gps";
      wrap.appendChild(gps);
      container.insertBefore(wrap, hdr.nextSibling);
    }

    // 기존 .header-line 구분선 숨김
    const nextEl = hdr.nextElementSibling;
    if (nextEl && nextEl.classList.contains("header-line")) nextEl.style.display = "none";

    // 네비게이션 영역과 브랜드 영역을 깔끔히 구분
    const navSel = ".main-nav, #mainNav, .top-actions, .actions, .shop-nav, .status-header-links, .nav";
    const navEl = hdr.querySelector(navSel);
    let brandEl = hdr.querySelector(".brand, .shop-brand");
    if (!brandEl) {
      brandEl = document.createElement("div");
      brandEl.className = pre + "-bar-brand";
      const children = Array.from(hdr.children).filter(el => el !== navEl);
      const hasMark = children.some(el => el.matches(".brand-mark, .logo-icon, .logo") || el.querySelector(".brand-mark, .logo-icon, .logo"));
      if (!hasMark) {
        const mark = document.createElement("span");
        mark.className = "brand-mark";
        mark.setAttribute("aria-hidden", "true");
        mark.textContent = isKtop ? "K" : "H";
        brandEl.appendChild(mark);
      }
      if (children.length === 1 && !children[0].matches(".brand-mark, .logo-icon, .logo")) {
        children[0].classList.add(pre + "-bar-titles");
        brandEl.appendChild(children[0]);
      } else {
        const titles = document.createElement("div");
        titles.className = pre + "-bar-titles";
        children.forEach(el => {
          if (el.matches(".brand-mark, .logo-icon, .logo")) brandEl.appendChild(el);
          else titles.appendChild(el);
        });
        if (titles.childNodes.length) brandEl.appendChild(titles);
      }
      hdr.insertBefore(brandEl, navEl || null);
    } else {
      brandEl.classList.add(pre + "-bar-brand");
      if (!brandEl.querySelector(".brand-mark, .logo-icon, .logo")) {
        const mark = document.createElement("span");
        mark.className = "brand-mark";
        mark.setAttribute("aria-hidden", "true");
        mark.textContent = isKtop ? "K" : "H";
        brandEl.insertBefore(mark, brandEl.firstChild);
      }
    }

    // 케이탑 화면의 상단 제목에 하이탑 상호가 그대로 적힌 화면(상가·주거 위치도)을 바로잡는다
    if (isKtop) hdr.querySelectorAll("h1").forEach(h => {
      if (!h.children.length && h.textContent !== officeBrandText(h.textContent)) h.textContent = officeBrandText(h.textContent);
    });

    hdr.classList.add(pre + "-slim-bar");
    if (hdr.parentElement !== document.body) {
      document.body.insertBefore(hdr, document.body.firstChild);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", unifyHeader);
  } else {
    unifyHeader();
  }
})();

// 케이탑 화면에는 어디서나 케이탑 업무센터로 돌아가는 버튼을 상단 메뉴 맨 앞에 둔다 (2026-12-24 소장님 요청).
// 이미 버튼이 있는 화면(매물관리 첫 화면·공통 메뉴)은 건너뛴다. 하이탑 화면에는 아무것도 하지 않는다.
(function () {
  if (OfficeConfig.id !== "ktop") return;
  if (/(login|reset-password|property-print|content-studio|scheduler-app)\.html$/i.test(location.pathname)) return;
  const CENTER = "https://hitoputube-creator.github.io/hitop-ai-workcenter/ktop.html";
  function add() {
    if (!document.body || window.top !== window.self || document.documentElement.classList.contains("customer-embedded")) return;
    const links = [...document.querySelectorAll('a[href^="' + CENTER + '"]')];
    if (links.some(a => !a.hidden && !a.closest('#hitopNav'))) return;
    const hdr = document.querySelector("header.hh-bar, header#commonHeader, header.office-slim-bar, header.an-topbar, body > header, .page > header, main > header");
    if (!hdr) {
      // 상단바가 없는 상가 블록 화면은 '상가 위치도로' 버튼 옆에 둔다
      const back = document.querySelector(".wrap .top .back");
      if (back) {
        const b = document.createElement("a");
        b.href = CENTER; b.textContent = "업무센터"; b.className = "back"; b.title = "케이탑 업무센터";
        back.after(b);
      }
      return;
    }
    if (hdr.querySelector("#mainNav")) return;
    const nav = hdr.querySelector(".hh-actions, .main-nav, .top-actions, .actions, .shop-nav, .status-header-links, .nav");
    const near = (nav || hdr).querySelector("a:not(.brand):not(.hh-brand):not(.shop-brand)");
    const a = document.createElement("a");
    a.href = CENTER;
    a.textContent = "업무센터";
    a.title = "케이탑 업무센터";
    if (near) a.className = near.className.replace(/\b(active|current|on|primary|is-active|ico-home|ico-list)\b/g, "").trim();
    if (nav) nav.prepend(a);
    else {
      a.style.cssText = "margin-left:auto;display:inline-flex;align-items:center;height:32px;padding:0 10px;border:1px solid rgba(255,255,255,.28);border-radius:6px;background:rgba(255,255,255,.1);color:#fff;font-size:12px;font-weight:600;text-decoration:none;white-space:nowrap";
      hdr.appendChild(a);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
  // 메뉴를 나중에 그리는 화면도 있어 한 번 더 확인한다.
  window.addEventListener("load", () => setTimeout(add, 300));
})();
