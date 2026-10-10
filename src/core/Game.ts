import { Application, Container } from "pixi.js";
import { DungeonGenerator } from "../dungeon/DungeonGenerator";
import { TownGenerator, TownShopType } from "../dungeon/TownGenerator";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType, VisibilityState } from "../dungeon/Tile";
import { Player } from "../entities/Player";
import { Camera } from "../rendering/Camera";
import { DungeonRenderer } from "../rendering/DungeonRenderer";
import { EntityRenderer, Direction } from "../rendering/EntityRenderer";
import { MovementSystem } from "../systems/MovementSystem";
import { HudRenderer } from "../rendering/HudRenderer";
import { Monster, MonsterType } from "../entities/Monster";
import { MonsterSpawner } from "../systems/MonsterSpawner";
import { CombatSystem } from "../systems/CombatSystem";
import { MonsterSystem } from "../systems/MonsterSystem";
import { VisibilitySystem } from "../systems/VisibilitySystem";
import { DebugSystem } from "../systems/DebugSystem";
import { GroundItem } from "../entities/GroundItem";
import { LootSystem } from "../systems/LootSystem";
import { TILE_SIZE } from "../core/GameConfig";
import { Shop } from "../shops/Shop";
import { Item, ItemType, ItemRarity } from "../items/Item";
import { PathfindingSystem } from "../systems/PathfindingSystem";

export class Game {
    private readonly world = new Container();
    private readonly generator = new DungeonGenerator();
    private readonly townGenerator = new TownGenerator();
    private readonly monsterSpawner = new MonsterSpawner();
    private readonly hud = new HudRenderer();
    private readonly combatSystem = new CombatSystem();
    private readonly debugSystem = new DebugSystem();
    private readonly lootSystem = new LootSystem();
    private groundItems: GroundItem[] = [];
    private level!: DungeonLevel;
    private player!: Player;
    private playerRenderer!: EntityRenderer;
    private movementSystem!: MovementSystem;
    private monsterSystem!: MonsterSystem;
    private visibilitySystem!: VisibilitySystem;
    private dungeonRenderer!: DungeonRenderer;
    private camera!: Camera;
    private monsters: Monster[] = [];
    private readonly monsterRenderers = new Map<Monster, EntityRenderer>();
    private readonly groundItemRenderers = new Map<GroundItem, EntityRenderer>();
    private playerInitialized = false;
    private depth = 1;
    private isGameOver = false;
    private monsterUpdateTimer = 0;
    private playerAttackCooldown = 0;
    private readonly playerAttackInterval = 500;
    private readonly heldMovementKeys = new Set<string>();
    private playerMovementTimer = 0;
    private readonly playerMovementInterval = 150; // Temporary value for testing
    private pendingMovementKey: string | null = null;
    private mouseDestination: { x: number; y: number } | null = null;
    private pathfinding!: PathfindingSystem;
    private activeShop: Shop | null = null;
    private shopMode: "buy" | "sell" = "buy";
    private readonly shops = new Map<TownShopType, Shop>([
        [
            TownShopType.Weaponsmith,
            new Shop(
                "Weaponsmith",
                [ItemType.Weapon],
                [
                    new Item("Iron Sword", ItemType.Weapon, ItemRarity.Common, 3),
                    new Item("Steel Sword", ItemType.Weapon, ItemRarity.Uncommon, 5),
                    new Item("Knight's Blade", ItemType.Weapon, ItemRarity.Rare, 8)
                ]
            )
        ],
        [
            TownShopType.Armoury,
            new Shop(
                "Armoury",
                [ItemType.Armor],
                [
                    new Item("Leather Armour", ItemType.Armor, ItemRarity.Common, 2),
                    new Item("Chainmail", ItemType.Armor, ItemRarity.Uncommon, 4),
                    new Item("Plate Armour", ItemType.Armor, ItemRarity.Rare, 7)
                ]
            )
        ],
        [
            TownShopType.GeneralStore,
            new Shop(
                "General Store",
                [ItemType.Weapon, ItemType.Armor],
                [
                    new Item("Wooden Club", ItemType.Weapon, ItemRarity.Common, 1),
                    new Item("Padded Armour", ItemType.Armor, ItemRarity.Common, 1)
                ]
            )
        ],
        [
            TownShopType.Alchemist,
            new Shop(
                "Alchemist",
                [ItemType.Consumable],
                [
                    new Item("Health Potion", ItemType.Consumable, ItemRarity.Common, 25),
                    new Item("Health Potion", ItemType.Consumable, ItemRarity.Common, 25),
                    new Item("Health Potion", ItemType.Consumable, ItemRarity.Common, 25),
                    new Item("Health Potion", ItemType.Consumable, ItemRarity.Common, 25)
                ]
            )
        ]
    ]);

