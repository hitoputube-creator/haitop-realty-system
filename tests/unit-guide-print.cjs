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
for(const file of ['building-detail.html','property-finder.html']){const source=fs.readFileSync(path.join(root,file),'utf8');assert.ok(source.indexOf('floor-plan-masks.js')<source.indexOf('unit-guide-print.js'));}
console.log('Shared SVG masks, clipping/color safety, selected-room-only data, customer-plan preference, unprepared warning, PDF preview path, and footer preservation passed');
