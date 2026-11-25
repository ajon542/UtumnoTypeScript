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
const profile={weapon:null,armour:[]};const granted=[];
const refresh=buildArenaItemBrowser(panel,feedback,{profile:()=>profile,give:(id,qty,equip)=>{const item=ARENA_ITEMS.find(k=>k.id===id).create();granted.push({id,qty,equip,item});if(equip){if(item.type===ItemType.Weapon)profile.weapon=item;else profile.armour=[...profile.armour.filter(x=>x.equipmentSlot!==item.equipmentSlot),item];}},onChange:()=>refresh(true)});
const btn=text=>panel.all().find(x=>x.tag==='button'&&x.textContent===text);
const input=type=>panel.all().find(x=>x.tag==='input'&&x.type===type);
const grants=()=>panel.all().filter(x=>x.tag==='button'&&['Equip','Add'].includes(x.textContent));
refresh(false);assert(btn('Weapons').disabled);assert(grants().every(x=>x.disabled));
refresh(true);assert(grants().length===8);btn('Next').click();assert(panel.textContent.includes('Page 2 of'));btn('Previous').click();
for(const [category,slot] of Object.entries({Head:'head',Body:'chest',Hands:'hands',Legs:'legs',Feet:'feet',Shields:'offHand',Cloaks:'cloak'})) {btn(category).click();assert(grants().length>0,category);grants()[0].click();assert.equal(granted.at(-1).item.equipmentSlot,slot);assert.equal(granted.at(-1).qty,1);assert.equal(granted.at(-1).equip,true);}
btn('All').click();input('search').value='broadsword';input('search').handlers.input();assert(grants().length>0);assert(grants().every(x=>x.attrs['aria-label'].toLowerCase().includes('broadsword')));grants()[0].click();assert.equal(profile.weapon.name.toLowerCase(),'broadsword');assert(panel.textContent.includes('Weapon: Broadsword'));
input('search').value='';input('search').handlers.input();btn('Potions').click();input('number').value='7';grants()[0].click();assert.equal(granted.at(-1).qty,7);assert.equal(granted.at(-1).equip,false);assert(/potion/i.test(granted.at(-1).item.name));
btn('Scrolls').click();grants()[0].click();assert(/scroll/i.test(granted.at(-1).item.name));btn('Supplies').click();assert(grants().length>0);
btn('Weapons').click();input('checkbox').checked=false;input('checkbox').handlers.change();assert(grants().every(x=>x.textContent==='Add'));grants()[0].click();assert.equal(granted.at(-1).qty,1);assert.equal(granted.at(-1).equip,false);
input('search').value='zzzzzzz';input('search').handlers.input();assert.equal(grants().length,0);assert(panel.textContent.includes('No matching items'));assert(btn('Next').disabled);
console.log('PASS slot filters, search, pagination, equipment preview, grant/equip, quantities, empty results and inactive controls');
// The three arena-only sections must be collapsed and inert outside the arena.
Element.prototype.insertBefore=function(child,before){const i=this.children.indexOf(before);assert(i>=0);this.children.splice(i,0,child);};
const originalAppend=Element.prototype.append;
Element.prototype.append=function(...cs){for(const c of cs){if(c.parent){const i=c.parent.children.indexOf(c);if(i>=0)c.parent.children.splice(i,1);}c.parent=this;}originalAppend.apply(this,cs);};
const {buildArenaControls}=require(path.join(root,'src/debug/ArenaControls.ts'));
const controlsPanel=new Element('div');let active=false;
const refreshControls=buildArenaControls(controlsPanel,{active:()=>active,profile:()=>profile,enter:()=>{active=true;},exit:()=>{active=false;}});
const sections=controlsPanel.children.filter(x=>x.tag==='details');assert.equal(sections.length,3);
assert(sections.every(s=>s.inert&&s.open===false));
const controlButton=label=>controlsPanel.all().find(x=>x.tag==='button'&&x.textContent===label);
assert(!controlButton('Enter arena').disabled);assert(!controlButton('Export scenario').disabled);
assert(!sections.some(s=>s.all().includes(controlButton('Export scenario'))));
controlButton('Enter arena').click();assert(sections.every(s=>!s.inert));sections.forEach(s=>s.open=true);
controlButton('Exit arena').click();assert(sections.every(s=>s.inert&&s.open===false));
console.log('PASS arena-only sections disabled and collapsed outside arena; normal-character export remains available');