    constructor(
        private readonly app: Application
    ) {
        this.app.stage.addChild(this.world);
        this.app.stage.addChild(this.hud);
        this.loadLevel(this.depth);
        this.app.ticker.add((ticker) => {
            this.updateRealtime(ticker.deltaMS);
        });
        this.setupInput();
    }

    private updateRealtime(deltaMs: number): void {
        if (this.isGameOver) {
            return;
        }
        this.playerAttackCooldown = Math.max(0, this.playerAttackCooldown - deltaMs);
        this.playerMovementTimer = Math.max(0, this.playerMovementTimer - deltaMs);
        if (!this.activeShop && !this.hud.isInventoryOpen && this.playerMovementTimer <= 0) {
            const heldKeys = Array.from(this.heldMovementKeys);
            const key = this.pendingMovementKey
                ?? heldKeys[heldKeys.length - 1];
            this.pendingMovementKey = null;
            if (key) {
                this.handleMovementKey(key);
                this.playerMovementTimer = this.playerMovementInterval;
            } else if (this.mouseDestination) {
                this.followMouseDestination();
                this.playerMovementTimer = this.playerMovementInterval;
            }
        }
        this.player.updateRegeneration(Math.min(deltaMs, 100));
        this.monsterUpdateTimer += deltaMs;
        if (this.monsterUpdateTimer < 500) {
            return;
        }
        this.monsterUpdateTimer = 0;
        this.updateMonsters();
    }

    private loadLevel(
        depth: number,
        enteringFrom: "up" | "down" = "up"
    ): void {
        this.activeShop = null;
        this.mouseDestination = null;
        this.hud.hideShop();
        this.hud.hideGameOver();
        this.world.removeChildren();
        this.groundItems = [];
        this.groundItemRenderers.clear();
        this.level = depth === 0
            ? this.townGenerator.generate()
            : this.generator.generate(60, 40, depth)
        const spawnRoom =
            enteringFrom === "up"
                ? this.level.rooms[0]
                : this.level.rooms[this.level.rooms.length - 1];
        if (!spawnRoom) {
            throw new Error("Dungeon generation produced no rooms.");
        }
        if (!this.playerInitialized) {
            this.player = new Player(
                spawnRoom.centerX,
                spawnRoom.centerY
            );
            this.player.addGold(1000);
            this.playerInitialized = true;
        } else {
            this.player.x = spawnRoom.centerX;
            this.player.y = spawnRoom.centerY;
        }
        if (depth === 0) {
            this.player.x = 20;
            this.player.y = 19;
        }
        this.updateHud();
        console.log(
            `[BALANCE][DEPTH][ENTER] Depth ${depth} | Level ${this.player.level} | HP ${this.player.health}/${this.player.maxHealth} | ATK ${this.player.attackPower} | DEF ${this.player.defensePower} | XP ${this.player.experience}/${this.player.experienceToNextLevel}`
        );
        this.monsters = depth === 0
            ? []
            : this.monsterSpawner.spawn(this.level, this.player.x, this.player.y);
        this.movementSystem = new MovementSystem(this.level);
        this.pathfinding = new PathfindingSystem(this.level);
        this.monsterSystem = new MonsterSystem(this.level);
        this.visibilitySystem = new VisibilitySystem(this.level);
        this.visibilitySystem.update(this.player);
        if (depth === 0) {
            for (const row of this.level.tiles) {
                for (const tile of row) {
                    tile.visibility = VisibilityState.Visible;
                }
            }
        }
        if (this.debugSystem.isMapRevealed) {
            this.debugSystem.revealMap(this.level);
        }
        this.dungeonRenderer = new DungeonRenderer(this.level);
        this.dungeonRenderer.zIndex = -1;
        this.world.sortableChildren = true;
        this.playerRenderer = new EntityRenderer(this.player, 0x00ff00, "assets/sprites/player.png");
        this.playerRenderer.zIndex = this.player.y;
        this.world.addChild(this.dungeonRenderer);
        this.world.addChild(this.playerRenderer);
        this.monsterRenderers.clear();
        for (const monster of this.monsters) {
            const spritePath = `assets/sprites/${MonsterType[monster.type].toLowerCase()}-down.png`;
            const monsterSize = monster.type === MonsterType.Rat
                ? TILE_SIZE
                : monster.type === MonsterType.Goblin
                    ? TILE_SIZE * 1.5
                    : TILE_SIZE * 2;
            const monsterRenderer = new EntityRenderer(
                monster,
                this.getMonsterColor(monster),
                spritePath,
                monsterSize,
                monsterSize
            );
            monsterRenderer.zIndex = monster.y;
            this.monsterRenderers.set(
                monster,
                monsterRenderer
            );
            this.world.addChild(monsterRenderer);
        }
        this.updateMonsterVisibility();
        this.camera = new Camera(
            this.world,
            this.player
        );
        this.camera.update(
            this.app.screen.width,
            this.app.screen.height
        );
    }

