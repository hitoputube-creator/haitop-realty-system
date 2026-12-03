(function(root){
 'use strict';
 const base=root.setupQuickBuildingSelect;
 if(typeof base!=='function')return;
 const style=document.createElement('style');
 style.textContent='.commercial-address-parts[hidden]{display:none!important}.commercial-address-field{grid-column:1 / -1!important}.commercial-address-parts{display:grid;grid-template-columns:minmax(0,2fr) minmax(100px,1fr);gap:12px;margin-top:10px}.commercial-address-parts>.field{grid-column:auto!important;margin:0!important;min-width:0}.commercial-address-parts input{width:100%;box-sizing:border-box}.commercial-old-building-picker{display:none!important}';
 style.textContent += ".commercial-address-field{display:grid!important;grid-template-columns:minmax(0,1.1fr) minmax(0,2.6fr) minmax(80px,.7fr);column-gap:12px;row-gap:6px;align-items:start}.commercial-address-field>label{grid-column:2;grid-row:1}.commercial-address-field>div:not(.commercial-address-parts){grid-column:2;grid-row:2;min-width:0}.commercial-address-field>span{grid-column:1 / -1;grid-row:3}.commercial-address-field .commercial-address-parts{display:contents!important}.commercial-address-field .commercial-address-parts>.field{grid-column:auto!important;grid-row:1 / span 2;min-width:0}.commercial-address-field .commercial-address-parts>.field:first-child{grid-column:1!important}.commercial-address-field .commercial-address-parts>.field:last-child{grid-column:3!important}.commercial-address-field input{min-width:0;width:100%;box-sizing:border-box}.commercial-address-field .commercial-address-parts[hidden]{display:none!important}@media(max-width:520px){.commercial-address-field{grid-template-columns:minmax(0,1fr) minmax(0,1.5fr) minmax(56px,.6fr);column-gap:6px}.commercial-address-field input{font-size:12px;padding-left:6px;padding-right:6px}.commercial-address-field button.btn-ghost{font-size:11px!important;padding:4px!important}.commercial-address-field>div:not(.commercial-address-parts):has(input[id$=roadAddress]){flex-wrap:wrap}.commercial-address-field input[id$=roadAddress]{flex-basis:100%!important}}";
 style.textContent += `
  html[data-office-theme] body.property-form-page #registerPage .form-grid-3>.field.caf-paired-address,html[data-office-theme] body.property-form-page #editModal #edit_basicInfoGrid>.field.caf-paired-address{grid-column:1/-1!important;min-width:0}
  html body.property-form-page .field.caf-paired-address:not(.commercial-address-field){display:grid!important;grid-template-columns:128px minmax(0,1fr)!important;padding:0!important;gap:0!important}
  html body.property-form-page .caf-paired-address:not(.commercial-address-field)>label{grid-column:1;grid-row:1}
  html body.property-form-page .caf-paired-address:not(.commercial-address-field)>span{grid-column:1/-1}
  html body.property-form-page .caf-paired-address>div.caf-address-line{display:grid!important;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) auto;align-items:center;gap:8px;min-width:0;margin:0!important;padding:5px 8px!important}
  html body.property-form-page .caf-paired-address>div.caf-address-line>input{width:100%!important;min-width:0;margin:0!important;box-sizing:border-box}
  html body.property-form-page .caf-paired-address>div.caf-address-line>button{height:28px!important;font-size:11px!important;line-height:1!important;padding:0 8px!important;white-space:nowrap}
  html body.property-form-page .caf-paired-address>span:empty,html body #registerPage #roadField.caf-inline-road-hidden,html body #editModal #edit_roadField.caf-inline-road-hidden{display:none!important}
  @media(max-width:640px){html body.property-form-page .caf-paired-address>div.caf-address-line{grid-template-columns:minmax(0,1fr) auto;gap:5px}}
 `;
 document.head.appendChild(style);
 root.setupQuickBuildingSelect=function(selectId,publicId,mapId,complexId,cat1Id,cat2Id){
  const original=base.apply(this,arguments);
  const byId=id=>document.getElementById(id),map=byId(mapId),name=byId(complexId),sel=byId(selectId);
  const prefix=mapId.startsWith('edit_')?'edit_':'';
  const room=byId(prefix+'privateDetailAddress');
  if(!map||!name||!room||!sel)return original;
  const addressField=map.closest('.field'),nameField=name.closest('.field'),roomField=room.closest('.field'),pickerField=sel.closest('.field');
  const nameAnchor=document.createComment('building-name-position'),roomAnchor=document.createComment('room-position');
  nameField.before(nameAnchor);roomField.before(roomAnchor);
  const parts=document.createElement('div');parts.className='commercial-address-parts';parts.hidden=true;addressField.appendChild(parts);
  const list=document.createElement('datalist');list.id=mapId+'BuildingOptions';addressField.appendChild(list);
  const defaults={mapPlaceholder:map.placeholder,list:map.getAttribute('list'),mapLabel:addressField.querySelector('label').innerHTML,nameLabel:nameField.querySelector('label').innerHTML,roomLabel:roomField.querySelector('label').innerHTML,roomPlaceholder:room.placeholder};
  let enabled=false;
  // ── 구주소(지번) ⇄ 새주소(도로명): 자료실 건물 개요와 같은 방식(한쪽만 적으면 다른 쪽이 채워진다) ──
  const road=byId(prefix+'roadAddress'),roadField=road?road.closest('.field'):null;
  const addressLine=map.parentElement,lookupBtn=byId(prefix?'editLookupBuildingBtn':'lookupBuildingBtn');
  const addressLabel=addressField.querySelector('label');
  function addressItem(input,labelText,noteText){
   const item=document.createElement('div'),label=document.createElement('label'),note=document.createElement('span'),control=document.createElement('div');
   item.className='caf-address-item';control.className='caf-address-control';note.className='caf-address-note';
   label.htmlFor=input.id;note.textContent=noteText;label.append(labelText,note);item.append(label,control);
   return {item,control};
  }
  const roadGroup=road&&addressItem(road,'새주소','(도로명)');
  const mapGroup=addressItem(map,'구주소','(지번)');
  let convBtn=null,convStatus=null,lastEdited='jibun',editedRoadValue=null;
  function loadKakaoServices(){
   if(root.kakao&&root.kakao.maps&&root.kakao.maps.services)return Promise.resolve();
   if(root.HitopRoadAddress)return root.HitopRoadAddress.loadServices();
   return new Promise((resolve,reject)=>{
    const key=String(root.HITOP_KAKAO_JS_KEY||'').trim();
    if(!key){reject(new Error('카카오맵 키가 설정되지 않았습니다.'));return;}
    const start=()=>root.kakao.maps.load(resolve);
    if(root.kakao&&root.kakao.maps){start();return;}
    const s=document.createElement('script');s.src='https://dapi.kakao.com/v2/maps/sdk.js?appkey='+encodeURIComponent(key)+'&libraries=services&autoload=false';
    s.onload=start;s.onerror=()=>reject(new Error('카카오맵을 불러오지 못했습니다.'));document.head.appendChild(s);
   });
  }
  function geocodeAddr(q){return loadKakaoServices().then(()=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('주소 조회가 지연됐어요. 다시 눌러 주세요.')),10000);
   new root.kakao.maps.services.Geocoder().addressSearch(q,(result,status)=>{
    clearTimeout(timer);
    if(status===root.kakao.maps.services.Status.OK)resolve(result||[]);
    else if(status===root.kakao.maps.services.Status.ZERO_RESULT)resolve([]);
    else reject(new Error('주소 검색 중 오류가 났어요. 잠시 후 다시 눌러 주세요.'));
   });
  }));}
  const fullAddr=v=>String(v||'').trim().replace(/^경기\s/,'경기도 ');
  function cleanQuery(text,plain){
   let q=String(text||'').split(/[,，]/)[0].replace(/\([^)]*\)/g,' ').replace(/\s*외\s*\d+\s*필지.*$/,'').replace(/(\d)\.\d.*$/,'$1').replace(/\s+\d+\s*호.*$/,'').replace(/\s+/g,' ').trim();
   if(!plain&&q&&!/[가-힣]+(시|군|구)(\s|$)/.test(q))q='파주시 '+q;
   return q;
  }
  async function convert(from){
   if(!road||!convStatus)return;
   const query=cleanQuery(from==='road'?road.value:map.value);
   if(!query){convStatus.textContent='구주소나 새주소 중 한쪽을 먼저 입력해 주세요.';return;}
   convBtn.disabled=true;convStatus.textContent='';
   try{
    const list=await geocodeAddr(query);
    if(!list.length){convStatus.textContent=(from==='road'?'새주소':'구주소')+'로 검색되는 주소가 없어요. 시·동까지 정확히 적어 주세요.';return;}
    let hit=list[0];
    if(list.length>1&&!/[가-힣]+(시|군|구)(\s|$)/.test(query))hit=list.find(r=>/파주/.test(r.address_name))||list[0];
    const target=from==='road'?(hit.address&&hit.address.address_name):(hit.road_address&&hit.road_address.address_name);
    if(!target){convStatus.textContent=from==='road'?'이 새주소에 해당하는 구주소를 찾지 못했어요.':'이 번지에는 아직 새주소(도로명)가 없어요.';return;}
    if(from==='road'){
     const unit=String(map.value||'').match(/(?:[,，]\s*|\s+)((?:\d+\s*동\s*)?\d+\s*호(?:\s.*)?)$/);
     map.value=fullAddr(target)+(unit?', '+unit[1]:'');editedRoadValue=null;
    }else{road.value=fullAddr(target);editedRoadValue=null;}
    convStatus.textContent=list.length>1?'검색 결과 '+list.length+'건 중 첫 번째 주소예요. 맞는지 확인해 주세요.':'';
   }catch(e){convStatus.textContent=e.message||'주소 변환에 실패했어요.';}
   finally{convBtn.disabled=false;}
  }
  // ── 지번만 적어도 전체주소로 자동 완성: "양평군 교평리 60" → "경기도 양평군 강상면 교평리 60" ──
  const isFullAddress=v=>/^(경기|서울|인천|부산|대구|대전|광주|울산|세종|강원|충북|충남|충청|전북|전남|전라|경북|경남|경상|제주)/.test(String(v||'').trim());
  async function completeJibun(value){
   const raw=String(value||'').trim();
   if(!raw||isFullAddress(raw)||raw.indexOf(' · ')>=0||!hasParcel(raw))return null;
   const plain=cleanQuery(raw,true);
   const tries=/[가-힣]+(시|군|구)(\s|$)/.test(plain)?[plain]:['파주시 '+plain,plain];
   let found=[];
   for(const q of tries){
    const list=await geocodeAddr(q);
    found=list.filter(hit=>hit.address&&hit.address.address_name);
    if(found.length)break;
   }
   if(!found.length)return null;
   if(new Set(found.map(hit=>hit.address.address_name)).size>1){
    if(convStatus)convStatus.textContent='같은 번지가 여러 곳에 있어요. 앞에 시·군 이름을 같이 적어 주세요. 예) 양평군 교평리 60';
    return null;
   }
   const hit=found[0],unit=unitTail(raw);
   const address=fullAddr(hit.address.address_name)+(unit?', '+unit:'');
   const roadName=hit.road_address&&hit.road_address.address_name?fullAddr(hit.road_address.address_name):'';
   return {address,road:roadName};
  }
  async function autoCompleteJibun(){
   if(!convBtn||!convBtn.isConnected)return;
   const typed=map.value;
   if(isFullAddress(typed)||typed.indexOf(' · ')>=0||!hasParcel(typed))return;
   try{
    const done=await completeJibun(typed);
    if(!done||map.value!==typed)return;
    map.value=done.address;
    if(done.road)road.value=done.road;
    editedRoadValue=null;lastEdited='jibun';
    if(convStatus)convStatus.textContent='';
   }catch(e){/* 못 찾으면 적은 그대로 둔다 */}
  }
  const unitTail = value => (String(value || '').match(/(?:[,，]\s*|\s+)((?:\d+\s*동\s*)?\d+\s*호(?:\s.*)?)$/) || [])[1] || '';
  const hasParcel = value => /[가-힣]+(?:읍|면|동|리|가)\s*(?:산\s*)?\d/.test(cleanQuery(value));
  if(lookupBtn){
   lookupBtn.title='주소 확인 후 건축물대장을 조회합니다';
   lookupBtn.prepareBuildingAddress=async function(){
    const mapValue=map.value.trim();
    if(!addressField.classList.contains('caf-paired-address'))return {address:mapValue,roadHandled:false};
    if(convStatus)convStatus.textContent='';
    const roadValue=road.value.trim();
    const useRoad=!!roadValue&&(!mapValue||(lastEdited==='road'&&editedRoadValue===roadValue));
    if(!useRoad&&mapValue&&hasParcel(mapValue)){
     let done=null;
     try{done=await completeJibun(mapValue);}catch(e){done=null;}
     if(done){map.value=done.address;if(done.road)road.value=done.road;editedRoadValue=null;return {address:done.address,roadHandled:!!done.road};}
     return {address:mapValue,roadHandled:false};
    }
    const source=useRoad?roadValue:mapValue;
    if(!source)throw new Error('구주소나 새주소를 먼저 입력해 주세요.');
    const list=await geocodeAddr(cleanQuery(source));
    const candidates=list.filter(hit=>hit.address?.address_name);
    if(!candidates.length)throw new Error('지번을 찾지 못했어요. 시·구까지 포함한 주소를 확인해 주세요.');
    if(new Set(candidates.map(hit=>hit.address.address_name)).size>1)throw new Error('일치하는 지번이 여러 개예요. 주소를 더 정확히 입력해 주세요.');
    const hit=candidates[0], unit=unitTail(source)||unitTail(mapValue);
    const address=fullAddr(hit.address.address_name)+(unit?', '+unit:'');
    map.value=address;
    if(hit.road_address?.address_name)road.value=fullAddr(hit.road_address.address_name);
    editedRoadValue=null;
    return {address,roadHandled:!!hit.road_address?.address_name};
   };
  }
  function mountRoad(on){
   if(!road)return;
   if(on){
    if(!convBtn){
     convBtn=document.createElement('button');convBtn.type='button';convBtn.textContent='⇄ 변환';
     convBtn.title='구주소 ⇄ 새주소 변환 (한쪽만 적고 누르세요)';convBtn.className='btn btn-ghost';
     convBtn.style.cssText='flex:0 0 auto;padding:0 10px;font-size:.95rem;font-weight:700;white-space:nowrap;';
     convStatus=document.createElement('span');convStatus.className='caf-conv-status';
     convStatus.style.cssText='grid-column:1 / -1;grid-row:4;font-size:.74rem;color:#b45309;';
     convBtn.addEventListener('click',()=>{
      const hasMap=!!String(map.value||'').trim(),hasRoad=!!String(road.value||'').trim();
      convert(hasMap&&hasRoad?(lastEdited==='road'?'road':'jibun'):(hasRoad?'road':'jibun'));
     });
     map.addEventListener('input',()=>{lastEdited='jibun';editedRoadValue=null;});
     map.addEventListener('change',autoCompleteJibun);
     road.addEventListener('input',()=>{lastEdited='road';editedRoadValue=road.value.trim();});
    }
    road.readOnly=false;road.placeholder='새주소 (도로명) 예) 경기도 파주시 ○○로 123';
    road.style.cssText='flex:1;min-width:0;background:#fff!important;color:inherit!important;border-color:inherit;';
    map.style.minWidth='0';
    addressLine.classList.add('caf-address-line');
    if(lookupBtn)lookupBtn.title='주소 확인 후 건축물대장을 조회합니다';
    if(roadGroup&&lookupBtn){
     addressLabel.hidden=true;
     addressField.classList.add('caf-two-rows');
     roadGroup.control.append(road,convBtn);
     mapGroup.control.append(map,lookupBtn);
     addressLine.append(roadGroup.item,mapGroup.item);
    }else if(lookupBtn)addressLine.append(map,convBtn,road,lookupBtn);else map.after(convBtn,road);
    map.setAttribute('aria-label','구주소 (지번)');
    road.setAttribute('aria-label','새주소 (도로명)');
    if(!convStatus.parentNode)addressField.appendChild(convStatus);
   }else if(convBtn){
    convBtn.remove();convStatus.remove();
    addressLine.classList.remove('caf-address-line');
    addressField.classList.remove('caf-two-rows');
    addressLabel.hidden=false;
    if(lookupBtn)addressLine.append(map,lookupBtn);
    roadGroup?.item.remove();mapGroup.item.remove();
    map.removeAttribute('aria-label');
    road.readOnly=true;road.style.cssText='';
    if(roadField)roadField.appendChild(road);
   }
  }
  let sources=typeof UNJEONG_QUICK_BUILDINGS!=='undefined'?UNJEONG_QUICK_BUILDINGS.map(b=>({...b,addr:'파주시 '+b.addr})):[];
  const normalize=value=>String(value||'').replace(/경기도|파주시|\s/g,'').toLowerCase();
  const isOfficetel=()=>byId(cat2Id)?.value==='오피스텔';
  function choices(){return sources.filter(b=>!isOfficetel()||b.category==='오피스텔').slice().sort((a,b)=>a.name.localeCompare(b.name,'ko',{numeric:true}));}
  function options(){list.replaceChildren();choices().forEach(b=>{const option=document.createElement('option');option.value=b.addr+' · '+b.name;option.label=b.name;list.appendChild(option);});}
  const keyOf=value=>normalize(value).replace(/\([^)]*\)/g,'').replace(/타워|빌딩|프라자|플라자|상가|오피스텔|단지/g,'');
  function match(value,loose){const rows=choices();const exact=rows.find(b=>value===b.addr+' · '+b.name);if(exact)return exact;const matches=rows.filter(b=>normalize(value)===normalize(b.addr)||normalize(value)===normalize(b.name));if(matches.length===1)return matches[0];
   const key=keyOf(value);if(!key||key.length<2)return null;
   const byKey=rows.filter(b=>keyOf(b.name)===key);if(byKey.length===1)return byKey[0];
   if(loose){const part=rows.filter(b=>{const kb=keyOf(b.name);return kb.length>=2&&(kb.includes(key)||key.includes(kb));});if(part.length===1)return part[0];}
   return null;}
  function resolve(loose){
   if(!enabled)return;
   const building=match(map.value,loose===true);
   if(building){applyBuilding(building,true);return true;}
   return false;
  }
  function applyBuilding(building,fire){map.value=building.addr;name.value=building.name;const pub=byId(publicId);if(pub){const dong=building.addr.match(/([가-힣]+(?:동|읍|면|리))/);pub.value=dong?'파주시 '+dong[1]:pub.value;}if(fire)name.dispatchEvent(new Event('change',{bubbles:true}));}
  function resolveByName(loose){if(!enabled)return false;const building=match(name.value,loose===true);if(building){applyBuilding(building,false);return true;}return false;}
  function render(){
   if(typeof original==='function')original();
   enabled=byId(cat1Id)?.value==='상가사무실'||isOfficetel();
   pickerField.classList.toggle('commercial-old-building-picker',enabled);
   const paired=!!road&&byId(cat2Id)?.value!=='아파트'&&byId(cat1Id)?.value!=='토지';
   addressField.classList.toggle('caf-paired-address',paired);
   if(roadField)roadField.classList.toggle('caf-inline-road-hidden',paired);
   addressField.classList.toggle('commercial-address-field',enabled);
   parts.hidden=!enabled;
   if(enabled){
    parts.appendChild(nameField);parts.appendChild(roomField);
    nameField.style.display='';roomField.style.display='';
    addressLabel.innerHTML=defaults.mapLabel;
    mountRoad(true);
    nameField.querySelector('label').textContent='건물명';
    roomField.querySelector('label').textContent='호수';
    map.placeholder='주소 또는 건물명을 입력하거나 목록에서 선택';
    room.placeholder='예) 101호';
    map.setAttribute('list',list.id);options();name.setAttribute('list',nameList.id);nameOptions();
   }else{
    nameAnchor.after(nameField);roomAnchor.after(roomField);
    mountRoad(paired);
    if(paired)addressLabel.innerHTML=defaults.mapLabel;
    else addressField.querySelector('label').innerHTML=defaults.mapLabel;
    nameField.querySelector('label').innerHTML=defaults.nameLabel;
    roomField.querySelector('label').innerHTML=defaults.roomLabel;
    map.placeholder=defaults.mapPlaceholder;room.placeholder=defaults.roomPlaceholder;
    if(defaults.list)map.setAttribute('list',defaults.list);else map.removeAttribute('list');
    name.removeAttribute('list');
   }
  }
  const nameList=document.createElement('datalist');nameList.id=mapId+'NameOptions';addressField.appendChild(nameList);
  function nameOptions(){nameList.replaceChildren();choices().forEach(b=>{const option=document.createElement('option');option.value=b.name;option.label=b.addr;nameList.appendChild(option);});}
  name.addEventListener('input',()=>resolveByName(false));
  name.addEventListener('change',()=>{if(resolveByName(true))room.focus();});
  name.addEventListener('focus',()=>{if(enabled)nameOptions();});
  map.addEventListener('input',()=>resolve(false));
  map.addEventListener('change',()=>{if(resolve(true))room.focus();});
  map.addEventListener('focus',()=>{if(enabled)options();});
  [cat1Id,cat2Id].forEach(id=>byId(id)?.addEventListener('change',render));
  render();
  if(typeof getDriveResources==='function')getDriveResources().then(rows=>{
   rows.filter(r=>/상가|오피스텔|힐스테이트더운정/.test(r.category||'')).forEach(r=>{
    const line=String(r.memo||'').split(/\r?\n/).find(line=>/^(?:주소|지번주소|소재지)\s*[:：]/.test(line.trim()));
    const addr=line?line.replace(/^[^:：]+[:：]\s*/,'').trim():'';
    if(addr&&r.name&&!sources.some(b=>normalize(b.name)===normalize(r.name)))sources.push({name:r.name,addr,category:/오피스텔|힐스테이트/.test(r.category)?'오피스텔':'상가'});
   });if(enabled){options();nameOptions();}
  }).catch(()=>{});
  return render;
 };
})(window);

