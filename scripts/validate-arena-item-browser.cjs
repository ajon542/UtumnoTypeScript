if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,f);
const {buildArenaItemBrowser}=require(path.join(root,'src/debug/ArenaItemBrowser.ts'));
const {ARENA_ITEMS}=require(path.join(root,'src/systems/ArenaProfile.ts'));
const {ItemType}=require(path.join(root,'src/items/Item.ts'));
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.attrs={};this.handlers={};this.value='';this.disabled=false;this.checked=false;this.text='';}
 set textContent(v){this.text=v;this.children=[];}
 get textContent(){return this.text+this.children.map(c=>c.textContent).join('');}
 append(...cs){this.children.push(...cs);}
 replaceChildren(...cs){this.children=cs;this.text='';}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,f){this.handlers[k]=f;}
 click(){if(!this.disabled)this.handlers.click?.();}
 all(){return [this,...this.children.flatMap(c=>c.all())];}
}
global.document={createElement:tag=>new Element(tag)};
const panel=new Element('div'),feedback=new Element('p');
const profile={weapon:null,armour:[]};const granted=[],edits=[];
const refresh=buildArenaItemBrowser(panel,feedback,{profile:()=>profile,give:(id,qty,equip)=>{const item=ARENA_ITEMS.find(k=>k.id===id).create();granted.push({id,qty,equip,item});if(equip){if(item.type===ItemType.Weapon)profile.weapon=item;else profile.armour=[...profile.armour.filter(x=>x.equipmentSlot!==item.equipmentSlot),item];}},edit:(slot,gear)=>{edits.push({slot,gear});const item=slot==="mainHand"?profile.weapon:profile.armour.find(i=>i.equipmentSlot===slot);item.equipmentProperties=gear.equipmentProperties;item.toHit=gear.toHit;if(item.damage)item.damage.bonus=gear.toDamage;item.equipmentKnown=gear.known;item.knowledge=gear.known?"known":"unknown";item.cursed=gear.cursed;},onChange:()=>refresh(true)});
const btn=text=>panel.all().find(x=>x.tag==='button'&&x.textContent===text);
const input=type=>panel.all().find(x=>x.tag==='input'&&x.type===type);
const grants=()=>panel.all().filter(x=>x.tag==='button'&&['Equip','Add'].includes(x.textContent));
refresh(false);assert(btn('Weapons').disabled);assert(grants().every(x=>x.disabled));
refresh(true);assert(grants().length===8);btn('Next').click();assert(panel.textContent.includes('Page 2 of'));btn('Previous').click();
for(const [category,slot] of Object.entries({Head:'head',Body:'chest',Hands:'hands',Legs:'legs',Feet:'feet',Shields:'offHand',Cloaks:'cloak'})) {btn(category).click();assert(grants().length>0,category);grants()[0].click();assert.equal(granted.at(-1).item.equipmentSlot,slot);assert.equal(granted.at(-1).qty,1);assert.equal(granted.at(-1).equip,true);}
btn('All').click();input('search').value='broadsword';input('search').handlers.input();assert(grants().length>0);assert(grants().every(x=>x.attrs['aria-label'].toLowerCase().includes('broadsword')));grants()[0].click();assert.equal(profile.weapon.name.toLowerCase(),'broadsword');assert(panel.textContent.includes('Weapon: Broadsword'));
input('search').value='';input('search').handlers.input();btn('Potions').click();input('number').value='7';grants()[0].click();assert.equal(granted.at(-1).qty,7);assert.equal(granted.at(-1).equip,false);assert(/potion/i.test(granted.at(-1).item.name));
btn('Scrolls').click();grants()[0].click();assert(/scroll/i.test(granted.at(-1).item.name));btn('Supplies').click();assert(grants().length>0);
btn('Devices').click();assert(grants().every(x=>x.textContent==='Add'));input('number').value='2';grants()[0].click();assert.equal(granted.at(-1).item.type,ItemType.Device);assert.equal(granted.at(-1).qty,2);assert.equal(granted.at(-1).equip,false);
btn('Weapons').click();input('checkbox').checked=false;input('checkbox').handlers.change();assert(grants().every(x=>x.textContent==='Add'));grants()[0].click();assert.equal(granted.at(-1).qty,1);assert.equal(granted.at(-1).equip,false);
input('search').value='zzzzzzz';input('search').handlers.input();assert.equal(grants().length,0);assert(panel.textContent.includes('No matching items'));assert(btn('Next').disabled);
console.log('PASS slot filters, search, pagination, equipment preview, grant/equip, quantities, empty results and inactive controls');
btn('Egos').click();input('search').value='of fire';input('search').handlers.input();assert(grants().length>0);assert(grants().every(x=>x.attrs['aria-label'].includes('of fire')));grants()[0].click();assert.equal(granted.at(-1).item.originalEgoId,74);assert(granted.at(-1).item.equipmentKnown);input('search').value='';input('search').handlers.input();btn('Weapons').click();console.log('PASS deterministic named ego browser presets');
// The property editor must load current values and never mutate on draft input.
const named=(name)=>panel.all().find(x=>x.tag==='input'&&x.attrs['aria-label']===name);
const editWeapon=()=>panel.all().find(x=>x.tag==='button'&&x.attrs['aria-label']?.startsWith('Edit Weapon:'));
profile.weapon.toHit=4;profile.weapon.damage.bonus=3;profile.weapon.equipmentProperties={flags:['RES_FIRE'],statBonuses:{str:2}};
refresh(true);editWeapon().click();assert.equal(named('To-hit').value,'4');assert.equal(named('To-damage').value,'3');assert.equal(named('Strength').value,'2');assert(named('Fire').checked);assert(!named('Poison').checked);
assert(panel.all().some(x=>x.tag==='fieldset'&&x.textContent.includes('Elemental resistance')));
assert(panel.all().filter(x=>x.tag==='label'&&x.children.some(c=>c===named('Fire'))).every(x=>x.children[0]===named('Fire')));
named('Fire').checked=false;named('Poison').checked=true;assert.equal(edits.length,0);btn('Apply changes').click();assert.equal(edits.length,1);assert.equal(edits[0].slot,'mainHand');assert.equal(edits[0].gear.toHit,4);assert.deepEqual(edits[0].gear.equipmentProperties.flags,['RES_POIS']);assert.equal(edits[0].gear.equipmentProperties.statBonuses.str,2);
editWeapon().click();assert(named('Poison').checked);btn('Reset modifiers').click();assert(!named('Poison').checked);assert.equal(named('Strength').value,'0');assert.equal(edits.length,1);btn('Cancel edit').click();assert.equal(edits.length,1);
editWeapon().click();named('To-hit').value='51';btn('Apply changes').click();assert.equal(edits.length,1);assert(feedback.textContent.includes('whole-number'));
profile.weapon.toHit=7;refresh(true);assert(feedback.textContent.includes('previous edit discarded'));btn('Apply changes').click();assert.equal(edits.length,1);
editWeapon().click();refresh(false);btn('Apply changes').click();assert.equal(edits.length,1);refresh(true);assert.equal(named('Strength').value,'0');
console.log('PASS grouped checkbox labels, load current modifiers, in-place edit request, reset/cancel, invalid drafts, stale selection and inactive guard');
// Offensive properties are grouped separately and loaded by the same editor.
editWeapon().click();assert(panel.all().some(x=>x.tag==='fieldset'&&x.textContent.includes('Weapon brands')));assert(!named('Fire brand').checked);
named('Fire brand').checked=true;named('Slay Orc').checked=true;btn('Apply changes').click();assert(edits.at(-1).gear.equipmentProperties.flags.includes('BRAND_FIRE'));assert(edits.at(-1).gear.equipmentProperties.flags.includes('SLAY_ORC'));
editWeapon().click();assert(named('Fire brand').checked);assert(named('Slay Orc').checked);btn('Cancel edit').click();
const editArmor=panel.all().find(x=>x.tag==='button'&&x.attrs['aria-label']?.startsWith('Edit Cloaks:'));assert(editArmor);editArmor.click();assert(named('Fire brand').disabled);assert(named('Slay Orc').disabled);btn('Cancel edit').click();
console.log('PASS weapon brand/slay groups, editor persistence and armour restriction');
// The four arena-only sections must be collapsed and inert outside the arena.
Element.prototype.insertBefore=function(child,before){const i=this.children.indexOf(before);assert(i>=0);this.children.splice(i,0,child);};
const originalAppend=Element.prototype.append;
Element.prototype.append=function(...cs){for(const c of cs){if(c.parent){const i=c.parent.children.indexOf(c);if(i>=0)c.parent.children.splice(i,1);}c.parent=this;}originalAppend.apply(this,cs);};
const {buildArenaControls}=require(path.join(root,'src/debug/ArenaControls.ts'));
const controlsPanel=new Element('div');let active=false,report=null,god=false;const seriesCalls=[];
const refreshControls=buildArenaControls(controlsPanel,{active:()=>active,profile:()=>profile,seriesReport:()=>report,godMode:()=>god,setGodMode:value=>{god=value;},copyNormal:()=>{active=true;seriesCalls.push("copy");},startSeries:(mode,depth,seed,encounters,timeout,cooldown)=>{seriesCalls.push({mode,depth,seed,encounters:[...encounters],timeout,cooldown});report={mode,running:true,phase:"combat",remainingMs:0,round:1,total:encounters.length,victories:0,defeats:0,timeouts:0,results:[]};},stopSeries:()=>{report.running=false;report.phase="stopped";},enter:()=>{active=true;},exit:()=>{active=false;report=null;}});
const sections=controlsPanel.children.filter(x=>x.tag==='details');assert.equal(sections.length,4);
assert(sections.every(s=>s.inert&&s.open===false));
const controlButton=label=>controlsPanel.all().find(x=>x.tag==='button'&&x.textContent===label);
assert(!controlButton('Enter arena').disabled);assert(!controlButton('Export scenario').disabled);
assert(!sections.some(s=>s.all().includes(controlButton('Export scenario'))));
controlButton('Enter arena').click();assert(sections.every(s=>!s.inert));assert(sections[0].open);sections.forEach(s=>s.open=true);
controlButton('Exit arena').click();assert(sections.every(s=>s.inert&&s.open===false));
console.log('PASS arena-only sections disabled and collapsed outside arena; normal-character export remains available');

