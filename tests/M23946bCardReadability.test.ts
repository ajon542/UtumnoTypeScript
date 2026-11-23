/** Regression: item-card labels must stay inside the card, with visible padding. */
jest.mock("pixi.js", () => {
    class Container {
        children:any[]=[]; visible=true;
        scale={set:(_x:number,_y?:number)=>{}};
        position={x:0,y:0,set(x:number,y:number){this.x=x;this.y=y;}};
        anchor={set:(_x:number,_y?:number)=>{}};
        roundRect(..._args:any[]){return this;} rect(..._args:any[]){return this;}
        fill(..._args:any[]){return this;} stroke(..._args:any[]){return this;}
        clear(){return this;} on(..._args:any[]){return this;}
        addChild(child:any){this.children.push(child);return child;}
        removeChildAt(i:number){return this.children.splice(i,1)[0];}
        destroy(..._args:any[]){}
    }
    class Text extends Container {
        text:string; style:any;
        constructor(options:{text:string;style:any}){super();this.text=options.text;this.style=options.style;}
    }
    class Sprite extends Container {texture:any;constructor(texture:any){super();this.texture=texture;}}
    return {Container,Graphics:Container,Text,Sprite,Texture:class {},Assets:{get:()=>undefined}};
});
import {Container, Graphics, Text} from "pixi.js";
import {HudRenderer} from "../src/rendering/HudRenderer";
import {Item, ItemType} from "../src/items/Item";
import {EquipmentSlot} from "../src/items/EquipmentSlot";
import {setOriginalMonsterMode} from "../src/data/OriginalMonsterMode";

function hud():any {
    const instance=Object.create(HudRenderer.prototype) as any;
    instance.inventoryWindow=new Container();instance.inventoryWindow.addChild(new Graphics());
    instance.inventoryWindow.visible=true;instance.inventoryBackdrop=new Graphics();
    instance.inventoryHeroFrames=[];instance.itemIconCache=new Map();instance.lastArmorSlots={};
    instance.shopScreenWidth=1024;instance.shopScreenHeight=700;
    instance.inventoryPage=0;instance.selectedInventoryIndex=0;instance.selectedEquipment=null;
    instance.comparisonPlayer={level:1,strengthIndex:17,dexterityIndex:16,equippedArmorSlots:{}};
    return instance;
}

describe("M2.39.46b readable item cards",()=>{
    afterEach(()=>setOriginalMonsterMode(false));
    test("weapon dice and comparison are separated and padded from card edges",()=>{
        setOriginalMonsterMode(true);
        const view=hud();
        const equipped=new Item("Long Sword",ItemType.Weapon,{damage:{count:2,sides:5,bonus:0}});
        const weak=new Item("Dagger",ItemType.Weapon,{damage:{count:1,sides:4,bonus:0}});
        view.updateInventory([weak],equipped,undefined,{});
        const texts=(view.inventoryWindow.children as any[]).filter(node=>node instanceof Text && node.position.x===442);
        const dice=texts.find(node=>node.text==="DMG 1d4");
        const delta=texts.find(node=>/^-[\d.]+ DMG$/.test(node.text));
        if (!dice || !delta) throw new Error("Weapon dice/comparison missing");
        expect(dice.style.fontSize).toBeGreaterThanOrEqual(12);
        expect(delta.style.fontSize).toBeGreaterThanOrEqual(12);
        expect(delta.position.y).toBeGreaterThanOrEqual(dice.position.y+dice.style.fontSize+5);
        expect(delta.position.y+delta.style.fontSize).toBeLessThanOrEqual(124+79-6);
    });
    test("armour comparison has bottom padding",()=>{
        const view=hud();
        const shield=new Item("Shield",ItemType.Armor,{defense:3,equipmentSlot:EquipmentSlot.OffHand});
        view.updateInventory([shield],undefined,undefined,{});
        const delta=(view.inventoryWindow.children as any[]).find(node=>node instanceof Text && node.text==="+3 DEF");
        if (!delta) throw new Error("Armour comparison missing");
        expect(delta.position.y+delta.style.fontSize).toBeLessThanOrEqual(124+79-6);
    });
});
