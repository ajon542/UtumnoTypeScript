import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { canWalkAt } from "./StairCollision";
import { originalObjectAttempts } from "../data/OriginalPopulationRules";

import { GroundItem } from "../entities/GroundItem";
import { Monster, MonsterType } from "../entities/Monster";
import { Player } from "../entities/Player";
import { GroundItemRendererManager } from "../rendering/GroundItemRendererManager";
import { LootSystem } from "./LootSystem";
import { Item, ItemType } from "../items/Item";
import { originalDeviceKind } from "../data/OriginalDeviceData";
import { ORIGINAL_ENERGY_STEP_MS } from "./OriginalEnergy";
import { cloneStockItem } from "../items/ItemFactory";
import { LootDrop } from "../items/LootDrop";
import { originalFloorItemDestroyed, type DestroyedFloorStack } from "./OriginalFloorElements";
import type { ProjectionElement, ProjectionPoint } from "./OriginalProjection";

export class GroundItemSystem {
    private readonly lootSystem = new LootSystem();
    private groundItems: GroundItem[] = [];
    private deviceRechargeElapsedMs=0;
    // Only manually discarded/overflow piles are protected, not unrelated loot.
    private readonly discarded = new Set<GroundItem>();
    public get artifacts(){return this.lootSystem.artifacts;}

    constructor(private readonly renderers: GroundItemRendererManager) {}

    /** Occupancy used when reserving naked floor for original traps. */
    public listPositions(): {x: number; y: number}[] {
        return this.groundItems.map(item => ({x: item.x, y: item.y}));
    }

    public advanceDeviceRecharge(deltaMs:number):void {
        this.deviceRechargeElapsedMs+=Math.max(0,deltaMs);
        const turnMs=10*ORIGINAL_ENERGY_STEP_MS;
        const turns=Math.floor(this.deviceRechargeElapsedMs/turnMs);
        if(!turns)return;
        this.deviceRechargeElapsedMs-=turns*turnMs;
        for(const pile of this.groundItems)for(const item of pile.loot.items)
            if(item.type===ItemType.Device&&originalDeviceKind(item.originalKindId)?.category==="rod"&&item.devicePval)item.devicePval=Math.max(0,item.devicePval-turns);
    }
    public listItems(): readonly GroundItem[] {
        return this.groundItems;
    }

    public updateVisibility(level: DungeonLevel, blind = false): void { this.renderers.updateVisibility(level,blind); }

    public clear(): void {
        for(const ground of this.groundItems)for(const item of ground.loot.items)this.artifacts.preserveAbandoned(item);
        this.groundItems = [];
        this.discarded.clear();
        this.renderers.clear();
    }

    /** Original generate.cpp uses room objects (mean 9), general objects (3), gold (3). */
    public populateFloor(level: DungeonLevel, player: Player, monsters: readonly Monster[]): void {
        this.renderers.setLevel(level);
        if (level.depth === 0) return;
        const occupied = new Set<string>([`${player.x},${player.y}`, ...monsters.map(m=>`${m.x},${m.y}`)]);
        const rooms = new Set<string>();
        for (const room of level.rooms) {
            for (let y=room.y;y<room.y+room.height;y++) for(let x=room.x;x<room.x+room.width;x++) rooms.add(`${x},${y}`);
        }
        const candidates: {x:number;y:number;room:boolean}[]=[];
        for(let y=1;y<level.height-1;y++) for(let x=1;x<level.width-1;x++) {
            if(level.getTile(x,y)?.type!==TileType.Floor || !canWalkAt(level,x,y) || occupied.has(`${x},${y}`)) continue;
            candidates.push({x,y,room:rooms.has(`${x},${y}`)});
        }
        const place=(count:number,roomOnly:boolean,gold:boolean)=>{
            for(let i=0;i<count;i++) {
                const pool=roomOnly?candidates.filter(c=>c.room):candidates;
                if(!pool.length) break;
                const position=pool[Math.floor(Math.random()*pool.length)];
                candidates.splice(candidates.indexOf(position),1);
                const allocated=gold?null:this.lootSystem.generateOriginalAllocatedItem(level.depth);
                // Unsupported original categories still consume their original
                // allocation attempt; they do not become replacement equipment.
                if(!gold && !allocated)continue;
                const loot:LootDrop=gold?{gold:Math.max(1,Math.floor((level.depth+1)*(1+Math.random()*4))),items:[]}:
                    {gold:0,items:[allocated!]};
                const item=new GroundItem(position.x,position.y,loot);
                this.groundItems.push(item);
                this.renderers.add(item);
            }
        };
        place(originalObjectAttempts(9),true,false);
        place(originalObjectAttempts(3),false,false);
        place(originalObjectAttempts(3),false,true);
    }

