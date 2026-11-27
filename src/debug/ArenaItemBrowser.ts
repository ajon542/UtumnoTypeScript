import { deviceDescription } from "../data/OriginalDevices";
import { originalArtifactActivation } from "../data/OriginalArtifactActivations";
import { ORIGINAL_ARTIFACT_BY_ID } from "../data/OriginalArtifactCatalog";
import { ORIGINAL_EGO_BY_ID } from "../data/OriginalEgos";
import { lightDescription } from "../data/OriginalLight";
import { EQUIPMENT_FLAGS, EQUIPMENT_STATS, isWeaponDamageFlag, WEAPON_DAMAGE_FLAGS, equipmentPropertyLabels, type EquipmentFlag } from "../items/EquipmentProperties";
import { ARENA_ITEMS, type ArenaProfile, type ArenaGearOptions } from "../systems/ArenaProfile";
import { EquipmentSlot, isJewellerySlot } from "../items/EquipmentSlot";
import { originalRangedDescription } from "../data/OriginalRangedKinds";
import { ItemType, type Item } from "../items/Item";

const CATEGORIES = ["All", "Artifacts", "Egos", "Weapons", "Launchers", "Ammunition", "Head", "Body", "Hands", "Legs", "Feet", "Shields", "Cloaks", "Rings", "Amulets", "Lights", "Potions", "Scrolls", "Devices", "Supplies"] as const;
type Category = typeof CATEGORIES[number];
const SLOT_CATEGORY: Partial<Record<EquipmentSlot, Category>> = {
    [EquipmentSlot.Launcher]: "Launchers", [EquipmentSlot.Ammunition]: "Ammunition",
    [EquipmentSlot.Head]: "Head", [EquipmentSlot.Chest]: "Body", [EquipmentSlot.Hands]: "Hands",
    [EquipmentSlot.Legs]: "Legs", [EquipmentSlot.Feet]: "Feet", [EquipmentSlot.OffHand]: "Shields", [EquipmentSlot.Cloak]: "Cloaks", [EquipmentSlot.RingLeft]: "Rings", [EquipmentSlot.RingRight]: "Rings", [EquipmentSlot.Amulet]: "Amulets", [EquipmentSlot.Light]: "Lights"
};
const PAGE_SIZE = 8;
const BUTTON_STYLE = "background:#334052;color:#fff0ce;border:1px solid #8a754f;padding:7px 10px;cursor:pointer;border-radius:4px;font:inherit";

function categoryOf(item: Item): Category {
    if(item.originalArtifactId!==undefined)return "Artifacts";
    if(item.originalEgoId!==undefined)return "Egos";
    if (item.type === ItemType.Device) return "Devices";
    if (item.type === ItemType.Weapon) return "Weapons";
    if (item.type === ItemType.Launcher) return "Launchers";
    if (item.type === ItemType.Ammunition) return "Ammunition";
    if (item.type === ItemType.Armor) return SLOT_CATEGORY[item.equipmentSlot!] ?? "Supplies";
    if (/\bpotion\b/i.test(item.name)) return "Potions";
    if (/\bscroll\b/i.test(item.name)) return "Scrolls";
    return "Supplies";
}

// Preview the same deterministic factories used by giveArenaItem. No item is
// granted until the user clicks an action; catalogue IDs remain unchanged.
const entries = ARENA_ITEMS.flatMap(entry => {
    // Retain legacy grant IDs for fixtures, but present one canonical selection
    // for original gear. Leg armour is a deliberate Utumno-specific extension.
    if (entry.id === "starting:torch") return [];
    if (entry.id === "starting:shield" || entry.id.startsWith("weapon:")) return [];
    if (entry.id.startsWith("wearable:") && entry.create()?.equipmentSlot !== EquipmentSlot.Legs) return [];
    const item = entry.create();
    return item ? [{ id: entry.id, label: entry.label, item, category: categoryOf(item) }] : [];
}).sort((a, b) => a.item.name.localeCompare(b.item.name) || a.id.localeCompare(b.id));

