/** Pixel-layout smoke test for the real inventory rendering function.
 * No Pixi canvas required: capture the Text objects the HUD actually adds. */
jest.mock("pixi.js", () => {
    class Container {
        children:any[]=[];
        visible=true;
        scale={set:(_x:number,_y?:number)=>{}};
        position={x:0,y:0,set(x:number,y:number){this.x=x;this.y=y;}};
        anchor={set:(_x:number,_y?:number)=>{}};
        eventMode="none";
        roundRect(..._args:any[]) {return this;}
        rect(..._args:any[]) {return this;}
        fill(..._args:any[]) {return this;}
        stroke(..._args:any[]) {return this;}
        clear() {return this;}
        handlers: Record<string, () => void> = {};
        on(event: string, handler: () => void) {this.handlers[event] = handler; return this;}
        addChild(child:any) {this.children.push(child);return child;}
        removeChildAt(i:number) {return this.children.splice(i,1)[0];}
        destroy(..._args:any[]) {}
    }
    class Text extends Container {
        text:string;
        style:any;
        constructor(options:{text:string;style:any}) {super();this.text=options.text;this.style=options.style;}
    }
    class Sprite extends Container {
        texture:any;
        constructor(texture:any){super();this.texture=texture;}
    }
    return {Container,Graphics:Container,Text,Sprite,Texture:class {},Assets:{get:()=>undefined}};
});
import { Container, Graphics, Text } from "pixi.js";
import { HudRenderer } from "../src/rendering/HudRenderer";
import { Item, ItemType } from "../src/items/Item";
import { EquipmentSlot } from "../src/items/EquipmentSlot";
import { INVENTORY_LAYOUT } from "../src/rendering/InventoryLayout";
import { Player } from "../src/entities/Player";
import { characterSummary, formatCharacterStat } from "../src/rendering/CharacterSummary";

function getHud():any {
    const hud=Object.create(HudRenderer.prototype) as any;
    hud.inventoryWindow=new Container();
    hud.inventoryWindow.addChild(new Graphics()); // permanent backdrop
    hud.inventoryWindow.visible=true;
    hud.inventoryBackdrop=new Graphics();
    hud.inventoryText=new Text({text:"",style:{}});
    hud.selectedInventoryTab="inventory";
    hud.characterDepth=10;
    hud.inventoryHeroFrames=[];
    hud.itemIconCache=new Map();
    hud.lastArmorSlots={};
    hud.shopScreenWidth=1024;
    hud.shopScreenHeight=700;
    hud.inventoryPage=0;
    hud.selectedInventoryIndex=0;
    hud.selectedEquipment=null;
    hud.comparisonPlayer={level:1,strengthIndex:17,dexterityIndex:16,equippedArmorSlots:{}};
    return hud;
}

describe("M2.39.46a inventory presentation",()=>{
    
    test("backpack weapon shows its dice AND a signed per-hit damage comparison",()=>{
        const hud=getHud();
        const equipped=new Item("Basic Blade",ItemType.Weapon,{damage:{count:1,sides:4,bonus:0}});
        const alternative=new Item("Heavy Blade",ItemType.Weapon,{damage:{count:2,sides:5,bonus:0}});
        hud.updateInventory([alternative],equipped,undefined,{});
        const labels=(hud.inventoryWindow.children as any[]).filter(node=>node instanceof Text);
        const cardLabels=labels.filter(node=>node.position.x===442);
        expect(cardLabels.some(node=>node.text.includes("DMG 2d5"))).toBe(true);
        expect(cardLabels.some(node=>/^\+\d+(?:\.\d+)? DMG$/.test(node.text))).toBe(true);
        const attackSpeed=labels.find(node=>node.text.startsWith("Attack speed:"));
        if (!attackSpeed) throw new Error("Expected an Attack speed label in inventory details");
        expect(attackSpeed.position.y).toBe(INVENTORY_LAYOUT.footerSpeed.y);
        expect(attackSpeed.position.y+attackSpeed.style.fontSize).toBeLessThan(INVENTORY_LAYOUT.footer.bottom);
    });

    test("shield slot and its label don't enter the description panel",()=>{
        const hud=getHud();
        const shield=new Item("Small Metal Shield",ItemType.Armor,{defense:3,equipmentSlot:EquipmentSlot.OffHand});
        const slots={[EquipmentSlot.OffHand]:shield};
        hud.updateInventory([shield],undefined,undefined,slots);
        const labels=(hud.inventoryWindow.children as any[]).filter(node=>node instanceof Text);
        const slotLabel=labels.find(node=>node.text==="SHIELD");
        if (!slotLabel) throw new Error("Expected a SHIELD label in the equipment panel");
        expect(slotLabel.position.y).toBe(INVENTORY_LAYOUT.shield.labelY);
        expect(slotLabel.position.y+slotLabel.style.fontSize).toBeLessThan(INVENTORY_LAYOUT.equipment.bottom);
        const itemName=labels.find(node=>node.text==="Small Metal Shield");
        if (!itemName) throw new Error("Expected the selected shield name in inventory details");
        expect(itemName.position.y).toBe(INVENTORY_LAYOUT.footerName.y);
    });
});

