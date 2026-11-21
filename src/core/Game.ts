import { Application, Container, Graphics, Text } from "pixi.js";
import { DungeonGenerator } from "../dungeon/DungeonGenerator";
import { TownGenerator } from "../dungeon/TownGenerator";
import { ShopSystem } from "../systems/ShopSystem";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType, VisibilityState } from "../dungeon/Tile";
import { stairAtEntrance } from "../systems/StairFootprint";
import { Player } from "../entities/Player";
import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { Camera } from "../rendering/Camera";
import { DungeonRenderer } from "../rendering/DungeonRenderer";
import { EntityRenderer } from "../rendering/EntityRenderer";
import { MonsterRendererManager } from "../rendering/MonsterRendererManager";
import { PortalRenderer } from "../rendering/PortalRenderer";
import { MovementSystem } from "../systems/MovementSystem";
import { HudRenderer } from "../rendering/HudRenderer";
import { Monster, MonsterType } from "../entities/Monster";
import { MonsterSpawner } from "../systems/MonsterSpawner";
import { MonsterSystem } from "../systems/MonsterSystem";
import { VisibilitySystem } from "../systems/VisibilitySystem";
import { DebugSystem } from "../systems/DebugSystem";
import { Item, ItemType, ConsumableEffect } from "../items/Item";
import { PlayerNavigationSystem } from "../systems/PlayerNavigationSystem";
import { ConsumableSystem } from "../systems/ConsumableSystem";
import { InputSystem } from "../systems/InputSystem";
import { GroundItemSystem } from "../systems/GroundItemSystem";
import { PlayerCombatSystem } from "../systems/PlayerCombatSystem";
import { ORIGINAL_ENERGY_STEP_MS } from "../systems/OriginalEnergy";
import { GroundItemRendererManager } from "../rendering/GroundItemRendererManager";
import { LevelGenerationSystem } from "../systems/LevelGenerationSystem";
import { createStartingPlayer } from "../systems/PlayerCreationSystem";
import { TreasureChestSystem } from "../systems/TreasureChestSystem";
import { TreasureChestRendererManager } from "../rendering/TreasureChestRendererManager";

export class Game {
    private readonly world = new Container();
    private readonly monsterStatusText = new Text({
        text: "", style: { fontFamily: "Arial", fontSize: 16, fill: 0xffdf85 }
    });
    private readonly playerMoveDurationMs = 140;
    private readonly generator = new DungeonGenerator();
    private readonly townGenerator = new TownGenerator();
    private readonly monsterSpawner = new MonsterSpawner();
    private readonly levelGeneration = new LevelGenerationSystem(this.generator, this.townGenerator);
    private readonly hud = new HudRenderer();
    private readonly debugSystem = new DebugSystem();
    private readonly consumableSystem = new ConsumableSystem();
    private readonly treasureChestSystem = new TreasureChestSystem(new TreasureChestRendererManager(this.world));
    private level!: DungeonLevel;
    private player!: Player;
    private playerRenderer!: EntityRenderer;
    private movementSystem!: MovementSystem;
    private monsterSystem!: MonsterSystem;
    private visibilitySystem!: VisibilitySystem;
    private dungeonRenderer!: DungeonRenderer;
    private portalRenderer: PortalRenderer | null = null;
    private camera!: Camera;
    private monsters: Monster[] = [];
    private readonly monsterRenderers = new MonsterRendererManager(this.world);
    private readonly groundItemSystem = new GroundItemSystem(new GroundItemRendererManager(this.world));
    private readonly playerCombatSystem = new PlayerCombatSystem(this.groundItemSystem);
    private depth = 1;
    private deepestDepthReached = 1;
    private isGameOver = false;
    private monsterUpdateTimer = 0;
    private originalMonsterUpdateTimer = 0;
    private input!: InputSystem;
    private navigation!: PlayerNavigationSystem;
    private readonly shopSystem = new ShopSystem(this.townGenerator, this.hud);
    private readonly entrancePrompt = new Container();
    private readonly entrancePromptBackground = new Graphics();
    private readonly entrancePromptKey = new Graphics();
    private readonly entrancePromptLabel = new Graphics();
    private entrancePromptShopName = "";
    private entrancePromptOpacity = 0;
    private returnPortalDepth: number | null = null;
    private combatTarget: Monster | null = null;
    private playerHealthBarTimeMs = 0;
    private readonly playerHealthBarDurationMs = 5000;
    constructor(
        private readonly app: Application
    ) {
        this.app.stage.addChild(this.world);
        this.app.stage.addChild(this.hud);
        this.monsterStatusText.position.set(16, 226);
        this.app.stage.addChild(this.monsterStatusText);
        this.hud.onInventoryAction = (key: string) => this.handleKeyDown(new KeyboardEvent("keydown", { key }));
        this.hud.onEquipmentUnequip = slot => {
            const item = slot === "weapon" ? this.player.equippedWeapon : this.player.getEquippedArmor(slot);
            if (!item) return;
            this.player.unequipItem(item);
            this.updateHud();
            this.hud.updateInventory(this.player.inventory, this.player.equippedWeapon, this.player.equippedArmor, this.player.equippedArmorSlots);
        };
        this.input = new InputSystem(
            this.app,
            this.world,
            () => this.level,
            () => !this.isGameOver && !this.shopSystem.isOpen && !this.hud.isInventoryOpen,
            event => this.handleKeyDown(event),
            (x, y) => this.handleWorldClick(x, y)
        );
        this.input.hasCombatTarget = () => this.combatTarget !== null;
        this.loadLevel(this.depth);
        this.hud.resizeLootNotification(this.app.screen.width);
        this.app.ticker.add((ticker) => {
            this.updateRealtime(ticker.deltaMS);
            this.hud.updateLootNotification(ticker.deltaMS);
        });
    }