assert(!controlButton('Copy normal character').disabled);controlButton('Copy normal character').click();assert.equal(seriesCalls[0],'copy');
const monsterSelect=controlsPanel.all().find(x=>x.tag==='select'&&x.children.some(c=>c.textContent.includes('Giant white mouse')))||controlsPanel.all().find(x=>x.tag==='select');monsterSelect.value=monsterSelect.children[0].value;
controlButton('Add selected encounter to gauntlet').click();controlButton('Add selected encounter to gauntlet').click();controlButton('Start gauntlet').click();assert.equal(seriesCalls.at(-1).mode,'gauntlet');assert.equal(seriesCalls.at(-1).encounters.length,2);assert.equal(seriesCalls.at(-1).cooldown,5);assert(controlButton('Spawn').disabled);assert(controlButton('Reset statistics').disabled);controlButton('Stop series').click();assert(!controlButton('Spawn').disabled);
const cooldown=controlsPanel.all().find(x=>x.tag==='label'&&x.textContent.includes('Between-round cooldown')).children[0];cooldown.value='3';controlButton('Start repeated encounters').click();assert.equal(seriesCalls.at(-1).mode,'repeat');assert.equal(seriesCalls.at(-1).encounters.length,10);assert.equal(seriesCalls.at(-1).cooldown,3);assert(cooldown.disabled);report.phase='cooldown';report.remainingMs=2500;refreshControls();assert(controlsPanel.textContent.includes('NEXT ROUND IN 2.5s'));report.phase='finished';report.running=false;refreshControls();assert(controlsPanel.textContent.includes('Series finished.'));assert(!controlsPanel.textContent.includes('Repeated encounters ready.'));assert(!cooldown.disabled);report.phase='combat';report.running=true;refreshControls();assert(controlButton('Copy normal character').disabled);controlButton('Exit arena').click();assert(!active);
console.log('PASS copy shortcut, gauntlet queue, repeat controls and running-series guards');