function clickTab(hud: any, label: string): void {
    const nodes = hud.inventoryWindow.children as any[];
    const index = nodes.findIndex(node => node instanceof Text && node.text === label);
    if (index < 1) throw new Error(`Missing tab: ${label}`);
    nodes[index - 1].handlers.pointertap();
}
function statLabel(hud: any, x: number, y: number): any {
    return hud.inventoryWindow.children.find((node: any) => node instanceof Text && node.position.x === x && node.position.y === y);
}

describe("M2.39.48b2 character tab", () => {
    test("last clicked tab persists through reopening and redraws", () => {
        const hud = getHud(), player = new Player(1, 1);
        hud.setEquipmentComparisonPlayer(player);
        hud.updateInventory([]);
        expect(hud.isCharacterTabActive).toBe(false);
        clickTab(hud, "Character");
        expect(hud.isCharacterTabActive).toBe(true);
        expect(hud.inventoryWindow.children.some((node: any) => node.text === "ATTRIBUTES")).toBe(true);
        hud.hideInventory();
        hud.toggleInventory([]);
        expect(hud.isCharacterTabActive).toBe(true);
        hud.updateInventory([]);
        expect(hud.isCharacterTabActive).toBe(true);
        clickTab(hud, "Inventory");
        hud.toggleInventory([]); // close
        hud.toggleInventory([]); // reopen
        expect(hud.isCharacterTabActive).toBe(false);
        expect(hud.inventoryWindow.children.some((node: any) => node.text === "BACKPACK")).toBe(true);
    });

    test("drain and restoration display actual current and maximum stats with appropriate colors", () => {
        const hud = getHud(), player = new Player(1, 1);
        hud.setEquipmentComparisonPlayer(player);
        hud.updateInventory([]);
        clickTab(hud, "Character");
        const maximum = player.currentStats.str;
        const originalColor = statLabel(hud, 239, 190).style.fill;
        expect(statLabel(hud, 239, 190).text).toBe(formatCharacterStat(maximum));
        hud.hideInventory();
        player.applyOriginalStatDrain("STR", () => 0);
        hud.toggleInventory([]);
        expect(statLabel(hud, 239, 190).text).toBe(formatCharacterStat(player.currentStats.str));
        expect(statLabel(hud, 311, 190).text).toBe(formatCharacterStat(maximum));
        expect(statLabel(hud, 239, 190).style.fill).toBe(0xf18b83);
        hud.hideInventory();
        player.restoreOriginalStat("STR");
        hud.toggleInventory([]);
        expect(statLabel(hud, 239, 190).text).toBe(formatCharacterStat(maximum));
        expect(statLabel(hud, 239, 190).style.fill).toBe(originalColor);
    });

    test("identification uses backpack temporarily and cannot switch away from its target selection", () => {
        const hud = getHud();
        hud.setEquipmentComparisonPlayer(new Player(1, 1));
        hud.updateInventory([]);
        clickTab(hud, "Character");
        hud.setIdentifyingTarget(true);
        hud.updateInventory([]);
        expect(hud.isCharacterTabActive).toBe(false);
        expect(hud.inventoryWindow.children.some((node: any) => node.text === "SELECT UNKNOWN ITEM")).toBe(true);
        expect(hud.inventoryWindow.children.some((node: any) => node.text === "Character")).toBe(false);
        hud.setIdentifyingTarget(false);
        hud.updateInventory([]);
        expect(hud.isCharacterTabActive).toBe(true);
    });

    test("summary uses original stat notation, actual equipment and independent active effects", () => {
        expect(formatCharacterStat(18)).toBe("18");
        expect(formatCharacterStat(23)).toBe("18/05");
        expect(formatCharacterStat(48)).toBe("18/30");
        const player = new Player(1, 1);
        const before = characterSummary(player);
        const weapon = new Item("Test blade", ItemType.Weapon, {damage:{count:1,sides:6,bonus:2}});
        player.addItem(weapon);
        player.equipItem(weapon);
        player.fireOppositionRemainingMs = 1800;
        player.coldOppositionRemainingMs = 2900;
        player.fearRemainingMs = 3000;
        const after = characterSummary(player);
        expect(after.averageDamage).toBeGreaterThan(before.averageDamage);
        expect(after.armorClass).toBe(player.defensePower);
        expect(after.effects).toEqual([
            {label:"Afraid 3s",harmful:true}, {label:"Resist fire 2s",harmful:false}, {label:"Resist cold 3s",harmful:false}
        ]);
    });
});