    private updateRealtime(deltaMs: number): void {
        this.playerRenderer.updateTween(deltaMs);
        this.dungeonRenderer.updateVisibilityTween(deltaMs);
        this.monsterRenderers.updateCombatEffects(deltaMs, this.combatTarget);
        this.playerRenderer.updateCombatEffects(deltaMs);
        this.playerHealthBarTimeMs = Math.max(0, this.playerHealthBarTimeMs - deltaMs);
        this.playerRenderer.setHealthBar(this.player.health, this.player.maxHealth, this.playerHealthBarTimeMs > 0);
        this.camera.update(this.app.screen.width, this.app.screen.height);
        const promptTarget = this.entrancePrompt.visible ? 1 : 0;
        this.entrancePromptOpacity += (promptTarget - this.entrancePromptOpacity) * Math.min(1, deltaMs / 110);
        this.entrancePrompt.alpha = this.entrancePromptOpacity;
        if (this.isGameOver) {
            return;
        }
        this.playerCombatSystem.update(deltaMs);
        this.input.update(
            deltaMs,
            !this.shopSystem.isOpen && !this.hud.isInventoryOpen,
            key => this.handleMovementKey(key),
            () => this.followAutomaticMovement()
        );
        this.player.updateRegeneration(Math.min(deltaMs, 100));
        this.monsterStatusText.text = [
            this.player.poisonRemainingMs > 0 ? `POISONED ${Math.ceil(this.player.poisonRemainingMs / 1000)}s` : "",
            this.player.isParalyzed ? `PARALYZED ${Math.ceil(this.player.paralysisRemainingMs / 1000)}s` : ""
        ].filter(Boolean).join("  ");
        if (this.player.isDead) { this.gameOver(); return; }
        // Both clocks use fixed steps; preserve fractional frame time and catch up
        // after slow frames. Original monsters use the reference energy table.
        this.originalMonsterUpdateTimer += deltaMs;
        while (this.originalMonsterUpdateTimer >= ORIGINAL_ENERGY_STEP_MS && !this.isGameOver) {
            this.originalMonsterUpdateTimer -= ORIGINAL_ENERGY_STEP_MS;
            this.updateMonsters("original");
        }
        this.monsterUpdateTimer += deltaMs;
        while (this.monsterUpdateTimer >= 500 && !this.isGameOver) {
            this.monsterUpdateTimer -= 500;
            this.updateMonsters("legacy");
        }
        this.monsterRenderers.updateTweens(deltaMs);
    }

