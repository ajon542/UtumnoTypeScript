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
        on(..._args:any[]) {return this;}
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
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { INVENTORY_LAYOUT } from "../src/rendering/InventoryLayout";

function getHud():any {
    const hud=Object.create(HudRenderer.prototype) as any;
    hud.inventoryWindow=new Container();
    hud.inventoryWindow.addChild(new Graphics()); // permanent backdrop
    hud.inventoryWindow.visible=true;
    hud.inventoryBackdrop=new Graphics();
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
    afterEach(()=>setOriginalMonsterMode(false));
    test("backpack weapon shows its dice AND a signed per-hit damage comparison",()=>{
        setOriginalMonsterMode(true);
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