    private setupInput(): void {
        window.addEventListener("keydown", (event: KeyboardEvent) => {
            const key = event.key.toLowerCase();
            if (this.isGameOver) {
                this.handleKeyDown(event);
                return;
            }
            if (!this.activeShop && !this.hud.isInventoryOpen && this.isMovementKey(key)) {
                event.preventDefault();
                this.mouseDestination = null;
                if (!this.heldMovementKeys.has(key)) {
                    this.pendingMovementKey = key;
                }
                this.heldMovementKeys.add(key);
                return;
            }
            this.handleKeyDown(event);
        });
        window.addEventListener("keyup", (event: KeyboardEvent) => {
            this.heldMovementKeys.delete(event.key.toLowerCase());
        });
        window.addEventListener("blur", () => {
            this.heldMovementKeys.clear();
            this.pendingMovementKey = null;
        });
        this.app.canvas.addEventListener("pointerdown", (event: PointerEvent) => {
            if (event.button !== 0 || this.isGameOver || this.activeShop || this.hud.isInventoryOpen) return;
            const rect = this.app.canvas.getBoundingClientRect();
            const screenX = (event.clientX - rect.left) * this.app.screen.width / rect.width;
            const screenY = (event.clientY - rect.top) * this.app.screen.height / rect.height;
            const local = this.world.toLocal({ x: screenX, y: screenY });
            const x = Math.floor(local.x / TILE_SIZE);
            const y = Math.floor(local.y / TILE_SIZE);
            const tile = this.level.getTile(x, y);
            if (!tile?.isWalkable || tile.visibility === VisibilityState.Unexplored) return;
            this.mouseDestination = { x, y };
            this.pendingMovementKey = null;
            this.heldMovementKeys.clear();
        });
    }

    private isMovementKey(key: string): boolean {
        return ["arrowup", "arrowdown", "arrowleft", "arrowright",
                "w", "a", "s", "d"].includes(key);
    }

    private handleMovementKey(key: string): void {
        const directions: Record<string, [number, number]> = {
            arrowup: [0, -1], w: [0, -1],
            arrowdown: [0, 1], s: [0, 1],
            arrowleft: [-1, 0], a: [-1, 0],
            arrowright: [1, 0], d: [1, 0]
        };
        const direction = directions[key];
        if (direction) {
            this.movePlayer(direction[0], direction[1]);
        }
    }