    private loadLevel(
        depth: number,
        enteringFrom: "up" | "down" = "up"
    ): void {
        if (depth > this.deepestDepthReached) {
            this.deepestDepthReached = depth;
            if (depth % 3 === 0) {
                this.shopSystem.restockAll();
                console.log(`[UTUMNO][SHOP] All shops restocked at depth ${depth}`);
            }
        }
        if (depth === 0 && this.depth === 0) {
            // Only called on actual transitions to town, not when opening a shop.
            this.shopSystem.replenishHealthPotions();
        }
        const transitionStarted = performance.now();
        let stageStarted = transitionStarted;
        const stages: string[] = [];
        const recordStage = (name: string): void => {
            const now = performance.now();
            stages.push(`${name}=${(now - stageStarted).toFixed(1)}ms`);
            stageStarted = now;
        };
        this.combatTarget = null;
        this.playerHealthBarTimeMs = 0;
        this.shopSystem.close();
        this.input.mouseDestination = null;
        this.hud.hideGameOver();
        // Release the previous level BEFORE discarding references. removeChildren()
        // alone leaves old DungeonRenderer instances in its static registry.
        this.groundItemSystem.clear();
        this.treasureChestSystem.clear();
        this.monsterRenderers.clear();
        if (this.dungeonRenderer) this.dungeonRenderer.destroy({ children: true });
        if (this.playerRenderer) {
            // Prompt graphics are reused after transitions; detach them first.
            this.playerRenderer.removeChild(this.entrancePrompt);
            this.playerRenderer.destroy({ children: true });
        }
        if (this.portalRenderer) this.portalRenderer.destroy({ children: true });
        this.world.removeChildren();
        this.portalRenderer = null;
        const generated = this.levelGeneration.generate(depth, enteringFrom, this.player);
        recordStage("generation");
        this.level = generated.level;
        this.player = generated.player;
        this.hud.setEquipmentComparisonPlayer(this.player);
        this.updateHud();
        this.updateStairPrompt();
        console.log(
            `[UTUMNO][BALANCE][DEPTH][ENTER] Depth ${depth} | Level ${this.player.level} | HP ${this.player.health}/${this.player.maxHealth} | ATK ${this.player.attackPower} | DEF ${this.player.defensePower} | XP ${this.player.experience}/${this.player.experienceToNextLevel}`
        );
        this.monsters = depth === 0
            ? []
            : this.monsterSpawner.spawn(this.level, this.player.x, this.player.y);
        recordStage("spawn");
        this.movementSystem = new MovementSystem(this.level);
        this.navigation = new PlayerNavigationSystem(this.level);
        this.monsterSystem = new MonsterSystem(this.level);
        this.visibilitySystem = new VisibilitySystem(this.level);
        this.visibilitySystem.update(this.player);
        recordStage("visibility");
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
        recordStage("terrain-renderer");
        this.dungeonRenderer.zIndex = -1;
        this.world.sortableChildren = true;
        this.playerRenderer = new EntityRenderer(this.player, 0x00ff00, "assets/sprites/player.png");
        this.playerRenderer.zIndex = this.player.y;
        this.world.addChild(this.dungeonRenderer);
        this.world.addChild(this.playerRenderer);
        this.entrancePromptShopName = "";
        this.entrancePrompt.removeChildren();
        this.entrancePrompt.addChild(this.entrancePromptBackground, this.entrancePromptKey, this.entrancePromptLabel);
        this.entrancePrompt.position.set(8, -53);
        this.entrancePrompt.alpha = 0;
        this.entrancePrompt.visible = false;
        this.entrancePromptOpacity = 0;
        this.playerRenderer.addChild(this.entrancePrompt);
        if (depth === 0 && this.returnPortalDepth !== null) {
            this.portalRenderer = new PortalRenderer(21, 19);
            this.world.addChild(this.portalRenderer);
        }
        this.monsterRenderers.initialize(this.monsters, this.level);
        recordStage("monster-renderers");
        this.treasureChestSystem.spawn(this.level, this.player, this.monsters);
        this.groundItemSystem.populateFloor(this.level, this.player, this.monsters);
        recordStage("chests-and-floor-loot");
        this.camera = new Camera(
            this.world,
            this.player,
            () => this.playerRenderer.position
        );
        this.camera.update(
            this.app.screen.width,
            this.app.screen.height
        );
        recordStage("entities-and-camera");
        console.info(`[UTUMNO][PERF][STAIRS] Depth ${depth} | monsters=${this.monsters.length} | total=${(performance.now() - transitionStarted).toFixed(1)}ms | ${stages.join(" | ")}`);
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
            this.combatTarget = null;
            this.movePlayer(direction[0], direction[1]);
        }
    }

    private handleWorldClick(x: number, y: number): boolean {
        // A new click always cancels the previous combat target.
        this.combatTarget = null;
        this.input.mouseDestination = null;
        const monster = this.monsters.find(monster =>
            !monster.isDead && monster.x === x && monster.y === y &&
            this.level.getTile(x, y)?.visibility === VisibilityState.Visible
        );
        if (!monster) return false;
        this.combatTarget = monster;
        return true;
    }

    private followAutomaticMovement(): void {
        if (this.combatTarget) this.followCombatTarget();
        else this.followMouseDestination();
    }

    private followCombatTarget(): void {
        const target = this.combatTarget;
        if (!target) return;
        if (target.isDead || !this.monsters.includes(target) ||
            this.level.getTile(target.x, target.y)?.visibility !== VisibilityState.Visible) {
            this.combatTarget = null;
            return;
        }
        const distance = Math.abs(target.x - this.player.x) + Math.abs(target.y - this.player.y);
        if (distance === 1) {
            this.movePlayer(target.x - this.player.x, target.y - this.player.y);
            return;
        }
        const step = this.navigation.nextStepTowardAdjacent(this.player, target, this.monsters);
        if (!step || (step.x === this.player.x && step.y === this.player.y)) {
            this.combatTarget = null;
            return;
        }
        this.movePlayer(step.x - this.player.x, step.y - this.player.y);
        // Moving can change the current field of view. Never continue a chase
        // after the target leaves it, even if it later becomes visible again.
        if (this.combatTarget &&
            this.level.getTile(target.x, target.y)?.visibility !== VisibilityState.Visible) {
            this.combatTarget = null;
        }
    }

    private followMouseDestination(): void {
        const destination = this.input.mouseDestination;
        if (!destination) return;
        const arrivedOrBlocked = this.navigation.followDestination(
            this.player,
            this.monsters,
            destination,
            (dx, dy) => this.movePlayer(dx, dy),
            () => this.level
        );
        if (arrivedOrBlocked) this.input.mouseDestination = null;
    }

    private handleKeyDown(event: KeyboardEvent): void {
        if (!this.isGameOver && this.player.isParalyzed) return;
        if (this.isGameOver) {
            if (event.key === "Enter") {
                this.restart();
            }
            return;
        }
        if (this.shopSystem.isOpen) {
            this.shopSystem.handleKey(event.key, this.player);
            this.updateHud();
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
            , this.player.equippedArmorSlots);
            return;
        }
        if (this.hud.isInventoryOpen) {
            if (event.key === "Escape") {
                this.hud.hideInventory();
                return;
            }
            if (event.key === "[" || event.key === "]") {
                this.hud.changeInventoryPage(
                    event.key === "]" ? 1 : -1,
                    this.player.inventory,
                    this.player.equippedWeapon,
                    this.player.equippedArmor
                , this.player.equippedArmorSlots);
                return;
            }
            if (event.key.toLowerCase() === "d") {
                this.hud.toggleDropMode();
                this.hud.updateInventory(
                    this.player.inventory,
                    this.player.equippedWeapon,
                    this.player.equippedArmor
                , this.player.equippedArmorSlots);
                return;
            }
            if (/^[1-9]$/.test(event.key)) {
                const index = this.hud.inventoryPage * 9 + Number(event.key) - 1;
                const item = this.player.inventory[index];
                if (!item) return;

                if (this.hud.isDroppingItem) {
                    const dropped = this.groundItemSystem.dropItem(this.player, item);
                    if (dropped) {
                        this.hud.cancelDropMode();
                    }
                } else if (item.type === ItemType.Consumable) {
                    let consumed = false;
                    if (item.effect === ConsumableEffect.TownPortal) {
                        consumed = this.teleportToTown();
                    } else {
                        consumed = this.consumableSystem.use(item, this.player);
                    }
                    if (consumed) {
                        this.player.removeItem(item);
                    }
                } else if (
                    this.player.equippedWeapon === item ||
                    this.player.isEquipped(item)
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
                , this.player.equippedArmorSlots);
                return;
            }
            return;
        }
        if (event.key === "q") {
            this.debugChangeDepth(-1);
            return;
        }
        if (event.key.toLowerCase() === "e" && !event.repeat) {
            if (this.checkStairs()) {
                return;
            }
            if (this.depth === 0) {
                this.shopSystem.tryOpen(this.player);
                this.updateStairPrompt();
            }
            return;
        }
    }

    private teleportToTown(): boolean {
        if (this.depth === 0) {
            return false;
        }
        this.returnPortalDepth = this.depth;
        this.depth = 0;
        this.hud.hideInventory();
        this.loadLevel(0);
        return true;
    }

    private movePlayer(deltaX: number, deltaY: number): void {
        if (this.player.isParalyzed) return;
        if (deltaX > 0) this.playerRenderer.setDirection("right");
        else if (deltaX < 0) this.playerRenderer.setDirection("left");
        else if (deltaY > 0) this.playerRenderer.setDirection("down");
        else if (deltaY < 0) this.playerRenderer.setDirection("up");
        const targetX = this.player.x + deltaX;
        const targetY = this.player.y + deltaY;
        const monster = this.monsters.find(
            monster =>
                monster.x === targetX &&
                monster.y === targetY
        );
        if (monster) {
            const healthBefore = monster.health;
            const killed = this.playerCombatSystem.attack(this.player, monster, this.depth, () => this.playerRenderer.playAttack());
            if (monster.health !== healthBefore || killed) {
                if (monster.health < healthBefore) this.monsterRenderers.showHit(monster, this.player.x, this.player.y);
            }
            if (killed) {
                this.monsters = this.monsters.filter(existingMonster => existingMonster !== monster);
                this.monsterRenderers.remove(monster);
                if (this.combatTarget === monster) this.combatTarget = null;
            }
            return;
        }
        const chest = this.treasureChestSystem.getChestAt(targetX, targetY);
        if (chest) {
            const loot = this.treasureChestSystem.open(chest, this.player, this.depth);
            this.hud.showLootNotification(loot.gold, loot.items);
            this.hud.updateInventory(this.player.inventory, this.player.equippedWeapon, this.player.equippedArmor, this.player.equippedArmorSlots);
            this.updateHud();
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
        this.playerRenderer.tweenToEntity(this.playerMoveDurationMs);
        const loot = this.groundItemSystem.pickup(this.player, this.depth);
        if (loot) {
            this.hud.showLootNotification(loot.gold, loot.items);
            this.hud.updateInventory(this.player.inventory, this.player.equippedWeapon, this.player.equippedArmor, this.player.equippedArmorSlots);
            this.updateHud();
        }
        if (this.depth > 0) {
            this.visibilitySystem.update(this.player);
            if (this.debugSystem.isMapRevealed) {
                this.debugSystem.revealMap(this.level);
            }
        }
        this.dungeonRenderer.updateVisibility();
        this.updateMonsterVisibility();
        this.updateStairPrompt();
        this.checkReturnPortal();
    }

    // Tiny built-in 5x7 bitmap lettering. Graphics pixels stay crisp at integer scale.
    private static readonly promptGlyphs: Record<string, string[]> = {
        "A": ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
        "B": ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
        "C": ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
        "D": ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
        "E": ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
        "F": ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
        "G": ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
        "H": ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
        "I": ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
        "J": ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
        "K": ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
        "L": ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
        "M": ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
        "N": ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
        "O": ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
        "P": ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
        "Q": ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
        "R": ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
        "S": ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
        "T": ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
        "U": ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
        "V": ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
        "W": ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
        "X": ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
        "Y": ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
        "Z": ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
        " ": ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
    };

    private drawPromptLetters(target: Graphics, value: string, color: number): number {
        target.clear();
        const letters = value.toUpperCase();
        for (let i = 0; i < letters.length; i++) {
            const rows = Game.promptGlyphs[letters[i]] ?? Game.promptGlyphs[" "];
            for (let y = 0; y < 7; y++) {
                for (let x = 0; x < 5; x++) {
                    if (rows[y][x] === "1") target.rect(i * 6 + x, y, 1, 1);
                }
            }
        }
        target.fill(color);
        return letters.length * 6 - 1;
    }

    private updateStairPrompt(): void {
        // A key-only hint appears on the stair footprint, never while walking past.
        this.hud.setStairPrompt("");
        const stairs = stairAtEntrance(this.level, this.player.x, this.player.y, this.depth);
        const shop = this.depth === 0 && !this.shopSystem.isOpen && !stairs
            ? this.shopSystem.nearbyShop(this.player) : null;
        this.entrancePrompt.visible = Boolean(stairs || shop);
        if (!stairs && !shop) return;
        const promptId = stairs ? "__stairs__" : shop!.name;
        if (promptId === this.entrancePromptShopName) return;
        this.entrancePromptShopName = promptId;
        const labelWidth = stairs ? 0 : this.drawPromptLetters(
            this.entrancePromptLabel, `Enter ${shop!.name}`, 0xf3e1b8);
        if (stairs) this.entrancePromptLabel.clear();
        this.drawPromptLetters(this.entrancePromptKey, "E", 0xffe5a5);
        const totalWidth = stairs ? 23 : labelWidth + 35;
        const left = -Math.round(totalWidth / 2);
        this.entrancePromptBackground.clear()
            .roundRect(left, -9, totalWidth, 19, 2)
            .fill({ color: 0x211b18, alpha: 0.9 })
            .roundRect(left + 0.5, -8.5, totalWidth - 1, 18, 2)
            .stroke({ color: 0x977547, width: 1, alpha: 0.95 })
            .roundRect(left + 4, -6, 15, 13, 2)
            .fill(0x51402d)
            .roundRect(left + 4.5, -5.5, 14, 12, 1)
            .stroke({ color: 0xb8965e, width: 1 });
        this.entrancePromptKey.position.set(left + 9, -3);
        this.entrancePromptLabel.position.set(left + 25, -3);
    }

    private checkStairs(): boolean {
        const transition = stairAtEntrance(this.level, this.player.x, this.player.y, this.depth);

        if (transition === "down") {
            this.returnPortalDepth = null;
            this.depth++;
            this.loadLevel(this.depth, "up");
            return true;
        }

        if (transition === "up") {
            this.depth--;
            this.loadLevel(this.depth, "down");
            return true;
        }

        return false;
    }

    private checkReturnPortal(): boolean {
        if (this.depth !== 0 || this.returnPortalDepth === null) {
            return false;
        }
        if (this.player.x !== 21 || this.player.y !== 19) {
            return false;
        }
        const returnDepth = this.returnPortalDepth;
        this.returnPortalDepth = null;
        this.depth = returnDepth;
        this.loadLevel(returnDepth);
        return true;
    }

    private updateMonsters(mode: "original" | "legacy"): void {
        const previousPositions = new Map(this.monsters.map(monster => [monster, { x: monster.x, y: monster.y }] as const));
        const healthBefore = this.player.health;
        this.monsterSystem.update(this.monsters, this.player, mode);
        if (this.player.health < healthBefore) {
            this.playerHealthBarTimeMs = this.playerHealthBarDurationMs;
            const attacker = this.monsters.find(monster => !monster.isDead &&
                Math.max(Math.abs(monster.x - this.player.x), Math.abs(monster.y - this.player.y)) === 1);
            if (attacker) this.playerRenderer.showHit(attacker.x, attacker.y);
        }
        this.playerRenderer.zIndex = this.player.y;
        this.monsterRenderers.update(this.monsters, previousPositions, this.level, this.player);
        this.updateHud();
        this.updateMonsterVisibility();
        if (this.combatTarget &&
            this.level.getTile(this.combatTarget.x, this.combatTarget.y)?.visibility !== VisibilityState.Visible) {
            this.combatTarget = null;
        }
        if (this.player.isDead) {
            this.gameOver();
        }
    }

    private updateMonsterVisibility(): void {
        this.monsterRenderers.updateVisibility(this.monsters, this.level);
        this.treasureChestSystem.updateVisibility(this.level);
        this.groundItemSystem.updateVisibility(this.level);
    }

    private gameOver(): void {
        if (this.isGameOver) {
            return;
        }
        this.isGameOver = true;
        this.combatTarget = null;
        this.input.clear();
        this.hud.showGameOver(
            this.app.screen.width,
            this.app.screen.height
        );
    }

    private restart(): void {
        this.isGameOver = false;
        this.depth = 1;
        this.deepestDepthReached = 1;
        this.shopSystem.restockAll();
        this.player = createStartingPlayer(0, 0);
        this.hud.setEquipmentComparisonPlayer(this.player);
        this.returnPortalDepth = null;
        this.monsterUpdateTimer = 0;
        this.originalMonsterUpdateTimer = 0;
        this.hud.hideInventory();
        this.hud.hideLootNotification();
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
        const weaponDamage = this.player.equippedWeapon?.damage;
        const attackLabel = weaponDamage
            ? `${Math.max(0, weaponDamage.count + this.player.attackPower + (weaponDamage.bonus ?? 0))}–${Math.max(0, weaponDamage.count * weaponDamage.sides + this.player.attackPower + (weaponDamage.bonus ?? 0))}`
            : `${this.player.attackPower + (isOriginalMonsterMode() ? 1 : 0)}`;
        this.hud.setCombatStats(attackLabel, this.player.defensePower);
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
}
