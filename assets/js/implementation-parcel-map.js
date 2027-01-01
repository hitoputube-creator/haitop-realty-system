
/* Haetop administrator-only implementation parcel map. No private records/coordinates
 * are embedded; caller supplies authenticated rows. Kakao receives official public
 * street parcel addresses only after explicit map lookup. Exact returned jibun required. */
(function(){
'use strict';
const colors={'업무복합':'#7c3aed','중심상업':'#e04d32','일반상업':'#d28716','근린상업':'#16a085','근린생활':'#2180c5','도시지원시설':'#7e568b','업무시설':'#254b9e','주상복합·복합시설':'#b14b83','주차장':'#65758b','기타':'#64748b'};
const $=id=>document.getElementById(id), nf=new Intl.NumberFormat('ko-KR');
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
  if(d==='파주교하')return;if(!['파주운정','파주운정3'].includes(d)){let u='지구 미확인|'+txt(r.parcel_key||r.key);if(!unmatched.has(u))unmatched.set(u,{key:r.parcel_key||r.key,district:'지구 미확인',type:typeOf(r.official_use),events:[]});unmatched.get(u).events.push(r);return;}
  let raw=r.parcel_key||r.key, k=normalize(raw), n=meta.get(r.notice_id)||{};
  let rec={...r,notice_date:r.notice_date||n.notice_date,result_date:r.result_date||r.lh_award_result_date||(r.award_source&&r.award_source===n.result_source?n.result_date:null),superseded:!!(n.current_notice_id&&n.current_notice_id!==r.notice_id),notice_kind:n.notice_kind||r.notice_kind,source_url:r.source_url||n.source_url,award_price_krw:r.award_price_krw??r.award_krw,official_use:r.official_use,district:d,key:raw,source};
  if(!k){let u=d+'|'+txt(raw);if(!unmatched.has(u))unmatched.set(u,{key:raw,district:d,type:typeOf(rec.official_use),events:[]});unmatched.get(u).events.push(rec);return;}
  if(!by.has(k))by.set(k,{key:k,events:[],recent:false,districts:new Set(),types:new Set()});const item=by.get(k);item.recent||=latest;item.districts.add(d);item.types.add(typeOf(rec.official_use));
  // Same source event is merged only when date, use, price and result do not conflict.
  const existing=item.events.find(e=>e.notice_id===rec.notice_id&&dateOf(e)===dateOf(rec)&&Number(e.price_krw)===Number(rec.price_krw)&&typeOf(e.official_use)===typeOf(rec.official_use)&&(!e.award_price_krw||!rec.award_price_krw||Number(e.award_price_krw)===Number(rec.award_price_krw))&&(!e.award_status||!rec.award_status||e.award_status===rec.award_status||e.award_status==='미확인'||rec.award_status==='미확인'));
  if(existing){for(const [f,v] of Object.entries(rec))if(v!=null&&v!==''&&(existing[f]==null||existing[f]===''||existing[f]==='미확인'))existing[f]=v;}else item.events.push(rec);
 }
 for(const r of recent){add(r,'최근 운정1·2',true);for(const z of r.history||[])add({...z,key:z.key||r.key,district:z.district||r.district},'최근 공급 이력',true);}
 for(const r0 of third){const r=r0.data||r0;if(r.category!=='시행·기타용지')continue;add(r,'운정3 택지 자료',true);for(const z of r.history||[])add({...z,key:z.key||r.key,district:z.district||r.district},'운정3 공급 이력',true);}
 for(const r of archive)add(r,'공고 이력',false);
 for(const item of by.values()){item.events.sort((a,b)=>dateOf(b).localeCompare(dateOf(a)));item.latest=item.events.find(e=>!(e.superseded||/중단|취소|철회/.test(txt(e.notice_kind))||/수의계약 중단/.test(txt(e.award_status))))||null;item.type=typeOf(item.latest?.official_use||item.events[0]?.official_use);item.district=item.latest?.district||item.events[0]?.district;}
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
let runId=0, model=null, map=null, sdkPromise=null, overlays=[],cache=new Map(), pending=new Set(), busy=false, onHistory=null;
function el(tag,className,text){const n=document.createElement(tag);if(className)n.className=className;if(text!=null)n.textContent=text;return n;}
function clearOverlays(){for(const o of overlays)o.setMap(null);overlays=[];}
function clear(){runId++;model=null;busy=false;pending.clear();cache.clear();clearOverlays();map=null;onHistory=null;const root=$('implementationParcelMap');if(root)root.replaceChildren();}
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
 return (scope!=='recent'||i.recent)&&(scope!=='파주운정'||i.districts.has(scope))&&(scope!=='파주운정3'||i.districts.has(scope))&&(!type||i.types.has(type))&&(!q||[i.key,...i.events.flatMap(e=>[e.block,e.official_use])].join(' ').replace(/\s/g,'').toLowerCase().includes(q));}
