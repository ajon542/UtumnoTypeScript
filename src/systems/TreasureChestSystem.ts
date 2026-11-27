import { chestSpawnChance } from "../data/RoomContentConfig";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { TreasureChest } from "../entities/TreasureChest";
import { TreasureChestRendererManager } from "../rendering/TreasureChestRendererManager";
import { Item } from "../items/Item";
import { LootDrop } from "../items/LootDrop";
import { rollChestGold, rollChestEquipment } from "../data/ChestRewardConfig";
import { LootSystem } from "./LootSystem";
import { listChestSpawnPositions } from "./DungeonContentPlacement";
import { originalFloorTypeVulnerable } from "./OriginalFloorElements";
import type { ProjectionElement, ProjectionPoint } from "./OriginalProjection";

export class TreasureChestSystem {
    private chests: TreasureChest[] = [];
    private readonly lootSystem = new LootSystem();

    constructor(private readonly renderers: TreasureChestRendererManager) {}

    /** Occupancy used when reserving naked floor for original traps. */
    public listPositions(): {x: number; y: number}[] {
        return this.chests.map(chest => ({x: chest.x, y: chest.y}));
    }

    public listChests(): readonly TreasureChest[] {
        return this.chests;
    }

    public clear(): void {
        this.chests = [];
        this.renderers.clear();
    }

    public spawn(level: DungeonLevel, player: Player, monsters: Monster[]): void {
        if (level.depth === 0) return;

        for (const room of level.rooms) {
            const chance = chestSpawnChance(room.type);
            if (Math.random() >= chance) continue;

            const positions = listChestSpawnPositions(level, room, player, monsters, this.chests);

            if (positions.length === 0) continue;

            const position = positions[Math.floor(Math.random() * positions.length)];
            const chest = new TreasureChest(position.x, position.y);

            this.chests.push(chest);
            this.renderers.add(chest, level);
        }
    }

    public open(chest: TreasureChest, player: Player, depth: number): LootDrop & {overflow: Item[]} {
        const gold = rollChestGold(depth);
        const items: Item[] = [];
        const overflow: Item[] = [];

        player.addGold(gold);

        if (rollChestEquipment()) {
            const item = this.lootSystem.generateItem(depth);
            if (player.addItem(item)) items.push(item);
            else overflow.push(item);
        }

        this.chests = this.chests.filter(existing => existing !== chest);
        this.renderers.remove(chest);

        return { gold, items, overflow };
    }

    /** Source TV_CHEST hates acid and fire; no reward is generated on destruction. */
    public destroyProjectedChests(cells:readonly ProjectionPoint[],element:ProjectionElement):TreasureChest[] {
        if(!originalFloorTypeVulnerable(7,element))return [];
        const affected=new Set(cells.map(c=>`${c.x},${c.y}`));
        const destroyed=this.chests.filter(c=>affected.has(`${c.x},${c.y}`));
        this.chests=this.chests.filter(c=>!affected.has(`${c.x},${c.y}`));
        for(const chest of destroyed)this.renderers.remove(chest);
        return destroyed;
    }

    public getChestAt(x: number, y: number): TreasureChest | undefined {
        return this.chests.find(chest => chest.x === x && chest.y === y);
    }

    public updateVisibility(level: DungeonLevel, blind = false): void {
        this.renderers.updateVisibility(level,blind);
    }
}