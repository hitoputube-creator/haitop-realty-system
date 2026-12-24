// 표시·광고 필수정보 입력칸 — 매물 등록(register.html)과 매물 수정(detail.html)이 함께 쓴다. 하이탑·케이탑 공통.
// 근거: 공인중개사법 시행령 제17조의2 제2항, 국토교통부 고시 제2024-748호 제5조(토지)·제6조(건축물)
// 저장 항목: totalFloors(총 층수) direction(방향) moveInDate(입주가능일) bathroomCount(욕실·화장실 수) roomCount(방 수) landCategory(지목)
(function () {
  const DIRECTIONS = ["동향", "서향", "남향", "북향", "북동향", "남동향", "남서향", "북서향"];
  const JIMOK = ["대", "전", "답", "과수원", "목장용지", "임야", "공장용지", "창고용지", "주차장", "주유소용지", "도로", "잡종지", "학교용지", "종교용지", "체육용지", "유원지", "광천지", "염전", "철도용지", "제방", "하천", "구거", "유지", "양어장", "수도용지", "공원", "사적지", "묘지"];
  const FIELDS = [
    { key: "totalFloors", label: "총 층수", ph: "예: 지상 10층 / 지하 2층", on: ["building", "home"] },
    { key: "direction", label: "방향", options: DIRECTIONS, on: ["building", "home"] },
    { key: "moveInDate", label: "입주가능일", ph: "예: 즉시입주, 2027-01-15", list: ["즉시입주"], on: ["building", "home"] },
    { key: "roomCount", label: "방 수", ph: "예: 1개", on: ["home"] },
    { key: "bathroomCount", label: "욕실·화장실 수", ph: "예: 1개", on: ["building", "home"] },
    { key: "landCategory", label: "지목", ph: "예: 대, 전, 답", list: JIMOK, on: ["land"] },
  ];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const el = (prefix, key) => document.getElementById(prefix + key);
  const kindOf = cat1 => cat1 === "토지" ? "land" : (cat1 === "주거용" || cat1 === "단독전원주택") ? "home" : cat1 ? "building" : "";

  window.AdRequiredFields = {
    render(prefix) {
      const box = el(prefix, "adRequiredFields");
      if (!box || box.childElementCount) return;
      box.innerHTML = FIELDS.map(f => {
        const id = prefix + f.key;
        const input = f.options
          ? `<select id="${id}"><option value="">선택</option>${f.options.map(o => `<option>${o}</option>`).join("")}</select>`
          : `<input id="${id}" type="text" placeholder="${esc(f.ph)}"${f.list ? ` list="${id}_list"` : ""} />`
            + (f.list ? `<datalist id="${id}_list">${f.list.map(o => `<option value="${o}"></option>`).join("")}</datalist>` : "");
        return `<div class="field" data-ad-field="${f.key}"><label for="${id}">${f.label}</label>${input}</div>`;
      }).join("");
    },
    // 종류에 맞는 칸만 보이기 (토지: 지목 / 주거: 방 수 포함 / 상가·공장·건물: 방 수 제외)
    sync(prefix, storageCat1) {
      const box = el(prefix, "adRequiredFields");
      if (!box) return;
      this.render(prefix);
      const kind = kindOf(storageCat1);
      FIELDS.forEach(f => { box.querySelector(`[data-ad-field="${f.key}"]`).style.display = f.on.includes(kind) ? "" : "none"; });
      const dirLabel = box.querySelector('[data-ad-field="direction"] label');
      dirLabel.textContent = kind === "home" ? "방향(거실 기준)" : "방향(주출입구)";
      const section = el(prefix, "adRequiredSection");
      if (section) section.style.display = kind ? "" : "none";
    },
    fill(prefix, item) {
      this.render(prefix);
      const old = {
        direction: item.officetel_direction, landCategory: item.land_jimok,
        moveInDate: item.availableDate || item.shop_available || item.officetel_available || item.factory_available || item.biz_available,
      };
      FIELDS.forEach(f => {
        const node = el(prefix, f.key); if (!node) return;
        const value = String(item[f.key] || old[f.key] || "");
        // 목록에 없는 예전 값(예: "남동")도 지우지 않고 그대로 보존한다
        if (f.options && value && !f.options.includes(value) && ![...node.options].some(o => o.value === value)) node.add(new Option(value, value));
        node.value = value;
      });
    },
    collect(prefix) {
      const out = {};
      FIELDS.forEach(f => { const node = el(prefix, f.key); if (node) out[f.key] = node.value.trim(); });
      return out;
    },
    // 건축물대장 조회 결과 반영. floor_info("지상 N층/지하 N층")는 건물 전체 층수라서 "총 층수"로,
    // unit_floor(호실의 층)는 "층정보"로 넣는다. 채운 항목 이름을 돌려준다.
    fillFromRegister(prefix, result) {
      const filled = [];
      const total = el(prefix, "totalFloors"), floor = el(prefix, "floorInfo");
      const totalText = String((result && result.floor_info) || "").trim();
      const unitText = String((result && result.unit_floor) || "").trim();
      if (total && totalText) { total.value = totalText; filled.push("총 층수"); }
      if (floor && unitText) {
        floor.value = /^\d+$/.test(unitText) ? `지상 ${unitText}층` : unitText;
        filled.push("층정보");
      }
      return filled;
    },
  };
})();