function selected(){return (model?.items||[]).filter(matches);}
function closePopup(){let p=$('imPopup');if(p){p.hidden=true;p.replaceChildren();}}
function openPopup(i){const p=$('imPopup');if(!p)return;p.replaceChildren();p.hidden=false;
 const head=el('div','im-popup-head');head.append(el('b','',i.key));const close=el('button','','닫기');close.type='button';close.onclick=closePopup;head.append(close);p.append(head);
 let top=i.latest||i.events[0];p.append(el('div','im-badge',typeOf(top.official_use)+' · '+txt(top.block||'블록 미확인')+' · '+top.district));
 if(i.latest){p.append(el('p','im-small','최근 확인 공급공고 '+dateOf(top)),el('strong','im-price',money(top.price_krw)));if(top.area_m2)p.append(el('p','im-small',nf.format(top.area_m2)+'㎡ · '+(Number(top.area_m2)/3.305785).toFixed(1)+'평'));}
 else p.append(el('p','im-small','중단·취소·변경 전 기록만 확인. 최근 공급액 미확인'));
 const list=el('div','im-events');for(const e of i.events){const line=el('div','im-event');line.append(el('b','',dateOf(e)+' · '+txt(e.notice_kind||'공고')+(e.superseded?' (변경 전)':'')+' · '+txt(e.block||'')),el('span','', '공급가 '+money(e.price_krw)),el('span','', '공식 결과 '+txt(e.award_status||'미확인')+(e.result_date?' · '+e.result_date:'')+(e.award_price_krw!=null?' · 낙찰가 '+money(e.award_price_krw):'')));if(e.supply_basis)line.append(el('span','im-small',e.supply_basis));for(const [u,l] of [[e.source_url,'공고'],[e.detail_source_url||e.xlsx_url,'공급내역'],[e.award_source,'결과']]){const a=safeLink(u,l);if(a)line.append(a);}list.append(line);}
 p.append(el('h3','','공고·낙찰 이력 '+i.events.length+'건'),list,el('p','im-small','공고·낙찰 기록과 실제 계약 여부는 별개입니다.'));
 if(i.development){const d=i.development;p.append(el('h3','','개발 진행 현황'));const info=el('div','im-event');info.append(el('b','',txt(d.project_name||'확인 사업')),el('span','',txt(d.progress_status||'진행 여부 미확인')));if(d.developer_name)info.append(el('span','','시행 관련 '+d.developer_name));if(d.asset_manager)info.append(el('span','','자산관리 '+d.asset_manager));if(d.review_date)info.append(el('span','im-small','자료 확인일 '+d.review_date));if(d.summary)info.append(el('span','',d.summary));p.append(info);const entries=el('div','im-events');for(const m of Array.isArray(d.milestones)?d.milestones:[]){const e=el('div','im-event');e.append(el('b','',[m.date,m.label].filter(Boolean).join(' · ')));if(m.detail)e.append(el('span','',m.detail));try{const u=new URL(m.source_url);if(u.protocol==='https:'&&!u.username&&!u.password){const a=el('a','im-link',m.source_label||'공개 근거');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';e.append(a);}}catch{}entries.append(e);}p.append(entries);}
 if(onHistory){const b=el('button','','아래 공고 이력 검색');b.type='button';b.onclick=()=>onHistory(i.key);p.append(b);}
}
function status(message){const s=$('imStatus');if(s)s.textContent=message;}
function summary(items){let found=0,miss=0,unknown=0;for(const i of items){const c=cache.get(i.key);if(c?.lat)found++;else if(c===null)miss++;else unknown++;}
 status('선택 '+items.length+'필지 · 지도 확인 '+found+' · 지번 불일치/미검색 '+miss+' · 조회 전/오류 '+unknown);
 const list=$('imUnmapped');if(list){list.replaceChildren();for(const i of items.filter(i=>!cache.get(i.key)?.lat)){const b=el('button','im-listrow',i.key+' · '+i.type+(cache.has(i.key)?' · 지도 위치 미확인':' · 조회 전'));b.type='button';b.onclick=()=>openPopup(i);list.append(b);}const n=$('imUnavailable');if(n)n.textContent='미표시 필지 '+(miss+unknown)+'건 · 예정지번·지구 미확정 등 '+(model?.unmatched.length||0)+'건은 지도 제외';}
}
function draw(fit=false){
 if(!model)return;const items=selected();clearOverlays();closePopup();
 if(map){const bounds=new kakao.maps.LatLngBounds();let points=0;for(const i of items){const c=cache.get(i.key);if(!c?.lat)continue;const point=new kakao.maps.LatLng(c.lat,c.lng);const b=el('button','im-pin');b.type='button';b.style.background=colors[i.type]||colors['기타'];b.title=i.key+' · '+i.type;b.setAttribute('aria-label',b.title);b.textContent=i.type==='업무복합'?'업':i.type==='중심상업'?'중':i.type==='일반상업'?'일':i.type==='근린상업'?'근':i.type==='근린생활'?'생':i.type==='도시지원시설'?'지':i.type==='주상복합·복합시설'?'복':i.type==='업무시설'?'무':i.type==='주차장'?'P':'기';b.addEventListener('click',e=>{e.stopPropagation();openPopup(i);});
 const o=new kakao.maps.CustomOverlay({map,position:point,content:b,yAnchor:.5,xAnchor:.5,clickable:true,zIndex:20});overlays.push(o);bounds.extend(point);points++;}
 if(fit&&points>1)map.setBounds(bounds,40,40,40,40);else if(fit&&points===1){const i=items.find(j=>cache.get(j.key)?.lat);let p=cache.get(i.key);map.setCenter(new kakao.maps.LatLng(p.lat,p.lng));map.setLevel(4);}
 }summary(items);
}
async function query(){
 if(!model||busy)return;const id=++runId;const btn=$('imLoad');busy=true;btn.disabled=true;closePopup();
 try{await loadSDK();if(id!==runId||!model)return;let canvas=$('imCanvas');if(!map){canvas.replaceChildren();map=new kakao.maps.Map(canvas,{center:new kakao.maps.LatLng(37.7245,126.735),level:7});map.addControl(new kakao.maps.ZoomControl(),kakao.maps.ControlPosition.RIGHT);map.relayout();}
 let items=selected();let fresh=items.filter(i=>!cache.has(i.key));const priority=i=>/^와동동 /.test(i.key)&&[...i.types].some(x=>['중심상업','일반상업','근린상업','근린생활','업무복합','주상복합·복합시설'].includes(x))?0:i.recent?1:/^와동동 /.test(i.key)?2:3;fresh.sort((a,b)=>priority(a)-priority(b));let batch=fresh.slice(0,100), count=0;const gc=new kakao.maps.services.Geocoder();draw(false);
 for(let offset=0;offset<batch.length;offset+=3){if(id!==runId||!model)return;const group=batch.slice(offset,offset+3);
 await Promise.all(group.map(i=>new Promise(resolve=>{let ended=false;const finish=(value,save)=>{if(ended)return;ended=true;clearTimeout(timer);if(id===runId&&model&&save)cache.set(i.key,value);resolve();};let timer=setTimeout(()=>finish(null,false),8500);try{gc.addressSearch('경기도 파주시 '+i.key,(result,state)=>{if(state===kakao.maps.services.Status.OK)finish(checkResult(i.key,result),true);else if(state===kakao.maps.services.Status.ZERO_RESULT)finish(null,true);else finish(null,false);},{analyze_type:kakao.maps.services.AnalyzeType?.EXACT||'exact',size:10});}catch{finish(null,false);}})));
 count+=group.length;if(id!==runId||!model)return;status('지도 위치 조회 '+count+' / '+batch.length+' (정확한 법정지번만 표시)');await new Promise(r=>setTimeout(r,130));}
 if(id!==runId||!model)return;draw(true);if(fresh.length>batch.length){status($('imStatus').textContent+' · 나머지 '+(fresh.length-batch.length)+'필지는 위치 조회 버튼으로 계속 조회');btn.textContent='나머지 위치 조회';}else btn.textContent='미조회 위치 재확인';
 }catch(e){if(id===runId)status('지도 연결 실패: '+txt(e.message)+' · 아래 지번 목록에서 공고 이력은 열 수 있습니다.');}
 finally{if(id===runId){busy=false;btn.disabled=false;}}
}
function render(args){clear();const root=$('implementationParcelMap');if(!root)return;model=build(args);onHistory=args.onHistory||null;
 const title=el('div','im-title');title.append(el('h2','','시행부지 위치도'),el('span','im-small','관리자 전용'));
 const controls=el('div','im-controls');const scope=el('select');scope.id='imScope';scope.setAttribute('aria-label','지도 범위');for(const [v,l] of [['all','운정권 과거 이력 포함'],['recent','최근 확인 시행부지'],['파주운정','운정1·2 공고이력'],['파주운정3','운정3 공고이력']])scope.append(new Option(l,v));const typ=el('select');typ.id='imType';typ.setAttribute('aria-label','공급 용도 선택');typ.append(new Option('전체 용도',''));for(const t of Object.keys(colors))if(model.items.some(i=>i.types.has(t)))typ.append(new Option(t,t));let search=el('input');search.type='search';search.id='imSearch';search.placeholder='지번·블록 검색';search.setAttribute('aria-label','지도 지번·블록 검색');const wadong=el('button','','와동동 자료만 보기');wadong.type='button';wadong.setAttribute('aria-pressed','false');wadong.onclick=()=>{search.value=search.value==='와동동'?'':'와동동';if(busy){runId++;busy=false;btn.disabled=false;}wadong.setAttribute('aria-pressed',String(search.value==='와동동'));btn.textContent='지도 위치 조회';draw(false);};const btn=el('button','im-submit','지도 위치 조회');btn.id='imLoad';btn.type='button';btn.onclick=query;controls.append(scope,typ,search,wadong,btn);
 const legend=el('div','im-legend');for(const t of Object.keys(colors)){if(!model.items.some(i=>i.types.has(t)))continue;const label=el('span');const sw=el('i');sw.style.background=colors[t];label.append(sw,document.createTextNode(t));legend.append(label);}
 const statusEl=el('p','im-small');statusEl.id='imStatus';statusEl.setAttribute('role','status');const holder=el('div','im-map-holder');const canvas=el('div','im-canvas');canvas.id='imCanvas';const hint=el('div','im-placeholder','지도 위치 조회 버튼을 누르면 확인된 지번만 표시합니다.');canvas.append(hint);const popup=el('aside','im-popup');popup.id='imPopup';popup.hidden=true;holder.append(canvas,popup);
 const details=el('details','im-missing');const sm=el('summary');sm.id='imUnavailable';details.append(sm);const list=el('div','im-list');list.id='imUnmapped';details.append(list);
 root.append(title,controls,legend,statusEl,holder,details,el('p','im-small','확인한 공고에 있는 필지만 표시(전체 상업용지 경계 아님). 법정지번 정확 일치 기준, 1회 최대 100필지 조회. 카카오 지도 위치는 참고용이며 지적 경계·현장 상태와 다릅니다.'));
 for(const n of [scope,typ,search])n.addEventListener(n===search?'input':'change',()=>{if(busy){runId++;busy=false;btn.disabled=false;}wadong.setAttribute('aria-pressed',String(search.value==='와동동'));btn.textContent='지도 위치 조회';draw(false);});
 draw(false);
}
window.renderImplementationParcelMap=render;window.clearImplementationParcelMap=clear;
window.ImplementationMapTest={build,normalize,checkResult,typeOf};
})();