/* 상가·사무실 매물 등록·수정창: 자료실 호실 수정창과 같은 항목(추천매물·수익성매물·수익률) 추가.
 * 추천매물·수익성매물은 기존 홍보스티커(추천매물·수익형)와 같은 값이라 서로 연동된다. */
(function () {
  'use strict';
  function setup(prefix) {
    var stickerName = prefix ? 'edit_stickers' : 'stickers';
    var cat1 = document.getElementById(prefix ? 'edit_category1' : 'category1Select');
    var sale = document.getElementById(prefix + 'salePrice');
    if (!cat1 || !sale || document.getElementById(prefix + 'profitRate')) return;
    var grid = sale.closest('.field') && sale.closest('.field').parentElement;
    if (!grid) return;
    // 추천매물·수익성매물은 가격정보 제목줄 오른쪽 버튼으로, 수익률은 가격 표의 빈 칸(월세 옆)에 둔다.
    var box = document.createElement('div');
    box.className = 'commercial-flags';
    box.style.cssText = 'display:inline-flex;gap:6px;align-items:center;margin-left:auto;';
    box.innerHTML =
      '<label class="cf-btn"><input type="checkbox" class="cf-rec"><span>⭐ 추천매물</span></label>' +
      '<label class="cf-btn"><input type="checkbox" class="cf-profit"><span>💰 수익성매물</span></label>';
    var profitField = document.createElement('div');
    profitField.className = 'field profit-rate-field';
    profitField.innerHTML = '<label>수익률 (%)</label><input id="' + prefix + 'profitRate" type="text" placeholder="예: 5.2">';
    grid.appendChild(profitField);
    var titleHost = null, secCard = grid.closest('section.card');
    if (secCard) titleHost = secCard.querySelector('.card-title');
    else { var prev = grid.previousElementSibling; while (prev && !titleHost) { if (prev.classList && prev.classList.contains('modal-section-title')) titleHost = prev; prev = prev.previousElementSibling; } }
    (titleHost || grid).appendChild(box);
    var rec = box.querySelector('.cf-rec'), profit = box.querySelector('.cf-profit');
    function chip(v) { return document.querySelector('input[name="' + stickerName + '"][value="' + v + '"]'); }
    function toChip(el, v) { var c = chip(v); if (c && c.checked !== el.checked) { c.checked = el.checked; c.dispatchEvent(new Event('change', { bubbles: true })); } }
    rec.addEventListener('change', function () { toChip(rec, '추천매물'); });
    profit.addEventListener('change', function () { toChip(profit, '수익형'); });
    function mirror() {
      var a = chip('추천매물'), b = chip('수익형');
      if (a && rec.checked !== a.checked) rec.checked = a.checked;
      if (b && profit.checked !== b.checked) profit.checked = b.checked;
      box.hidden = cat1.value !== '상가사무실';
    }
    cat1.addEventListener('change', mirror);
    setInterval(mirror, 400);
    mirror();
  }
  function init() { setup(''); setup('edit_'); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
