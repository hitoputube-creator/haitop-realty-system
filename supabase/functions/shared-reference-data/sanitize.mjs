export const tables = ['drive_resource_categories','drive_resources','buildings','building_floors','building_files','land_parcels','land_block_sources','building_sales_contacts','building_records'];
const memoKeys = new Set(['주소','지번주소','행정구역','주차대수','사용승인일','구조','토지면적','건축면적','연면적','동수','세대수','주택종류','분양구분','규모','자료기준일','자료출처','블럭','대상 블럭','필지·번지','건물 유무','면적(㎡/평)','공급금액','택지구분','분양면적(공급면적)','1층전체 전용면적','2~8층전체 전용면적']);
const unitKeys = ['층','호수','분양_m2','분양_평','전용_m2','전용_평','전용률','주용도','층고','아파트명','동','호','평형','타입','분양상태','거래구분','평당가','분양금액','분양_VAT','보증금','월차임','현_매매가격','현_보증금','현_월세','수익률'];
// 소유주·연락처 계열만 빼고 상가 호실 정보를 모두 공유한다 (2026-12-25 소장님 결정).
const plainKeys = ['공실여부','현업종','현_업종','현_임대현황','현_평당가','현_매매_VAT','권리금','관리비','용도지역','옵션내역','주차대수','사용승인일','층정보','구분','가격표출처','가격표반영일','묶음ID','묶음모드','updated_at'];
const noteKeys = ['비고','가격표비고','내부메모'];
const PHONE = /@|01[016789][ .-]?\d{3,4}[ .-]?\d{4}|\b0(?:2|[3-6]\d)[ .)-]\s?\d{3,4}[ .-]\d{4}/;
const PERSON = /소유주\s*[:：]|연락처|건물주|주인|임대인\s*[:：]|임대인\s[가-힣]{3}(?![가-힣])|(?:아들|딸|남편|부인|아내|배우자|모친|부친|어머니|아버지)\s*\)|[가-힣]{2,4}\s?님/;
const NAME_ONLY = /^[김이박최정강조윤장임한오서신권황안송전홍유고문양손배백허남심노하곽성차주우구민류나진지엄채원소][가-힣]{2}$/;
const NOT_NAME = /^(?:권리금|임차중|임대중|임차가|임대가|공실중|조정중|정상가|전대차|신축중|한시적|전세권|소매점|하자무|유흥업|주차장|이전중|이사중)$/;
function safeNote(value, owners) { if (typeof value === 'number') return value; const v=String(value ?? '').trim(); if (!v || PHONE.test(v) || PERSON.test(v) || (NAME_ONLY.test(v) && !NOT_NAME.test(v)) || owners.some(n=>v.includes(n))) return null; return v; }
function shareUnit(u, owners) {
 const out = pick(u, unitKeys);
 for (const k of plainKeys) if (Object.hasOwn(u,k) && scalar(u[k]) && !PHONE.test(k==='updated_at'||k==='가격표반영일'?'':String(u[k] ?? ''))) out[k]=u[k];
 for (const k of noteKeys) { const v=safeNote(u[k],owners); if (v!==null) out[k]=v; }
 const memos=(Array.isArray(u.추가메모)?u.추가메모:u.추가메모?[{text:String(u.추가메모),created_at:u.updated_at||null}]:[]).map(m=>{const text=safeNote(m&&m.text,owners);return text===null?null:{id:m.id,text,created_at:m.created_at||null};}).filter(Boolean);
 if (memos.length) out.추가메모=memos;
 if (Array.isArray(u.가격변경이력)) out.가격변경이력=u.가격변경이력.slice(-30).map(h=>({date:h.date,source:safeNote(h.source,owners)||'',before:shareChange(h.before,owners),after:shareChange(h.after,owners)}));
 if (u.묶음특가 && typeof u.묶음특가==='object') out.묶음특가=pick(u.묶음특가,['월세','정가','특약','보증금','할인가']);
 if (u.plan_positions) out.plan_positions=position(u.plan_positions);
 return out;
}
function shareChange(row, owners) { const out=pick(row,[...unitKeys,'공실여부','현업종','권리금','관리비']); for (const k of noteKeys) { const v=safeNote((row||{})[k],owners); if (v!==null) out[k]=v; } return out; }
function ownerNames(units) { return [...new Set(units.flatMap(u=>[u.소유주,...(Array.isArray(u.추가연락처)?u.추가연락처.map(c=>c&&(c.name||c.이름)):[])]).flatMap(v=>String(v||'').match(/[가-힣]{3,4}/g)||[]))]; }
const parcelKeys = ['address','area','landType','building','households','supplyPrice','auctionPrice','salePrice','buildingDeposit','buildingRent','buildingName','buildingPurpose','buildingFloors','buildingStructure','buildingApproval','buildingFootprint','buildingTotalArea','mapPositionUnavailable'];
function scalar(value) { return typeof value === 'number' || typeof value === 'boolean' || value === null || (typeof value === 'string' && !/@|(?:01[016789][ -]?\d{3,4}[ -]?\d{4})|소유주\s*[:：]|연락처\s*[:：]/.test(value)); }
function pick(row, keys) { return Object.fromEntries(keys.filter(k => Object.hasOwn(row || {},k) && scalar(row[k])).map(k => [k,row[k]])); }
function position(value, depth=0) { if(depth>6)return null; if(typeof value==='number')return Number.isFinite(value)?value:null; if(Array.isArray(value))return value.map(v=>position(v,depth+1)); if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>/^[\w.-]+$/.test(k)&&!['__proto__','constructor','prototype'].includes(k)).map(([k,v])=>[k,position(v,depth+1)]));return null; }
export function safeMemo(raw) { return String(raw||'').split('---추가메모---')[0].split('\n').flatMap(line=>{const i=line.indexOf(':');const key=line.slice(0,i).trim(), value=line.slice(i+1).trim();return i>=0&&memoKeys.has(key)&&scalar(value)?[key+': '+value]:[];}).join('\n'); }
function safeSvg(raw) { const value=String(raw||''); if(!value.startsWith('<svg') && !value.startsWith('<?xml'))return ''; if(/<\s*(?:script|foreignObject|iframe)|\bon\w+\s*=|javascript:|01[016789][ -]?\d{3,4}[ -]?\d{4}|소유주|연락처/i.test(value))return ''; return value.replace(/(?:xlink:)?href\s*=\s*(["'])(?!#|data:image\/)[\s\S]*?\1/gi,''); }

const RECORD_PREFIX = '[기록] ';
export function safeRecordRow(row) {
 const name = String(row.file_name || '');
 if (!name.startsWith(RECORD_PREFIX)) return null;
 let d; try { d = JSON.parse(name.slice(RECORD_PREFIX.length)); } catch (_) { return null; }
 if (!d || typeof d !== 'object') return null;
 const s = (v, n) => String(v ?? '').slice(0, n);
 const out = { date: s(d.date, 20), kind: s(d.kind, 20), floor: s(d.floor, 20), fu: s(d.fu, 10), rooms: s(d.rooms, 200), text: s(d.text, 4000), fee: s(d.fee, 50), price: s(d.price, 100), orig: s(d.orig, 100), deposit: s(d.deposit, 100), rent: s(d.rent, 100), due: s(d.due, 20), ended: !!d.ended, endedAt: s(d.endedAt, 30), files: (Array.isArray(d.files) ? d.files : []).slice(0, 20).map(f => { const u = String((f && f.url) || ''); const o = { name: s(f && f.name, 200) }; const m = u.match(/\/storage\/v1\/object\/authenticated\/building-materials\/(.+)$/); if (m) o.path = decodeURIComponent(m[1]).slice(0, 500); else if (/^https:\/\/res\.cloudinary\.com\//.test(u)) o.url = u.slice(0, 1000); return o; }) };
 return { id: row.id, building_id: row.building_id, file_name: RECORD_PREFIX + JSON.stringify(out), created_at: row.created_at };
}
export function sanitize(table, row) {
 let out;
 switch(table) {
 case 'drive_resource_categories': out=pick(row,['id','name','room','sort_order','created_at']);break;
 case 'drive_resources': out={...pick(row,['id','category','name','created_at']),url:'',memo:safeMemo(row.memo)};break;
 case 'buildings': { const units=Array.isArray(row.units)?row.units:[]; const owners=ownerNames(units); out={...pick(row,['id','local_id','name','created_at','updated_at']),units:units.map(u=>shareUnit(u||{},owners))};break; }
 case 'building_floors':out=pick(row,['id','building_id','floor_number','file_name','cloudinary_url','created_at','sort_order','supply_area_m2','exclusive_area_m2','source_pdf_url']);break;
 case 'building_files': if(String(row.file_name||'').startsWith(RECORD_PREFIX)||/소유주|연락처|계약서|등기|신분증|명함/.test(row.file_name||'')||!scalar(row.file_name||''))return null;out=pick(row,['id','building_id','file_name','cloudinary_url','drive_link','created_at']);break;
 case 'land_parcels':out={...pick(row,['id','block_id','subblock','parcel','x','y','created_at','updated_at']),data:pick(row.data,parcelKeys)};break;
 case 'land_block_sources':out={...pick(row,['block_id','updated_at']),diagram_svg:safeSvg(row.diagram_svg),source_data:{...pick(row.source_data,['width','height','sourceTitle','sourceDate','diagramRevision']),subblocks:(row.source_data?.subblocks||[]).map(g=>pick(g,['number','x','y'])),parcels:(row.source_data?.parcels||[]).map(p=>({...pick(p,['subblock','parcel','serial','sourceCell','sourcePage','x','y']),data:pick(p.data,parcelKeys),source:pick(p.source,['coverage','floorRatio','floors','households','supplyPriceWon','unitPriceWon','unsold','originalIdentifier','date','status'])}))}};break;
 case 'building_sales_contacts': { const t=v=>String(v||'').trim(); const name=t(row.sales_agent_name).slice(0,100), phone=t(row.sales_agent_phone).slice(0,50); if(!name&&!phone)return null; out={local_id:t(row.local_id).slice(0,200),name:t(row.name).slice(0,200),sales_agent_name:name,sales_agent_phone:phone}; break; }
 case 'building_records': { const rec = safeRecordRow(row); if (!rec) return null; out = rec; break; }
 default:throw new Error('Unsupported table');
 }
 return {...out,_shared_reference:true};
}