    private followMouseDestination(): void {
        const destination = this.mouseDestination;
        if (!destination) return;
        if (this.player.x === destination.x && this.player.y === destination.y) {
            this.mouseDestination = null;
            return;
        }
        const step = this.pathfinding.findNextStep(
            { x: this.player.x, y: this.player.y }, destination
        );
        if (!step) {
            this.mouseDestination = null;
            return;
        }
        const tile = this.level.getTile(step.x, step.y);
        if (!tile || tile.visibility === VisibilityState.Unexplored) {
            this.mouseDestination = null;
            return;
        }
        const oldX = this.player.x;
        const oldY = this.player.y;
        const oldLevel = this.level;
        this.movePlayer(step.x - oldX, step.y - oldY);
        if (this.level !== oldLevel) return;
        const monsterOnStep = this.monsters.some(monster => monster.x === step.x && monster.y === step.y);
        if (this.player.x === oldX && this.player.y === oldY && !monsterOnStep) {
            this.mouseDestination = null;
        } else if (this.player.x === destination.x && this.player.y === destination.y) {
            this.mouseDestination = null;
        }
    }

    private handleKeyDown(event: KeyboardEvent): void {
        if (this.isGameOver) {
            if (event.key === "Enter") {
                this.restart();
            }
            return;
        }
        if (this.activeShop) {
            if (event.key === "Escape") {
                this.hud.hideShop();
                this.activeShop = null;
                return;
            }
            if (event.key.toLowerCase() === "b") {
                this.shopMode = "buy";
                this.refreshShop();
                return;
            }
            if (event.key.toLowerCase() === "s") {
                this.shopMode = "sell";
                this.refreshShop();
                return;
            }
            if (/^[1-9]$/.test(event.key)) {
                const index = Number(event.key) - 1;
                if (this.shopMode === "buy") {
                    const item = this.activeShop.inventory[index];
                    if (item) {
                        const purchased = this.activeShop.buy(
                            this.player,
                            item
                        );
                        if (purchased) {
                            console.log(`[BALANCE][SHOP] Purchased ${item.name}`);
                        } else {
                            console.log("[BALANCE][SHOP] Not enough gold");
                        }
                    }
                } else {
                    const sellableItems = this.player.inventory.filter(
                        item => this.activeShop!.acceptedTypes.includes(item.type)
                    );
                    const item = sellableItems[index];
                    if (item) {
                        const sold = this.activeShop.sell(
                            this.player,
                            item
                        );
                        if (sold) {
                            console.log(
                                `[BALANCE][SHOP] Sold ${item.name} for ${item.sellValue} gold`
                            );
                        } else {
                            console.log("[BALANCE][SHOP] Unable to sell item");
                        }
                    }
                }
                this.updateHud();
                this.refreshShop();
                return;
            }
            // Block movement and other controls while shopping.
            return;
        }
        if (event.key === "m") {
            this.toggleDebugMap();
            return;
        }
        if (event.key === "i") {
            this.hud.toggleInventory(
                this.player.inventory,
                this.player.equippedWeapon,
                this.player.equippedArmor
            );
            return;
        }
        if (event.key === "q") {
            this.debugChangeDepth(-1);
            return;
        }
        if (event.key === "e" && this.depth === 0) {
            this.interactWithShop();
            return;
        }
        if (this.hud.isInventoryOpen && /^[1-9]$/.test(event.key)) {
            const index = Number(event.key) - 1;
            const item = this.player.inventory[index];
            if (item) {
                if (item.type === ItemType.Consumable) {
                    const healed = this.player.heal(item.power);

                    if (healed > 0) {
                        this.player.removeItem(item);
                    }
                } else if (
                    this.player.equippedWeapon === item ||
                    this.player.equippedArmor === item
                ) {
                    this.player.unequipItem(item);
                } else {
                    this.player.equipItem(item);
                }

                this.updateHud();
                this.hud.updateInventory(
                    this.player.inventory,
                    this.player.equippedWeapon,
                    this.player.equippedArmor
                );
            }
            return;
        }
    }

