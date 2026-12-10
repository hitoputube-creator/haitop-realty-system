const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
class Element {
 constructor(tag) { this.tag = tag; this.attrs = {}; this.children = []; }
 setAttribute(key, value) { this.attrs[key] = String(value); }
 appendChild(child) { this.children.push(child); return child; }
 get outerHTML() { return '<' + this.tag + Object.entries(this.attrs).map(([k,v]) => ' ' + k + '="' + v + '"').join('') + '>' + this.children.map(c => c.outerHTML).join('') + '</' + this.tag + '>'; }
}
const context = vm.createContext({ window: {}, document: { createElementNS: (_, tag) => new Element(tag), getElementById: () => null }, OfficeConfig: {id:'hitop'}, location:{pathname:'/property-finder.html'}, console, CommercialPriceCore:{economics: u => ({amount:u.price,deposit:u.dep,rent:u.rent,status:'분양중'})} });
vm.runInContext(fs.readFileSync(path.join(root,'assets/js/floor-plan-masks.js'),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(root,'assets/js/floor-plan-highlight.js'),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(root,'assets/js/unit-guide-print.js'),'utf8'),context);
const M=context.window.FloorPlanMasks, G=context.window.UnitGuide;
const mask={x:10,y:20,w:30,h:15,color:'#fafafa'};
assert.equal(M.normalize(JSON.stringify([mask])).length,1);
assert.equal(M.normalize('invalid').length,0);
assert.equal(M.normalize([null,{x:2,y:2,w:0,h:10}]).length,0);
const clipped=M.normalize([{x:95,y:-3,w:40,h:120,color:'url(evil)'}])[0];
assert.equal(clipped.x,95);assert.equal(clipped.y,0);assert.equal(clipped.w,5);assert.equal(clipped.h,100);assert.equal(clipped.color,'#ffffff');
const target=new Element('svg');M.appendTo(target,[mask],{selectedIndex:0,selectedClass:'qf-selected'});
assert.equal(target.children[0].attrs.width,'30');assert.equal(target.children[0].attrs.class,'qf-selected');
const floor={id:'floor4',floor_number:'4층',file_name:'original.jpg',cloudinary_url:'https://example.test/plan.jpg',print_masks:[mask]};
const unit={호수:'401',층:'4',현업종:'필라테스',전용_평:26.62,분양_평:45,price:52000,dep:5000,rent:200,plan_positions:{floor4:{4:{x:32.4,y:79.5}}}};
let data=G.guideDataFromUnit(unit,'벧엘타워','주소',[floor]);
assert.equal(data.ho,'401');assert.equal(data.masks.length,1);assert.equal(data.pos.x,32.4);
let html=G.guideHtml(data);assert.ok(html.includes('data-ug-unprepared="false"'));assert.ok(html.includes('ug-plan-masks'));assert.ok(html.includes('fill="#fafafa"'));assert.ok(html.includes('401호'));assert.ok(!html.includes('402호'));assert.ok(!html.includes('소유주'));
const none=G.guideDataFromUnit(unit,'벧엘타워','주소',[{...floor,print_masks:[]}]);assert.ok(G.guideHtml(none).includes('data-ug-unprepared="true"'));
const customer={...floor,id:'customer4',file_name:'[고객용:floor4] clean.jpg',cloudinary_url:'https://example.test/customer.jpg',print_masks:[]};
data=G.guideDataFromUnit(unit,'벧엘타워','주소',[floor,customer]);assert.equal(data.planUrl,customer.cloudinary_url);assert.equal(data.pos.x,32.4);assert.ok(G.guideHtml(data).includes('data-ug-unprepared="false"'));
assert.equal(G.pickPlan([floor],'3',unit).planUrl,'');
const guideSource=fs.readFileSync(path.join(root,'assets/js/unit-guide-print.js'),'utf8');
assert.ok(guideSource.includes('정리 전 도면입니다. 손님 전달 전 확인하세요'));assert.ok(guideSource.includes('if (options.previewOnly) return { sheet, cleanup };'));
assert.ok(guideSource.includes('하이탑부동산공인중개사사무소     |     T. 031-949-8969'));
for(const file of ['building-detail.html','property-finder.html']){const source=fs.readFileSync(path.join(root,file),'utf8');assert.ok(source.indexOf('floor-plan-masks.js')<source.indexOf('floor-plan-highlight.js'));assert.ok(source.indexOf('floor-plan-highlight.js')<source.indexOf('unit-guide-print.js'));}
// ---- 호실 강조 공통 모듈 ----
const HL=context.window.FloorPlanHighlight;
assert.deepEqual(JSON.parse(JSON.stringify(HL.normalizeStyle(null))),{label:false,strength:'light'});
assert.deepEqual(JSON.parse(JSON.stringify(HL.normalizeStyle('{"label":true,"strength":"medium"}'))),{label:true,strength:'medium'});
assert.equal(HL.normalizeStyle({label:'yes',strength:'bold'}).label,false);assert.equal(HL.normalizeStyle({strength:'bold'}).strength,'light');
// 설정이 없는 층: 번호 배지 없음, 옅게(18%), 테두리 #E23B2E 3px
html=G.guideHtml(G.guideDataFromUnit(unit,'벧엘타워','주소',[floor]));
assert.ok(html.includes('<polygon'));assert.ok(html.includes('stroke="#E23B2E"'));assert.ok(html.includes('stroke-width="3"'));assert.ok(html.includes('fill="rgba(226,59,46,0.18)"'));
assert.ok(!html.includes('data-fph-badge'));assert.ok(!html.includes('ug-pin'));assert.ok(html.includes('빨간 테두리가 401호 위치입니다'));
const polygonUnit={...unit,plan_positions:{floor4:{4:{x:40,y:50,points:[{x:30,y:40},{x:50,y:40},{x:50,y:60},{x:30,y:60}]}}}};
for(const [strength,fill] of [['border','fill="none"'],['light','rgba(226,59,46,0.18)'],['medium','rgba(226,59,46,0.35)']]){
  for(const label of [false,true]){
    const styled={...floor,highlight_style:{label,strength}};
    const h=G.guideHtml(G.guideDataFromUnit(polygonUnit,'벧엘타워','주소',[styled]));
    assert.ok(h.includes(fill),strength);assert.ok(h.includes('points="30,40 50,40 50,60 30,60"'));assert.ok(h.includes('stroke="#E23B2E"'));
    assert.equal(h.includes('data-fph-badge'),label);
    if(label){assert.ok(h.includes('>401호</span>'));assert.ok(h.includes('transform:translate(0,calc(-100% - 3px))'));assert.ok(h.includes('background:#fff'));}
  }
}
// 위쪽 공간이 없으면 배지는 아래쪽 바깥에 둔다
const topUnit={...unit,plan_positions:{floor4:{4:{x:40,y:4,points:[{x:30,y:2},{x:50,y:2},{x:50,y:12},{x:30,y:12}]}}}};
assert.ok(G.guideHtml(G.guideDataFromUnit(topUnit,'벧엘타워','주소',[{...floor,highlight_style:{label:true,strength:'light'}}])).includes('transform:translate(0,3px)'));
// 고객용 복사본은 설정이 없으면 원본 도면의 설정을 따르고, 자기 설정이 있으면 그것을 쓴다
const origStyled={...floor,highlight_style:{label:true,strength:'medium'}};
assert.equal(G.pickPlan([origStyled,customer],'4',unit).highlight.strength,'medium');
assert.equal(G.pickPlan([origStyled,{...customer,highlight_style:{label:false,strength:'border'}}],'4',unit).highlight.strength,'border');
// 예전 점 하나 위치({x,y})도 그대로 그려진다
assert.ok(HL.markup({x:32.4,y:79.5},'401호',null).includes('points="28.4,76.5 36.4,76.5 36.4,82.5 28.4,82.5"'));
assert.equal(HL.markup({x:'a',y:1},'x',null),'');
// 배지 글자는 이스케이프된다
assert.ok(!HL.badgeHtml({x:10,y:50},'<b>',{}).includes('<b>'));
for(const file of ['floor-status.html']){const source=fs.readFileSync(path.join(root,file),'utf8');assert.ok(source.includes('floor-plan-highlight.js'));assert.ok(source.includes('id="hlLabel"'));}
const migration=fs.readFileSync(path.join(root,'supabase/migrations/20261211000000_building_floors_highlight_style.sql'),'utf8');assert.ok(migration.includes('add column if not exists highlight_style jsonb'));assert.ok(!/drop\s+column|delete\s+from|update\s+public/i.test(migration));
console.log('Shared highlight (polygon/rect/legacy point, 3 strengths x label on/off, badge placement, per-floor style fallback) and shared SVG masks, clipping/color safety, selected-room-only data, customer-plan preference, unprepared warning, PDF preview path, and footer preservation passed');