function describeItem(item: Item): string {
    const device=deviceDescription(item); if(device)return device;
    const ranged=originalRangedDescription(item); if(ranged)return ranged;
    const light=lightDescription(item); if(light)return light;
    if ((item.type === ItemType.Weapon || item.type === ItemType.Ammunition) && item.damage) {
        const { count, sides, bonus } = item.damage;
        return `${count}d${sides}${bonus ? (bonus > 0 ? `+${bonus}` : bonus) : ""} damage · ${item.toHit >= 0 ? "+" : ""}${item.toHit} hit`;
    }
    if(isJewellerySlot(item.equipmentSlot))return [item.defense?`${item.defense} DEF`:"",item.toHit?`${item.toHit} hit`:"",item.additionalDamage?`${item.additionalDamage} damage`:""].filter(Boolean).join(" · ");
    if (item.type === ItemType.Armor) return `${item.defense} DEF` + (item.originalKindId !== undefined && item.defense !== item.originalBaseDefense ? ` (${item.originalBaseDefense} base, ${item.defense-item.originalBaseDefense>=0?"+":""}${item.defense-item.originalBaseDefense} bonus)` : "") + (item.additionalDamage||item.toHit?` · ${item.toHit} hit · ${item.additionalDamage} damage`:"");
    return "";
}

interface ItemBrowserActions {
    give(id: string, quantity: number, equip: boolean, gear?:ArenaGearOptions): void;
    profile(): ArenaProfile;
    edit(slot:EquipmentSlot,gear:ArenaGearOptions):void;
    onChange(): void;
}