    private movePlayer(deltaX: number, deltaY: number): void {
        const targetX = this.player.x + deltaX;
        const targetY = this.player.y + deltaY;
        const monster = this.monsters.find(
            monster =>
                monster.x === targetX &&
                monster.y === targetY
        );
        if (monster) {
            if (this.playerAttackCooldown > 0) {
                return;
            }
            this.playerAttackCooldown = this.playerAttackInterval;
            const healthBefore = monster.health;
            this.combatSystem.attack(this.player, monster);
            const damage = healthBefore - monster.health;
            console.log(
                `[BALANCE][MONSTER][DAMAGE] Depth ${this.depth} | ${MonsterType[monster.type]} | Player ATK ${this.player.attackPower} | Damage ${damage} | HP ${healthBefore} -> ${monster.health}/${monster.maxHealth}`
            );
            if (monster.isDead) {
                console.log(
                    `[BALANCE][MONSTER][KILL] Depth ${this.depth} | ${MonsterType[monster.type]} | Max HP ${monster.maxHealth} | Hits ${monster.hitsTaken} | XP ${monster.experienceReward}`
                );
                this.player.gainExperience(monster.experienceReward);
                this.tryDropLoot(monster);
                this.monsters = this.monsters.filter(existingMonster => existingMonster !== monster);
                const renderer = this.monsterRenderers.get(monster);
                if (renderer) {
                    this.world.removeChild(renderer);
                    renderer.destroy();
                    this.monsterRenderers.delete(monster);
                }
            }
            return;
        }
        const moved = this.movementSystem.move(
            this.player,
            deltaX,
            deltaY
        );
        if (!moved) {
            return;
        }
        this.playerRenderer.updatePosition();
        this.checkItemPickup();
        this.camera.update(
            this.app.screen.width,
            this.app.screen.height
        );
        if (this.depth > 0) {
            this.visibilitySystem.update(this.player);
            if (this.debugSystem.isMapRevealed) {
                this.debugSystem.revealMap(this.level);
            }
        }
        this.dungeonRenderer.updateVisibility();
        this.updateMonsterVisibility();
        if (this.checkStairs()) {
            return;
        }
    }

    private checkStairs(): boolean {
        const tile = this.level.getTile(this.player.x, this.player.y);
        if (!tile) {
            return false;
        }
        if (tile.type === TileType.StairsDown) {
            this.depth++;
            this.loadLevel(this.depth, "up");
            return true;
        }
        if (tile.type === TileType.StairsUp && this.depth > 0) {
            this.depth--;
            this.loadLevel(this.depth, "down");
            return true;
        }
        return false;
    }

    private updateMonsters(): void {
        const previousPositions = new Map<Monster, { x: number; y: number }>();
        for (const monster of this.monsters) {
            previousPositions.set(monster, { x: monster.x, y: monster.y });
        }
        this.monsterSystem.update(this.monsters, this.player);
        this.playerRenderer.zIndex = this.player.y;
        for (const monster of this.monsters) {
            const renderer = this.monsterRenderers.get(monster);
            if (!renderer) continue;
            const previous = previousPositions.get(monster);
            if (previous) {
                let direction: Direction | undefined;
                if (monster.x > previous.x) direction = "right";
                else if (monster.x < previous.x) direction = "left";
                else if (monster.y > previous.y) direction = "down";
                else if (monster.y < previous.y) direction = "up";
                if (direction) renderer.setDirection(direction);
            }
            renderer.updatePosition();
            renderer.zIndex = monster.y;
        }
        this.updateHud();
        this.updateMonsterVisibility();
        if (this.player.isDead) {
            this.gameOver();
        }
    }

    private updateMonsterVisibility(): void {
        for (const monster of this.monsters) {
            const renderer =
                this.monsterRenderers.get(monster);
            if (!renderer) {
                continue;
            }
            const tile = this.level.getTile(
                monster.x,
                monster.y
            );
            renderer.visible =
                tile?.visibility === VisibilityState.Visible;
        }
    }

    private renderGroundItem(groundItem: GroundItem): void {
        const renderer = new EntityRenderer(
            groundItem,
            0xc49a55,
            "assets/sprites/loot-bag.png",
            TILE_SIZE,
            TILE_SIZE
        );
        renderer.zIndex = groundItem.y;
        this.groundItemRenderers.set(groundItem, renderer);
        this.world.addChild(renderer);
    }

    private gameOver(): void {
        if (this.isGameOver) {
            return;
        }
        this.isGameOver = true;
        this.mouseDestination = null;
        this.heldMovementKeys.clear();
        this.pendingMovementKey = null;
        this.hud.showGameOver(
            this.app.screen.width,
            this.app.screen.height
        );
    }

    private restart(): void {
        this.isGameOver = false;
        this.depth = 1;
        this.player = new Player(0, 0);
        this.playerInitialized = true;
        this.hud.hideGameOver();
        this.loadLevel(this.depth);
    }

