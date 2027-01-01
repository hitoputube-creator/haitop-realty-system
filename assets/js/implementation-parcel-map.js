
/* Haetop administrator-only implementation parcel map. No private records/coordinates
 * are embedded; caller supplies authenticated rows. Kakao receives official public
 * street parcel addresses only after explicit map lookup. Exact returned jibun required. */
(function(){
'use strict';
const colors={'업무복합':'#7c3aed','중심상업':'#e04d32','일반상업':'#d28716','근린상업':'#16a085','근린생활':'#2180c5','도시지원시설':'#7e568b','업무시설':'#254b9e','주상복합·복합시설':'#b14b83','주차장':'#65758b','기타':'#64748b'};
const $=id=>document.getElementById(id), nf=new Intl.NumberFormat('ko-KR');
// Official 2026 LH attached supply workbook labels these as planned addresses; representative
// commercial lots are joint offerings. Do not place an unverified cadastral pin.
const STATION_PLANS={
 '동패동 3101-1':{block:'F1-1 + F2-1',planned:'3101-1 + 3201-1 (일괄공급)',map:'69029821',notice:'BN-0008070'},
 '동패동 3102-1':{block:'F1-2 + F2-2',planned:'3102-1 + 3202-1 (일괄공급)',map:'69029821',notice:'BN-0008070'},
 '동패동 3999':{block:'F10 (LH 웹표 F10-1)',planned:'3999-0 (예정지번)',map:'68778205',notice:'BN-0008014'}
};
const txt=v=>String(v??''); const money=v=>v!=null&&Number.isFinite(Number(v))?nf.format(Number(v))+'원':'미확인';
const normalize=v=>{let s=txt(v).trim().replace(/^경기(?:도)?\s+/,'').replace(/^파주시\s*/,'').replace(/\s+/g,' ');let m=s.match(/^([가-힣]+동)\s+(\d+)(?:-(\d+))?$/);if(!m)return null;return m[1]+' '+Number(m[2])+(Number(m[3])?'-'+Number(m[3]):'');};
const typeOf=v=>{const s=txt(v);if(s.includes('업무복합'))return '업무복합';if(s.includes('중심상업'))return '중심상업';if(s.includes('일반상업'))return '일반상업';if(s.includes('근린상업'))return '근린상업';if(s.includes('근린생활'))return '근린생활';if(s.includes('도시지원')||s==='지원시설용지')return '도시지원시설';if(s.includes('업무'))return '업무시설';if(s.includes('주상복합')||s.includes('복합시설'))return '주상복합·복합시설';if(s.includes('주차장'))return '주차장';return '기타';};
const dateOf=r=>txt(r.notice_date||r.date);
const allowed=r=>!(/단독주택|공동주택|주거전용|점포겸용/.test(txt(r.official_use)));
const safeLink=(u,label)=>{try{const url=new URL(u);if(url.protocol!=='https:'||!['apply.lh.or.kr','www.lh.or.kr'].includes(url.hostname))return null;let a=document.createElement('a');a.href=url.href;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';a.className='im-link';return a;}catch{return null;}};
function build({recent=[],third=[],archive=[],notices=[],developmentNotes=[]}={}){
 const by=new Map(), unmatched=new Map(), meta=new Map(notices.map(x=>[x.notice_id,x]));
 function add(r,source,latest=false) {
  if(!r||!allowed(r))return;let d=r.district_scope||r.district||'';
  let raw=r.parcel_key||r.key, k=normalize(raw), n=meta.get(r.notice_id)||{};
  let rec={...r,notice_date:r.notice_date||n.notice_date,result_date:r.result_date||r.lh_award_result_date||(r.award_source&&r.award_source===n.result_source?n.result_date:null),superseded:!!(n.current_notice_id&&n.current_notice_id!==r.notice_id),notice_kind:n.notice_kind||r.notice_kind,source_url:r.source_url||n.source_url,award_price_krw:r.award_price_krw??r.award_krw,official_use:r.official_use,district:d||'지구 미확인',key:raw,source};
  if(!k||!['파주운정','파주운정3'].includes(d)){let u=(d||'지구 미확인')+'|'+txt(raw),reason=d==='파주교하'?'교하 참고 · 지도 범위 제외':!d?'지구 미확인':'예정지번·법정지번 미확인';if(!unmatched.has(u))unmatched.set(u,{key:raw,district:d||'지구 미확인',type:typeOf(rec.official_use),events:[],types:new Set(),districts:new Set([d||'지구 미확인']),reason,recent:false});let item=unmatched.get(u);item.events.push(rec);item.types.add(typeOf(rec.official_use));return;}
  if(!by.has(k))by.set(k,{key:k,events:[],recent:false,districts:new Set(),types:new Set()});const item=by.get(k);item.recent||=latest;item.districts.add(d);item.types.add(typeOf(rec.official_use));
  // Same source event is merged only when date, use, price and result do not conflict.
  const existing=item.events.find(e=>e.notice_id===rec.notice_id&&dateOf(e)===dateOf(rec)&&Number(e.price_krw)===Number(rec.price_krw)&&typeOf(e.official_use)===typeOf(rec.official_use)&&(!e.award_price_krw||!rec.award_price_krw||Number(e.award_price_krw)===Number(rec.award_price_krw))&&(!e.award_status||!rec.award_status||e.award_status===rec.award_status||e.award_status==='미확인'||rec.award_status==='미확인'));
  if(existing){for(const [f,v] of Object.entries(rec))if(v!=null&&v!==''&&(existing[f]==null||existing[f]===''||existing[f]==='미확인'))existing[f]=v;}else item.events.push(rec);
 }
 for(const r of recent){add(r,'최근 운정1·2',true);for(const z of r.history||[])add({...z,key:z.key||r.key,district:z.district||r.district},'최근 공급 이력',true);}
 for(const r0 of third){const r=r0.data||r0;if(r.category!=='시행·기타용지')continue;add(r,'운정3 택지 자료',true);for(const z of r.history||[])add({...z,key:z.key||r.key,district:z.district||r.district},'운정3 공급 이력',true);}
 for(const r of archive)add(r,'공고 이력',false);
 for(const item of [...by.values(),...unmatched.values()]){item.events.sort((a,b)=>dateOf(b).localeCompare(dateOf(a)));item.latest=item.events.find(e=>!(e.superseded||/중단|취소|철회/.test(txt(e.notice_kind))||/수의계약 중단/.test(txt(e.award_status))))||null;item.type=typeOf(item.latest?.official_use||item.events[0]?.official_use);item.district=item.latest?.district||item.events[0]?.district;const p=STATION_PLANS[item.key];if(p){item.stationPlan=p;item.reason='예정지번 확인 · 공식 위치도 사용';}else if(!item.reason){const actual=normalize(item.key);const dong=actual?.split(' ')[0];const refs=item.events.filter(e=>e.planned_lot&&txt(e.planned_lot).match(/\d+(?:-\d+)?/g)?.some(v=>normalize(dong+' '+v)===actual));if(refs.length&&!item.events.some(e=>/확정지번|법정지번 확인 완료/.test(txt(e.source_review))&&!/미확인|재확인|예정/.test(txt(e.source_review))))item.reason='예정지번과 동일 표기 · 현 법정지번 확인 필요';}}
 for(const n of developmentNotes||[]){const k=normalize(n?.parcel_key);if(k&&by.has(k))by.get(k).development=n;}return {items:[...by.values()].sort((a,b)=>Number(b.recent)-Number(a.recent)||a.key.localeCompare(b.key,'ko')),unmatched:[...unmatched.values()]};
}
function checkResult(key,result){
 const found=[];
 for(const r of result||[]){const a=r.address;if(!a||!['경기','경기도'].includes(a.region_1depth_name)||a.region_2depth_name!=='파주시'||a.mountain_yn==='Y')continue;
 const resultKey=normalize(a.address_name);const composed=normalize(a.region_3depth_name+' '+a.main_address_no+(Number(a.sub_address_no)?'-'+a.sub_address_no:''));const lat=Number(a.y??r.y),lng=Number(a.x??r.x);
 if(key!==resultKey||key!==composed||!Number.isFinite(lat)||!Number.isFinite(lng)||lat<37.60||lat>37.97||lng<126.55||lng>127.05)continue;
 if(!found.some(p=>p.lat===lat&&p.lng===lng))found.push({lat,lng});
 }
 return found.length===1?found[0]:null;
}
let runId=0, model=null, map=null, sdkPromise=null, overlays=[],cache=new Map(), pending=new Set(), errors=new Set(), busy=false, onHistory=null, previewUrl=null;
function el(tag,className,text){const n=document.createElement(tag);if(className)n.className=className;if(text!=null)n.textContent=text;return n;}
function clearOverlays(){for(const o of overlays)o.setMap(null);overlays=[];}
function clear(){runId++;model=null;busy=false;pending.clear();errors.clear();cache.clear();if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}clearOverlays();map=null;onHistory=null;const root=$('implementationParcelMap');if(root)root.replaceChildren();}
function loadSDK(){
 if(window.kakao?.maps?.services)return Promise.resolve();
 if(sdkPromise)return sdkPromise;
 sdkPromise=new Promise((resolve,reject)=>{
  const key=txt(window.HITOP_KAKAO_JS_KEY).trim();if(!key){reject(new Error('기존 카카오 지도 키 설정을 확인해주세요.'));return;}
  let ended=false;const done=err=>{if(ended)return;ended=true;clearTimeout(timer);err?reject(err):resolve();};
  const timer=setTimeout(()=>done(new Error('카카오 지도 응답 지연')),20000);
  const script=el('script');script.src='https://dapi.kakao.com/v2/maps/sdk.js?appkey='+encodeURIComponent(key)+'&libraries=services&autoload=false';script.onload=()=>{try{window.kakao.maps.load(()=>window.kakao?.maps?.services?done():done(new Error('주소검색 SDK 연결 실패')));}catch{done(new Error('지도 SDK 연결 실패'));}};script.onerror=()=>done(new Error('지도 SDK 요청 실패 (등록 도메인·인터넷 확인)'));document.head.appendChild(script);
 }).catch(e=>{sdkPromise=null;throw e;});return sdkPromise;
}
function matches(i){const scope=$('imScope')?.value||'all',type=$('imType')?.value||'',q=txt($('imSearch')?.value).replace(/\s/g,'').toLowerCase();
 return (scope!=='station'||!!i.stationPlan)&&(scope!=='recent'||i.recent)&&(scope!=='파주운정'||i.districts.has(scope))&&(scope!=='파주운정3'||i.districts.has(scope))&&(!type||i.types.has(type))&&(!q||[i.key,...i.events.flatMap(e=>[e.block,e.official_use])].join(' ').replace(/\s/g,'').toLowerCase().includes(q));}
function selected(){return (model?.items||[]).filter(matches);}
function selectedUnmatched(){return (model?.unmatched||[]).filter(matches);}
function locationLink(item){const p=item.stationPlan;if(!p)return [];const links=[];const a=safeLink('https://apply.lh.or.kr/lhapply/lhFile.do?fileid='+p.map,'공식 위치도 다운로드 (PDF)');if(a)links.push(a);const n=safeLink('https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?aisTpCd=01&ccrCnntSysDsCd=01&mi=1062&panId='+p.notice+'&uppAisTpCd=01','LH 공식 공급공고');if(n)links.push(n);return links;}
function closePopup(){let p=$('imPopup');if(p){p.hidden=true;p.replaceChildren();}}
function openPopup(i){const p=$('imPopup');if(!p)return;p.replaceChildren();p.hidden=false;
 const head=el('div','im-popup-head');head.append(el('b','',i.key));const close=el('button','','닫기');close.type='button';close.onclick=closePopup;head.append(close);p.append(head);
 let top=i.latest||i.events[0];p.append(el('div','im-badge',typeOf(top.official_use)+' · '+txt(i.stationPlan?.block||top.block||'블록 미확인')+' · '+top.district));if(i.reason)p.append(el('p','im-small',i.reason));if(i.stationPlan){p.append(el('p','im-small','공급공고 예정지번 '+i.stationPlan.planned),...locationLink(i));}
 if(i.latest){p.append(el('p','im-small','최근 확인 공급공고 '+dateOf(top)),el('strong','im-price',money(top.price_krw)));if(top.area_m2)p.append(el('p','im-small',nf.format(top.area_m2)+'㎡ · '+(Number(top.area_m2)/3.305785).toFixed(1)+'평'));}
 else p.append(el('p','im-small','중단·취소·변경 전 기록만 확인. 최근 공급액 미확인'));
 const list=el('div','im-events');for(const e of i.events){const line=el('div','im-event');line.append(el('b','',dateOf(e)+' · '+txt(e.notice_kind||'공고')+(e.superseded?' (변경 전)':'')+' · '+txt(e.block||'')),el('span','', '공급가 '+money(e.price_krw)),el('span','', '공식 결과 '+txt(e.award_status||'미확인')+(e.result_date?' · '+e.result_date:'')+(e.award_price_krw!=null?' · 낙찰가 '+money(e.award_price_krw):'')));if(e.awardee_public_label&&/㈜|주식회사|\(주\)|유한회사|법인|조합|공사|공단/.test(txt(e.awardee_public_label))&&e.award_source)line.append(el('span','','낙찰자(공개표기) '+txt(e.awardee_public_label)));if(e.supply_basis)line.append(el('span','im-small',e.supply_basis));if(e.planned_lot)line.append(el('span','im-small','예정지번 '+e.planned_lot));if(e.web_parcel_key&&e.web_parcel_key!==e.key)line.append(el('span','im-small','참고 웹표 지번 '+e.web_parcel_key));for(const [u,l] of [[e.source_url,'공고'],[e.detail_source_url||e.xlsx_url,'공급내역'],[e.award_source,'결과']]){const a=safeLink(u,l);if(a)line.append(a);}list.append(line);}
 p.append(el('h3','','공고·낙찰 이력 '+i.events.length+'건'),list,el('p','im-small','공고·낙찰 기록과 실제 계약 여부는 별개입니다.'));
 if(i.development){const d=i.development;p.append(el('h3','','개발 진행 현황'));const info=el('div','im-event');info.append(el('b','',txt(d.project_name||'확인 사업')),el('span','',txt(d.progress_status||'진행 여부 미확인')));if(d.developer_name)info.append(el('span','','시행 관련 '+d.developer_name));if(d.asset_manager)info.append(el('span','','자산관리 '+d.asset_manager));if(d.review_date)info.append(el('span','im-small','자료 확인일 '+d.review_date));if(d.summary)info.append(el('span','',d.summary));p.append(info);const entries=el('div','im-events');for(const m of Array.isArray(d.milestones)?d.milestones:[]){const e=el('div','im-event');e.append(el('b','',[m.date,m.label].filter(Boolean).join(' · ')));if(m.detail)e.append(el('span','',m.detail));try{const u=new URL(m.source_url);if(u.protocol==='https:'&&!u.username&&!u.password){const a=el('a','im-link',m.source_label||'공개 근거');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';e.append(a);}}catch{}entries.append(e);}p.append(entries);}
 if(onHistory){const b=el('button','','아래 공고 이력 검색');b.type='button';b.onclick=()=>onHistory(i.key);p.append(b);}
}
function status(message){const s=$('imStatus');if(s)s.textContent=message;}
function stationCards(items){
 const panel=$('imStationPlans');if(!panel)return;panel.replaceChildren();const rows=items.filter(i=>i.stationPlan);panel.hidden=!rows.length;if(!rows.length)return;
 panel.append(el('h3','','운정중앙역 확인 공급단위 · '+rows.length+'건'),el('p','im-small','예정지번은 법정지번이 확정되지 않아 일반 지도에 임의로 표시하지 않습니다. LH 원본 위치도와 공고 기록으로 확인하세요.'));
 const grid=el('div','im-station-grid');for(const i of rows){const e=i.latest||i.events[0], card=el('article','im-plan-card');card.append(el('b','',i.stationPlan.block+' · '+i.type),el('p','im-small','예정지번 '+i.stationPlan.planned),el('p','im-small',dateOf(e)+' 공고'),el('strong','im-price',money(e.price_krw)),el('p','im-small',nf.format(e.area_m2||0)+'㎡ · '+txt(e.award_status||'결과 미확인')+(e.award_price_krw!=null?' · 낙찰가 '+money(e.award_price_krw):'')));const b=el('button','','공급·낙찰 이력 보기');b.type='button';b.onclick=()=>{openPopup(i);$('imPopup').scrollIntoView?.({block:'nearest'});};card.append(b,...locationLink(i));grid.append(card);}panel.append(grid);
 const d=el('details','im-local-preview');d.append(el('summary','','다운로드한 공식 위치도 바로 보기 (이 화면에서만)'));const info=el('p','im-small','위 ‘공식 위치도 다운로드 (PDF)’를 누른 뒤 받은 파일을 아래에서 선택하면 이 화면 안에서 위치도를 볼 수 있습니다. LH 직접 필지지도는 연결 오류(403)로 제외했습니다. 파일은 서버로 업로드하지 않습니다.');const input=el('input');input.type='file';input.accept='application/pdf,.pdf';input.setAttribute('aria-label','공식 위치도 PDF 선택');const holder=el('div');input.onchange=()=>{const f=input.files?.[0];if(!f||(!/\.pdf$/i.test(f.name)&&f.type!=='application/pdf'))return;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(f);const frame=el('iframe');frame.src=previewUrl;frame.title='선택한 위치도 PDF';frame.className='im-preview-frame';holder.replaceChildren(frame);};d.append(info,input,holder);panel.append(d);
}
function summary(items){let found=0,miss=0,unknown=0,error=0,held=0;for(const i of items){const c=cache.get(i.key);if(i.reason)held++;else if(c?.lat)found++;else if(c===null)miss++;else if(errors.has(i.key))error++;else unknown++;}
 const unplaced=selectedUnmatched();status('선택 '+items.length+'공급단위 · 지도 '+found+' · 예정지번 확인 '+held+' · 지번 불일치 '+miss+' · 조회오류 '+error+' · 조회 전 '+unknown+' · 기타 미표시 자료 '+unplaced.length);
 const list=$('imUnmapped');if(list){list.replaceChildren();for(const i of [...items.filter(i=>i.reason||!cache.get(i.key)?.lat),...unplaced]){const e=i.latest||i.events[0],card=el('article','im-audit-row');const reason=i.reason||(cache.has(i.key)?'지도 주소 검색 불일치/미검색':errors.has(i.key)?'지도 제공사 오류 · 재조회 가능':'조회 전');card.append(el('b','',i.key+' · '+i.type),el('span','im-small',reason+' · '+(e.block||'블록 미기재')+(e.planned_lot?' · 예정 '+e.planned_lot:'')));if(e.web_parcel_key&&e.web_parcel_key!==i.key)card.append(el('span','im-small','참고 웹표 지번 '+e.web_parcel_key));card.append(el('span','im-small',dateOf(e)+' · 공급가 '+money(e.price_krw)+' · '+txt(e.award_status||'결과 미확인')));const b=el('button','','공급·낙찰 이력');b.type='button';b.onclick=()=>{openPopup(i);$('imPopup').scrollIntoView?.({block:'nearest'});};card.append(b,...locationLink(i));const a=safeLink(e.detail_source_url||e.xlsx_url||e.source_url,'공식 원본');if(a)card.append(a);list.append(card);}const n=$('imUnavailable');if(n)n.textContent='지도 미표시 자료 '+(held+miss+unknown+error+unplaced.length)+'공급단위 · 사유 및 이력 보기';}stationCards(items);
}
function draw(fit=false){
 if(!model)return;const items=selected();clearOverlays();closePopup();
 if(map){const bounds=new kakao.maps.LatLngBounds();let points=0;for(const i of items){const c=cache.get(i.key);if(i.reason||!c?.lat)continue;const point=new kakao.maps.LatLng(c.lat,c.lng);const b=el('button','im-pin');b.type='button';b.style.background=colors[i.type]||colors['기타'];b.title=i.key+' · '+i.type;b.setAttribute('aria-label',b.title);b.textContent=i.type==='업무복합'?'업':i.type==='중심상업'?'중':i.type==='일반상업'?'일':i.type==='근린상업'?'근':i.type==='근린생활'?'생':i.type==='도시지원시설'?'지':i.type==='주상복합·복합시설'?'복':i.type==='업무시설'?'무':i.type==='주차장'?'P':'기';b.addEventListener('click',e=>{e.stopPropagation();openPopup(i);});
 const o=new kakao.maps.CustomOverlay({map,position:point,content:b,yAnchor:.5,xAnchor:.5,clickable:true,zIndex:20});overlays.push(o);bounds.extend(point);points++;}
 if(fit&&points>1)map.setBounds(bounds,40,40,40,40);else if(fit&&points===1){const i=items.find(j=>cache.get(j.key)?.lat);let p=cache.get(i.key);map.setCenter(new kakao.maps.LatLng(p.lat,p.lng));map.setLevel(4);}
 }summary(items);
}
async function query(){
 if(!model||busy)return;if(!selected().some(i=>!i.reason)){draw(false);status($('imStatus').textContent+' · 지도 좌표가 확인될 때까지 공식 위치도로 확인하세요.');return;}const id=++runId;const btn=$('imLoad');busy=true;btn.disabled=true;closePopup();
 try{await loadSDK();if(id!==runId||!model)return;let canvas=$('imCanvas');if(!map){canvas.replaceChildren();map=new kakao.maps.Map(canvas,{center:new kakao.maps.LatLng(37.7245,126.735),level:7});map.addControl(new kakao.maps.ZoomControl(),kakao.maps.ControlPosition.RIGHT);map.relayout();}
 let items=selected();let fresh=items.filter(i=>!i.reason&&!cache.has(i.key));const priority=i=>/^와동동 /.test(i.key)&&[...i.types].some(x=>['중심상업','일반상업','근린상업','근린생활','업무복합','주상복합·복합시설'].includes(x))?0:i.recent?1:/^와동동 /.test(i.key)?2:3;fresh.sort((a,b)=>priority(a)-priority(b));let batch=fresh.slice(0,100), count=0;const gc=new kakao.maps.services.Geocoder();draw(false);
 for(let offset=0;offset<batch.length;offset+=3){if(id!==runId||!model)return;const group=batch.slice(offset,offset+3);
 await Promise.all(group.map(i=>new Promise(resolve=>{let ended=false;const finish=(value,save)=>{if(ended)return;ended=true;clearTimeout(timer);if(id===runId&&model){if(save){cache.set(i.key,value);errors.delete(i.key);}else errors.add(i.key);}resolve();};let timer=setTimeout(()=>finish(null,false),8500);try{gc.addressSearch('경기도 파주시 '+i.key,(result,state)=>{if(state===kakao.maps.services.Status.OK)finish(checkResult(i.key,result),true);else if(state===kakao.maps.services.Status.ZERO_RESULT)finish(null,true);else finish(null,false);},{analyze_type:kakao.maps.services.AnalyzeType?.EXACT||'exact',size:10});}catch{finish(null,false);}})));
 count+=group.length;if(id!==runId||!model)return;status('지도 위치 조회 '+count+' / '+batch.length+' (정확한 법정지번만 표시)');await new Promise(r=>setTimeout(r,130));}
 if(id!==runId||!model)return;draw(true);if(fresh.length>batch.length){status($('imStatus').textContent+' · 나머지 '+(fresh.length-batch.length)+'필지는 위치 조회 버튼으로 계속 조회');btn.textContent='나머지 위치 조회';}else btn.textContent='미조회 위치 재확인';
 }catch(e){if(id===runId)status('지도 연결 실패: '+txt(e.message)+' · 아래 지번 목록에서 공고 이력은 열 수 있습니다.');}
 finally{if(id===runId){busy=false;btn.disabled=false;}}
}
function render(args){clear();const root=$('implementationParcelMap');if(!root)return;model=build(args);onHistory=args.onHistory||null;
 const title=el('div','im-title');title.append(el('h2','','시행부지 위치도'),el('span','im-small','관리자 전용'));
 const controls=el('div','im-controls');const scope=el('select');scope.id='imScope';scope.setAttribute('aria-label','지도 범위');for(const [v,l] of [['all','운정권 과거 이력 포함'],['station','운정중앙역 확인 3개 공급단위'],['recent','최근 확인 시행부지'],['파주운정','운정1·2 공고이력'],['파주운정3','운정3 공고이력']])scope.append(new Option(l,v));const typ=el('select');typ.id='imType';typ.setAttribute('aria-label','공급 용도 선택');typ.append(new Option('전체 용도',''));for(const t of Object.keys(colors))if(model.items.some(i=>i.types.has(t)))typ.append(new Option(t,t));let search=el('input');search.type='search';search.id='imSearch';search.placeholder='지번·블록 검색';search.setAttribute('aria-label','지도 지번·블록 검색');const wadong=el('button','','와동동 자료만 보기');wadong.type='button';wadong.setAttribute('aria-pressed','false');wadong.onclick=()=>{if(scope.value==='station')scope.value='all';search.value=search.value==='와동동'?'':'와동동';if(busy){runId++;busy=false;btn.disabled=false;}wadong.setAttribute('aria-pressed',String(search.value==='와동동'));btn.textContent='지도 위치 조회';draw(false);};const btn=el('button','im-submit','지도 위치 조회');btn.id='imLoad';btn.type='button';btn.onclick=query;const station=el('button','','운정중앙역 관련 필지 보기');station.type='button';station.onclick=()=>{if(busy){runId++;busy=false;btn.disabled=false;}scope.value='station';typ.value='';search.value='';wadong.setAttribute('aria-pressed','false');btn.textContent='지도 위치 조회';draw(false);$('imStationPlans').scrollIntoView?.({block:'nearest'});};controls.append(scope,typ,search,wadong,station,btn);
 const legend=el('div','im-legend');for(const t of Object.keys(colors)){if(!model.items.some(i=>i.types.has(t)))continue;const label=el('span');const sw=el('i');sw.style.background=colors[t];label.append(sw,document.createTextNode(t));legend.append(label);}
 const statusEl=el('p','im-small');statusEl.id='imStatus';statusEl.setAttribute('role','status');const holder=el('div','im-map-holder');const canvas=el('div','im-canvas');canvas.id='imCanvas';const hint=el('div','im-placeholder','지도 위치 조회 버튼을 누르면 확인된 지번만 표시합니다.');canvas.append(hint);const popup=el('aside','im-popup');popup.id='imPopup';popup.hidden=true;holder.append(canvas,popup);
 const details=el('details','im-missing');details.open=true;const sm=el('summary');sm.id='imUnavailable';details.append(sm);const list=el('div','im-list');list.id='imUnmapped';details.append(list);
 const stationPanel=el('section','im-station-plans');stationPanel.id='imStationPlans';root.append(title,controls,legend,statusEl,stationPanel,holder,details,el('p','im-small','확인한 공고에 있는 필지만 표시(전체 상업용지 경계 아님). 법정지번 정확 일치 기준, 1회 최대 100필지 조회. 카카오 지도 위치는 참고용이며 지적 경계·현장 상태와 다릅니다.'));
 for(const n of [scope,typ,search])n.addEventListener(n===search?'input':'change',()=>{if(busy){runId++;busy=false;btn.disabled=false;}wadong.setAttribute('aria-pressed',String(search.value==='와동동'));btn.textContent='지도 위치 조회';draw(false);});
 draw(false);
}
window.renderImplementationParcelMap=render;window.clearImplementationParcelMap=clear;
window.ImplementationMapTest={build,normalize,checkResult,typeOf};
})();
