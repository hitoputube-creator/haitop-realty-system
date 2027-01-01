/* Haetop private regional transaction map — public geography only, no source data persisted.
   Geography: Ministry of the Interior and Safety (주소기반산업지원서비스), 2026.07 EMD/RI public online layers, Esri Korea.
   Query is always the public Paju-only geometry; user transaction counts never enter the request. */
(() => {
  'use strict';
  const SVG='http://www.w3.org/2000/svg';
  const base='https://portal.esrikr.com/arcgis/rest/services/Hosted/';
  const source='https://business.juso.go.kr/jst/jstAddressCuration';
  const metadata=[
    ['EMD','https://www.arcgis.com/home/item.html?id=2b96b3df77c9453d9817a0d0d4025d06'],
    ['RI','https://www.arcgis.com/home/item.html?id=37bf7934ebd64f769393e2b999b333df']
  ];
  let boundaryPromise=null, generation=0, current=null, mode='scope';
  const fmt=n=>Number(n).toLocaleString('ko-KR');
  const clean=s=>String(s??'').trim().replace(/^경기도\s+파주시\s+/,'').replace(/^파주시\s+/,'').replace(/\s+/g,' ');
  function el(tag,cls,txt){
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(txt!=null)e.textContent=txt;
    return e;
  }
  function svgEl(tag,attrs={}){
    const e=document.createElementNS(SVG,tag);
    for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
    return e;
  }
  function anchor(txt,href,cls=''){
    const e=el('a',cls,txt);
    e.href=href;e.target='_blank';e.rel='noopener noreferrer';
    return e;
  }
  function mapLink(dong){
    return anchor('지도에서 지역 보기','https://map.kakao.com/?q='+encodeURIComponent('경기도 파주시 '+dong),'rtd-map-link');
  }
  const CSS='\
.rtd-map-ui{--rm-navy:#24395b;--rm-soft:#edf3fc;color:#24324a;}\
.rtd-map-meta{display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center;margin:0 0 9px;font-size:12px;color:#516179;}\
.rtd-map-meta strong{color:var(--rm-navy);font-size:13px}\
.rtd-map-ui button{font:inherit;cursor:pointer;color:var(--rm-navy);background:#fff;border:1px solid #cad6e5;border-radius:6px;padding:5px 9px;min-height:29px;}\
.rtd-map-ui button:hover,.rtd-map-ui button:focus-visible{outline:2px solid #6d9ce2;outline-offset:1px;}\
.rtd-map-layout{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(235px,.65fr);gap:12px;align-items:start;}\
.rtd-map-box{border:1px solid #d9e3ef;border-radius:10px;background:#f8fafc;padding:6px;position:relative;overflow:hidden;}\
.rtd-map-svg{display:block;width:100%;height:auto;max-height:590px;aspect-ratio:760/585;}\
.rtd-map-shape{stroke:#b9c8db;stroke-width:1;vector-effect:non-scaling-stroke;cursor:default;}\
.rtd-map-shape.rtd-map-active{cursor:pointer;stroke:#879ab6;}\
.rtd-map-shape.rtd-map-active:hover,.rtd-map-shape.rtd-map-active:focus{stroke:#102d55;stroke-width:2.5;outline:none;}\
.rtd-map-label{font-family:system-ui,sans-serif;font-size:11px;fill:#172f54;stroke:#fff;stroke-width:3.5;paint-order:stroke;pointer-events:none;font-weight:750;}\
.rtd-map-legend{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 2px 2px;color:#53657f;font-size:11px;}\
.rtd-map-grad{width:94px;height:9px;background:linear-gradient(90deg,#dbeafe,#15539b);border-radius:99px;}\
.rtd-map-side{display:grid;gap:8px;min-width:0;}\
.rtd-map-detail,.rtd-map-rank{border:1px solid #d9e3ef;background:#fff;border-radius:8px;padding:10px;}\
.rtd-map-detail b{display:block;font-size:14px;color:#203a60;margin-bottom:3px}\
.rtd-map-detail strong{font-size:21px;color:#164473;display:block;margin-bottom:5px;}\
.rtd-map-rank>p{margin:0 0 6px;font-size:12px;color:#516179;font-weight:bold}\
.rtd-map-scroll{max-height:390px;overflow:auto;display:grid;gap:4px;}\
.rtd-map-scroll button{display:flex;justify-content:space-between;gap:6px;text-align:left;white-space:normal;min-height:30px;padding:5px 8px;border-color:#edf1f5;}\
.rtd-map-scroll button span:last-child{font-weight:750;flex-shrink:0;}\
.rtd-map-link,.rtd-map-foot a{color:#1d568b;text-decoration:underline;font-size:11px;}\
.rtd-map-message{padding:13px;border:1px solid #e3e8ef;border-radius:8px;background:#f8fafc;font-size:13px;color:#53657f;}\
.rtd-map-foot{font-size:11px;line-height:1.6;color:#63758a;margin:9px 0 0;}\
.rtd-map-unmatched{margin:8px 0 0;background:#fff7e6;color:#6e501c;border:1px solid #efdcae;padding:7px 10px;border-radius:8px;font-size:12px;}\
@media(max-width:760px){.rtd-map-layout{grid-template-columns:1fr;}.rtd-map-side{grid-template-columns:1fr;}.rtd-map-scroll{max-height:220px;}.rtd-map-svg{max-height:480px;}.rtd-map-meta{align-items:flex-start;}}\
@media print{#regionalMapPanel{display:none!important;}}';
  function ensureCss(){
    if(document.getElementById('regionalMapStyles'))return;
    const s=el('style');s.id='regionalMapStyles';s.textContent=CSS;document.head.append(s);
  }
  function queryUrl(layer){
    const fields='emd_cd,emd_kor_nm,sig_cd'+(layer==='RI'?',li_cd,li_kor_nm':'');
    const qs=new URLSearchParams({f:'geojson',where:"sig_cd='41480'",outFields:fields,returnGeometry:'true',outSR:'4326',maxAllowableOffset:'0.0001',geometryPrecision:'5'});
    return base+layer+'_view/FeatureServer/0/query?'+qs.toString();
  }
  function validPoly(g){
    if(!g||!['Polygon','MultiPolygon'].includes(g.type))return false;
    let p=g.type==='Polygon'?[g.coordinates]:g.coordinates;
    return Array.isArray(p)&&p.length>0&&p.every(poly=>Array.isArray(poly)&&poly.length&&poly.every(ring=>Array.isArray(ring)&&ring.length>=4&&ring.every(v=>Array.isArray(v)&&v.length>=2&&Number.isFinite(v[0])&&Number.isFinite(v[1])&&v[0]>126&&v[0]<128&&v[1]>37&&v[1]<39)));
  }
  async function layerData(layer){
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),18000);
    try{
      const resp=await fetch(queryUrl(layer),{mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:ctrl.signal});
      if(!resp.ok)throw Error('경계 지도 응답 '+resp.status);
      const d=await resp.json();
      if(d.type!=='FeatureCollection'||!Array.isArray(d.features)||!d.features.length||d.error||d.exceededTransferLimit)throw Error('경계 지도 형식 오류');
      const result=d.features.map(f=>{
        const p=f.properties||{},isRi=layer==='RI',parent=clean(p.emd_kor_nm);
        const name=isRi?parent+' '+clean(p.li_kor_nm):parent;
        const code=String(isRi?p.li_cd:p.emd_cd);
        if(p.sig_cd!=='41480'||!code.startsWith('41480')||!name.trim()||!validPoly(f.geometry))throw Error('파주 경계 확인 실패');
        return {name,parent,code,isRi,geometry:f.geometry};
      });
      if(new Set(result.map(x=>x.code)).size!==result.length)throw Error('경계 코드 중복');
      return result;
    } finally {clearTimeout(timer);}
  }
  async function geometry(){
    if(!boundaryPromise){
      boundaryPromise=Promise.all([layerData('EMD'),layerData('RI')]).then(([emd,ri])=>{
        // The layers are separate public sources. Ri is nested in an 읍/면, not another dong.
        const parentNames=new Set(emd.map(x=>x.name));
        if(ri.some(x=>!parentNames.has(x.parent)))throw Error('리 상위 경계 확인 실패');
        return {emd,ri};
      }).catch(e=>{boundaryPromise=null;throw e;});
    }
    return boundaryPromise;
  }
  function normalizeRows(rows){
    const m=new Map();
    for(const r of Array.isArray(rows)?rows:[]){
      const dong=clean(r?.dong); if(!dong)continue;
      const n=r.count,known=typeof n==='number'&&Number.isFinite(n)&&n>=0;
      const old=m.get(dong);
      if(!old)m.set(dong,{dong,count:known?n:null,partial:!known});
      else {if(known)old.count=(old.count??0)+n;else old.partial=true;}
    }
    return [...m.values()].sort((a,b)=>(b.count??-1)-(a.count??-1)||a.dong.localeCompare(b.dong,'ko'));
  }
  function matchRows(rows,boundaries){
    const index=new Map();
    for(const b of [...boundaries.emd,...boundaries.ri]){
      if(index.has(b.name))index.set(b.name,null);else index.set(b.name,b);
    }
    const byCode=new Map(),unplaced=[];
    for(const r of rows){
      const b=index.get(r.dong);
      if(!b){unplaced.push(r);continue;}
      byCode.set(b.code,r);
    }
    return {byCode,unplaced};
  }
  function polys(g){return g.type==='Polygon'?[g.coordinates]:g.coordinates;}
  function forPoints(b,cb){for(const p of polys(b.geometry))for(const r of p)for(const pt of r)cb(pt);}
  function bbox(bs){
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const b of bs)forPoints(b,([x,y])=>{minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);});
    return [minX,minY,maxX,maxY];
  }
  function projector(bounds){
    const [minX,minY,maxX,maxY]=bounds,cos=Math.cos((minY+maxY)/2*Math.PI/180);
    const dx=Math.max((maxX-minX)*cos,0.0001),dy=Math.max(maxY-minY,0.0001);
    const w=760,h=585,pad=22,scale=Math.min((w-pad*2)/dx,(h-pad*2)/dy);
    const ox=(w-dx*scale)/2,oy=(h-dy*scale)/2;
    return ([x,y])=>[ox+(x-minX)*cos*scale,oy+(maxY-y)*scale];
  }
  function makePath(g,project){
    return polys(g).map(poly=>poly.map(ring=>ring.map((pt,i)=>{
      const [x,y]=project(pt);return (i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2);
    }).join(' ')+'Z').join(' ')).join(' ');
  }
  function insideRing(pt,rg){
    let inside=false;const [x,y]=pt;
    for(let i=0,j=rg.length-1;i<rg.length;j=i++){
      const [a,b]=rg[i],[c,d]=rg[j];
      if(((b>y)!==(d>y))&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
    }
    return inside;
  }
  function labelPoint(g,project){
    const list=polys(g).map(p=>p.map(r=>r.map(project)));
    let best=null;
    for(const p of list){
      const rg=p[0];let area=0,cx=0,cy=0;
      for(let i=0,j=rg.length-1;i<rg.length;j=i++){
        const [a,b]=rg[j],[c,d]=rg[i],cross=a*d-c*b;
        area+=cross;cx+=(a+c)*cross;cy+=(b+d)*cross;
      }
      const weight=Math.abs(area);
      if(!weight||(best&&weight<=best.weight))continue;
      const candidates=[];
      candidates.push([cx/(3*area),cy/(3*area)]);
      const xs=rg.map(v=>v[0]),ys=rg.map(v=>v[1]),loX=Math.min(...xs),hiX=Math.max(...xs),loY=Math.min(...ys),hiY=Math.max(...ys);
      candidates.push([(loX+hiX)/2,(loY+hiY)/2]);
      for(let iy=1;iy<=5;iy++)for(let ix=1;ix<=5;ix++)candidates.push([loX+(hiX-loX)*ix/6,loY+(hiY-loY)*iy/6]);
      const point=candidates.find(v=>insideRing(v,rg)&&!p.slice(1).some(h=>insideRing(v,h)));
      if(point)best={weight,point};
    }
    return best?.point||null;
  }
  function color(n,max){
    if(n==null)return '#eee9f5';
    if(n===0)return '#e8edf3';
    const t=Math.log1p(n)/Math.log1p(Math.max(1,max));
    return 'rgb('+[219+(21-219)*t,234+(83-234)*t,254+(155-254)*t].map(Math.round).join(',')+')';
  }
  function footer(root){
    const p=el('p','rtd-map-foot');
    p.append('지도: ',anchor('행정안전부 주소기반산업지원서비스',source),' 원천 / ',anchor('법정 읍면동',metadata[0][1]),' · ',anchor('법정리',metadata[1][1]),' 온라인 경계(2026.07 서비스 기준). 색상은 선택 범위의 공개 실거래 건수이며 법정 지역 합계입니다. 실제 거래 필지 좌표나 거리·택지개발지구 경계를 뜻하지 않습니다.');
    root.append(p);
  }
  function detailBox(e,r,callback){
    e.replaceChildren(el('b','',r.dong),el('strong','',r.count==null?'자료 미확보':fmt(r.count)+'건'));
    if(r.partial)e.append(el('p','rtd-map-foot','일부 집계 자료가 없을 수 있습니다.'));
    e.append(mapLink(r.dong));
    if(typeof callback==='function'){
      const b=el('button','','지번별 건수 보기');b.style.marginLeft='8px';b.addEventListener('click',()=>callback(r.dong));e.append(b);
    }
  }
  function rankBox(rows,detail,callback){
    const box=el('div','rtd-map-rank');box.append(el('p','', '지역별 조회 건수 (선택 조건)'));
    const list=el('div','rtd-map-scroll');
    if(!rows.length)list.append(el('div','rtd-map-message','조회된 지역 없음'));
    for(const r of rows){
      const b=el('button');b.type='button';b.append(el('span','',r.dong),el('span','',r.count==null?'미확보':fmt(r.count)+'건'));
      b.addEventListener('click',()=>{detailBox(detail,r,callback);if(typeof callback==='function')callback(r.dong);});
      list.append(b);
    }
    box.append(list);return box;
  }
  function fallback(root,rows,scope,onSelect,errorText,missing,token){
    root.replaceChildren();
    const ui=el('div','rtd-map-ui'),lead=el('div','rtd-map-meta');
    lead.append(el('strong','',scope||'현재 조회 조건'));
    ui.append(lead,el('div','rtd-map-message',errorText));
    const retry=el('button','','경계 지도 다시 불러오기');
    retry.type='button';retry.style.marginTop='8px';retry.onclick=()=>{if(token===generation&&current)render(current);};
    ui.append(retry);
    const detail=el('div','rtd-map-detail');
    if(rows.length)detailBox(detail,rows[0],onSelect);else detail.append(el('b','','조회된 지역 없음'));
    ui.append(detail,rankBox(rows,detail,onSelect));
    if(missing)ui.append(el('p','rtd-map-unmatched','일부 필수 월·유형 자료가 미확보되어 합계 및 지도 표시가 불완전할 수 있습니다.'));
    footer(ui);root.append(ui);
  }
  function draw(root,params,boundaries,rows){
    const {scopeLabel,missing,onSelect}=params;
    root.replaceChildren();
    const ui=el('div','rtd-map-ui');
    const {byCode,unplaced}=matchRows(rows,boundaries);
    const all=[...boundaries.emd,...boundaries.ri],mapped=all.filter(b=>byCode.has(b.code));
    const valid=rows.filter(r=>r.count!=null);
    const total=valid.reduce((s,r)=>s+r.count,0),unplacedCount=unplaced.reduce((s,r)=>s+(r.count??0),0);
    const max=Math.max(0,...mapped.map(b=>byCode.get(b.code)?.count??0));
    const local=mapped.length>0&&mode==='scope';
    // Fit to mapped polygons when available; the full-Paju option never changes which counts are shown.
    const bounds=bbox(local?mapped:boundaries.emd),project=projector(bounds);
    const meta=el('div','rtd-map-meta');meta.append(el('strong','',scopeLabel||'현재 조회 조건'),el('span','', '확인된 건수 '+fmt(total)+'건 · 지도 매칭 '+fmt(total-unplacedCount)+'건'));
    const fit=el('button','',local?'파주 전체 경계 보기':'선택 지역 확대');
    fit.disabled=!mapped.length;fit.type='button';fit.addEventListener('click',()=>{mode=local?'full':'scope';draw(root,params,boundaries,rows);});
    meta.append(fit);ui.append(meta);
    const layout=el('div','rtd-map-layout'),box=el('div','rtd-map-box'),side=el('div','rtd-map-side'),detail=el('div','rtd-map-detail');
    const svg=svgEl('svg',{viewBox:'0 0 760 585',class:'rtd-map-svg',role:'group','aria-label':'파주시 법정 지역 실거래 신고 건수 분포도'});
    const baseLayer=svgEl('g'),riLayer=svgEl('g'),dataLayer=svgEl('g'),labelLayer=svgEl('g');
    svg.append(baseLayer,riLayer,dataLayer,labelLayer);
    const active=(b,r)=>{
      detailBox(detail,r,onSelect);
      if(typeof onSelect==='function')onSelect(r.dong);
    };
    function shape(b,layer,r=null){
      const p=svgEl('path',{d:makePath(b.geometry,project),'fill-rule':'evenodd',fill:r?color(r.count,max):b.isRi?'#f7f9fc':'#eef2f7',class:'rtd-map-shape'+(r?' rtd-map-active':'')});
      if(r){
        const label=r.dong+' '+(r.count==null?'자료 미확보':fmt(r.count)+'건');
        p.setAttribute('tabindex','0');p.setAttribute('role','button');p.setAttribute('aria-label',label);
        const title=svgEl('title');title.textContent=label;p.append(title);
        p.addEventListener('click',()=>active(b,r));
        p.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();active(b,r);}});
      }
      layer.append(p);
    }
    for(const b of boundaries.emd)shape(b,baseLayer);
    for(const b of boundaries.ri)shape(b,riLayer);
    // Explicit 읍/면-level source rows, if any, overlap RI. Paint them underneath individual RI rows.
    const activeBs=mapped.slice().sort((a,b)=>Number(a.isRi)-Number(b.isRi));
    for(const b of activeBs)shape(b,dataLayer,byCode.get(b.code));
    const used=[];
    const labelRows=activeBs.filter(b=>(byCode.get(b.code)?.count??0)>0).sort((a,b)=>byCode.get(b.code).count-byCode.get(a.code).count).slice(0,18);
    for(const b of labelRows){
      const p=labelPoint(b.geometry,project);if(!p)continue;
      const [x,y]=p;
      const short=b.isRi?b.name.split(' ').at(-1):b.name;
      const r=byCode.get(b.code);
      const width=Math.max(45,(short.length+String(r.count).length+2)*8);
      if(x<width/2||x>760-width/2||y<15||y>570||used.some(v=>Math.abs(v.x-x)<(v.w+width)/2+8&&Math.abs(v.y-y)<24))continue;
      used.push({x,y,w:width});
      const t=svgEl('text',{x,y,class:'rtd-map-label','text-anchor':'middle'});
      t.textContent=short+' '+fmt(r.count)+'건';labelLayer.append(t);
    }
    box.append(svg);
    const legend=el('div','rtd-map-legend');
    legend.append(el('span','','적음'),el('span','rtd-map-grad'),el('span','','많음'),el('span','',max?'최대 '+fmt(max)+'건':'양의 거래 건수 없음'),el('span','','· 회색: 0 또는 미집계, 연보라: 미확보'));
    box.append(legend);
    if(rows.length)detailBox(detail,rows[0],onSelect);else detail.append(el('b','','조회된 지역 없음'));
    side.append(detail,rankBox(rows,detail,onSelect));
    layout.append(box,side);ui.append(layout);
    if(unplaced.length){
      const names=unplaced.slice(0,12).map(r=>r.dong+(r.count==null?' (미확보)':' '+fmt(r.count)+'건'));
      ui.append(el('p','rtd-map-unmatched','경계 미매칭 '+fmt(unplacedCount)+'건 · '+names.join(', ')+(unplaced.length>12?' 외 '+(unplaced.length-12)+'개 지역':'')+'. 표와 지도 링크로 확인해 주세요.'));
    }
    if(missing||rows.some(r=>r.partial))ui.append(el('p','rtd-map-unmatched','일부 필수 월·유형 자료가 미확보되어 현재 지도는 확인된 건수만 표시합니다.'));
    footer(ui);root.append(ui);
  }
  async function render(params={}){
    const root=document.getElementById('regionalMap'),panel=document.getElementById('regionalMapPanel');
    if(!root||panel?.hidden)return;
    const token=++generation;
    current=params;
    ensureCss();
    const rows=normalizeRows(params.rows);
    // Only boundary data is fetched, never any private row or user filter.
    root.replaceChildren(el('div','rtd-map-ui rtd-map-message','공식 법정 지역 경계 지도를 불러오는 중…'));
    try{
      const b=await geometry();
      if(token!==generation||panel?.hidden)return;
      draw(root,params,b,rows);
    }catch(e){
      if(token!==generation||panel?.hidden)return;
      fallback(root,rows,params.scopeLabel,params.onSelect,'경계 지도를 연결하지 못했습니다. 아래 지역별 건수와 지도에서 지역 보기는 계속 이용할 수 있습니다.',params.missing,token);
    }
  }
  function clear(){
    generation++;current=null;mode='scope';document.getElementById('regionalMap')?.replaceChildren();
  }
  window.renderRegionalTransactionMap=render;
  window.clearRegionalTransactionMap=clear;
})();