    public drop(monster: Monster, depth: number): void {
        if (monster.originalReproduced) return; // Source get_spawned(): no generated treasure.
        const loot = this.lootSystem.generateLoot(depth, monster.type);
        const groundItem = new GroundItem(monster.x, monster.y, loot);

        if (groundItem.isEmpty) return;

        this.groundItems.push(groundItem);
        this.renderers.add(groundItem);

        console.log(
            `[UTUMNO][BALANCE][LOOT][DROP] ${MonsterType[monster.type]} | Gold ${loot.gold} | Items ${loot.items.map(item => item.name).join(", ") || "none"}`
        );
    }

    public pickup(player: Player, depth: number): (LootDrop & {blocked?: boolean}) | null {
        for (const pile of this.discarded) {
            if (pile.x !== player.x || pile.y !== player.y) this.discarded.delete(pile);
        }
        const bags = this.groundItems.filter(
            item => item.x === player.x && item.y === player.y && !this.discarded.has(item)
        );

        if (bags.length === 0) return null;

        const collected: LootDrop & {blocked?: boolean} = {
            gold: 0,
            items: []
        };

        for (const groundItem of bags) {
            player.addGold(groundItem.loot.gold);
            collected.gold += groundItem.loot.gold;

            groundItem.loot.gold=0;
            groundItem.loot.items=groundItem.loot.items.filter(item=>{
                const entry=player.addItem(item);
                if (!entry) { collected.blocked=true; return true; }
                // Keep the pickup notification quantity independent of later merges.
                const earlier=collected.items.indexOf(entry);
                if (entry!==item && earlier>=0) {
                    collected.items[earlier]=Object.assign(cloneStockItem(entry),{quantity:entry.quantity-item.quantity});
                }
                collected.items.push(item);
                return false;
            });
            if (groundItem.isEmpty) {
                this.groundItems=this.groundItems.filter(item=>item!==groundItem);
                this.renderers.remove(groundItem);
            }
        }

        return collected.gold || collected.items.length || collected.blocked ? collected : null;
    }

    /** PROJECT_ITEM resolves before PROJECT_KILL; every vulnerable stack on
     * an affected grid is destroyed, even if it was previously discarded. */
    public destroyProjectedItems(cells:readonly ProjectionPoint[],element:ProjectionElement,
        visible:(pile:GroundItem)=>boolean): DestroyedFloorStack[] {
        const affected=new Set(cells.map(c=>`${c.x},${c.y}`));
        const destroyed:DestroyedFloorStack[]=[];
        this.groundItems=this.groundItems.filter(pile=>{
            if(!affected.has(`${pile.x},${pile.y}`))return true;
            pile.loot.items=pile.loot.items.filter(item=>{
                if(!originalFloorItemDestroyed(item,element))return true;
                destroyed.push({x:pile.x,y:pile.y,kindId:item.originalKindId,quantity:item.quantity,visible:visible(pile)});
                return false;
            });
            if(!pile.loot.items.length)pile.detectedObjects=false;
            if(!pile.isEmpty)return true;
            this.discarded.delete(pile);this.renderers.remove(pile);return false;
        });
        return destroyed;
    }

    public dropLoot(x: number, y: number, loot: LootDrop): void {
        const pile=new GroundItem(x,y,loot);
        if (pile.isEmpty) return;
        this.groundItems.push(pile);
        this.renderers.add(pile);
    }

    public dropDiscarded(x: number, y: number, item: Item): void {
        const pile = new GroundItem(x, y, {gold: 0, items: [item]});
        this.discarded.add(pile);
        this.groundItems.push(pile);
        this.renderers.add(pile);
    }

    public dropItem(player: Player, item: Item, quantity = 1): boolean {
        if (!player.inventory.includes(item) || player.isEquipped(item) ||
            !Number.isSafeInteger(quantity) || quantity < 1 || quantity > item.quantity) return false;
        const droppedItem = quantity === item.quantity ? item : cloneStockItem(item);
        if (!player.removeItem(item, quantity)) return false;
        droppedItem.quantity = quantity;
        this.dropDiscarded(player.x, player.y, droppedItem);
        return true;
    }
}