// Banner geometry must not change when combat transitions to cooldown or finishes.
const {updateArenaBanner}=require(path.join(root,'src/debug/ArenaBanner.ts'));
const banner=new Element('div');
const series={mode:'repeat',round:9,total:10,victories:8,defeats:0,timeouts:0,phase:'combat',results:[],remainingMs:0};
for(const width of [1200,850,640,320]) {
    const layout=()=>[banner.style.width,banner.style.maxWidth,banner.style.height,banner.style.fontSize,banner.textContent.split('\n').length];
    updateArenaBanner(banner,width,true,series);const initial=layout();assert(banner.textContent.includes('FIGHT'));assert(banner.textContent.includes('GOD MODE'));
    updateArenaBanner(banner,width,true,{...series,phase:'cooldown',victories:9,remainingMs:3300,results:[{outcome:'victory'}]});assert.deepEqual(layout(),initial);assert(banner.textContent.includes('VICTORY · NEXT ROUND IN 3.3s'));
    for(const phase of ['finished','stopped','error']){updateArenaBanner(banner,width,true,{...series,phase,round:10,victories:10,results:[{outcome:'victory'}]});assert.deepEqual(layout(),initial);assert(banner.textContent.includes(phase.toUpperCase()));}
    updateArenaBanner(banner,width,false,null);assert.deepEqual(layout(),initial);assert(banner.textContent.includes('SINGLE ENCOUNTER'));
}
console.log('PASS consistent banner width, height, typography and line count across combat, cooldown and completion');