/** Bounded, searchable equipment browser; all mutations go through the arena adapter. */
export function buildArenaItemBrowser(panel: HTMLElement, feedback: HTMLElement, actions: ItemBrowserActions): (active: boolean) => void {
    let category: Category = "Weapons", page = 0, active = false;
    const root = document.createElement("div");
    root.style.cssText = "display:grid;gap:10px;margin:10px 0";
    panel.append(root);
    const loadout = document.createElement("div");
    loadout.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:5px;font-size:12px;color:#c4e6ae";
    const loadoutTitle = document.createElement("div"); loadoutTitle.textContent = "Current equipment";
    loadoutTitle.style.cssText = "font-size:12px;color:#f2c879;font-weight:bold";
    root.append(loadoutTitle, loadout);
    const categories = document.createElement("div"); categories.style.cssText = "display:flex;flex-wrap:wrap;gap:5px";
    root.append(categories);
    const categoryButtons = CATEGORIES.map(name => {
        const button = document.createElement("button"); button.type = "button"; button.textContent = name;
        button.addEventListener("click", () => { category = name; page = 0; render(); });
        categories.append(button); return button;
    });
    const search = document.createElement("input"); search.type = "search"; search.placeholder = "Search weapons…";
    search.setAttribute("aria-label", "Search arena items");
    search.style.cssText = "width:100%;box-sizing:border-box;background:#0c131c;color:white;border:1px solid #8a754f;padding:8px;font:inherit";
    search.addEventListener("input", () => { page = 0; render(); }); root.append(search);
    const options = document.createElement("div"); options.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:12px;font-size:12px";
    const equipLabel = document.createElement("label"); equipLabel.textContent = "Equip gear immediately ";
    const equip = document.createElement("input"); equip.type = "checkbox"; equip.checked = true;
    equip.addEventListener("change", () => render()); equipLabel.append(equip);
    const quantityLabel = document.createElement("label"); quantityLabel.textContent = "Stack quantity ";
    const quantity = document.createElement("input"); quantity.type = "number"; quantity.min = "1"; quantity.max = "99"; quantity.step = "1"; quantity.value = "1";
    quantity.style.cssText = "width:60px;background:#0c131c;color:white;border:1px solid #8a754f;padding:5px;font:inherit";
    quantityLabel.append(quantity); options.append(equipLabel, quantityLabel); root.append(options);
    const custom=document.createElement("details"); const summary=document.createElement("summary"); custom.append(summary);
    const modifiers=document.createElement("div");modifiers.style.cssText="display:grid;gap:10px;margin-top:8px";custom.append(modifiers);
    const help=document.createElement("p");help.style.cssText="font-size:12px;color:#aab2c0;margin:0;line-height:1.5";modifiers.append(help);
    const group=(title:string)=>{const section=document.createElement("fieldset");section.style.cssText="min-width:0;margin:0;padding:10px;border:1px solid #535d67;border-radius:4px;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px 14px";const legend=document.createElement("legend");legend.textContent=title;legend.style.cssText="color:#f2c879;font-weight:bold;font-size:12px";section.append(legend);modifiers.append(section);return section;};
    const field=(parent:HTMLElement,name:string)=>{const label=document.createElement("label");label.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px";label.textContent=name;const n=document.createElement("input");n.type="number";n.min="-50";n.max="50";n.step="1";n.value="0";n.style.cssText="width:60px;background:#0c131c;color:white;border:1px solid #8a754f;padding:5px;font:inherit";n.setAttribute("aria-label",name);label.append(n);parent.append(label);return n;};
    const numeric=group("Enchantments");const hit=field(numeric,"To-hit"),damage=field(numeric,"To-damage"),ac=field(numeric,"AC bonus");
    const check=(parent:HTMLElement,name:string)=>{const label=document.createElement("label");label.style.cssText="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px";const c=document.createElement("input");c.type="checkbox";c.style.cssText="margin:0;flex-shrink:0;accent-color:#f2c879";c.setAttribute("aria-label",name);const text=document.createElement("span");text.textContent=name;label.append(c,text);parent.append(label);return c;};
    const knowledgeGroup=group("Item state");const unknown=check(knowledgeGroup,"Unidentified"),curse=check(knowledgeGroup,"Cursed");
    const statsGroup=group("Attribute modifiers");const statFields=EQUIPMENT_STATS.map(k=>field(statsGroup,({str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",chr:"Charisma"})[k]));
    const flagGroups: Array<[string,Array<[EquipmentFlag,string]>]> = [
        ["Elemental resistance",[["RES_ACID","Acid"],["RES_ELEC","Electricity"],["RES_FIRE","Fire"],["RES_COLD","Cold"],["RES_POIS","Poison"]]],
        ["Elemental immunity",[["IM_ACID","Acid immunity"],["IM_ELEC","Electricity immunity"],["IM_FIRE","Fire immunity"],["IM_COLD","Cold immunity"]]],
        ["Other resistances",[["RES_LITE","Light"],["RES_DARK","Darkness"],["RES_BLIND","Blindness"],["RES_CONF","Confusion"],["RES_FEAR","Fear"],["RES_DISEN","Disenchantment"]]],
        ["Special abilities",[["FREE_ACT","Free Action"],["SEE_INVIS","See Invisible"],["FEATHER","Feather Fall"]]],
        ["Attribute sustains",[["SUST_STR","Sustain Strength"],["SUST_DEX","Sustain Dexterity"],["SUST_CON","Sustain Constitution"],["SUST_INT","Sustain Intelligence"],["SUST_WIS","Sustain Wisdom"],["SUST_CHR","Sustain Charisma"]]]
    ];
    flagGroups.push(["Weapon brands (weapons only)", Object.entries(WEAPON_DAMAGE_FLAGS).filter(([f])=>f.startsWith("BRAND_")).map(([f,label])=>[f as EquipmentFlag,label])]);
    flagGroups.push(["Weapon slays (weapons only)", Object.entries(WEAPON_DAMAGE_FLAGS).filter(([f])=>!f.startsWith("BRAND_")).map(([f,label])=>[f as EquipmentFlag,label])]);
    const flagFields=new Map<EquipmentFlag,HTMLInputElement>();
    for(const [title,flags] of flagGroups){const section=group(title);for(const [flag,label] of flags)flagFields.set(flag,check(section,label));}
    type Worn=NonNullable<ArenaProfile["weapon"]>;
    let editing:{slot:EquipmentSlot;signature:string;item:Worn}|undefined;
    const getWorn=(profile:ArenaProfile,slot:EquipmentSlot)=>slot===EquipmentSlot.MainHand?profile.weapon:profile.armour.find(i=>i.equipmentSlot===slot);
    const setFields=(item?:Worn)=>{
        hit.value=String(item?.toHit??0);damage.value=String(item?.damage?.bonus??item?.additionalDamage??0);ac.value=String(item?.type===ItemType.Armor?(item.defense??0)-(item.originalBaseDefense??item.defense??0):0);
        unknown.checked=item?.knowledge!==undefined&&item.knowledge!=="known";curse.checked=item?.cursed??false;
        EQUIPMENT_STATS.forEach((k,i)=>statFields[i].value=String(item?.equipmentProperties?.statBonuses?.[k]??0));
        for(const [flag,c] of flagFields)c.checked=item?.equipmentProperties?.flags?.includes(flag)??false;
    };
    const readFields=():ArenaGearOptions=>{
        const number=(field:HTMLInputElement)=>{const n=Number(field.value);if(!field.value.trim()||!Number.isInteger(n)||Math.abs(n)>50)throw new Error("Enter whole-number modifiers from -50 to +50.");return n;};
        const flags=EQUIPMENT_FLAGS.filter(f=>flagFields.get(f)?.checked);
        const statBonuses=Object.fromEntries(EQUIPMENT_STATS.map((k,i)=>[k,number(statFields[i])]));
        return {toHit:number(hit),toDamage:number(damage),toAC:number(ac),known:!unknown.checked,cursed:curse.checked,equipmentProperties:flags.length||Object.values(statBonuses).some(v=>v!==0)?{flags,statBonuses}:undefined};
    };
    const editorButtons=document.createElement("div");editorButtons.style.cssText="display:flex;flex-wrap:wrap;gap:8px";modifiers.append(editorButtons);
    const actionButton=(label:string,fn:()=>void)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.style.cssText=BUTTON_STYLE;b.addEventListener("click",fn);editorButtons.append(b);return b;};
    const resetModifiers=actionButton("Reset modifiers",()=>{if(!active)return;setFields();feedback.textContent="Draft modifiers reset. No equipment changed.";});
    const endEdit=()=>{editing=undefined;setFields();custom.open=false;};
    const applyEdit=actionButton("Apply changes",()=>{if(!active||!editing)return;try{
        const current=getWorn(actions.profile(),editing.slot);if(!current||JSON.stringify(current)!==editing.signature)throw new Error("Equipment changed. Cancel and select the item again.");
        const name=editing.item.name;actions.edit(editing.slot,readFields());endEdit();feedback.textContent=`Updated ${name}.`;actions.onChange();
    }catch(error){feedback.textContent=error instanceof Error?error.message:String(error);}});
    const cancelEdit=actionButton("Cancel edit",()=>{if(!active)return;endEdit();feedback.textContent="Edit cancelled. No equipment changed.";renderLoadout();render();});
    root.append(custom,feedback);
    const results = document.createElement("div"); results.style.cssText = "display:grid;gap:4px"; root.append(results);
    const navigation = document.createElement("div"); navigation.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px";
    const previous = document.createElement("button"), next = document.createElement("button");
    previous.type = next.type = "button"; previous.textContent = "Previous"; next.textContent = "Next";
    previous.style.cssText = next.style.cssText = BUTTON_STYLE;
    previous.addEventListener("click", () => { page--; render(); }); next.addEventListener("click", () => { page++; render(); });
    const count = document.createElement("span"); count.setAttribute("aria-live", "polite");
    navigation.append(previous, count, next); root.append(navigation);

    function renderLoadout(): void {
        loadout.replaceChildren();
        if (!active) { loadout.textContent = "Enter the arena to configure equipment."; return; }
        const profile = actions.profile();
        if(editing&&JSON.stringify(getWorn(profile,editing.slot))!==editing.signature){endEdit();feedback.textContent="Equipment changed; previous edit discarded.";}
        const slots: Array<[string,EquipmentSlot]> = [["Weapon",EquipmentSlot.MainHand],...Object.entries(SLOT_CATEGORY).map(([slot,label])=>[slot===EquipmentSlot.RingLeft?"Left ring":slot===EquipmentSlot.RingRight?"Right ring":label!,slot as EquipmentSlot] as [string,EquipmentSlot])];
        for (const [label, slot] of slots) {
            const item=getWorn(profile,slot);
            const cell=document.createElement("div");cell.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:6px;overflow-wrap:anywhere";
            const name=document.createElement("span");name.textContent=`${label}: ${item?.name??"Empty"}${item?.originalEgoId!==undefined?` ${ORIGINAL_EGO_BY_ID.get(item.originalEgoId)?.suffix??""}`:""}${item?.originalArtifactId!==undefined?` ${ORIGINAL_ARTIFACT_BY_ID.get(item.originalArtifactId)?.suffix??""}`:""}${item&&item.quantity>1?` x${item.quantity}`:""}${item?.fuel!==undefined?` (${item.fuel} fuel)`:""}`;cell.append(name);
            if(item&&item.originalArtifactId===undefined){const edit=document.createElement("button");edit.type="button";edit.textContent="Edit";edit.setAttribute("aria-label",`Edit ${label}: ${item.name}`);edit.style.cssText=BUTTON_STYLE+";font-size:11px;padding:3px 6px;flex-shrink:0";edit.addEventListener("click",()=>{if(!active)return;const current=getWorn(actions.profile(),slot);if(!current)return;editing={slot,signature:JSON.stringify(current),item:current};setFields(current);custom.open=true;feedback.textContent="Editing equipped item. Apply changes to update it, or Cancel edit.";render();});cell.append(edit);}
            loadout.append(cell);
        }
    }
    function render(): void {
        const query = search.value.trim().toLowerCase();
        const matching = entries.filter(entry => (category === "All" || entry.category === category) &&
            (!query || `${entry.label} ${entry.item.name} ${entry.category}`.toLowerCase().includes(query)));
        const pages = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
        page = Math.max(0, Math.min(page, pages - 1));
        categoryButtons.forEach((button, i) => {
            const selected = CATEGORIES[i] === category;
            button.disabled = !active; button.setAttribute("aria-pressed", String(selected));
            button.style.cssText = BUTTON_STYLE + (selected ? ";background:#78562e;border-color:#f2c879" : "");
        });
        search.disabled = equip.disabled = quantity.disabled = !active;
        custom.inert=!active; if(!active)custom.open=false;
        summary.textContent=editing?`Edit equipped: ${editing.item.name}`:"Create new gear — custom modifiers (relative to base)";
        help.textContent=editing?"Editing the worn item directly. Fields are its final to-hit, to-damage and AC bonus above base AC. Apply changes to update this item only.":"Choose modifiers first, then Equip or Add an item below. Ego presets include their own original modifiers; custom settings add to them. To change worn gear, use Edit above.";
        for(const [element,display] of [[categories,"flex"],[search,"block"],[options,"flex"],[results,"grid"],[navigation,"flex"]] as const)element.style.display=editing?"none":display;
        applyEdit.style.display=cancelEdit.style.display=editing?"":"none";
        applyEdit.disabled=cancelEdit.disabled=resetModifiers.disabled=!active;
        damage.disabled=!!editing&&!editing.item.damage&&editing.item.type!==ItemType.Launcher&&!(isJewellerySlot(editing.item.equipmentSlot)||editing.item.equipmentSlot===EquipmentSlot.Hands||editing.item.equipmentSlot===EquipmentSlot.Cloak);ac.disabled=!!editing&&editing.item.type!==ItemType.Armor;
        for(const [flag,control] of flagFields) if(isWeaponDamageFlag(flag)) control.disabled=!!editing&&editing.item.type!==ItemType.Weapon&&editing.item.type!==ItemType.Ammunition;
        search.placeholder = category === "All" ? "Search all items…" : `Search ${category.toLowerCase()}…`;
        results.replaceChildren();
        if (!matching.length) results.textContent = "No matching items. Try All or change your search.";
        for (const entry of matching.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)) {
            const row = document.createElement("div"); row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border:1px solid #535d67;border-radius:4px";
            const details = document.createElement("div"); details.style.cssText = "min-width:0;overflow-wrap:anywhere";
            const name = document.createElement("div"); name.textContent = ((entry.item.originalEgoId!==undefined||entry.item.originalArtifactId!==undefined)?entry.item.equipmentLabel:entry.item.name) + (entry.label.includes("(adapter)") ? " (adapter)" : ""); details.append(name);
            const meta = document.createElement("div"); meta.style.cssText = "font-size:11px;color:#aab2c0";
            meta.textContent = [entry.category, describeItem(entry.item), ...equipmentPropertyLabels(entry.item.equipmentProperties), originalArtifactActivation(entry.item.originalArtifactId)?.label].filter(Boolean).join(" · "); details.append(meta);
            const grant = document.createElement("button"); grant.type = "button"; grant.style.cssText = BUTTON_STYLE + ";flex-shrink:0";
            const gear = entry.item.type !== ItemType.Consumable && entry.item.type !== ItemType.Device;
            grant.textContent = gear && equip.checked ? "Equip" : "Add";
            grant.setAttribute("aria-label", `${grant.textContent} ${(entry.item.originalEgoId!==undefined||entry.item.originalArtifactId!==undefined)?entry.item.equipmentLabel:entry.item.name}`); grant.disabled = !active;
            grant.addEventListener("click", () => {
                if (!active) return;
                const amount = gear && entry.item.type!==ItemType.Ammunition ? 1 : Number(quantity.value);
                try {
                    if(editing)return;
                    const draft=gear?readFields():entry.item.type===ItemType.Device?{toHit:0,toDamage:0,toAC:0,known:!unknown.checked,cursed:false,equipmentProperties:undefined}:undefined;
                    if(entry.item.type===ItemType.Armor&&draft?.equipmentProperties?.flags?.some(isWeaponDamageFlag))throw new Error("Clear weapon brands/slays before granting armour.");
                    const config=draft&&(draft.toHit!==0||draft.toDamage!==0||draft.toAC!==0||!draft.known||draft.cursed||draft.equipmentProperties)?draft:undefined;
                    actions.give(entry.id, amount, gear && equip.checked,config);
                    feedback.textContent = gear && equip.checked ? `Equipped ${(entry.item.originalEgoId!==undefined||entry.item.originalArtifactId!==undefined)?entry.item.equipmentLabel:entry.item.name}.` : `Added ${amount} × ${(entry.item.originalEgoId!==undefined||entry.item.originalArtifactId!==undefined)?entry.item.equipmentLabel:entry.item.name}.`;
                } catch (error) { feedback.textContent = error instanceof Error ? error.message : String(error); }
                actions.onChange();
            });
            row.append(details, grant); results.append(row);
        }
        count.textContent = `${matching.length} items · Page ${page + 1} of ${pages}`;
        previous.disabled = !active || page === 0; next.disabled = !active || page + 1 >= pages;
    }
    return enabled => { if(!enabled&&active)endEdit();active = enabled; renderLoadout(); render(); };
}
