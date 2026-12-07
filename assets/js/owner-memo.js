/* 소유주 메모 / 특이사항: 날짜를 고르고 메모를 계속 추가하는 방식 (등록·수정 화면 공통)
 * - 화면: 날짜 선택 + 새 메모 + [추가] 버튼, 아래에 날짜별 목록(수정·삭제)
 * - 저장: item.ownerMemos = [{id, text, date}] 와, 기존 화면·검색·출력이 읽는 item.owner_memo(글자 합본)
 * - 기존에 적어 둔 소유주 메모는 날짜 없는 「기존 메모」로 그대로 보여 준다.
 */
(function () {
  if (window.__ownerMemoReady) return;
  window.__ownerMemoReady = true;
  const states = {};
  const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function injectStyle() {
    if (document.getElementById('ownerMemoStyle')) return;
    const st = document.createElement('style'); st.id = 'ownerMemoStyle';
    st.textContent = [
      '.om-wrap{display:flex;flex-direction:column;gap:8px}',
      '.om-row{display:flex;gap:8px;align-items:flex-start}',
      '.om-row .om-date{flex:0 0 150px;width:150px;min-width:0}',
      '.om-row .om-new{flex:1 1 auto;min-width:0;min-height:88px;height:96px;resize:vertical}',
      '.om-row .om-add{flex:0 0 auto;height:38px;padding:0 14px;font-size:.82rem;white-space:nowrap}',
      '.om-list{display:flex;flex-direction:column;gap:4px}',
      '.om-item{display:flex;gap:8px;align-items:flex-start;padding:6px 8px;border:1px solid rgba(127,149,169,.45);border-radius:8px;font-size:.84rem;line-height:1.45}',
      '.om-item .om-d{flex:0 0 86px;font-weight:700;color:var(--gold,#25675f)}',
      '.om-item .om-t{flex:1 1 auto;min-width:0;white-space:pre-wrap;word-break:break-word}',
      '.om-item .om-b{flex:0 0 auto;display:flex;gap:4px}',
      '.om-item button{border:1px solid rgba(127,149,169,.6);background:transparent;border-radius:6px;padding:1px 8px;font-size:.74rem;cursor:pointer;color:inherit}',
      '.om-item textarea{width:100%;min-height:44px;resize:vertical}',
      '.om-empty{font-size:.78rem;color:var(--text-muted,#68788a)}',
      'html[data-office-theme="ktop"] .om-item .om-d{color:#233f5d}'
    ].join('\n');
    document.head.appendChild(st);
  }
  const sortedAsc = list => list.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  function joined(list) { return sortedAsc(list).map(e => (e.date ? e.date + ' ' : '') + e.text).join('\n'); }
  function sync(prefix) {
    const s = states[prefix]; if (!s) return;
    s.ta.value = joined(s.entries); s.last = s.ta.value;
    s.ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function importExternal(prefix) {
    const s = states[prefix]; if (!s) return;
    if (s.ta.value !== s.last && s.ta.value.trim()) {
      s.entries.push({ id: uid(), text: s.ta.value.trim(), date: '' });
      s.last = null;
    }
  }
  function render(prefix) {
    const s = states[prefix]; if (!s) return;
    const list = s.entries.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    if (!list.length) { s.list.innerHTML = '<div class="om-empty">아직 적은 메모가 없습니다.</div>'; return; }
    s.list.innerHTML = '';
    list.forEach(e => {
      const row = document.createElement('div'); row.className = 'om-item'; row.dataset.id = e.id;
      row.innerHTML = '<div class="om-d">' + (e.date ? esc(e.date) : '기존 메모') + '</div><div class="om-t">' + esc(e.text) + '</div><div class="om-b"><button type="button" data-act="edit">수정</button><button type="button" data-act="del">삭제</button></div>';
      s.list.appendChild(row);
    });
  }
  function commitPending(prefix) {
    const s = states[prefix]; if (!s) return;
    importExternal(prefix);
    const text = s.newTa.value.trim();
    if (text) { s.entries.push({ id: uid(), text, date: s.date.value || today() }); s.newTa.value = ''; s.date.value = today(); }
    render(prefix); sync(prefix);
  }
  function build(prefix) {
    const ta = document.getElementById(prefix + 'owner_memo');
    if (!ta || ta.dataset.omReady) return;
    ta.dataset.omReady = '1';
    injectStyle();
    ta.style.display = 'none';
    const wrap = document.createElement('div'); wrap.className = 'om-wrap';
    wrap.innerHTML = '<div class="om-row"><input type="date" class="om-date" aria-label="메모 날짜" title="달력에서 고르거나 직접 입력" /><textarea class="om-new" rows="2" placeholder="소유주 메모를 적고 [추가]를 누르세요 (날짜는 바꿀 수 있어요)"></textarea><button type="button" class="btn btn-ghost om-add">+ 추가</button></div><div class="om-list"></div>';
    ta.after(wrap);
    const s = states[prefix] = { ta, wrap, entries: [], last: ta.value, date: wrap.querySelector('.om-date'), newTa: wrap.querySelector('.om-new'), list: wrap.querySelector('.om-list') };
    s.date.value = today();
    wrap.querySelector('.om-add').addEventListener('click', () => { commitPending(prefix); s.newTa.focus(); });
    s.list.addEventListener('click', ev => {
      const btn = ev.target.closest('button[data-act]'); if (!btn) return;
      const row = btn.closest('.om-item'); const id = row.dataset.id; const e = s.entries.find(x => x.id === id); if (!e) return;
      if (btn.dataset.act === 'del') {
        if (!confirm('이 메모를 삭제할까요?')) return;
        s.entries = s.entries.filter(x => x.id !== id); render(prefix); sync(prefix);
      } else if (btn.dataset.act === 'edit') {
        const t = row.querySelector('.om-t');
        t.innerHTML = '<textarea>' + esc(e.text) + '</textarea>';
        const bar = row.querySelector('.om-b');
        bar.innerHTML = '<button type="button" data-act="ok">저장</button><button type="button" data-act="cancel">취소</button>';
        t.querySelector('textarea').focus();
      } else if (btn.dataset.act === 'ok') {
        const v = row.querySelector('.om-t textarea').value.trim();
        if (v) e.text = v; else s.entries = s.entries.filter(x => x.id !== id);
        render(prefix); sync(prefix);
      } else if (btn.dataset.act === 'cancel') { render(prefix); }
    });
    render(prefix);
  }
  window.ownerMemoLoad = function (prefix, item) {
    build(prefix);
    const s = states[prefix]; if (!s) return;
    const arr = item && Array.isArray(item.ownerMemos) ? item.ownerMemos : null;
    s.entries = arr ? arr.filter(e => e && String(e.text || '').trim()).map(e => ({ id: e.id || uid(), text: String(e.text), date: e.date || '' })) : [];
    if (!arr && s.ta.value.trim()) s.entries.push({ id: uid(), text: s.ta.value.trim(), date: '' });
    s.newTa.value = ''; s.date.value = today();
    s.last = s.ta.value; render(prefix);
    if (arr) sync(prefix);
  };
  window.ownerMemoGet = function (prefix) {
    const s = states[prefix]; if (!s) return undefined;
    commitPending(prefix);
    return s.entries.map(e => ({ id: e.id, text: e.text, date: e.date || '' }));
  };
  // 저장 버튼을 누르는 순간, 아직 [추가]를 못 누른 새 메모도 함께 넣는다.
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('#saveBtn,#editSaveBtn'); if (!b) return;
    Object.keys(states).forEach(p => { if (document.body.contains(states[p].ta)) commitPending(p); });
  }, true);
  function init() { build(''); build('edit_'); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* 2026-12-07: basic info in one desktop row; retain reception date beside first consultation memo. */
(function () {
  const style = document.createElement('style');
  style.id = 'basicInfoConsultationLayout';
  style.textContent = `
html[data-office-theme] body.property-form-page #editModal #edit_basicInfoGrid {grid-template-columns:repeat(30,minmax(0,1fr))!important}
html[data-office-theme] body.property-form-page #editModal #edit_basicInfoGrid>.field:has(>:is(#edit_category1,#edit_category2,#edit_dealType,#edit_apt_거래구분,#edit_listingKind,#edit_progressStatus)){grid-column:span 6!important;display:flex;flex-wrap:nowrap!important;min-width:0}
html[data-office-theme] body.property-form-page #editModal #edit_basicInfoGrid>.field:has(>:is(#edit_category1,#edit_category2,#edit_dealType,#edit_apt_거래구분,#edit_listingKind,#edit_progressStatus))>label{flex:0 0 70px!important;padding:8px 4px 8px 8px!important;white-space:nowrap!important;flex-direction:row!important;gap:2px;font-size:12px!important}
html[data-office-theme] body.property-form-page #editModal #edit_basicInfoGrid>.field:has(>:is(#edit_category1,#edit_category2,#edit_dealType,#edit_apt_거래구분,#edit_listingKind,#edit_progressStatus))>select{flex:1 1 0!important;min-width:0;width:auto!important;margin:5px 4px!important;padding:0 2px 0 5px!important;font-size:12.5px!important}
html[data-office-theme] body.property-form-page #editModal #edit_basicInfoGrid>.field:has(>#edit_apt_거래구분)>label>span{display:inline!important;margin:0!important;font-size:inherit!important}
html[data-office-theme] body.property-form-page #editModal #edit_basicInfoGrid>.field:not(:has(>:is(#edit_category1,#edit_category2,#edit_dealType,#edit_apt_거래구분,#edit_listingKind,#edit_progressStatus))){grid-column:span 15!important}
html[data-office-theme] body.property-form-page #registerPage .form-grid-5:has(>.field>#category1Select){grid-template-columns:repeat(5,minmax(0,1fr))!important;grid-auto-flow:row!important}
html[data-office-theme] body.property-form-page #registerPage .form-grid-5:has(>.field>#category1Select)>.field:has(>:is(#category1Select,#category2Select,#dealType,#apt_거래구분,#listingKind,#status)){grid-column:span 1!important;min-width:0}
.om-reception{display:flex;align-items:center;gap:8px;margin:0 0 8px;flex-wrap:wrap}
.om-reception>label{font-size:12px!important;white-space:nowrap}
.om-reception>input{width:150px!important;flex:0 0 150px!important;height:32px!important;min-width:0}
.om-reception[hidden]{display:none!important}
@media(max-width:1000px){
html[data-office-theme] body.property-form-page #editModal #edit_basicInfoGrid>.field:has(>:is(#edit_category1,#edit_category2,#edit_dealType,#edit_apt_거래구분,#edit_listingKind,#edit_progressStatus)){grid-column:span 10!important}
html[data-office-theme] body.property-form-page #registerPage .form-grid-5:has(>.field>#category1Select){grid-template-columns:repeat(3,minmax(0,1fr))!important}}
@media(max-width:720px){
html[data-office-theme] body.property-form-page #editModal #edit_basicInfoGrid>.field,html[data-office-theme] body.property-form-page #editModal #edit_basicInfoGrid>.field:has(>:is(#edit_category1,#edit_category2,#edit_dealType,#edit_apt_거래구분,#edit_listingKind,#edit_progressStatus)){grid-column:span 15!important}
html[data-office-theme] body.property-form-page #registerPage .form-grid-5:has(>.field>#category1Select){grid-template-columns:repeat(2,minmax(0,1fr))!important}}
`;
  document.head.appendChild(style);
  function relocate() {
    ['', 'edit_'].forEach(prefix => {
      const date = document.getElementById(prefix + 'apt_접수일자');
      const memo = document.getElementById(prefix + 'owner_memo');
      if (!date || !memo) return;
      const block = date.parentElement;
      const host = memo.parentElement;
      if (block.parentElement !== host) {
        block.className = 'om-reception';
        block.querySelector('label').textContent = '첫 상담 접수일자';
        block.querySelector('label').htmlFor = date.id;
        date.setAttribute('aria-label', '첫 상담 접수일자');
        host.insertBefore(block, memo);
      }
      const category = document.getElementById(prefix ? 'edit_category2' : 'category2Select');
      const hide = category && category.value !== '아파트';
      if (block.hidden !== !!hide) block.hidden = !!hide;
    });
  }
  let queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; relocate(); }); }
  new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('change',schedule);
  relocate();
})();

