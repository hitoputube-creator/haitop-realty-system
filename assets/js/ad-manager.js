// ===== 광고관리 (광고전담 페이지) =====
// 매물 × 채널 광고 현황을 한곳에서 관리한다.
// - 직원 계정: listings / ad_posts / ad_inquiries 를 직접 읽고 쓴다.
// - 광고담당 AI 계정: 고객·소유주 정보 없이 ai_ad_board / ai_ad_set 으로만 일한다.
// - 거래완료 → 광고 '내려야 함' 전환과 업무일지 기록은 DB(트리거)가 자동으로 한다.
(function () {
  "use strict";
  var IS_KTOP = typeof OfficeConfig !== "undefined" && OfficeConfig.id === "ktop";
  var CHANNELS = [
    { k: "pos", label: IS_KTOP ? "써브(네이버)" : "부동산포스", short: IS_KTOP ? "써브" : "포스", open: IS_KTOP ? "https://ma.serve.co.kr/main" : "https://new.rfine.kr/Pos/Regi_list.php", paid: true },
    { k: "homepage", label: "홈페이지", short: "홈피", virtual: true },
    { k: "youtube", label: "유튜브", short: "유튜브", open: "https://studio.youtube.com" },
    { k: "instagram", label: "인스타", short: "인스타", open: "https://www.instagram.com" },
    { k: "threads", label: "스레드", short: "스레드", open: "https://www.threads.net" },
    { k: "facebook", label: "페이스북", short: "페북", open: "https://www.facebook.com" },
    { k: "clip", label: "네이버클립", short: "클립" }
  ].filter(function (c) { return !(IS_KTOP && c.k === "homepage"); });
  var CH = {}; CHANNELS.forEach(function (c) { CH[c.k] = c; });
  var ST = { todo: "올릴 예정", live: "게시중", take_down: "내려야 함", ended: "종료" };
  var STALE_DAYS = 30, POS_SOON_DAYS = 7;

  var state = { mode: "staff", aiName: "", listings: [], inquiries: [], card: "", search: "", cat: "", filter: "all", sort: "new", page: 1 };
  var PAGE_SIZE = 10;
  var client = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function todayStr() { var d = new Date(Date.now() + 9 * 3600e3); return d.toISOString().slice(0, 10); }
  function daysBetween(a, b) { return Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 864e5); }
  function mmdd(d) { return d ? String(d).slice(5, 10).replace("-", ".") : ""; }
  function toast(msg) { var t = document.createElement("div"); t.className = "ad-toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
  function urlFor(p) { try { return OfficeConfig.urlFor(p); } catch (_) { return p; } }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || "")) ? u : ""; }
  function priceSnapshot(d) { return [d.salePrice, d.deposit, d.monthlyRent, d.premium].filter(function (v) { return v != null && String(v).trim() !== ""; }).join("/") || null; }

  // ===== 매물 한 건 정리 =====
  // 유형(대분류)은 매물관리 공용 규칙(storage.js normalizeListingCategory)을 그대로 따른다. 알 수 없으면 '미분류'.
  function majorOf(raw, d) {
    try {
      if (typeof normalizeListingCategory === "function") {
        var n = normalizeListingCategory({ type: raw.type, category1: raw.category1 || d.category1 || "", category2: raw.category2 || d.category2 || "" });
        return n.majorKey ? n.majorLabel : "미분류";
      }
    } catch (_) {}
    return raw.category1 || d.category1 || "미분류";
  }
  function subOf(raw, d) {
    try {
      if (typeof normalizeListingCategory === "function") {
        var n = normalizeListingCategory({ type: raw.type, category1: raw.category1 || d.category1 || "", category2: raw.category2 || d.category2 || "" });
        return n.subLabel || (n.majorKey ? n.majorLabel : "미분류");
      }
    } catch (_) {}
    return raw.category2 || d.category2 || raw.category1 || d.category1 || "미분류";
  }

  // ===== 보기 좋게 바꾸기 (화면 표시 전용, 원자료는 그대로) =====
  // 원 단위 숫자 → "3억 5,000만" / "6,800만". 숫자가 아니거나 1만 미만이면 적힌 그대로 보여준다.
  function money(v) {
    var s = String(v == null ? "" : v).trim();
    if (!s || s === "-" || s === "0") return "";
    var digits = s.replace(/[,\s원]/g, "");
    if (!/^\d+$/.test(digits)) return s;
    var n = Number(digits);
    if (n < 10000) return n.toLocaleString("ko-KR");
    var man = Math.round(n / 10000), eok = Math.floor(man / 10000), rest = man % 10000;
    if (eok && rest) return eok + "억 " + rest.toLocaleString("ko-KR") + "만";
    if (eok) return eok + "억";
    return rest.toLocaleString("ko-KR") + "만";
  }
  function priceHtml(l) {
    var out = [];
    var sale = money(l.sale), dep = money(l.dep), rent = money(l.rent), prem = money(l.prem);
    if (sale) out.push('<div><span class="k">' + esc(l.deal && l.deal !== "매매" ? l.deal : "매매") + "</span>" + esc(sale) + "</div>");
    if (dep || rent) out.push('<div><span class="k">보</span>' + esc(dep || "-") + ' <span class="k">월</span>' + esc(rent || "-") + "</div>");
    if (prem) out.push('<div><span class="k">권</span>' + esc(prem) + "</div>");
    if (!out.length && l.quick) out.push("<div>" + esc(String(l.quick).replace(/_/g, " ")) + "</div>");
    return out.length ? out.join("") : '<span class="ad-muted">—</span>';
  }
  // 제목 앞에 붙은 "토지 · ", "상가/사무실 · " 같은 유형 글자는 유형 표시와 겹쳐서 화면에서만 뺀다.
  function shortTitle(t) { return String(t || "").replace(/^(토지|오피스텔|상가\/사무실|상가|사무실|기타|아파트|공장|창고|건물) · /, ""); }
  function shortAddr(a) { return String(a || "").replace(/^경기도\s*/, "").replace(/새주소:\s*경기도\s*/, "새주소: "); }
  function areaText(a) {
    var s = String(a || "").replace(/평$/, "").trim();
    if (!s) return "";
    var n = Number(s.replace(/,/g, ""));
    if (!isFinite(n)) return String(a);
    return (Math.round(n * 10) / 10).toLocaleString("ko-KR") + "평";
  }
  function typeBadge(l) { return '<span class="ad-type" data-major="' + esc(l.major || "미분류") + '">' + esc(l.sub || l.major || "미분류") + "</span>"; }
  function shapeListing(raw, ads, isAi) {
    var d = isAi ? raw : (raw.data && typeof raw.data === "object" ? raw.data : {});
    var deal = d.dealType || "";
    var price = [];
    if (d.salePrice) price.push((deal && deal !== "매매" ? deal + " " : "매매 ") + d.salePrice);
    if (d.deposit || d.monthlyRent) price.push("보 " + (d.deposit || "-") + " / 월 " + (d.monthlyRent || "-"));
    if (d.premium) price.push("권 " + d.premium);
    var area = isAi ? raw.areaPy : (d.exclusiveAreaPy || d.areaPy);
    var map = {};
    (ads || []).forEach(function (a) { map[a.channel] = a; });
    return {
      id: raw.id,
      title: raw.title || d.complexName || raw.address || raw.id,
      bldg: String(d.complexName || d.buildingName || "").trim(),
      status: raw.status || "",
      cat1: raw.category1 || d.category1 || "",
      cat2: raw.category2 || d.category2 || "",
      major: majorOf(raw, d),
      sub: subOf(raw, d),
      deal: deal, sale: d.salePrice, dep: d.deposit, rent: d.monthlyRent, prem: d.premium,
      quick: d.quick_price || "",
      address: isAi ? (raw.address || "") : (raw.display_address || d.publicAddress || raw.address || ""),
      priceLabel: price.join(" · "),
      area: area ? String(area).replace(/평$/, "") + "평" : "",
      floor: d.floorInfo || "",
      priceNow: isAi ? raw.priceNow : priceSnapshot(d),
      isPublic: raw.is_public === true || (!isAi && d.is_public === true),
      created: raw.created_at || "",
      ads: map,
      inqCount: isAi ? (raw.inquiries || 0) : 0
    };
  }

  // ===== 불러오기 =====
  async function load() {
    $("adSub").textContent = "불러오는 중...";
    if (window.hitopAuthReady) { var ok = await window.hitopAuthReady; if (!ok) return; }
    client = window.hitopAuthClient || (typeof hitopAuthClient !== "undefined" ? hitopAuthClient : null);
    if (!client) { $("adSub").textContent = "로그인 정보를 불러오지 못했어요."; return; }

    state.aiName = "";
    try { var who = await client.rpc("ai_whoami"); if (!who.error && who.data) state.aiName = who.data; } catch (_) {}
    state.mode = state.aiName ? "ai" : "staff";

    try {
      if (state.mode === "ai") {
        var b = await client.rpc("ai_ad_board");
        if (b.error) throw b.error;
        state.listings = (b.data || []).map(function (r) { return shapeListing(r, r.ads, true); });
        state.inquiries = [];
      } else {
        var res = await Promise.all([
          client.from("listings").select("id,type,title,status,data,is_public,created_at,display_address,address,category1,category2").range(0, 4999),
          client.from("ad_posts").select("*").range(0, 9999),
          client.from("ad_inquiries").select("id,listing_id,listing_title,channel,inquiry_date,customer_name,created_at").order("inquiry_date", { ascending: false }).range(0, 4999)
        ]);
        if (res[0].error) throw res[0].error;
        if (res[1].error) throw res[1].error;
        var adsBy = {};
        (res[1].data || []).forEach(function (a) { (adsBy[a.listing_id] = adsBy[a.listing_id] || []).push(a); });
        state.inquiries = res[2].error ? [] : (res[2].data || []);
        var inqBy = {};
        state.inquiries.forEach(function (q) { if (q.listing_id) inqBy[q.listing_id] = (inqBy[q.listing_id] || 0) + 1; });
        state.listings = (res[0].data || [])
          .filter(function (r) { return !(r.data && r.data.listingKind === "명단"); })
          .map(function (r) { var x = shapeListing(r, adsBy[r.id], false); x.inqCount = inqBy[r.id] || 0; return x; });
      }
    } catch (e) {
      var msg = String(e && e.message || e);
      if (/ad_posts|ad_inquiries|ai_ad_board|schema cache|does not exist/i.test(msg)) {
        $("adSub").textContent = "광고관리 표가 아직 이 부동산 DB에 없어요. (database/ktop-ad-manager.sql 을 먼저 실행해 주세요)";
      } else {
        $("adSub").textContent = "불러오지 못했어요: " + msg;
      }
      $("adBoard").innerHTML = "";
      return;
    }
    setupChrome();
    render();
  }

  function setupChrome() {
    var diary = $("adDiaryLink");
    if (state.mode === "ai") {
      $("adInquiryBtn").hidden = true; diary.hidden = true;
    } else {
      diary.href = typeof OFFICE_DIARY_URL === "string" ? OFFICE_DIARY_URL : "https://haitop-realestate-diary.vercel.app/";
    }
  }

  // ===== 유형별 구분 =====
  var CAT_ORDER = ["상가·사무실", "토지", "주거용", "건물·빌딩", "공장·창고"];
  function catOf(l) { return l.major || "미분류"; }
  function renderCats(active, base) {
    var box = $("adCats");
    if (!box) return;
    var all = {}, cnt = {};
    active.forEach(function (l) { all[catOf(l)] = 1; });
    base.forEach(function (l) { var c = catOf(l); cnt[c] = (cnt[c] || 0) + 1; });
    if (state.cat) all[state.cat] = 1;
    var keys = Object.keys(all).sort(function (a, b) {
      var ia = CAT_ORDER.indexOf(a), ib = CAT_ORDER.indexOf(b);
      if (a === "미분류") ia = 999; if (b === "미분류") ib = 999;
      if (ia < 0) ia = 500; if (ib < 0) ib = 500;
      return ia - ib || a.localeCompare(b, "ko");
    });
    var chip = function (v, label, n) {
      return '<button type="button" class="ad-cat' + (n ? "" : " zero") + '" data-cat="' + esc(v) + '" aria-pressed="' + (state.cat === v ? "true" : "false") + '">' + esc(label) + " <b>" + n + "</b></button>";
    };
    box.innerHTML = chip("", "전체", base.length) + keys.map(function (k) { return chip(k, k, cnt[k] || 0); }).join("");
  }

  // ===== 매물별 판단 =====
  function liveChannels(l) {
    var n = CHANNELS.filter(function (c) { return c.virtual ? l.isPublic : (l.ads[c.k] && l.ads[c.k].status === "live"); });
    return n.map(function (c) { return c.k; });
  }
  function countLiveByChannel(list) {
    var counts = {}; CHANNELS.forEach(function (c) { counts[c.k] = 0; });
    list.forEach(function (l) { liveChannels(l).forEach(function (key) { counts[key]++; }); });
    return counts;
  }
  function isDone(l) { return l.status === "거래완료"; }
  function takedownItems(l) {
    var items = [];
    CHANNELS.forEach(function (c) {
      if (c.virtual) { if (isDone(l) && l.isPublic) items.push({ ch: c, ad: null }); return; }
      var a = l.ads[c.k]; if (!a) return;
      if (a.status === "take_down" || (isDone(l) && a.status === "live")) items.push({ ch: c, ad: a });
    });
    return items;
  }
  function flagsOf(l) {
    var t = todayStr(), f = { price: [], stale: [], posSoon: null, hold: false };
    CHANNELS.forEach(function (c) {
      var a = l.ads[c.k]; if (!a || a.status !== "live") return;
      if (a.price_snapshot && l.priceNow && a.price_snapshot !== l.priceNow) f.price.push(c.short);
      if (a.posted_at && daysBetween(a.posted_at, t) >= STALE_DAYS) f.stale.push(c.short);
      if (c.k === "pos" && a.ends_at) { var dd = daysBetween(t, a.ends_at); if (dd <= POS_SOON_DAYS) f.posSoon = dd; }
    });
    f.hold = l.status === "보류" && liveChannels(l).length > 0;
    return f;
  }

  // ===== 그리기 =====
  function render() {
    var active = state.listings.filter(function (l) { return !isDone(l); });
    var tk = state.listings.filter(function (l) { return takedownItems(l).length; });
    var empty = active.filter(function (l) { return l.status !== "보류" && !liveChannels(l).length && !CHANNELS.some(function (c) { return l.ads[c.k] && l.ads[c.k].status === "todo"; }); });
    var fl = {}; active.forEach(function (l) { fl[l.id] = flagsOf(l); });
    var price = active.filter(function (l) { return fl[l.id].price.length; });
    var stale = active.filter(function (l) { return fl[l.id].stale.length; });
    var posSoon = active.filter(function (l) { return fl[l.id].posSoon != null; });
    var month = todayStr().slice(0, 7);
    var inqMonth = state.inquiries.filter(function (q) { return String(q.inquiry_date).slice(0, 7) === month; }).length;
    var liveAds = 0; active.forEach(function (l) { liveAds += liveChannels(l).length; });
    var liveList = active.filter(function (l) { return liveChannels(l).length > 0; });

    $("adSub").textContent = (state.mode === "ai" ? "🤖 " + state.aiName + " 작업 모드 · " : "") + "진행 매물 " + active.length + "건 · 게시중 광고 " + liveAds + "개";

    var cards = [
      { k: "takedown", n: tk.length, l: "🚨 내려야 할 매물", cls: tk.length ? "red" : "green" },
      { k: "live", n: liveList.length, l: "📢 광고 중인 매물", cls: liveList.length ? "green" : "" },
      { k: "empty", n: empty.length, l: "📭 광고 안 한 매물", cls: empty.length ? "orange" : "green" },
      { k: "posend", n: posSoon.length, l: "⏰ " + CH.pos.short + " 만료 임박", cls: posSoon.length ? "orange" : "" },
      { k: "price", n: price.length, l: "💰 가격 바뀜", cls: price.length ? "orange" : "" },
      { k: "stale", n: stale.length, l: "🔁 재광고 추천", cls: "" },
      { k: "inq", n: state.mode === "ai" ? "-" : inqMonth, l: "📞 이번 달 문의", cls: "" }
    ];
    $("adCards").innerHTML = cards.map(function (c) {
      return '<button type="button" class="ad-card ' + c.cls + (state.card === c.k ? " on" : "") + '" data-card="' + c.k + '"><div class="n">' + c.n + '</div><div class="l">' + c.l + "</div></button>";
    }).join("");

    renderTakedown(tk);
    renderBoard(active, fl);
    renderStats(active);
  }

  function renderTakedown(list) {
    var box = $("adTakedown");
    if (!list.length) { box.hidden = true; box.innerHTML = ""; return; }
    box.hidden = false;
    var t = todayStr();
    box.innerHTML = "<h3>🚨 거래완료 · 광고를 내려주세요 (" + list.length + "건)</h3>" +
      '<div class="ad-note" style="margin-bottom:6px">내린 채널을 누르면 \'종료\'로 바뀌고 내린 시각이 기록돼요. 캡처 링크를 남겨두면 나중에 소명 자료가 돼요.</div>' +
      list.map(function (l) {
        var items = takedownItems(l);
        var notice = null;
        items.forEach(function (it) { if (it.ad && it.ad.notice_at && (!notice || it.ad.notice_at < notice)) notice = it.ad.notice_at; });
        var dday = "";
        if (notice) { var left = 3 - daysBetween(notice, t); dday = '<span class="ad-dday">통보 ' + mmdd(notice) + " · " + (left > 0 ? "D-" + left : left === 0 ? "오늘까지" : "기한 지남") + "</span>"; }
        else { var since = items.map(function (it) { return it.ad && it.ad.takedown_requested_at; }).filter(Boolean).sort()[0]; if (since) dday = '<span class="ad-dday calm">완료 후 ' + Math.max(0, daysBetween(String(since).slice(0, 10), t)) + "일</span>"; }
        return '<div class="ad-tk-row"><span class="ad-tk-name">' + nameLink(l) + "</span>" + dday + " " +
          items.map(function (it) {
            return '<button type="button" class="ad-chip" data-tk="' + esc(l.id) + '" data-ch="' + it.ch.k + '">✕ ' + esc(it.ch.label) + "</button>";
          }).join(" ") + "</div>";
      }).join("");
  }

  function unitMark(s) {
    return s.replace(/(^|[\s·,(\/])((?:(?:\d{1,4}|[A-Za-z]|[가-힣][A-Za-z])동\s*)?(?:B|지하)?\d{1,5}호)(?![가-힣])/g, '$1<span class="ad-unit">$2</span>');
  }

  // 제목에 빌딩명이 없으면 앞에 붙여 보여준다 (데이터는 그대로)
  function dispTitle(l) {
    var s = shortTitle(l.title), b = l.bldg || "";
    if (!b) return s;
    var n = function (x) { return String(x).replace(/\s+/g, ""); };
    if (n(s).indexOf(n(b)) >= 0 || n(s).indexOf(b.split(/\s+/)[0]) >= 0) return s;
    return b + " · " + s;
  }

  function nameLink(l) {
    var t = unitMark(esc(dispTitle(l)));
    if (state.mode === "ai") return t;
    return '<a href="' + esc(urlFor("detail.html?id=" + encodeURIComponent(l.id))) + '" target="_blank" rel="noopener" title="' + esc(l.title) + '">' + t + "</a>" +
      '<a class="ad-studio" href="https://hitoputube-creator.github.io/hitop-content-studio/?office=' + (IS_KTOP ? "ktop" : "hitop") + "&id=" + encodeURIComponent(l.id) + '" target="_blank" rel="noopener" title="콘텐츠 만들기">🎬</a>';
  }

  function isSocialChannel(c) { return c && ['youtube', 'instagram', 'threads', 'facebook', 'clip'].indexOf(c.k) >= 0; }
  var socialBusy = {};
  function cellHtml(l, c, withLabel) {
    var cls = "none", d = "+", ro = false, title = c.label + " · 없음 (누르면 입력)";
    if (c.virtual) {
      if (l.isPublic) { cls = "live"; d = "공개"; }
      ro = state.mode === "ai";
      title = l.isPublic ? "홈페이지 공개 중 (누르면 비공개로)" : "홈페이지 비공개 (누르면 공개)";
    } else {
      var a = l.ads[c.k];
      if (a) {
        cls = a.status;
        d = a.status === "live" ? mmdd(a.posted_at) || "게시" : a.status === "todo" ? "예정" : a.status === "take_down" ? "내림!" : "종료";
        title = c.label + " · " + ST[a.status] + (a.posted_at ? " · 올린 날 " + a.posted_at : "") + (a.ends_at ? " · 만료 " + a.ends_at : "") + (a.memo ? " · " + a.memo : "");
      }
    }
    var social = isSocialChannel(c), extra = '';
    if (social) {
      var on = !!(l.ads[c.k] && l.ads[c.k].status === 'live');
      d = on ? 'ON' : 'OFF';
      title = c.label + ' 광고 기록 ' + d + ' · 누르면 ' + (on ? '끄기' : '켜기') + ' (실제 SNS 게시물은 바뀌지 않음)';
      extra = ' role="switch" aria-checked="' + String(on) + '"' + (socialBusy[l.id + ':' + c.k] ? ' disabled aria-busy="true"' : '');
    }
    return '<button type="button" class="ad-cell ' + cls + (social ? ' ad-social-switch' : '') + (ro ? " ro" : "") + '" data-l="' + esc(l.id) + '" data-ch="' + c.k + '" title="' + esc(title) + '"' + extra + '>' +
      (withLabel ? '<span class="c">' + esc(c.short) + "</span>" : "") + '<i class="dot ' + cls + '"></i><span class="d">' + esc(d) + "</span></button>";
  }

  function flagsHtml(l, f) {
    var h = [];
    if (f.hold) h.push('<span class="ad-flag bad">보류인데 광고중</span>');
    if (f.posSoon != null) h.push('<span class="ad-flag warn">' + esc(CH.pos.short) + " 만료 " + (f.posSoon < 0 ? "지남" : f.posSoon === 0 ? "오늘" : "D-" + f.posSoon) + "</span>");
    if (f.price.length) h.push('<span class="ad-flag warn">가격 바뀜: ' + esc(f.price.join("·")) + "</span>");
    if (f.stale.length) h.push('<span class="ad-flag">재광고: ' + esc(f.stale.join("·")) + "</span>");
    if (l.inqCount) h.push('<span class="ad-flag">📞 문의 ' + l.inqCount + "</span>");
    return h.length ? '<div class="ad-flags">' + h.join("") + "</div>" : "";
  }

  function renderBoard(active, fl) {
    var q = state.search.trim().toLowerCase();
    var mode = state.card && state.card !== "takedown" && state.card !== "inq" ? state.card : state.filter;
    var base = active.filter(function (l) {
      if (q && (l.title + " " + (l.bldg || "") + " " + l.address + " " + l.cat2).toLowerCase().indexOf(q) < 0) return false;
      var f = fl[l.id], live = liveChannels(l).length;
      if (mode === "empty") return l.status !== "보류" && !live && !CHANNELS.some(function (c) { return l.ads[c.k] && l.ads[c.k].status === "todo"; });
      if (mode === "live") return live > 0;
      if (mode === "price") return f.price.length > 0;
      if (mode === "stale") return f.stale.length > 0;
      if (mode === "posend") return f.posSoon != null;
      if (mode === "todo") return CHANNELS.some(function (c) { return l.ads[c.k] && l.ads[c.k].status === "todo"; });
      return true;
    });
    renderCats(active, base);
    var list = base.filter(function (l) { return !state.cat || catOf(l) === state.cat; });
    if (state.sort === "few") list.sort(function (a, b) { return liveChannels(a).length - liveChannels(b).length || String(b.created).localeCompare(String(a.created)); });
    else if (state.sort === "inq") list.sort(function (a, b) { return b.inqCount - a.inqCount || String(b.created).localeCompare(String(a.created)); });
    else list.sort(function (a, b) { return String(b.created).localeCompare(String(a.created)); });

    if (!list.length) { $("adBoard").innerHTML = '<div class="ad-empty">조건에 맞는 매물이 없어요.</div>'; return; }

    // 페이지 나누기: 한 번에 PAGE_SIZE건씩 보여준다.
    var total = list.length;
    var channelCounts = countLiveByChannel(list);
    var channelCountText = function (c) { return channelCounts[c.k] + "건"; };
    var channelBadge = function (c) { return '<span class="ad-ch-count' + (channelCounts[c.k] ? '' : ' zero') + '" title="현재 검색·분류 조건의 게시중 매물 수">' + channelCountText(c) + '</span>'; };
    var pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.page > pages) state.page = pages;
    if (state.page < 1) state.page = 1;
    var from = (state.page - 1) * PAGE_SIZE;
    list = list.slice(from, from + PAGE_SIZE);

    var addr = function (l) { var a = shortAddr(l.address); return a ? '<div class="ad-addr" title="' + esc(l.address) + '">' + esc(a) + "</div>" : ""; };
    var countPill = function (l) { var n = liveChannels(l).length; return n ? '<span class="ad-count on">' + n + "곳</span>" : '<span class="ad-count">없음</span>'; };
    var hold = function (l) { return l.status === "보류" ? ' <span class="ad-flag bad">보류</span>' : ""; };
    var table = '<div class="ad-table-wrap"><table class="ad-table"><thead><tr>' +
      '<th class="ad-th-info">매물 (' + total + ')</th><th class="ad-th-price">금액</th><th>면적</th><th class="ad-th-count">광고</th>' +
      CHANNELS.map(function (c, i) { return '<th scope="col" class="ad-th-ch' + (i === 0 ? " first" : "") + '"><span class="ad-ch-title">' + esc(c.label) + '</span>' + channelBadge(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      list.map(function (l) {
        return '<tr><td class="ad-info"><div class="ad-lname">' + typeBadge(l) + nameLink(l) + hold(l) + "</div>" + addr(l) + flagsHtml(l, fl[l.id]) + "</td>" +
          '<td class="ad-price">' + priceHtml(l) + '</td><td class="ad-area">' + (l.area ? esc(areaText(l.area)) : '<span class="ad-muted">—</span>') + '</td><td class="ad-countcell">' + countPill(l) + "</td>" +
          CHANNELS.map(function (c, i) { return '<td class="ad-ch' + (i === 0 ? " first" : "") + '">' + cellHtml(l, c, false) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
    var cards = '<div class="ad-mcards">' + list.map(function (l) {
      return '<div class="ad-mcard"><div class="ad-lname">' + typeBadge(l) + nameLink(l) + hold(l) + "</div>" +
        '<div class="ad-mrow"><div class="ad-price">' + priceHtml(l) + "</div>" + (l.area ? '<span class="ad-area">' + esc(areaText(l.area)) + "</span>" : "") + countPill(l) + "</div>" +
        addr(l) + flagsHtml(l, fl[l.id]) +
        '<div class="ad-mgrid">' + CHANNELS.map(function (c) { return cellHtml(l, c, true); }).join("") + "</div></div>";
    }).join("") + "</div>";
    var mobileCounts = '<div class="ad-mobile-ch-counts" aria-label="현재 목록의 채널별 게시중 매물 수">' + CHANNELS.map(function (c) { return '<span class="ad-mobile-ch-item">' + esc(c.label) + channelBadge(c) + '</span>'; }).join('') + '</div>';
    $("adBoard").innerHTML = table + mobileCounts + cards + pagerHtml(state.page, pages, total, from, list.length);
  }

  function pagerHtml(page, pages, total, from, shown) {
    if (pages <= 1) return "";
    var nums = [];
    for (var i = 1; i <= pages; i++) {
      if (i === 1 || i === pages || Math.abs(i - page) <= 2) nums.push(i);
      else if (nums[nums.length - 1] !== "…") nums.push("…");
    }
    var btn = function (p, label, extra) {
      return '<button type="button" class="ad-btn sm' + (extra || "") + '" data-page="' + p + '">' + label + "</button>";
    };
    return '<div class="ad-pager">' +
      (page > 1 ? btn(page - 1, "‹ 이전") : '<button type="button" class="ad-btn sm" disabled>‹ 이전</button>') +
      nums.map(function (n) { return n === "…" ? '<span class="ad-pager-gap">…</span>' : btn(n, n, n === page ? " main" : ""); }).join("") +
      (page < pages ? btn(page + 1, "다음 ›") : '<button type="button" class="ad-btn sm" disabled>다음 ›</button>') +
      '<span class="ad-pager-info">' + (from + 1) + "–" + (from + shown) + " / " + total + "건</span></div>";
  }

  function renderStats(active) {
    var box = $("adStats");
    var liveBy = countLiveByChannel(active);
    var maxLive = Math.max.apply(null, CHANNELS.map(function (c) { return liveBy[c.k]; }).concat([1]));
    var left = "<h3>채널별 게시중</h3>" + CHANNELS.map(function (c) {
      return '<div class="ad-statrow"><span>' + esc(c.label) + '</span><div class="ad-bartrack"><div class="ad-barfill" style="width:' + Math.round(liveBy[c.k] / maxLive * 100) + '%"></div></div><span class="v">' + liveBy[c.k] + "</span></div>";
    }).join("");
    var right = "";
    if (state.mode !== "ai") {
      var t = todayStr(), by = {}, total = 0;
      state.inquiries.forEach(function (q) { if (daysBetween(String(q.inquiry_date), t) <= 90) { by[q.channel] = (by[q.channel] || 0) + 1; total++; } });
      var keys = CHANNELS.map(function (c) { return c.k; }).concat(["other"]);
      var maxQ = Math.max.apply(null, keys.map(function (k) { return by[k] || 0; }).concat([1]));
      right = "<h3>어느 광고가 전화를 부르나 <span class=\"ad-note\">(최근 90일 문의 " + total + "건)</span></h3>" +
        (total ? keys.filter(function (k) { return by[k]; }).sort(function (a, b) { return by[b] - by[a]; }).map(function (k) {
          var label = CH[k] ? CH[k].label : "기타";
          return '<div class="ad-statrow"><span>' + esc(label) + '</span><div class="ad-bartrack"><div class="ad-barfill" style="width:' + Math.round(by[k] / maxQ * 100) + '%"></div></div><span class="v">' + by[k] + "</span></div>";
        }).join("") : '<div class="ad-note">문의가 오면 위의 📞 문의 기록으로 "어느 광고 보고 연락했는지" 남겨 주세요. 업무일지에도 같이 적혀요.</div>') +
        (state.inquiries.length ? '<div class="ad-note" style="margin-top:8px">최근: ' + state.inquiries.slice(0, 5).map(function (q) {
          return mmdd(q.inquiry_date) + " " + esc((CH[q.channel] || { label: "기타" }).label) + " · " + esc(q.listing_title || "매물 미지정");
        }).join(" / ") + "</div>" : "");
    }
    box.innerHTML = '<div class="ad-stats"><div>' + left + "</div><div>" + right + "</div></div>";
  }

  // ===== 저장 =====
  async function saveAd(listingId, ch, fields) {
    if (state.mode === "ai") {
      var r = await client.rpc("ai_ad_set", {
        p_listing_id: listingId, p_channel: ch, p_status: fields.status,
        p_url: fields.url || null, p_posted_at: fields.posted_at || null, p_ends_at: fields.ends_at || null,
        p_memo: fields.memo || null, p_proof_url: fields.proof_url || null, p_notice_at: fields.notice_at || null
      });
      if (r.error) throw r.error;
      return;
    }
    var row = Object.assign({ listing_id: listingId, channel: ch, updated_by: "소장님" }, fields);
    var w = await client.from("ad_posts").upsert(row, { onConflict: "listing_id,channel" });
    if (w.error) throw w.error;
  }

  async function toggleSocial(l, c) {
    var key = l.id + ':' + c.k;
    if (socialBusy[key]) return;
    var previous = l.ads[c.k], on = !!(previous && previous.status === 'live');
    if (!on && isDone(l)) { toast('거래완료 매물은 광고 기록을 켤 수 없어요'); return; }
    var status = on ? 'ended' : 'live';
    socialBusy[key] = true;
    document.querySelectorAll('.ad-social-switch').forEach(function (el) {
      if (el.dataset.l === l.id && el.dataset.ch === c.k) { el.disabled = true; el.setAttribute('aria-busy', 'true'); }
    });
    try {
      var stored;
      if (state.mode === 'ai') {
        var fields = { status: status };
        ['url', 'posted_at', 'ends_at', 'memo', 'proof_url', 'notice_at'].forEach(function (f) { if (previous && previous[f] != null) fields[f] = previous[f]; });
        await saveAd(l.id, c.k, fields);
        stored = Object.assign({}, previous || {}, { status: status });
      } else {
        var query = previous && previous.id
          ? client.from('ad_posts').update({ status: status, updated_by: '소장님' }).eq('id', previous.id).eq('status', previous.status)
          : client.from('ad_posts').insert({ listing_id: l.id, channel: c.k, status: status, updated_by: '소장님' });
        var saved = await query.select('*').single();
        if (saved.error || !saved.data) throw saved.error || new Error('저장 결과 없음');
        stored = saved.data;
      }
      l.ads[c.k] = stored;
      toast(c.label + ' 광고 기록 ' + (on ? 'OFF' : 'ON') + ' · SNS 게시물은 바뀌지 않아요');
    } catch (e) {
      toast('저장하지 못했어요. 새로고침 후 다시 시도해 주세요.');
    } finally {
      delete socialBusy[key]; render();
    }
  }

  async function togglePublic(l) {
    if (state.mode === "ai") return;
    var next = !l.isPublic;
    if (next && isDone(l)) { alert("거래완료 매물은 홈페이지에 공개할 수 없어요."); return; }
    if (!confirm(next ? "이 매물을 홈페이지에 공개할까요?" : "이 매물을 홈페이지에서 비공개로 바꿀까요?")) return;
    try {
      if (typeof updateListingPublic === "function") await updateListingPublic(l.id, next);
      else { var w = await client.from("listings").update({ is_public: next }).eq("id", l.id); if (w.error) throw w.error; }
      toast(next ? "홈페이지에 공개했어요" : "홈페이지 비공개로 바꿨어요");
      await load();
    } catch (e) { alert("바꾸지 못했어요: " + e.message); }
  }

  // ===== 칸 편집 창 =====
  function openEditor(l, c) {
    if (c.virtual) { togglePublic(l); return; }
    if (isSocialChannel(c)) { toggleSocial(l, c); return; }
    var a = l.ads[c.k] || {};
    var status = a.status || "live";
    var dlg = $("adEdit"), f = $("adEditForm");
    var isTk = a.status === "take_down" || (isDone(l) && a.status === "live");
    f.innerHTML =
      "<h4>" + esc(c.label) + " 광고</h4><div class=\"sub\">" + esc(l.title) + (l.priceLabel ? " · " + esc(l.priceLabel) : "") + "</div>" +
      '<div class="ad-seg" id="adSeg">' + ["todo", "live", "take_down", "ended"].map(function (s) { return '<button type="button" data-v="' + s + '" class="' + (s === status ? "on" : "") + '">' + ST[s] + "</button>"; }).join("") + "</div>" +
      '<label>게시 링크</label><input type="url" name="url" placeholder="https://" value="' + esc(a.url || "") + '">' +
      '<div class="row2"><div><label>올린 날</label><input type="date" name="posted_at" value="' + esc(a.posted_at || "") + '"></div>' +
      (c.paid ? '<div><label>광고 만료일</label><input type="date" name="ends_at" value="' + esc(a.ends_at || "") + '"></div>' : "<div></div>") + "</div>" +
      (c.paid && state.mode !== "ai" ? '<label>광고비 (원)</label><input type="number" name="cost" min="0" step="1000" value="' + esc(a.cost == null ? "" : a.cost) + '">' : "") +
      '<label>메모</label><textarea name="memo" rows="2" placeholder="예: 쇼츠 2편, 썸네일 교체 필요">' + esc(a.memo || "") + "</textarea>" +
      '<div id="adTkFields"' + (isTk || status === "take_down" || status === "ended" ? "" : " hidden") + '>' +
      '<label>내림 확인 캡처 링크 (소명 자료)</label><input type="url" name="proof_url" placeholder="드라이브·사진 링크" value="' + esc(a.proof_url || "") + '">' +
      '<label>지자체 삭제요청 통보일 <span class="ad-note">(통보일부터 3일 안에 내리면 과태료 면제)</span></label><input type="date" name="notice_at" value="' + esc(a.notice_at || "") + '"></div>' +
      (a.removed_at ? '<div class="ad-note" style="margin-top:8px">내린 시각: ' + esc(String(a.removed_at).replace("T", " ").slice(0, 16)) + "</div>" : "") +
      (a.updated_by ? '<div class="ad-note">마지막 수정: ' + esc(a.updated_by) + (a.updated_at ? " · " + esc(String(a.updated_at).slice(0, 10)) : "") + "</div>" : "") +
      '<div class="acts"><span>' + (c.open ? '<a class="ad-btn sm" href="' + esc(c.open) + '" target="_blank" rel="noopener">' + esc(c.short) + " 열기 ↗</a>" : "") +
      (safeUrl(a.url) ? ' <a class="ad-btn sm" href="' + esc(a.url) + '" target="_blank" rel="noopener">게시물 보기 ↗</a>' : "") + "</span>" +
      '<span><button type="button" class="ad-btn" value="cancel" id="adEditCancel">닫기</button> <button type="button" class="ad-btn main" id="adEditSave">저장</button></span></div>';
    var cur = status;
    f.querySelectorAll("#adSeg button").forEach(function (b) {
      b.addEventListener("click", function () {
        cur = b.dataset.v;
        f.querySelectorAll("#adSeg button").forEach(function (x) { x.classList.toggle("on", x === b); });
        $("adTkFields").hidden = !(cur === "take_down" || cur === "ended");
      });
    });
    $("adEditCancel").onclick = function () { dlg.close(); };
    $("adEditSave").onclick = async function () {
      var v = function (n) { var el = f.elements[n]; return el ? el.value.trim() : ""; };
      var fields = { status: cur, url: v("url") || null, posted_at: v("posted_at") || null, memo: v("memo") || null };
      if (c.paid) { fields.ends_at = v("ends_at") || null; if (f.elements.cost) fields.cost = v("cost") ? Math.round(Number(v("cost"))) : null; }
      if (f.elements.proof_url) { fields.proof_url = v("proof_url") || null; fields.notice_at = v("notice_at") || null; }
      if (fields.url && !safeUrl(fields.url)) { alert("게시 링크는 https:// 로 시작해야 해요."); return; }
      if (fields.proof_url && !safeUrl(fields.proof_url)) { alert("캡처 링크는 https:// 로 시작해야 해요."); return; }
      if (cur === "live" && isDone(l) && !confirm("거래완료 매물이에요. 그래도 게시중으로 둘까요? (단속 대상이 될 수 있어요)")) return;
      this.disabled = true;
      try { await saveAd(l.id, c.k, fields); dlg.close(); toast("저장했어요"); await load(); }
      catch (e) { this.disabled = false; alert("저장하지 못했어요: " + e.message); }
    };
    dlg.showModal();
  }

  // 내려야 할 목록에서 바로 '내렸음'
  async function quickTakedown(l, c) {
    if (c.virtual) { await togglePublic(l); return; }
    var proof = prompt(c.label + " 광고를 내렸나요?\n캡처 링크가 있으면 붙여 넣어 주세요 (없으면 비워두고 확인)", "");
    if (proof === null) return;
    proof = proof.trim();
    if (proof && !safeUrl(proof)) { alert("링크는 https:// 로 시작해야 해요."); return; }
    try { await saveAd(l.id, c.k, Object.assign({ status: "ended" }, proof ? { proof_url: proof } : {})); toast(c.label + " 종료 처리했어요"); await load(); }
    catch (e) { alert("저장하지 못했어요: " + e.message); }
  }

  // ===== 문의 기록 창 =====
  function openInquiry() {
    var dlg = $("adInq"), f = $("adInqForm");
    var opts = state.listings.filter(function (l) { return !isDone(l); }).sort(function (a, b) { return a.title.localeCompare(b.title, "ko"); });
    f.innerHTML = "<h4>📞 광고 보고 온 문의 기록</h4><div class=\"sub\">업무일지에도 같이 적혀요. 어느 광고가 전화를 부르는지 쌓여요.</div>" +
      '<label>어느 광고를 보고 연락했나요?</label><div class="ad-seg" id="adInqCh" style="grid-template-columns:repeat(4,1fr)">' +
      CHANNELS.map(function (c) { return '<button type="button" data-v="' + c.k + '">' + esc(c.short) + "</button>"; }).join("") + '<button type="button" data-v="other">기타</button></div>' +
      '<label>매물</label><input list="adInqList" name="listing" placeholder="매물 이름을 입력해 고르세요"><datalist id="adInqList">' +
      opts.map(function (l) { return '<option value="' + esc(l.title) + '">'; }).join("") + "</datalist>" +
      '<div class="row2"><div><label>문의 날짜</label><input type="date" name="date" value="' + todayStr() + '"></div><div><label>고객 이름</label><input name="name" placeholder="선택"></div></div>' +
      '<label>메모</label><textarea name="memo" rows="2" placeholder="예: 창고 200평 이상 찾음, 다음 주 현장"></textarea>' +
      '<div class="acts"><span></span><span><button type="button" class="ad-btn" id="adInqCancel">닫기</button> <button type="button" class="ad-btn main" id="adInqSave">기록</button></span></div>';
    var ch = "";
    f.querySelectorAll("#adInqCh button").forEach(function (b) {
      b.addEventListener("click", function () { ch = b.dataset.v; f.querySelectorAll("#adInqCh button").forEach(function (x) { x.classList.toggle("on", x === b); x.style.background = x === b ? "var(--gold,#25675f)" : ""; x.style.color = x === b ? "#fff" : ""; }); });
    });
    $("adInqCancel").onclick = function () { dlg.close(); };
    $("adInqSave").onclick = async function () {
      if (!ch) { alert("어느 광고를 보고 연락했는지 골라 주세요."); return; }
      var name = f.elements.listing.value.trim();
      var l = opts.find(function (x) { return x.title === name; });
      if (name && !l && !confirm("목록에 없는 매물 이름이에요. 매물 연결 없이 기록할까요?")) return;
      this.disabled = true;
      var row = { channel: ch, listing_id: l ? l.id : null, listing_title: l ? l.title : (name || null), inquiry_date: f.elements.date.value || todayStr(), customer_name: f.elements.name.value.trim() || null, memo: f.elements.memo.value.trim() || null, created_by: "광고관리" };
      var w = await client.from("ad_inquiries").insert(row);
      if (w.error) { this.disabled = false; alert("기록하지 못했어요: " + w.error.message); return; }
      dlg.close(); toast("문의를 기록했어요 (업무일지에도 적었어요)"); await load();
    };
    dlg.showModal();
  }

  // ===== 이벤트 =====
  function findListing(id) { return state.listings.find(function (l) { return l.id === id; }); }
  document.addEventListener("click", function (e) {
    var catBtn = e.target.closest("[data-cat]");
    if (catBtn) { state.cat = catBtn.dataset.cat || ""; state.page = 1; render(); return; }
    var pg = e.target.closest("[data-page]");
    if (pg) {
      state.page = Number(pg.dataset.page) || 1;
      render();
      var bar = $("adBar"); if (bar) bar.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    var card = e.target.closest("[data-card]");
    if (card) {
      var k = card.dataset.card;
      state.card = state.card === k ? "" : k;
      state.page = 1;
      if (k === "takedown" && state.card) { var tk = $("adTakedown"); if (!tk.hidden) tk.scrollIntoView({ behavior: "smooth", block: "start" }); }
      if (k === "inq" && state.card) $("adStats").scrollIntoView({ behavior: "smooth", block: "start" });
      if (state.card && ["live", "empty", "posend", "price", "stale"].indexOf(k) >= 0) $("adFilter").value = k;
      else if (!state.card) $("adFilter").value = "all";
      render(); return;
    }
    var chip = e.target.closest("[data-tk]");
    if (chip) { var l1 = findListing(chip.dataset.tk); if (l1) quickTakedown(l1, CH[chip.dataset.ch]); return; }
    var cell = e.target.closest(".ad-cell[data-l]");
    if (cell && !cell.classList.contains("ro")) { var l2 = findListing(cell.dataset.l); if (l2) openEditor(l2, CH[cell.dataset.ch]); }
  });
  $("adSearch").addEventListener("input", function () { state.search = this.value; state.page = 1; render(); });
  $("adFilter").addEventListener("change", function () { state.filter = this.value; state.card = ""; state.page = 1; render(); });
  $("adSort").addEventListener("change", function () { state.sort = this.value; state.page = 1; render(); });
  $("adReload").addEventListener("click", load);
  $("adInquiryBtn").addEventListener("click", openInquiry);

  load();
})();
