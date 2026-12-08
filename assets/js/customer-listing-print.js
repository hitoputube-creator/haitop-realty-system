/* Customer briefing: allowlisted listing facts only. Internal notes and contacts never enter the print document. */
(function (root) {
  'use strict';
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clean = value => String(value == null ? '' : value).replace(/(?:\+82[-.\s]?)?0(?:1[016789]|[2-6]\d)[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '[연락처 제외]').trim();
  const chunks = rows => {
    const pages = [];
    for (let i = 0; i < Math.max(rows.length, 1); i += 6) {
      const page = rows.slice(i, i + 6);
      while (page.length < 6) page.push(null);
      pages.push(page);
    }
    return pages;
  };
  function project(item) {
    const u = typeof apartmentSource === 'function' ? apartmentSource(item) : (item.apartmentUnitData || item.import_unit_snapshot || {});
    const dong = clean(u.동 || item.apartmentDong || item.dong || '').replace(/동$/, '');
    const room = clean(u.호 || u.호수 || item.apartmentHo || item.ho || item.roomNumber || item.unitNumber || '').replace(/호$/, '');
    const unit = [dong ? dong + '동' : '', room ? room + '호' : ''].filter(Boolean).join(' ');
    let areaType = '';
    if (typeof getSelectedAreaTypeText === 'function') areaType = getSelectedAreaTypeText(item);
    else areaType = u.타입 || item.apartmentType || u.평형 || '';
    const sensitive = [item.owner_name, item.quick_owner, u.소유주, item.owner_phone1, item.owner_phone2, item.owner_contact, item.quick_contact, u.연락처, u.세입자이름, u.세입자연락처].map(v => String(v || '').trim()).filter(v => v.length >= 2);
    const privateNotes = [item.quick_memo, item.description, u.비고, u.세입자비고].map(v => String(v || '').trim()).filter(v => v.length >= 4);
    const safe = value => {
      let text = clean(value);
      sensitive.forEach(v => { text = text.split(v).join('[개인정보 제외]'); });
      privateNotes.forEach(v => { text = text.split(v).join('[내부정보 제외]'); });
      return text;
    };
    return {
      name: safe(u.아파트명 || item.complexName || item.buildingName || item.publicAddress || item.roadAddress || item.address || ''),
      unit: safe(unit),
      areaType: safe(areaType),
      deal: safe(typeof getTransactionType === 'function' ? getTransactionType(item) : item.dealType || ''),
      price: safe(typeof formatPrice === 'function' ? formatPrice(item) : ''),
      options: '',
      note: ''
    };
  }
  function normalize(rows) {
    return (Array.isArray(rows) ? rows : []).map(row => ({
      name: clean(row.name), unit: clean(row.unit), areaType: clean(row.areaType),
      deal: clean(row.deal), price: clean(row.price), options: clean(row.options), note: clean(row.note)
    }));
  }
  function settingsFor(office) {
    const id = office === 'ktop' ? 'ktop' : 'hitop';
    return {office: id, officeName: (id === 'ktop' ? '케이탑부동산' : '하이탑부동산') + ' 공인중개사사무소',
      date: new Date().toLocaleDateString('ko-KR'), contact: '', brief: ''};
  }
  function editable(text, field, row, cls) {
    return '<div class="cp-edit ' + (cls || '') + '" contenteditable="true" spellcheck="false" role="textbox" aria-label="' + row + '번 ' + esc(field) + '" data-field="' + esc(field) + '">' + esc(text) + '</div>';
  }
  const css = `
:root{--cp-paper:#fff;--cp-ink:#172b39;--cp-sub:#566775;--cp-line:#c8d1d8;--cp-screen:#e8edf1;--rp-accent:#25675f;--rp-soft:#edf5f2;--cp-zoom:1}
html[data-office-theme="ktop"]{--rp-accent:#1767d2;--rp-soft:#edf3fc}
*{box-sizing:border-box}html,body{margin:0;padding:0;color:var(--cp-ink)}body{background:var(--cp-screen)}
.cp-sheet{width:297mm;height:210mm;padding:10mm;margin:12px auto 20px;background:var(--cp-paper);display:flex;flex-direction:column;gap:2mm;color:var(--cp-ink);break-after:page;page-break-after:always;overflow:hidden}
.cp-sheet:last-child{break-after:auto;page-break-after:auto}
.cp-header{height:24mm;flex:0 0 24mm;display:flex;align-items:center;justify-content:space-between;gap:12mm;border-top:1.4mm solid var(--rp-accent);border-bottom:.3mm solid var(--cp-line);padding:3mm 0}
.cp-eyebrow{font-size:9pt;letter-spacing:.08em;color:var(--rp-accent);font-weight:700;margin-bottom:1.4mm}
.cp-title{font-size:23pt;line-height:1.05;letter-spacing:-.055em;font-weight:800;margin:0}
.cp-brand{text-align:right;max-width:140mm}.cp-office{font-size:14pt;font-weight:750;line-height:1.35;letter-spacing:-.04em}.cp-contact{font-size:10pt;color:var(--cp-sub);margin-top:1.5mm;min-height:4mm}
.cp-context{height:10mm;flex:0 0 10mm;display:flex;align-items:center;gap:3mm;font-size:10pt;padding:1mm 0}
.cp-context-label{font-size:9pt;font-weight:700;color:var(--rp-accent);white-space:nowrap}.cp-brief{flex:1;min-width:0;height:7mm;border-bottom:.25mm solid var(--cp-line);font-size:10pt;line-height:6mm;white-space:pre-wrap;overflow:hidden}
.cp-date{white-space:nowrap;color:var(--cp-sub);font-size:9pt;margin-left:4mm}
.cp-table{width:100%;height:140mm;flex:0 0 140mm;table-layout:fixed;border-collapse:collapse;border:.3mm solid var(--cp-line);font-size:11pt}
.cp-table th{height:8mm;padding:0 2mm;text-align:center;background:var(--rp-soft);font-size:10pt;font-weight:750;color:var(--cp-ink);border-right:.25mm solid var(--cp-line);border-bottom:.5mm solid var(--rp-accent)}
.cp-table td{height:22mm;padding:2mm 2.5mm;border-right:.25mm solid var(--cp-line);border-bottom:.25mm solid var(--cp-line);vertical-align:middle;overflow:hidden}
.cp-table td:last-child{border-right:0}.cp-table tbody tr:last-child td{border-bottom:0}
.cp-no{text-align:center!important;color:var(--rp-accent);font-size:10pt;font-weight:700;padding:0!important;background:var(--rp-soft)}
.cp-edit{outline:none;min-height:16mm;max-height:17mm;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere;word-break:keep-all;font-size:10.5pt;line-height:1.45}
.cp-name{font-weight:700;font-size:11pt;letter-spacing:-.03em;min-height:12mm;max-height:17mm;display:block}
.cp-unit{font-weight:700;font-size:11.5pt;text-align:center;min-height:5mm;max-height:8mm;line-height:1.3;white-space:pre-wrap}
.cp-area{font-size:10pt;color:var(--cp-sub);text-align:center;min-height:4mm;max-height:7mm;margin-top:1.5mm}
.cp-price{font-size:13pt;font-weight:800;text-align:center;line-height:1.4;letter-spacing:-.025em;min-height:8mm;max-height:17mm;display:block}
.cp-options{font-size:10pt;line-height:1.45}.cp-note{font-size:10pt;line-height:1.5}
.cp-footer{min-height:6mm;flex:1;display:flex;align-items:flex-end;justify-content:space-between;gap:5mm;color:var(--cp-sub);font-size:8pt;line-height:1.4}.cp-page-number{white-space:nowrap;font-size:8.5pt;color:var(--rp-accent);font-weight:700}
@media screen{body{padding:1px 0}.cp-sheet{zoom:var(--cp-zoom);box-shadow:0 2px 12px #172b3918}.cp-edit:focus,.cp-brief:focus{background:var(--rp-soft);box-shadow:inset 0 0 0 1px var(--rp-accent)}.cp-edit:hover,.cp-brief:hover{background:var(--rp-soft)}.cp-overflow{outline:2px solid #b42318!important}}
@page{size:A4 landscape;margin:10mm}
@media print{html,body{background:var(--cp-paper);width:277mm;margin:0!important;padding:0!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.cp-sheet{width:277mm;height:190mm;padding:0;margin:0;zoom:1;box-shadow:none}.cp-edit,.cp-brief{background:none!important;box-shadow:none!important;outline:none!important}.cp-table th,.cp-no{background:var(--rp-soft)!important}a{color:inherit;text-decoration:none}}
`;
  function documentHtml(inputRows, options) {
    const rows = normalize(inputRows), settings = Object.assign(settingsFor(options && options.office), options || {}), pages = chunks(rows);
    const sheets = pages.map((items, pageIndex) => '<article class="cp-sheet" aria-label="고객용 브리핑 ' + (pageIndex + 1) + '페이지">' +
      '<header class="cp-header"><div><div class="cp-eyebrow">고객 상담 자료</div><h1 class="cp-title">매물 비교 브리핑</h1></div><div class="cp-brand"><div class="cp-office">' + esc(settings.officeName) + '</div><div class="cp-contact">' + esc(settings.contact) + '</div></div></header>' +
      '<div class="cp-context"><span class="cp-context-label">상담 메모</span><div class="cp-brief" contenteditable="true" spellcheck="false" role="textbox" aria-label="상담 메모" data-field="brief">' + esc(settings.brief) + '</div><span class="cp-date">작성일 ' + esc(settings.date) + '</span></div>' +
      '<table class="cp-table"><colgroup><col style="width:4%"><col style="width:21%"><col style="width:12%"><col style="width:16%"><col style="width:15%"><col style="width:32%"></colgroup><thead><tr><th>No.</th><th>매물명</th><th>동·호수 / 타입</th><th>가격</th><th>옵션</th><th>비고</th></tr></thead><tbody>' +
      items.map((item, i) => { const r = item || {}, no = pageIndex * 6 + i + 1; return '<tr data-briefing-row="' + (item ? 'listing' : 'blank') + '"><td class="cp-no">' + no + '</td><td>' + editable(r.name || '', '매물명', no, 'cp-name') + '</td><td>' + editable(r.unit || '', '동·호수', no, 'cp-unit') + editable(r.areaType || '', '타입·면적', no, 'cp-area') + '</td><td>' + editable(r.price || '', '가격', no, 'cp-price') + '</td><td>' + editable(r.options || '', '옵션', no, 'cp-options') + '</td><td>' + editable(r.note || '', '비고', no, 'cp-note') + '</td></tr>'; }).join('') +
      '</tbody></table><footer class="cp-footer"><span>본 자료는 매물 비교를 위한 상담용 자료입니다. 가격·거래 조건 및 매물 상태는 계약 전 다시 확인해 주세요.</span><span class="cp-page-number">' + (pageIndex + 1) + ' / ' + pages.length + '</span></footer></article>').join('');
    const base = options && options.baseUrl ? options.baseUrl : 'https://hitoputube-creator.github.io/haitop-realty-system/';
    return '<!doctype html><html lang="ko" data-office-theme="' + (settings.office === 'ktop' ? 'ktop' : 'hitop') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(settings.officeName) + ' 고객용 매물 브리핑</title><link rel="stylesheet" href="' + esc(base) + 'assets/css/style.css?v=20261108-ktop-match1"><style>' + css + '</style></head><body>' + sheets + '<script>(function(){function fit(){document.documentElement.style.setProperty("--cp-zoom",Math.min(1,Math.max(.15,(innerWidth-24)/1122.52)));}addEventListener("resize",fit);fit();document.addEventListener("paste",function(e){var t=e.target.closest("[contenteditable]");if(!t)return;e.preventDefault();var text=e.clipboardData.getData("text/plain");document.execCommand("insertText",false,text);});document.addEventListener("input",function(e){var t=e.target.closest("[contenteditable]");if(t)t.classList.toggle("cp-overflow",t.scrollHeight>t.clientHeight+2);});})();<\/script></body></html>';
  }
  let active = null;
  function installUiStyle(doc) {
    if (doc.getElementById('customer-briefing-ui-style')) return;
    const style = doc.createElement('style'); style.id = 'customer-briefing-ui-style';
    style.textContent = '.cp-dialog{width:min(1220px,calc(100vw - 24px));max-height:calc(100vh - 24px);padding:0;border:1px solid var(--border-slate);border-radius:12px;background:var(--bg-card);color:var(--text)}.cp-dialog::backdrop{background:#172b3970}.cp-dialog-head{padding:14px 18px;border-bottom:1px solid var(--border-slate);display:flex;align-items:center;gap:12px;flex-wrap:wrap}.cp-dialog-head h2{margin:0;font-size:17px}.cp-dialog-actions{display:flex;gap:6px;margin-left:auto}.cp-settings{padding:10px 18px;display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end}.cp-settings label{display:grid;gap:4px;flex:1;min-width:200px;font-size:12px;color:var(--text-muted)}.cp-settings input{width:100%;min-height:34px}.cp-help{padding:0 18px 10px;color:var(--text-muted);font-size:12px;margin:0}.cp-frame{display:block;width:100%;height:min(70vh,820px);border:0;background:#e8edf1}.cp-warning{color:#b42318;font-size:13px;padding:0 18px 10px;margin:0}';
    doc.head.appendChild(style);
  }
  function open() {
    const raw = typeof getSelectedListings === 'function' ? getSelectedListings() : [];
    if (!raw.length) { if (typeof showToast === 'function') showToast('먼저 매물을 선택해 주세요.'); return; }
    const rows = raw.map(project);
    const office = typeof OfficeConfig !== 'undefined' ? OfficeConfig.id : document.documentElement.dataset.officeTheme;
    const settings = settingsFor(office);
    if (active) active.remove();
    installUiStyle(document);
    const dialog = document.createElement('dialog'); dialog.className = 'cp-dialog';
    dialog.setAttribute('aria-label', '고객용 매물 브리핑 인쇄');
    dialog.innerHTML = '<div class="cp-dialog-head"><h2>고객용 매물 브리핑</h2><span style="font-size:12px;color:var(--text-muted)">선택 ' + rows.length + '건 · 한 장 6칸 · A4 가로</span><div class="cp-dialog-actions"><button type="button" class="btn btn-ghost" data-close>닫기</button><button type="button" class="btn btn-primary" data-print>고객용 인쇄</button></div></div><div class="cp-settings"><label>담당자·사무소 연락처 (선택)<input data-contact placeholder="예: 담당자 이름 · 사무소 전화"></label><label>상담 메모 (선택)<input data-brief placeholder="예: 입주·잔금 일정 또는 상담 목적"></label></div><p class="cp-help">소유주·연락처·내부 메모는 포함하지 않습니다. 옵션·비고와 빈칸은 아래 종이를 눌러 직접 입력할 수 있습니다. 입력 내용은 이번 출력에만 사용되며 매물 원본에 저장되지 않습니다.</p><p class="cp-warning" hidden></p><iframe class="cp-frame" title="고객용 브리핑 인쇄 미리보기"></iframe>';
    const frame = dialog.querySelector('iframe');
    const printButton = dialog.querySelector('[data-print]');
    const settingsInputs = Array.from(dialog.querySelectorAll('.cp-settings input'));
    printButton.disabled = true; settingsInputs.forEach(n => {n.disabled = true;});
    frame.addEventListener('load', () => {
      if (!dialog.isConnected) return;
      printButton.disabled = false; settingsInputs.forEach(n => {n.disabled = false;});
    }, {once:true});
    frame.srcdoc = documentHtml(rows, settings);
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    dialog.querySelector('[data-contact]').addEventListener('input', e => {
      if (frame.contentDocument) frame.contentDocument.querySelectorAll('.cp-contact').forEach(n => {n.textContent = e.target.value;});
    });
    dialog.querySelector('[data-brief]').addEventListener('input', e => {
      if (frame.contentDocument) frame.contentDocument.querySelectorAll('.cp-brief').forEach(n => {n.textContent = e.target.value;});
    });
    dialog.querySelector('[data-print]').onclick = async () => {
      const doc = frame.contentDocument;
      if (!doc || !doc.querySelector('.cp-sheet')) return;
      if (doc.fonts && doc.fonts.ready) await doc.fonts.ready;
      if (active !== dialog || !dialog.isConnected || !dialog.open || frame.contentDocument !== doc) return;
      const editables = Array.from(doc.querySelectorAll('[contenteditable]'));
      editables.forEach(n => n.classList.remove('cp-overflow'));
      const tooLong = editables.filter(n => n.scrollHeight > n.clientHeight + 2);
      const warning = dialog.querySelector('.cp-warning');
      warning.hidden = !tooLong.length;
      if (tooLong.length) {
        warning.textContent = '내용이 칸을 넘는 항목이 있습니다. 글을 조금 줄인 뒤 인쇄해 주세요.';
        tooLong.forEach(n => n.classList.add('cp-overflow'));
        tooLong[0].focus(); return;
      }
      frame.contentWindow.focus(); frame.contentWindow.print();
    };
    dialog.addEventListener('close', () => {dialog.remove();if (active === dialog) active = null;});
    document.body.appendChild(dialog); active = dialog; dialog.showModal();
  }
  function install() {
    const anchor = document.getElementById('printBtn');
    if (!anchor || document.getElementById('customerPrintBtn')) return;
    const button = document.createElement('button'); button.id = 'customerPrintBtn'; button.type = 'button'; button.className = 'btn btn-primary'; button.textContent = '고객용 인쇄'; button.title = '소유주·연락처 없이 6칸 고객 브리핑 출력'; button.onclick = open; anchor.after(button);
    const sync = () => {button.disabled = anchor.disabled;button.style.opacity = anchor.disabled ? '.4' : '1';};
    new MutationObserver(sync).observe(anchor, {attributes:true,attributeFilter:['disabled'],childList:true,subtree:true}); sync();
    const inside = document.querySelector('#selectedPreviewSection button[onclick="doPrint()"]');
    if (inside) {inside.textContent = '내부용 인쇄';inside.classList.remove('btn-primary');inside.classList.add('btn-ghost');const customer = button.cloneNode(true);customer.removeAttribute('id');customer.disabled = false;customer.style.opacity = '1';customer.onclick = open;inside.before(customer);}
  }
  root.CustomerListingPrint = Object.freeze({project:project,normalize:normalize,chunks:chunks,settingsFor:settingsFor,documentHtml:documentHtml,open:open,install:install,isActive:() => !!(active && active.open)});
  if (root.document && root.document.getElementById('listingContainer')) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', install, {once:true}); else install();
  }
})(typeof window !== 'undefined' ? window : globalThis);
