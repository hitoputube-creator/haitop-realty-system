/* 운정역 브리핑: 공개 저장소에는 건물 기준 목록만. 모든 매물·호실 참고자료는 승인 관리자 RPC로 조회. */
(function(){
'use strict';
const CATALOG=[{"name":"더운정퍼스트","lot":"1436"},{"name":"월드플러스","lot":"1440"},{"name":"송림로데오","lot":"1434"},{"name":"유은8차","lot":"1454-1"},{"name":"월드10차","lot":"1423-2"},{"name":"프라임타워","lot":"1469-1"},{"name":"송림메디컬","lot":"1450-1"},{"name":"월드12차","lot":"1431-1"},{"name":"명품3차","lot":"1466-1"},{"name":"월드로데오","lot":"1438"},{"name":"유은 9차","lot":"1460"},{"name":"클래스원","lot":"1454-2"},{"name":"아름터타워","lot":"1458-1"},{"name":"월드15차","lot":"1462"},{"name":"홍원빌딩","lot":"1437"},{"name":"월드9차","lot":"1426"},{"name":"엠버418","lot":"1454"},{"name":"현해프라자","lot":"1464-1"},{"name":"덕진프라자","lot":"1426-1"},{"name":"월드스퀘어","lot":"1456-3"},{"name":"SUN메디컬","lot":"1423-1"},{"name":"트윈타워 1차","lot":"1442"},{"name":"트윈타워 2차","lot":"1443"},{"name":"디에이블","lot":"1456-1"},{"name":"브릭스","lot":"1464"},{"name":"남광하우스토리","lot":"1431"},{"name":"센트럴하이뷰","lot":"1433"},{"name":"레이크필드위버젠","lot":"1433-1"},{"name":"해품가","lot":"1458"}]; // 기존 shop-analysis.js의 BUILDINGS 와동동 지번 기준
const $=id=>document.getElementById(id), client=hitopAuthClient, nf=new Intl.NumberFormat('ko-KR');
let activeUser=null,epoch=0,buildingEpoch=0,listings=[],buildings=[],selected=null,units=[],metadataReady=false,dealData=null,fetching=false,planResource=null,areaMetrics=[],areaState='idle';
const clean=v=>String(v??'').trim(), exactLot=v=>/^\d+(?:-\d+)?$/.test(clean(v))?clean(v):null;
function number(v){if(v===null||v===undefined||clean(v)==='')return null;const s=clean(v).replace(/,/g,'');return /^-?\d+(?:\.\d+)?$/.test(s)&&Number.isFinite(Number(s))?Number(s):null;}
function area(v){const n=number(v);return n!==null&&n>0?nf.format(Math.round(n*100)/100)+'㎡ / '+nf.format(Math.round(n*121/40)/10)+'평':'미확인';}
function money(v){const n=number(v);return n!==null&&n>=0?nf.format(Math.round(n))+'만원':'미확인';}
function moneyWon(v){const n=number(v);return n!==null&&n>=0?money(n/10000):'미확인';}
function floor(v){const s=clean(v);let m=s.match(/^(-?\d+)\s*층?$/);if(m)return Number(m[1]);m=s.match(/^지상\s*(\d+)\s*층?$/);if(m)return Number(m[1]);m=s.match(/^(?:B|지하)\s*(\d+)\s*층?$/i);return m?-Number(m[1]):null;}
const floorText=f=>f===null?'층 미확인':f<0?'지하 '+Math.abs(f)+'층':f+'층';
function el(tag,text,cls){const n=document.createElement(tag);n.textContent=text??'';if(cls)n.className=cls;return n;}
function stat(label,value){const n=el('div','','sb-stat');n.append(el('small',label),el('strong',value));return n;}
function option(value,label){const n=el('option',label);n.value=value;return n;}
function showStats(id,items){$(id).replaceChildren(...items.map(([l,v])=>stat(l,v)));}
function setOptions(id,placeholder,values){$(id).replaceChildren(option('',placeholder),...values.map(([v,l])=>option(v,l)));}
function setLink(id,url){const n=$(id);if(url){n.href=url;n.hidden=false;}else{n.removeAttribute('href');n.hidden=true;}}
function dateLabel(){return new Date().toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'});}
function lock(text){
 epoch++;buildingEpoch++;activeUser=null;listings=[];buildings=[];units=[];selected=null;metadataReady=false;dealData=null;fetching=false;planResource=null;areaMetrics=[];areaState='idle';
 for(const id of ['sbBuilding','sbRoom','sbListing','sbFacts','sbDealStats','sbDealRows','sbDealCountRows','sbOccupancy','sbYield','sbAreaMetrics'])$(id).replaceChildren();
 for(const id of ['sbTitle','sbAddress','sbDate','sbFactNote','sbOccNote','sbDealNote','sbMetaStatus','sbFetchStatus','sbAreaNote'])$(id).textContent='';
 for(const id of ['sbBuy','sbDeposit','sbRent','sbAreaManual','sbFloorManual'])$(id).value='';
 for(const id of ['sbMapK','sbMapN','sbPlan','sbAreaSource'])setLink(id,null);if($('sbAreaRefreshStatus'))$('sbAreaRefreshStatus').textContent='';if($('sbAreaReload'))$('sbAreaReload').disabled=true;
 $('sbMain').hidden=true;$('sbGate').hidden=false;$('sbGate').textContent=text;
}
async function verify(){
 if(OfficeConfig.id!=='hitop'||!await window.hitopAuthReady)return null;
 const {data,error}=await client.auth.getUser();if(error||!data?.user)return null;
 const [a,b]=await Promise.all([client.rpc('is_admin'),client.rpc('is_hitop_approved_staff')]);
 return !a.error&&!b.error&&a.data===true&&b.data===true?data.user.id:null;
}
function target(){return CATALOG.find(b=>b.name===$('sbBuilding').value)||null;}
function room(){const k=$('sbRoom').value;return k?units[Number(k)-1]||null:null;}
function listing(){return listings.find(l=>String(l.id)===$('sbListing').value)||null;}
function linkUnit(u,l){return !!(u&&l&&clean(u.listing_id)&&String(u.listing_id)===String(l.id));}
function linkedListingFloor(u,records=listings){const matches=records.filter(l=>linkUnit(u,l));if(!matches.length)return null;const floors=matches.map(l=>floor(l.floor_info));return floors.every(f=>Number.isInteger(f)&&f!==0)&&new Set(floors).size===1?floors[0]:null;}
function allowedListing(l,b){
 if(!l||!b)return false;
 return clean(l.building_name)===b.name||(selected&&clean(l.resource_id)&&clean(l.resource_id)===clean(selected.local_id))||units.some(u=>linkUnit(u,l));
}
function targetArea(){
 const manual=number($('sbAreaManual').value);if(manual!==null&&manual>0)return manual*400/121;
 const l=listing(),u=room();const lm=number(l?.exclusive_area_m2),lp=number(l?.exclusive_area_py),um=number(u?.exclusive_area_m2),up=number(u?.exclusive_area_py);
 return lm>0?lm:lp>0?lp*400/121:um>0?um:up>0?up*400/121:null;
}
function targetFloor(){const manual=number($('sbFloorManual').value);if(manual!==null&&Number.isInteger(manual))return manual;const l=listing(),u=room(),lf=floor(l?.floor_info),uf=floor(u?.floor);return lf!==null?lf:uf!==null?uf:linkedListingFloor(u);}
function areaFields(m2,py){const m=number(m2),p=number(py);return m>0?area(m):p>0?area(p*400/121):'미확인';}
const rateFormat=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2});
function areaInPy(m2,py){const m=number(m2),p=number(py);return m>0?m*121/400:p>0?p:null;}
function ratePerPy(priceManwon,m2,py){const v=number(priceManwon),a=areaInPy(m2,py);return v>0&&a>0?rateFormat.format(v/a)+'만원/평':'—';}
function priceBasisRates(source,saleManwon,rentManwon,caption){return [[caption+' 매매 분양평단가',ratePerPy(saleManwon,source?.supply_area_m2,source?.supply_area_py)],[caption+' 매매 전용평단가',ratePerPy(saleManwon,source?.exclusive_area_m2,source?.exclusive_area_py)],[caption+' 월세 분양평단가',ratePerPy(rentManwon,source?.supply_area_m2,source?.supply_area_py)],[caption+' 월세 전용평단가',ratePerPy(rentManwon,source?.exclusive_area_m2,source?.exclusive_area_py)]];}
function wonToManwon(v){const n=number(v);return n===null?null:n/10000;}
function selectedUnitFacts(l,u){
 const items=[],differences=[],linked=linkUnit(u,l);
 const lf=floor(l?.floor_info),uf=floor(u?.floor);
 if(linked&&lf!==null&&uf!==null&&lf!==uf)differences.push('층수');
 if(l){const fallback=lf===null&&linked&&uf!==null;items.push(['층수'+(fallback?' · 자료실 보완':''),floorText(fallback?uf:lf)]);}
 else if(u){const byLink=uf===null?linkedListingFloor(u):null;items.push(['층수'+(byLink!==null?' · 연결 매물 보완':''),floorText(byLink!==null?byLink:uf)]);}
 for(const [name,key] of [['분양(공급)면적','supply'],['전용면적','exclusive']]){
  const lM=l?.[key+'_area_m2'],lP=l?.[key+'_area_py'],uM=u?.[key+'_area_m2'],uP=u?.[key+'_area_py'];
  const la=areaInPy(lM,lP),ua=areaInPy(uM,uP);
  if(linked&&la>0&&ua>0&&Math.abs(la-ua)>0.1)differences.push(name);
  if(l){const fallback=!(la>0)&&linked&&ua>0;items.push([name+(fallback?' · 자료실 보완':''),fallback?areaFields(uM,uP):areaFields(lM,lP)]);}
  else if(u)items.push([name,areaFields(uM,uP)]);
 }
 return {items,differences};
}
function renderFacts(){
 const b=target(),l=listing(),u=room();if(!b)return;
 const areaInput=$('sbAreaManual');if(!areaInput.value){const automaticArea=targetArea();areaInput.placeholder=automaticArea>0?'자동: '+(automaticArea*121/400).toFixed(2)+'평':'전용면적 직접 입력';}
 const candidate=clean(l?.room)||clean(u?.room);const titleRoom=candidate.length<=30&&!/\d{2,3}[- ]?\d{3,4}[- ]?\d{4}/.test(candidate)?candidate:'';
 const displayedRoom=/^\d+$/.test(titleRoom)?titleRoom+'호':titleRoom;
 $('sbTitle').textContent=b.name+(displayedRoom?' '+displayedRoom:'');
 $('sbAddress').textContent='경기도 파주시 와동동 '+b.lot+' (기존 상권분석 지도 기준)';
 $('sbDate').textContent='브리핑 작성일 '+dateLabel();
 const facts=[],unitFacts=selectedUnitFacts(l,u);
 if(l)facts.push(['거래 유형',clean(l.deal_type)||'미확인'],['매물 등록 상태',clean(l.status)||'미확인'],['등록 매매가(호가)',moneyWon(l.sale_price_won)],['등록 보증금 / 월세',moneyWon(l.deposit_won)+' / '+moneyWon(l.monthly_rent_won)]);
 facts.push(...unitFacts.items);
 if(l)facts.push(...priceBasisRates(l,wonToManwon(l.sale_price_won),wonToManwon(l.monthly_rent_won),'등록'));
 if(!facts.length)facts.push(['매물·호실 조건','대기 / 선택 없음']);
 showStats('sbFacts',facts);
 $('sbFactNote').textContent=(l?'매물관리 등록자료(실제 체결가격 아님) · 최종 확인일 '+(clean(l.last_verified_at).slice(0,10)||'미확인')+'. ':'')+(u?'호실 자료 등록·수정일 '+(clean(u.updated_at).slice(0,10)||'미확인')+'. ':'')+(linkUnit(u,l)?'동일 연결 호실 · ':'')+(unitFacts.differences.length?'자료 불일치: '+unitFacts.differences.join('·')+' 확인 필요. ':'')+(l&&!u?'자료실 호실 연결은 확인되지 않았습니다.':'')+(number($('sbAreaManual').value)>0?' 비교 면적 직접 입력: '+area(targetArea())+'.':'')+(number($('sbFloorManual').value)!==null&&Number.isInteger(number($('sbFloorManual').value))?' 비교 층 직접 입력: '+floorText(targetFloor())+'.':'');
 setLink('sbMapK','https://map.kakao.com/link/search/'+encodeURIComponent('경기도 파주시 와동동 '+b.lot));setLink('sbMapN','https://map.naver.com/p/search/'+encodeURIComponent('경기도 파주시 와동동 '+b.lot));
 setLink('sbPlan',planResource&&u&&clean(u.room)?OfficeConfig.urlFor('building-detail.html?id='+encodeURIComponent(planResource)+'&unit='+encodeURIComponent(clean(u.room))):null);
 renderDeals();renderAreaMetrics();renderOccupancy();renderYield();
}
function safeSource(url){try{const u=new URL(url);return u.protocol==='https:'&&(/(^|\.)data\.go\.kr$|(^|\.)semas\.or\.kr$|(^|\.)sbiz\.or\.kr$/.test(u.hostname))?u.href:null;}catch(_){return null;}}
function renderAreaMetrics(){
 const items=[],notes=[];
 for(const radius of [300,500]){
  const r=areaMetrics.find(x=>Number(x.radius_m)===radius),count=number(r?.store_count);
  if(!r||count===null||count<0){items.push(['직선반경 '+radius+'m 등록업소','자료 미확인']);continue;}
  items.push(['직선반경 '+radius+'m 등록업소',nf.format(count)+'곳']);
  const cats=r.category_counts&&typeof r.category_counts==='object'&&!Array.isArray(r.category_counts)?Object.entries(r.category_counts).filter(([k,n])=>clean(k)&&Number.isInteger(Number(n))&&Number(n)>0).sort((a,b)=>Number(b[1])-Number(a[1])).slice(0,3):[];
  if(cats.length)items.push([radius+'m 주요 업종',cats.map(([k,n])=>clean(k)+' '+nf.format(Number(n))+'곳').join(' · ')]);
  notes.push(radius+'m 자료기준 '+(clean(r.source_period).slice(0,10)||'미확인')+' · 저장 집계일 '+(clean(r.calculated_at).slice(0,10)||'미확인')+' · '+(clean(r.source_label)||'공공 상가자료'));
 }
 showStats('sbAreaMetrics',items);
 $('sbAreaNote').textContent=(areaState==='error'?'공공 상권자료 조회 실패. 다시 확인해 주세요.':areaState==='stale'?'최신 저장본 조회 실패 · 이전 검증 자료 유지: '+notes.join(' / '):areaState==='loading'?'상권자료 조회 중':!areaMetrics.length?'반경 집계 미확인':notes.join(' / '))+ ' · 직선반경 등록업소 수(유동인구·공실·현재 영업 여부 아님)';
 const source=areaMetrics.map(r=>safeSource(r.source_url)).find(Boolean);setLink('sbAreaSource',source||'https://www.data.go.kr/data/15083033/fileData.do');if($('sbAreaRefreshStatus'))$('sbAreaRefreshStatus').textContent=$('sbAreaNote').textContent;if($('sbAreaReload'))$('sbAreaReload').disabled=areaState==='loading'||!activeUser;
}
async function loadAreaMetrics(b,token,seq,keepPrevious=false){
 const previous=keepPrevious?areaMetrics.slice():[];areaMetrics=previous;areaState='loading';renderAreaMetrics();
 try{const user=await verify();if(token!==epoch||seq!==buildingEpoch)return;if(user!==activeUser){lock('관리자 권한을 확인할 수 없습니다.');return;}
 const {data,error}=await client.from('commercial_area_metrics').select('radius_m,store_count,category_counts,source_period,source_url,source_label,calculated_at').eq('region_code','41480').eq('legal_dong','와동동').eq('lot_text',b.lot).order('source_period',{ascending:false}).limit(12);
 if(token!==epoch||seq!==buildingEpoch)return;if(error||!Array.isArray(data))throw Error('공공 상권자료 조회 실패');
 areaMetrics=data;areaState='loaded';renderAreaMetrics();
 }catch(_){if(token===epoch&&seq===buildingEpoch){areaMetrics=previous;areaState=previous.length?'stale':'error';renderAreaMetrics();}}
}
function renderOccupancy(){
 if(!metadataReady||!selected){showStats('sbOccupancy',[['상가자료','미확인']]);$('sbOccNote').textContent='해당 건물 자료 연결을 확인하지 못했습니다.';return;}
 if(!units.length){showStats('sbOccupancy',[['등록 호실','미확인']]);$('sbOccNote').textContent='호실 자료가 없거나 조회하지 못했습니다.';return;}
 const counts={used:0,vacant:0,unknown:0}, cats=new Map();
 for(const u of units){const st=clean(u.recorded_vacancy_status);if(st==='임차중'||st==='사용중'||st==='사용 중')counts.used++;else if(st==='공실')counts.vacant++;else counts.unknown++;
 const category=clean(u.industry_category);if(category)cats.set(category,(cats.get(category)||0)+1);}
 showStats('sbOccupancy',[['자료실 등록 호실',nf.format(units.length)+'개'],['임차·사용 중 기록',nf.format(counts.used)+'개'],['공실 기록',nf.format(counts.vacant)+'개'],['확인 중 / 기타',nf.format(counts.unknown)+'개']]);
 const top=[...cats].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([c,n])=>c+' '+n+'호실').join(' · ');
 $('sbOccNote').textContent='하이탑 등록상태 · 현재 공실·입점은 현장 확인 · 자료 수정일 '+(clean(selected.updated_at).slice(0,10)||'미확인')+(top?' · 기록 업종: '+top:' · 기록 업종 미확인')+' · 호실 수 기준';
}
function renderYield(){
 const p=number($('sbBuy').value),d=number($('sbDeposit').value),r=number($('sbRent').value);
 const source=listing()||room(),rates=p>0||r>0?priceBasisRates(source,p,r,'입력'):[];
 if(p===null||d===null||r===null||p<=d||d<0||r<0){showStats('sbYield',[['예상 수익률','금액 입력 후 자동 계산'],...rates]);return;}
 showStats('sbYield',[['입력 매입가',money(p)],['입력 보증금 / 월세',money(d)+' / '+money(r)],['예상 실투자금',money(p-d)],['예상 연 임대료',money(r*12)],['예상 단순수익률',(r*12/(p-d)*100).toFixed(2)+'%'],...rates]);
}
function completeMonths(n){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'numeric'}).formatToParts(new Date());let y=Number(parts.find(x=>x.type==='year').value),m=Number(parts.find(x=>x.type==='month').value);const out=[];for(let i=0;i<n;i++){if(--m===0){m=12;y--;}out.push(String(y)+String(m).padStart(2,'0'));}return out;}
function normalizeDeal(x,m){
 const y=Number(x.dealYear),mo=Number(x.dealMonth),d=Number(x.dealDay),a=number(x.buildingAr),amt=number(x.dealAmount);
 if(!Number.isInteger(y)||!Number.isInteger(mo)||!Number.isInteger(d)||mo<1||mo>12||d<1||d>31||String(y)+String(mo).padStart(2,'0')!==m||a===null||a<=0||amt===null||amt<=0)return null;
 if(clean(x.cdealType)==='O'||(clean(x.cdealDay)&&!['0','-'].includes(clean(x.cdealDay)))||/지분/.test(clean(x.shareDealingType)))return null;
 if(clean(x.buildingType)!=='집합'||clean(x.buildingUse)==='숙박')return null;
 return {month:m,date:y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0'),dong:clean(x.umdNm),lot:exactLot(x.jibun),lotText:clean(x.jibun),use:clean(x.buildingUse)||'용도 미확인',area:a,amount:amt,floor:floor(x.floor),pp:amt/(a*121/400),basis:'공개 건물면적(OpenAPI)',direct:clean(x.dealingGbn)==='직거래'};
}
function normalizeCached(x){
 const date=clean(x.contract_date),a=number(x.area_m2),amt=number(x.amount_manwon);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||a===null||a<=0||amt===null||amt<=0||x.cancelled===true||clean(x.cancel_date)||x.share_deal===true||clean(x.building_type)!=='집합'||clean(x.property_use)==='숙박')return null;
 return {month:date.slice(0,7).replace('-',''),date,dong:clean(x.legal_dong),lot:x.lot_exact===true?exactLot(x.lot_text):null,lotText:clean(x.lot_text),use:clean(x.property_use)||'용도 미확인',area:a,amount:amt,floor:floor(x.floor),pp:amt/(a*121/400),basis:clean(x.area_basis)||'공개 건물면적',direct:clean(x.dealing_type)==='직거래'};
}
function usageMatch(r){const mode=$('sbUse').value;if(mode==='office')return /업무/.test(r.use);if(mode==='retail')return /근린생활|근생|판매/.test(r.use);return true;}
function median(values){const a=values.slice().sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length?(a.length%2?a[i]:(a[i-1]+a[i])/2):null;}
function floorBucketMatch(rf,tf){if(tf===null)return true;if(tf===1)return rf===1;if(tf>1)return rf!==null&&rf>=2;if(tf<0)return rf!==null&&rf<0;return rf===tf;}
function classify(rows,b,areaTarget,floorTarget){
 return rows.filter(r=>r.dong==='와동동'&&usageMatch(r)&&floorBucketMatch(r.floor,floorTarget)).map(r=>({...r,same:r.lot!==null&&r.lot===b.lot,similarArea:areaTarget!==null&&r.area>=areaTarget*.7&&r.area<=areaTarget*1.3,sameFloor:floorTarget!==null&&r.floor===floorTarget})).sort((a,b)=>Number(b.same)-Number(a.same)||Number(b.sameFloor&&b.similarArea)-Number(a.sameFloor&&a.similarArea)||Number(b.sameFloor)-Number(a.sameFloor)||Number(b.similarArea)-Number(a.similarArea)||b.date.localeCompare(a.date));
}
function dealLocation(r,catalog=CATALOG){
 const lot=r.lot===null?null:exactLot(r.lot),disclosed=clean(r.lotText).slice(0,40);
 const names=lot?[...new Set(catalog.filter(x=>x.lot===lot).map(x=>x.name).filter(Boolean))]:[];
 return {address:lot?'와동동 '+lot:disclosed?'와동동 '+disclosed:'와동동 지번 미공개',name:names.length===1?names[0]+' (자료실 지번 기준)':lot?'자료실 건물명 미확인':'',group:lot?(r.same?'동일 지번':'비교 지번'):'지번 미확정'};
}
function groupReportedDeals(rows){
 const grouped=new Map();
 for(const row of rows){
  const location=dealLocation(row),key=row.lot?'exact:'+row.lot:'uncertain:'+clean(row.lotText);
  if(!grouped.has(key))grouped.set(key,{...location,same:row.same===true,count:0});
  grouped.get(key).count++;
 }
 return [...grouped.values()].sort((a,b)=>Number(b.same)-Number(a.same)||b.count-a.count||a.address.localeCompare(b.address,'ko'));
}
function monthRange(months){const period=months.slice().reverse();const label=m=>String(m).replace(/^(\d{4})(\d{2})$/,'$1.$2');return period.length?label(period[0])+'~'+label(period.at(-1)):'기간 미확인';}
function renderReportedCounts(rows,periodText=''){
 const panel=$('sbDealCountPanel'),body=$('sbDealCountRows');body.replaceChildren();$('sbCountScope').textContent=periodText;
 const groups=groupReportedDeals(rows);
 for(const g of groups){const tr=el('tr');tr.append(el('td',g.address),el('td',g.name||'건물명 미확인'),el('td',nf.format(g.count)+'건','sb-count-num'));body.append(tr);}
 panel.hidden=!groups.length;
}
function renderDeals(){
 const b=target(),l=listing();$('sbDealRows').replaceChildren();$('sbDealTable').hidden=true;renderReportedCounts([]);
 if(!dealData||!b){showStats('sbDealStats',[['실거래 조회','미확인']]);$('sbDealNote').textContent='공식 실거래 미확인(0건 아님)';return;}
 const areaTarget=targetArea(),floorTarget=targetFloor(),floorPrefix=floorTarget===null?'':floorTarget>1?'상층부 ':floorTarget<0?'지하층 ':floorText(floorTarget)+' ',floorScope=floorTarget===null?'전체 층(선택 층 미확인)':floorTarget>1?'지상 2층 이상 · '+floorText(floorTarget)+' 우선':floorTarget<0?'지하층 · '+floorText(floorTarget)+' 우선':floorText(floorTarget)+'만(다른 층 제외)';
 const rows=classify(dealData.rows,b,areaTarget,floorTarget),same=rows.filter(r=>r.same),other=rows.filter(r=>!r.same),similar=rows.filter(r=>r.sameFloor&&r.similarArea);
 const summary=[['공개 매매 신고 거래 합계',nf.format(rows.length)+'건'],[floorPrefix+'동일 지번 (건물·호실 미확인)',nf.format(same.length)+'건'],[floorPrefix+'와동동 비교 지번',nf.format(other.length)+'건'],['층 일치 + 면적 ±30%',areaTarget!==null&&floorTarget!==null?nf.format(similar.length)+'건':'기준 미확인']];
 if(same.length>=3&&new Set(same.map(r=>r.basis)).size===1)summary.push([floorPrefix+'동일 지번 '+same[0].basis+' 평당 중앙값',money(median(same.map(r=>r.pp)))]);
 if(other.length>=3&&new Set(other.map(r=>r.basis)).size===1)summary.push([floorPrefix+'와동동 비교 지번 '+other[0].basis+' 평당 중앙값',money(median(other.map(r=>r.pp)))]);
 showStats('sbDealStats',summary);renderReportedCounts(rows,monthRange(dealData.want)+' · '+floorScope);
 $('sbDealNote').textContent='계약월 '+monthRange(dealData.want)+' · 출처 '+dealData.source+' · 자료 확인일 '+dealData.checked+(dealData.missing.length?' · 미확인 월 '+dealData.missing.join(', ')+' (부분 자료)':' · 요청 월 범위 확인')+(dealData.fallback?.length?' · 저장 공식자료로 보완 '+dealData.fallback.join(', '):'')+'. 비교 층: '+floorScope+' · 선택 용도: '+$('sbUse').options[$('sbUse').selectedIndex].text+' · 집합건물(숙박 제외), 해제·지분거래 제외. 층·±30% 면적 단순 비교(공개 건물면적/매물 전용면적, 감정평가 아님). '+(rows.length?'건수는 유효 조회분 전체, 상세표는 동일 지번·조건 우선 최대 8건.':floorTarget===null?'해당 조건 자료 없음.':'해당 층 범위·용도 거래 자료 없음.')+' 3건 미만/면적기준 혼재 시 중앙값 생략. 최근 계약 신고·해제 변동 가능.';
 for(const r of rows.slice(0,8)){const tr=el('tr'),location=dealLocation(r),similarity=[r.sameFloor?'층 일치':'',r.similarArea?'면적 범위':''].filter(Boolean).join(' · '),where=el('td');where.append(el('strong',location.address,'sb-comp-address'));if(location.name)where.append(el('span',location.name,'sb-comp-building'));where.append(el('small',location.group+(similarity?' · '+similarity:''),'sb-comp-kind'));tr.append(el('td',r.date),where);for(const v of [r.use+' · '+floorText(r.floor)+(r.direct?' · 직거래':''),area(r.area)+' · '+r.basis,money(r.amount),money(r.pp)])tr.append(el('td',v));$('sbDealRows').append(tr);}
 $('sbDealTable').hidden=!rows.length;
}
async function loadCached(){
 if(!activeUser||fetching)return;const token=epoch;fetching=true;$('sbFetch').disabled=true;$('sbMonths').disabled=true;$('sbFetchStatus').textContent='공식 저장 실거래 조회 중…';
 try{const user=await verify();if(token!==epoch)return;if(user!==activeUser){lock('관리자 권한을 확인할 수 없습니다.');return;}
 const want=completeMonths(Number($('sbMonths').value)),cover=want.filter(m=>m>='202501'&&m<='202612'),missing=want.filter(m=>!cover.includes(m)),rows=[];let expected=null,latest='';
 if(!cover.length)throw Error('저장 자료 기간 없음');
 const first=cover.at(-1),last=cover[0],start=first.slice(0,4)+'-'+first.slice(4)+'-01',y=Number(last.slice(0,4)),m=Number(last.slice(4)),end=y+'-'+String(m).padStart(2,'0')+'-'+String(new Date(Date.UTC(y,m,0)).getUTCDate()).padStart(2,'0');
 for(let offset=0;;){const {data,error,count}=await client.from('commercial_sale_comps').select('contract_id,legal_dong,lot_text,lot_exact,contract_date,amount_manwon,area_m2,floor,property_use,building_type,cancel_date,cancelled,share_deal,source_label,fetched_at,area_basis,dealing_type',offset===0?{count:'exact'}:{}).eq('region_code','41480').eq('district','파주시').eq('legal_dong','와동동').gte('contract_date',start).lte('contract_date',end).order('contract_id').range(offset,offset+499);if(token!==epoch)return;
 if(error||!Array.isArray(data))throw Error('저장 자료 조회 실패');if(offset===0){if(!Number.isInteger(count)||count<0)throw Error('건수 확인 실패');expected=count;}
 for(const raw of data){if(clean(raw.fetched_at)>latest)latest=clean(raw.fetched_at);const row=normalizeCached(raw);if(row)rows.push(row);}
 offset+=data.length;if(offset===expected)break;if(!data.length||offset>expected)throw Error('자료 건수 변경');
 }
 dealData={want,missing,rows,checked:latest.slice(0,10)||dateLabel(),source:'국토교통부 공식 CSV 저장자료(2025–2026)',fallback:[]};$('sbFetchStatus').textContent=missing.length?'저장 자료 범위 밖 계약월이 있습니다. 새 실거래 조회로 확인하세요.':'';renderDeals();
 }catch(_){if(token===epoch){dealData=null;$('sbFetchStatus').textContent='저장된 공식자료 조회 실패. 새 실거래 조회를 이용해 주세요.';renderDeals();}}
 finally{if(token===epoch){fetching=false;$('sbFetch').disabled=false;$('sbMonths').disabled=false;}}
}
async function lookupDeals(){
 if(!activeUser||fetching)return;const token=epoch,previous=dealData;fetching=true;$('sbFetch').disabled=true;$('sbMonths').disabled=true;$('sbFetchStatus').textContent='공식 자료 조회 중…';
 try{const user=await verify();if(token!==epoch)return;if(user!==activeUser){lock('관리자 권한을 확인할 수 없습니다.');return;}
 const want=completeMonths(Number($('sbMonths').value)),{data,error}=await client.functions.invoke('lookup-real-deals',{body:{kind:'shop',area:'파주',months:want}});if(token!==epoch)return;
 if(error||!data||!data.months||typeof data.months!=='object')throw Error('조회 실패');
 const got=want.filter(m=>Array.isArray(data.months[m])),missing=want.filter(m=>!got.includes(m)||(data.failed||[]).includes(m));
 if(!got.length)throw Error('자료 없음');
 const rows=[];for(const m of got){if(missing.includes(m))continue;for(const raw of data.months[m]){const row=normalizeDeal(raw,m);if(row)rows.push(row);}}
 if(missing.length===want.length)throw Error('전체 조회 실패');
 const fallback=previous&&JSON.stringify(previous.want)===JSON.stringify(want)?missing.filter(m=>!previous.missing.includes(m)):[];for(const row of previous?.rows||[])if(fallback.includes(row.month))rows.push(row);
 const stillMissing=missing.filter(m=>!fallback.includes(m));dealData={want,missing:stillMissing,rows,checked:dateLabel(),source:'국토교통부 실거래 OpenAPI'+(fallback.length?' + 이전 공식자료':''),fallback};$('sbFetchStatus').textContent=missing.length?'일부 계약월 새 조회 실패. 이전 확인 자료가 있으면 보완했습니다.':'';renderDeals();
 }catch(_){if(token===epoch){dealData=previous;$('sbFetchStatus').textContent=previous?'새 실거래 조회 실패. 이전에 확인한 공식자료를 유지합니다.':'공식 자료 조회 실패. 기존 상가 조사·자료실 또는 실거래 공개시스템에서 확인해 주세요.';renderDeals();if(!previous)$('sbDealNote').textContent='공식 자료 조회 실패: 확인 가능한 실거래가 없습니다. 자료 없음으로 단정하지 않습니다.';}}
 finally{if(token===epoch){fetching=false;$('sbFetch').disabled=false;$('sbMonths').disabled=false;}}
}
function clearAssumptions(){for(const id of ['sbBuy','sbDeposit','sbRent','sbAreaManual','sbFloorManual'])$(id).value='';}
async function selectBuilding(){
 clearAssumptions();const b=target();if(!b||!activeUser)return;const token=epoch,seq=++buildingEpoch;units=[];selected=null;planResource=null;areaMetrics=[];areaState='loading';setOptions('sbRoom','호실 선택 안 함',[]);setOptions('sbListing','매물 선택 안 함',[]);
 $('sbMetaStatus').textContent='건물 자료를 확인하는 중입니다.';renderFacts();
 const matches=buildings.filter(x=>clean(x.name)===b.name||clean(x.local_id)===b.name);selected=matches.length===1?matches[0]:null;
 try{const user=await verify();if(token!==epoch||seq!==buildingEpoch)return;if(user!==activeUser){lock('관리자 권한을 확인할 수 없습니다.');return;}
 if(selected){const {data,error}=await client.rpc('get_commercial_briefing_reference',{p_building_id:selected.id});if(token!==epoch||seq!==buildingEpoch)return;
 if(error||!data||!Array.isArray(data.units))throw Error('건물 자료 조회 실패');if(data.building&&String(data.building.id)!==String(selected.id))throw Error('건물 자료 확인 실패');
 units=data.units.filter(x=>clean(x.room));selected={...selected,...data.building};
 }
 const allowed=listings.filter(l=>allowedListing(l,b));setOptions('sbListing','매물 선택 안 함',allowed.map(l=>[String(l.id),[clean(l.room)||'호실 미확인',clean(l.deal_type)||'거래유형 미확인',clean(l.status)||'상태 미확인','매물 '+String(l.id).slice(-8)].join(' · ')]));
 setOptions('sbRoom','호실 선택 안 함',units.map((u,i)=>[String(i+1),clean(u.room)+' · '+floorText(floor(u.floor))]));
 $('sbMetaStatus').textContent=(selected?'자료실 '+units.length+'개 호실':'자료실 건물 연결 미확인')+' · 등록 매물 '+allowed.length+'건 (건물명·연결 ID 기준)';
 // 기존 자료 ID는 서버에서 고유한 상가자료 연결을 확인한 경우만 제공한다.
 if(selected&&/^[0-9a-f-]{36}$/i.test(clean(selected.resource_id)))planResource=selected.resource_id;
 }catch(_){if(token===epoch&&seq===buildingEpoch){units=[];selected=null;$('sbMetaStatus').textContent='자료실을 불러오지 못했습니다. 건물/호실 조건을 미확인으로 표시합니다.';}}
 if(token===epoch&&seq===buildingEpoch){renderFacts();void loadAreaMetrics(b,token,seq);}
}
function onRoom(){clearAssumptions();const u=room(),l=listing();if(l&&!linkUnit(u,l))$('sbListing').value='';renderFacts();}
function onListing(){clearAssumptions();const l=listing();const match=l?units.map((u,i)=>[u,i]).filter(([u])=>linkUnit(u,l)):[];$('sbRoom').value=match.length===1?String(match[0][1]+1):'';renderFacts();}
async function init(){
 lock('관리자 권한을 확인하는 중입니다.');const token=epoch;
 if(OfficeConfig.id!=='hitop'){$('sbGate').textContent='하이탑 전용입니다. 케이탑에서는 열 수 없습니다.';return;}
 try{const user=await verify();if(token!==epoch)return;if(!user){lock('하이탑 승인 관리자 로그인이 필요합니다.');return;}activeUser=user;
 $('sbBuilding').replaceChildren(...CATALOG.map(b=>option(b.name,b.name+' · 와동동 '+b.lot)));$('sbBuilding').value=CATALOG[0].name;
 const {data,error}=await client.rpc('get_commercial_briefing_reference',{});if(token!==epoch)return;
 if(!error&&Array.isArray(data?.listings)&&Array.isArray(data?.buildings)){listings=data.listings;buildings=data.buildings;metadataReady=true;}
 $('sbMain').hidden=false;$('sbGate').hidden=true;await selectBuilding();
 if(token!==epoch)return;if(!metadataReady)$('sbMetaStatus').textContent='참고자료 조회 실패. 공식 실거래와 위치는 계속 확인할 수 있습니다.';void loadCached();
 }catch(_){if(token===epoch)lock('권한 또는 자료 조회 실패. 새로고침 후 다시 시도해 주세요.');}
}
$('sbBuilding').addEventListener('change',()=>void selectBuilding());$('sbRoom').addEventListener('change',onRoom);$('sbListing').addEventListener('change',onListing);
$('sbMonths').addEventListener('change',()=>{dealData=null;renderDeals();void loadCached();});$('sbUse').addEventListener('change',renderDeals);
$('sbFetch').onclick=()=>void lookupDeals();if($('sbAreaReload'))$('sbAreaReload').onclick=()=>{const b=target();if(b&&activeUser)void loadAreaMetrics(b,epoch,buildingEpoch,true);};for(const id of ['sbAreaManual','sbFloorManual'])$(id).addEventListener('input',renderFacts);for(const id of ['sbBuy','sbDeposit','sbRent'])$(id).addEventListener('input',renderYield);
$('sbPrint').onclick=async()=>{if(!activeUser)return;const token=epoch;try{if(await verify()===activeUser&&token===epoch)window.print();else if(token===epoch)lock('관리자 권한을 확인할 수 없습니다.');}catch(_){}};
client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(activeUser&&session?.user?.id!==activeUser))lock('관리자 세션이 종료되었습니다. 다시 로그인해 주세요.');});
void init();
})();