/* 2026-12-07: one-row apartment transaction prices and readable KRW previews. */
(function(){
  function formatManwonPreview(value){
    if(value===''||value==null)return '';
    const number=Number(value);if(!Number.isFinite(number)||number<0)return '';
    let won=Math.round(number*10000);if(won===0)return '0원';
    const jo=Math.floor(won/1e12);won%=1e12;
    const eok=Math.floor(won/1e8);won%=1e8;
    const man=Math.floor(won/1e4);const rest=won%1e4;
    function small(n){
      if(n>=1000&&n%100===0){const thousand=Math.floor(n/1000),hundred=(n%1000)/100;return (thousand?thousand+'천':'')+(hundred?hundred+'백':'');}
      return n.toLocaleString('ko-KR');
    }
    function subWon(n){if(n>=1000&&n%100===0)return small(n);return n.toLocaleString('ko-KR');}
    return (jo?jo+'조':'')+(eok?eok+'억':'')+(man?small(man)+'만':'')+(rest?subWon(rest):'')+'원';
  }
  const st=document.createElement('style');st.id='apartmentReadablePriceLayout';
  st.textContent=`
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5{grid-template-columns:.9fr 1fr 1.25fr 1fr!important;gap:0!important;padding:0!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield{grid-column:span 1!important;position:relative!important;display:flex!important;align-items:center!important;min-width:0!important;flex-wrap:nowrap!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield>label{flex:0 0 102px!important;padding:8px 5px 8px 8px!important;white-space:nowrap!important;font-size:12px!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield:has(>[id$='apt_보증금'])>label{flex-basis:132px!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield>:is(input,select){flex:1 1 0!important;min-width:0!important;width:auto!important;margin:5px 6px!important;padding:0 8px!important;height:32px!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield>.amt-hint{position:absolute!important;right:16px!important;top:50%!important;transform:translateY(-50%)!important;pointer-events:none;white-space:nowrap;max-width:calc(100% - 118px);font-size:13px!important;font-weight:700!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield.apt-price-has-value>input:not(:focus){color:transparent!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield:focus-within>.amt-hint{visibility:hidden!important}
@media(max-width:1100px){html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
@media(max-width:560px){html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5{grid-template-columns:minmax(0,1fr)!important}}
@media(forced-colors:active){html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield.apt-price-has-value>input:not(:focus){color:CanvasText!important}.price-grid-5>.umfield>.amt-hint{display:none!important}}
`;
  document.head.appendChild(st);
  function update(){['','edit_'].forEach(prefix=>['매매가','보증금','월세'].forEach(key=>{
    const input=document.getElementById(prefix+'apt_'+key),hint=document.getElementById(prefix+'aptHint_'+key);if(!input||!hint)return;
    const text=formatManwonPreview(input.value);if(hint.textContent!==text)hint.textContent=text;
    input.parentElement.classList.toggle('apt-price-has-value',!!text);
    if(key==='보증금'){const label=input.parentElement.querySelector('label');if(label&&label.textContent!=='보증금·전세가 (만원)')label.textContent='보증금·전세가 (만원)';}
  }));}
  let queued=false;function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;update();});}
  document.addEventListener('input',ev=>{if(ev.target.id&&/^(edit_)?apt_(매매가|보증금|월세)$/.test(ev.target.id))update();});
  new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});update();
})();

