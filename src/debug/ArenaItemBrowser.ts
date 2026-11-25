import { ARENA_ITEMS, type ArenaProfile, type ArenaGearOptions } from "../systems/ArenaProfile";
import { EquipmentSlot } from "../items/EquipmentSlot";
import { ItemType, type Item } from "../items/Item";

const CATEGORIES = ["All", "Weapons", "Head", "Body", "Hands", "Legs", "Feet", "Shields", "Cloaks", "Potions", "Scrolls", "Supplies"] as const;
type Category = typeof CATEGORIES[number];
const SLOT_CATEGORY: Partial<Record<EquipmentSlot, Category>> = {
    [EquipmentSlot.Head]: "Head", [EquipmentSlot.Chest]: "Body", [EquipmentSlot.Hands]: "Hands",
    [EquipmentSlot.Legs]: "Legs", [EquipmentSlot.Feet]: "Feet", [EquipmentSlot.OffHand]: "Shields", [EquipmentSlot.Cloak]: "Cloaks"
};
const PAGE_SIZE = 8;
const BUTTON_STYLE = "background:#334052;color:#fff0ce;border:1px solid #8a754f;padding:7px 10px;cursor:pointer;border-radius:4px;font:inherit";

function categoryOf(item: Item): Category {
    if (item.type === ItemType.Weapon) return "Weapons";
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
    if (entry.id === "starting:shield" || entry.id.startsWith("weapon:")) return [];
    if (entry.id.startsWith("wearable:") && entry.create()?.equipmentSlot !== EquipmentSlot.Legs) return [];
    const item = entry.create();
    return item ? [{ id: entry.id, label: entry.label, item, category: categoryOf(item) }] : [];
}).sort((a, b) => a.item.name.localeCompare(b.item.name) || a.id.localeCompare(b.id));

function describeItem(item: Item): string {
    if (item.type === ItemType.Weapon && item.damage) {
        const { count, sides, bonus } = item.damage;
        return `${count}d${sides}${bonus ? (bonus > 0 ? `+${bonus}` : bonus) : ""} damage · ${item.toHit >= 0 ? "+" : ""}${item.toHit} hit`;
    }
    if (item.type === ItemType.Armor) return `${item.defense} DEF` + (item.originalKindId !== undefined && item.defense !== item.originalBaseDefense ? ` (${item.originalBaseDefense} base, ${item.defense-item.originalBaseDefense>=0?"+":""}${item.defense-item.originalBaseDefense} bonus)` : "");
    return "";
}

interface ItemBrowserActions {
    give(id: string, quantity: number, equip: boolean, gear?:ArenaGearOptions): void;
    profile(): ArenaProfile;
    onChange(): void;
}

/** Bounded, searchable equipment browser; all mutations go through the arena adapter. */
export function buildArenaItemBrowser(panel: HTMLElement, feedback: HTMLElement, actions: ItemBrowserActions): (active: boolean) => void {
    let category: Category = "Weapons", page = 0, active = false;
    const root = document.createElement("div");
    root.style.cssText = "display:grid;gap:10px;margin:10px 0";
    panel.append(root);
    const loadout = document.createElement("div");
    loadout.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:5px;font-size:12px;color:#c4e6ae";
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
    const quantityLabel = document.createElement("label"); quantityLabel.textContent = "Consumable quantity ";
    const quantity = document.createElement("input"); quantity.type = "number"; quantity.min = "1"; quantity.max = "99"; quantity.step = "1"; quantity.value = "1";
    quantity.style.cssText = "width:60px;background:#0c131c;color:white;border:1px solid #8a754f;padding:5px;font:inherit";
    quantityLabel.append(quantity); options.append(equipLabel, quantityLabel); root.append(options);
    const custom=document.createElement("details"); const summary=document.createElement("summary"); summary.textContent="Custom gear modifiers (relative to base)"; custom.append(summary);
    const modifiers=document.createElement("div");modifiers.style.cssText="display:flex;flex-wrap:wrap;gap:10px";custom.append(modifiers);
    const field=(name:string)=>{const label=document.createElement("label");label.textContent=name+" ";const n=document.createElement("input");n.type="number";n.min="-50";n.max="50";n.value="0";n.style.cssText="width:60px";label.append(n);modifiers.append(label);return n;};
    const hit=field("To-hit"),damage=field("To-damage"),ac=field("AC bonus");
    const check=(name:string)=>{const label=document.createElement("label");label.textContent=name+" ";const c=document.createElement("input");c.type="checkbox";label.append(c);modifiers.append(label);return c;};
    const unknown=check("Unidentified"),curse=check("Cursed");root.append(custom,feedback);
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
        const slots: Array<[string, string | undefined]> = [["Weapon", profile.weapon?.name]];
        for (const [slot, label] of Object.entries(SLOT_CATEGORY)) {
            slots.push([label!, profile.armour.find(item => item.equipmentSlot === slot)?.name]);
        }
        for (const [label, name] of slots) {
            const cell = document.createElement("span"); cell.textContent = `${label}: ${name ?? "Empty"}`;
            cell.style.cssText = "overflow-wrap:anywhere"; loadout.append(cell);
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
        search.placeholder = category === "All" ? "Search all items…" : `Search ${category.toLowerCase()}…`;
        results.replaceChildren();
        if (!matching.length) results.textContent = "No matching items. Try All or change your search.";
        for (const entry of matching.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)) {
            const row = document.createElement("div"); row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border:1px solid #535d67;border-radius:4px";
            const details = document.createElement("div"); details.style.cssText = "min-width:0;overflow-wrap:anywhere";
            const name = document.createElement("div"); name.textContent = entry.item.name + (entry.label.includes("(adapter)") ? " (adapter)" : ""); details.append(name);
            const meta = document.createElement("div"); meta.style.cssText = "font-size:11px;color:#aab2c0";
            meta.textContent = [entry.category, describeItem(entry.item)].filter(Boolean).join(" · "); details.append(meta);
            const grant = document.createElement("button"); grant.type = "button"; grant.style.cssText = BUTTON_STYLE + ";flex-shrink:0";
            const gear = entry.item.type !== ItemType.Consumable;
            grant.textContent = gear && equip.checked ? "Equip" : "Add";
            grant.setAttribute("aria-label", `${grant.textContent} ${entry.item.name}`); grant.disabled = !active;
            grant.addEventListener("click", () => {
                if (!active) return;
                const amount = gear ? 1 : Number(quantity.value);
                try {
                    const config=gear&&(Number(hit.value)!==0||Number(damage.value)!==0||Number(ac.value)!==0||unknown.checked||curse.checked)?{toHit:Number(hit.value),toDamage:Number(damage.value),toAC:Number(ac.value),known:!unknown.checked,cursed:curse.checked}:undefined;
                    actions.give(entry.id, amount, gear && equip.checked,config);
                    feedback.textContent = gear && equip.checked ? `Equipped ${entry.item.name}.` : `Added ${amount} × ${entry.item.name}.`;
                } catch (error) { feedback.textContent = error instanceof Error ? error.message : String(error); }
                actions.onChange();
            });
            row.append(details, grant); results.append(row);
        }
        count.textContent = `${matching.length} items · Page ${page + 1} of ${pages}`;
        previous.disabled = !active || page === 0; next.disabled = !active || page + 1 >= pages;
    }
    return enabled => { active = enabled; renderLoadout(); render(); };
}