    private updateHud(): void {
        this.hud.setDepth(this.depth);
        this.hud.setHealth(
            this.player.health,
            this.player.maxHealth
        );
        this.hud.setLevel(
            this.player.level
        );
        this.hud.setExperience(
            this.player.experience,
            this.player.experienceToNextLevel
        );
        this.hud.setCombatStats(
            this.player.attackPower,
            this.player.defensePower
        );
        this.hud.setGold(this.player.gold);
    }

    private toggleDebugMap(): void {
        const revealed = this.debugSystem.toggleMap(this.level);
        if (!revealed) {
            for (const row of this.level.tiles) {
                for (const tile of row) {
                    tile.visibility = VisibilityState.Unexplored;
                }
            }
            this.visibilitySystem.update(this.player);
        }
        this.dungeonRenderer.updateVisibility();
        this.updateMonsterVisibility();
    }

    private debugChangeDepth(change: number): void {
        const newDepth = this.depth + change;
        if (newDepth < 1) {
            return;
        }
        this.depth = newDepth;
        this.loadLevel(this.depth, change > 0 ? "up" : "down");
    }

    private getMonsterColor(monster: Monster): number {
        switch (monster.type) {
            case MonsterType.Rat:
                return 0xcc3333;
            case MonsterType.Goblin:
                return 0x33aa44;
            case MonsterType.Orc:
                return 0x8b4513;
        }
    }

    private tryDropLoot(monster: Monster): void {
        const loot = this.lootSystem.generateLoot(this.depth, monster.type);
        const groundItem = new GroundItem(monster.x, monster.y, loot);
        if (groundItem.isEmpty) return;
        this.groundItems.push(groundItem);
        this.renderGroundItem(groundItem);
        console.log(
            `[BALANCE][LOOT][DROP] ${MonsterType[monster.type]} | Gold ${loot.gold} | Items ${loot.items.map(item => item.name).join(", ") || "none"}`
        );
    }

    private checkItemPickup(): void {
        // Multiple monsters may leave loot on the same tile.
        const bags = this.groundItems.filter(
            groundItem => groundItem.x === this.player.x && groundItem.y === this.player.y
        );
        for (const groundItem of bags) {
            const attackBefore = this.player.attackPower;
            const defenseBefore = this.player.defensePower;
            this.player.addGold(groundItem.loot.gold);
            for (const item of groundItem.loot.items) {
                this.player.addItem(item);
            }
            console.log(
                `[BALANCE][LOOT][PICKUP] Depth ${this.depth} | Gold ${groundItem.loot.gold} | Items ${groundItem.loot.items.map(item => item.name).join(", ") || "none"} | ATK ${attackBefore} -> ${this.player.attackPower} | DEF ${defenseBefore} -> ${this.player.defensePower}`
            );
            this.groundItems = this.groundItems.filter(item => item !== groundItem);
            const renderer = this.groundItemRenderers.get(groundItem);
            if (renderer) {
                this.world.removeChild(renderer);
                renderer.destroy();
                this.groundItemRenderers.delete(groundItem);
            }
        }
        this.hud.updateInventory(
            this.player.inventory,
            this.player.equippedWeapon,
            this.player.equippedArmor
        );
        if (bags.length > 0) this.updateHud();
    }

    private interactWithShop(): void {
        const townShop = this.townGenerator.shops.find(shop => {
            const distance =
                Math.abs(this.player.x - shop.doorX) +
                Math.abs(this.player.y - shop.doorY);
            return distance <= 1;
        });
        if (!townShop) {
            return;
        }
        const shop = this.shops.get(townShop.type);
        if (!shop) {
            return;
        }
        this.activeShop = shop;
        this.shopMode = "buy";
        this.hud.showShop(
            shop,
            this.player.gold,
            this.player.inventory,
            this.shopMode
        );
        console.log(`[BALANCE][SHOP] Opened ${shop.name}`);
    }

    private refreshShop(): void {
        if (!this.activeShop) {
            return;
        }
        this.hud.updateShop(
            this.activeShop,
            this.player.gold,
            this.player.inventory,
            this.shopMode,
            this.player.equippedWeapon,
            this.player.equippedArmor
        );
    }
}