/* Keep owner identity, document checks and phone on the same desktop row; memo remains full width. */
(function(){const style=document.createElement('style');style.id='ownerOneRowLayout';style.textContent=`
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid:has(>.umfield>[id$='apt_소유자']){grid-template-columns:.8fr 1.3fr 1.8fr!important;gap:0!important;padding:0!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid:has(>.umfield>[id$='apt_소유자'])>.umfield:not(:has(.om-wrap)){grid-column:span 1!important;display:flex!important;align-items:center!important;min-width:0!important;flex-wrap:nowrap!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid:has(>.umfield>[id$='apt_소유자'])>.umfield:not(:has(.om-wrap))>label{flex:0 0 80px!important;white-space:nowrap!important;padding:8px 5px 8px 8px!important;font-size:12px!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid:has(>.umfield>[id$='apt_소유자'])>.umfield:has(>[id$='apt_소유자'])>input{flex:1 1 0!important;min-width:0!important;width:auto!important;margin:5px 6px!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid:has(>.umfield>[id$='apt_소유자'])>.umfield:not(:has(.om-wrap))>div{flex:1 1 0!important;min-width:0!important;flex-wrap:nowrap!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid:has(>.umfield>[id$='apt_소유자'])>.umfield:not(:has(.om-wrap)) button{padding:4px 6px!important;font-size:11.5px!important;white-space:nowrap}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .owner-phone-row{display:flex!important;gap:5px!important;flex-wrap:nowrap!important;align-items:center!important;padding-right:6px}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .owner-phone-row>select{flex:0 0 96px!important;width:96px!important;min-width:0!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .owner-phone-row>input{flex:1 1 0!important;min-width:0!important;width:auto!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid:has(>.umfield>[id$='apt_소유자'])>.umfield:has(.om-wrap){grid-column:1/-1!important}
@media(max-width:1100px){html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid:has(>.umfield>[id$='apt_소유자']){grid-template-columns:repeat(2,minmax(0,1fr))!important}html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid:has(>.umfield>[id$='apt_소유자'])>.umfield:has(.owner-phone-row){grid-column:1/-1!important}}
@media(max-width:560px){html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid:has(>.umfield>[id$='apt_소유자']){grid-template-columns:minmax(0,1fr)!important}}
`;document.head.appendChild(style);})();


/* Preserve numeric input and put its readable amount in the existing section heading space, without an extra row. */
(function(){const s=document.createElement('style');s.id='pricePreviewAboveCompact';s.textContent=`
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield{display:flex!important;flex-wrap:nowrap!important;position:relative!important;height:42px!important;min-height:42px!important;align-items:center!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield>:is(input,select){color:var(--em-ink,var(--text))!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield.apt-price-has-value>input:not(:focus){color:var(--em-ink,var(--text))!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield>.amt-hint{position:absolute!important;top:-24px!important;right:12px!important;transform:none!important;visibility:visible!important;width:auto!important;max-width:none!important;line-height:18px!important;margin:0!important;font-size:12px!important;pointer-events:none!important}
html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield:focus-within>.amt-hint{visibility:visible!important}
@media(max-width:1100px){html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield{height:54px!important;padding-top:12px!important;box-sizing:border-box!important}html[data-office-theme] body.property-form-page :is(#registerPage,#editModal) .apartment-listing-form .umgrid.price-grid-5>.umfield>.amt-hint{top:0!important;font-size:10px!important;line-height:12px!important}}
`;document.head.appendChild(s);})();
