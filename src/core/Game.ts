import { originalDeviceRecharge } from "../systems/OriginalDeviceRules";
import { originalDeviceKind } from "../data/OriginalDeviceData";
import { isOriginalDeviceUsable, isOriginalProjectileDevice, isOriginalMonsterTargetDevice, isOriginalMonsterAreaDevice } from "../data/OriginalDeviceCapabilities";
import { checkOriginalDeviceUse, finishOriginalDeviceUse, type DeviceUseResult } from "../systems/OriginalDeviceUse";
import { applyOriginalDeviceUtility } from "../systems/OriginalDeviceUtility";
import { originalMonsterDeviceEffect, originalMonsterDevicePower, originalMonsterDeviceTargets, applyOriginalMonsterDevice, teleportOriginalDeviceMonster } from "../systems/OriginalDeviceMonsterEffects";
import { originalMonsterRendered } from "../systems/OriginalMonsterVisibility";
import { originalDeviceProjection, traceDeviceProjection } from "../systems/OriginalDeviceProjection";
import { OriginalRangedCombat, projectileTile, type ShotEvent } from "../systems/OriginalRangedCombat";
import { originalArtifactActivation } from "../data/OriginalArtifactActivations";
import { illuminateOriginalArea } from "../systems/OriginalIllumination";
import { activateOriginalArtifact } from "../systems/OriginalArtifactActivation";
import { applyOriginalProjectionToMonster, traceOriginalProjection } from "../systems/OriginalProjection";
import { Application, Container, Graphics, Text, type Ticker } from "pixi.js";
import { EQUIPPABLE_ARMOR_SLOTS, EquipmentSlot, isJewellerySlot, isRingSlot } from "../items/EquipmentSlot";
import { assertWeaponDamageProperties, normalizeEquipmentProperties } from "../items/EquipmentProperties";
import { ARENA_ITEMS, exportArenaProfile, applyArenaProfile, type ArenaProfile, type ArenaGearOptions } from "../systems/ArenaProfile";
import { baseMeleeDamageLabel, combatLoadout } from "../systems/CombatDiagnostics";
import { CombatTelemetry } from "../systems/CombatTelemetry";
import { statIndex } from "../systems/WarriorStartingAttributes";
import { generateArena } from "../dungeon/ArenaGenerator";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { TILE_SIZE } from "./GameConfig";
import { TownGenerator } from "../dungeon/TownGenerator";
import { ShopSystem } from "../systems/ShopSystem";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType, VisibilityState } from "../dungeon/Tile";
import { changeAdjacentDoor } from "../systems/DoorSystem";
import { stairAtEntrance } from "../systems/StairFootprint";
import { Player } from "../entities/Player";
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
import { darkenOriginalTerrain } from "../systems/OriginalUtilitySpells";
import { burnLightFuel, LIGHT_WORLD_TURN_MS, playerLightRadius, refuelLight } from "../systems/LightSystem";
import { VisibilitySystem } from "../systems/VisibilitySystem";
import { DebugSystem } from "../systems/DebugSystem";
import { Item, ItemType, ConsumableEffect } from "../items/Item";
import { PlayerNavigationSystem } from "../systems/PlayerNavigationSystem";
import { ConsumableSystem } from "../systems/ConsumableSystem";
import { applyExplorationScroll, isExplorationScrollAction } from "../systems/ExplorationScrolls";
import { ItemIdentification } from "../systems/ItemIdentification";
import { visuallyCrosses, GridPosition } from "../systems/MovementTransit";
import { originalConsumableKind } from "../data/OriginalConsumables";
import { canWalkAt } from "../systems/StairCollision";
import { InputSystem, movementKey, movementVectorForKey } from "../systems/InputSystem";
import { GroundItemSystem } from "../systems/GroundItemSystem";
import { PlayerCombatSystem } from "../systems/PlayerCombatSystem";
import { PlayerActionClock } from "../systems/PlayerActionClock";
import { ORIGINAL_ENERGY_STEP_MS } from "../systems/OriginalEnergy";
import { originalMonsterDistance } from "../systems/OriginalMonsterAwareness";
import { OriginalDungeonPressure } from "../systems/OriginalDungeonPressure";
import { GroundItemRendererManager } from "../rendering/GroundItemRendererManager";
import { LevelGenerationSystem } from "../systems/LevelGenerationSystem";
import { createStartingPlayer } from "../systems/PlayerCreationSystem";
import { TreasureChestSystem } from "../systems/TreasureChestSystem";
import { TreasureChestRendererManager } from "../rendering/TreasureChestRendererManager";
import { createOriginalPressure, isValidLevelSeed, LevelRandomSession, randomLevelSeed, withRandomSource } from "../systems/SeededLevelGeneration";

interface PlayerMoveInProgress {
    readonly originX: number;
    readonly originY: number;
    targetX: number;
    targetY: number;
}

export class Game {
    private readonly world = new Container();
    private readonly monsterStatusText = new Text({
        text: "", style: { fontFamily: "Arial", fontSize: 18, fill: 0xffdf85, stroke:{color:0x101010,width:4} }
    });
    private readonly townGenerator = new TownGenerator();
    private readonly monsterSpawner = new MonsterSpawner();
    private readonly levelGeneration = new LevelGenerationSystem(this.townGenerator);
    private readonly hud = new HudRenderer();
    private readonly debugSystem = new DebugSystem();
    private readonly consumableSystem = new ConsumableSystem();
    private itemIdentification = new ItemIdentification(Math.random);
    private pendingArtifactTarget: Item | null = null;
    private rangedAim = false;
    private readonly rangedOverlay = new Graphics();
    private readonly rangedCombat = new OriginalRangedCombat(event => this.observeRanged(event));
    private readonly artifactAimText = new Text({text:"", style:{fontFamily:"Arial",fontSize:18,fill:0xffedb3,align:"center",stroke:{color:0x141414,width:5},wordWrap:true}});
    private readonly artifactOverlay = new Graphics();
    private artifactFlashMs = 0;
    private artifactAimError = "";
    private pendingIdentificationScroll: Item | null = null;
    private equipmentSenseElapsedMs = 0;
    private lightElapsedMs = 0;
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
    private readonly playerActionClock = new PlayerActionClock();
    private lastEncumbranceLog = "";
    private originalPressure: OriginalDungeonPressure | null = null;
    private readonly trapMarkers = new Map<string, Graphics>();
    private activePlayerStep: PlayerMoveInProgress | null = null;
    private depth = 0;
    private levelSeed: number | null = null;
    private deepestDepthReached = 1;
    private isGameOver = false;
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
    private trapAlertRemainingMs = 0;
    private trapAlertText = "";
    public readonly arenaTelemetry?: CombatTelemetry;
    private arenaGodMode = false;
    private arenaInitialPlayer: ArenaProfile | null = null;
    private arenaFinalPlayer: ArenaProfile | null = null;
    private arenaInitialGodMode: boolean | null = null;
    public get arenaGodModeEnabled(): boolean { return this.arenaGodMode; }
    /** Resolve lethal damage before a series observer can classify the round. */
    public resolveArenaGodMode(): boolean {
        if (!this.isArena || !this.arenaGodMode || this.isGameOver || !this.player.isDead) return false;
        this.player.health = this.player.maxHealth;
        this.arenaTelemetry?.record({kind:"god-mode-rescue",hp:this.player.health,godMode:true});
        console.log(`[UTUMNO][ARENA][GOD MODE] Lethal damage prevented; HP restored to ${this.player.health}`);
        this.updateHud();
        return true;
    }
    public resetArenaCombatTelemetry(): void {
        this.arenaTelemetry?.reset();
        this.arenaInitialPlayer = this.monsters.some(m=>!m.isDead) ? this.exportArenaPlayer() : null;
        this.arenaInitialGodMode = this.arenaInitialPlayer ? this.arenaGodMode : null;
        this.arenaFinalPlayer = null;
    }
    public exportArenaCombatLog() {
        if (!this.arenaTelemetry) throw new Error("Enter the arena first.");
        return {initialPlayer:this.arenaInitialPlayer, initialGodMode:this.arenaInitialGodMode,
            player:this.arenaFinalPlayer??this.exportArenaPlayer(), currentPlayer:this.exportArenaPlayer(),
            godMode:this.arenaGodMode, ...this.arenaTelemetry.export()};
    }
    private arenaBetweenRounds = false;
    public get playerHudHeight(): number { return this.hud.topBarHeight; }
    /** Freeze gameplay, not rendering visibility, while the developer series waits. */
    public setArenaBetweenRounds(waiting: boolean): void {
        if (!this.isArena) throw new Error("Arena only.");
        this.arenaBetweenRounds = waiting;
        if(waiting){this.cancelArtifactAim();this.cancelRangedAim();}
        this.input.clear();
    }
    public setArenaGodMode(enabled: boolean): void {
        if (!this.isArena) throw new Error("God mode is arena-only.");
        if (this.isGameOver && enabled) throw new Error("Reset the arena before enabling god mode.");
        this.arenaGodMode = enabled;
        this.arenaTelemetry?.record({kind:"god-mode-state",enabled});
        console.log(`[UTUMNO][ARENA][GOD MODE] ${enabled?"ON":"OFF"}`);
    }
    private arenaRandom?: () => number;
    private runArenaRandom<T>(action: () => T): T { return this.arenaRandom ? withRandomSource(this.arenaRandom, action) : action(); }
    private suspended = false;
    private disposed = false;
    private readonly onTick = (ticker: Ticker): void => {
        if (this.suspended || this.disposed || this.arenaBetweenRounds) return;
        this.runArenaRandom(() => this.updateRealtime(ticker.deltaMS));
        this.hud.updateLootNotification(ticker.deltaMS);
    };
    constructor(
        private readonly app: Application,
        private readonly arenaDepth?: number, arenaRandom?: () => number,
        private readonly startingDepth = 0
    ) {
        this.depth = arenaDepth ?? startingDepth;
        if (arenaDepth !== undefined) {
            this.depth = arenaDepth; this.arenaRandom = arenaRandom;
            this.arenaTelemetry = new CombatTelemetry();
            this.playerCombatSystem.observer = this.arenaTelemetry.record;
        }
        this.app.stage.addChild(this.world);
        this.app.stage.addChild(this.hud);
        this.monsterStatusText.position.set(16, this.hud.topBarHeight + 8);
        this.app.stage.addChild(this.monsterStatusText);
        this.artifactAimText.anchor.set(0.5,1);
        this.artifactAimText.visible=false;
        this.app.stage.addChild(this.artifactAimText);
        this.hud.setItemIdentification(this.itemIdentification);
        this.shopSystem.setItemIdentification(this.itemIdentification);
        this.hud.onInventoryAction = (key: string) => this.runArenaRandom(() => this.handleKeyDown(new KeyboardEvent("keydown", { key })));
        this.hud.onRequestDrop = item => this.runArenaRandom(() => this.requestInventoryDrop(item));
        this.hud.onArtifactActivate = item => this.runArenaRandom(() => this.beginArtifactActivation(item));
        this.hud.onRefuelItem = item => { if (!this.arenaBetweenRounds) this.runArenaRandom(() => this.refuelFromInventory(item)); };
        this.hud.onEquipmentUnequip = slot => {
            if (this.arenaBetweenRounds || this.isGameOver || this.player.isParalyzed || !this.hud.isInventoryOpen) return;
            const item = slot === "weapon" ? this.player.equippedWeapon : this.player.getEquippedArmor(slot);
            if (!item) return;
            if (this.pendingIdentificationScroll) { this.identifySelectedItem(item); return; }
            if (!this.player.unequipItem(item, displaced => this.dropOverflow(displaced))) this.hud.showItemNotice(item.cursed?"The item is cursed and cannot be removed.":"Backpack full. Free a slot first.");
            this.refreshLightVisibility();
            this.updateHud();
            this.hud.updateInventory(this.player.inventory, this.player.equippedWeapon, this.player.equippedArmor, this.player.equippedArmorSlots);
        };
        this.input = new InputSystem(
            this.app,
            this.world,
            () => this.level,
            () => !this.isGameOver && !this.shopSystem.isOpen && !this.hud.isInventoryOpen,
            event => this.runArenaRandom(() => this.handleKeyDown(event)),
            (x, y) => this.runArenaRandom(() => this.handleWorldClick(x, y)),
            // Redirect the in-progress step to another tile adjoining its
            // original square. Never change the sprite direction unless the
            // actual movement vector changes as well.
            ([dx, dy]) => this.runArenaRandom(() => this.pendingArtifactTarget || this.rangedAim ? false : this.redirectPlayerStep(dx, dy)),
            () => !this.suspended && !this.disposed && !this.arenaBetweenRounds,
            (x, y) => {
                if (!this.hud.isPlayerBarAt(x, y)) return false;
                if (this.pendingArtifactTarget || this.rangedAim || this.pendingIdentificationScroll) return true;
                const tab = this.hud.playerMenuAt(x, y);
                if (tab && !this.player.isParalyzed) {
                    this.input.clear();
                    this.runArenaRandom(() => this.hud.toggleInventory(this.player.inventory,
                        this.player.equippedWeapon, this.player.equippedArmor, this.player.equippedArmorSlots, tab));
                }
                return true;
            },
            () => this.rangedAim || this.pendingArtifactTarget?.type===ItemType.Device
        );
        this.input.hasCombatTarget = () => this.combatTarget !== null;
        this.loadLevel(this.depth);
        this.hud.resizeLootNotification(this.app.screen.width);
        this.app.ticker.add(this.onTick);
    }

    /** A second instance can run on the same application while this one is parked.
     * Do not reload the parked level: its world, objects and clocks remain intact. */
    public setRuntimeSuspended(suspended: boolean): void {
        this.suspended = suspended;
        this.world.visible = this.hud.visible = this.monsterStatusText.visible = !suspended;
        this.syncArtifactAimUI();
        if(this.rangedAim)this.syncRangedAimUI();
    }

    public dispose(): void {
        if (this.disposed) return;
        this.cancelRangedAim();
        this.rangedCombat.clear();
        this.cancelArtifactAim();
        this.disposed = true;
        this.app.ticker.remove(this.onTick);
        this.input.dispose();
        this.hud.detachWindowListeners();
        this.groundItemSystem.clear();
        this.treasureChestSystem.clear();
        this.monsterRenderers.clear();
        this.world.removeChild(this.dungeonRenderer);
        this.dungeonRenderer.destroy({ children: true });
        this.app.stage.removeChild(this.world, this.hud, this.monsterStatusText, this.artifactAimText);
        this.artifactAimText.destroy();
        this.world.destroy({ children: true });
        this.hud.destroy({ children: true });
        this.monsterStatusText.destroy();
    }

    public get isArena(): boolean { return this.arenaDepth !== undefined; }

    public spawnArenaMonsters(type: MonsterType, quantity: number, distance: number, sleeping: boolean, companions = false, startingHP?: number): number {
        if (startingHP !== undefined && (!Number.isSafeInteger(startingHP) || startingHP < 1 || startingHP > 100000)) throw new Error("Starting monster HP must be 1–100000.");
        return this.runArenaRandom(() => this.spawnArenaGroup(type,quantity,distance,sleeping,companions,startingHP));
    }
    private spawnArenaGroup(type: MonsterType, quantity: number, distance: number, sleeping: boolean, companions: boolean, startingHP?: number): number {
        if (!this.isArena || this.isGameOver) throw new Error("Enter or reset the arena first.");
        if (!MONSTER_DEFINITIONS[type] || !Number.isInteger(quantity) || quantity < 1 || quantity > 20 ||
            !Number.isInteger(distance) || distance < 1 || distance > 12) throw new Error("Invalid monster, quantity (1–20) or distance (1–12).");
        const occupied = (x: number, y: number): boolean =>
            (this.activePlayerStep?.originX === x && this.activePlayerStep?.originY === y) || this.monsters.some(m => !m.isDead && m.x === x && m.y === y) ||
            !!this.monsterRenderers.getMonsterLeaving(x,y) ||
            !!this.originalPressure?.traps.get(`${x},${y}`) || this.groundItemSystem.listPositions().some(p => p.x===x && p.y===y);
        const spots = this.level.tiles.flat().filter(t => t.type === TileType.Floor &&
            originalMonsterDistance(t.x,t.y,this.player.x,this.player.y) === distance && !occupied(t.x,t.y))
            .sort((a,b) => b.x-a.x || Math.abs(a.y-this.player.y)-Math.abs(b.y-this.player.y) || a.y-b.y);
        const added: Monster[] = [];
        let leaders = 0;
        for (const spot of spots) {
            if (leaders >= quantity || !this.monsterSpawner.uniqueRegistry.canSpawn(type)) break;
            if (occupied(spot.x, spot.y)) continue;
            const group = this.monsterSpawner.spawnSelectedArenaGroup(this.level, spot.x, spot.y, type,
                this.player.x,this.player.y,this.monsters,sleeping,companions,occupied);
            if (group.length) leaders++;
            this.monsters.push(...group); added.push(...group);
        }
        if (startingHP !== undefined) for (const m of added) if (m.type===type) m.health = Math.min(m.maxHealth,startingHP);
        if (added.length && (!this.arenaInitialPlayer || this.arenaFinalPlayer)) {
            this.arenaInitialPlayer=this.exportArenaPlayer(); this.arenaInitialGodMode=this.arenaGodMode; this.arenaFinalPlayer=null;
        }
        const loadout = combatLoadout(this.player, true);
        console.log(`[UTUMNO][ARENA][LOADOUT] Depth ${this.depth} | Level ${this.player.level} | HP ${this.player.health}/${this.player.maxHealth} | Weapon ${loadout.weapon} | Base DMG ${loadout.baseDamage} | Damage Bonus ${loadout.damageBonus} | AC ${loadout.armorClass} | STR ${loadout.strength} | DEX ${loadout.dexterity} | XP ${this.player.experience}/${this.player.experienceToNextLevel}`);
        this.arenaTelemetry?.record({kind:"spawn", godMode:this.arenaGodMode, loadout, monster:type, quantity, distance, sleeping, companions, startingHP:startingHP??null, spawned:added.map(m=>({type:m.type,x:m.x,y:m.y,hp:m.health,maxHP:m.maxHealth}))});
        this.monsterRenderers.add(added,this.level,this.player);
        this.updateMonsterVisibility();
        console.log(`[UTUMNO][ARENA][SPAWN] ${MONSTER_DEFINITIONS[type].name} | Count ${added.length} | Distance ${distance} | Sleeping ${sleeping} | Companions ${companions} | God mode ${this.arenaGodMode?"ON":"OFF"}`);
        return added.length;
    }

    public clearArenaMonsters(): void {
        if (!this.isArena) throw new Error("Enter the arena first.");
        this.arenaTelemetry?.record({kind:"clear-monsters", count:this.monsters.length});
        this.monsterRenderers.clear();
        this.monsters.splice(0);
        this.monsterSpawner.uniqueRegistry.reset();
        this.cancelArtifactAim();
        this.cancelRangedAim();
        this.rangedCombat.clear();
        this.rangedOverlay.clear();
        this.combatTarget = null;
        this.updateMonsterVisibility();
    }

    public resetArena(): void {
        if (!this.isArena) throw new Error("Enter the arena first.");
        this.runArenaRandom(() => this.restart());
        this.resetArenaCombatTelemetry();
    }

    public configureArenaPlayer(level:number, hp:number|null, stats:Partial<Player["currentStats"]>, defenses:Partial<Player["statusDefenses"]>): void {
        if (!this.isArena || this.isGameOver) throw new Error("Enter or reset the arena first.");
        if (!Number.isInteger(level) || level<1 || level>50 || (hp!==null && (!Number.isInteger(hp)||hp<1||hp>100000))) throw new Error("Invalid player level or HP.");
        for (const [key,value] of Object.entries(stats)) if (!Object.prototype.hasOwnProperty.call(this.player.currentStats,key)||!Number.isInteger(value)||value<3||value>238) throw new Error("Invalid attribute: "+key);
        for (const [key,value] of Object.entries(defenses)) if (!Object.prototype.hasOwnProperty.call(this.player.statusDefenses,key) || (key==="savingThrowPercent" ? typeof value!=="number"||!Number.isInteger(value)||value<0||value>100 : typeof value!=="boolean")) throw new Error("Invalid defense: "+key);
        this.player.debugSetLevel(level);
        Object.assign(this.player.currentStats,stats);
        this.player.strengthIndex=statIndex(this.player.currentStats.str); this.player.dexterityIndex=statIndex(this.player.currentStats.dex);
        Object.assign(this.player.statusDefenses,defenses);
        this.player.health=hp===null?this.player.maxHealth:Math.min(hp,this.player.maxHealth);
        this.arenaTelemetry?.record({kind:"configure-player",level,hp:this.player.health,maxHP:this.player.maxHealth,stats:{...this.player.currentStats},defenses:{...this.player.statusDefenses}});
        this.updateHud(); this.refreshLightVisibility();
    }
    public giveArenaItem(id:string, quantity:number, equip:boolean, gear?:ArenaGearOptions):void {
        if(!this.isArena || this.isGameOver) throw new Error("Enter or reset the arena first.");
        if(!Number.isInteger(quantity)||quantity<1||quantity>99)throw new Error("Quantity must be 1–99.");
        const item=ARENA_ITEMS.find(k=>k.id===id)?.create();if(!item)throw new Error("Unsupported item.");
        if(item.originalArtifactId!==undefined){
            if(quantity!==1||gear)throw new Error("Artifacts use their original fixed properties; clear custom modifiers first.");
        }
        if(item.type===ItemType.Device){
            if(equip||gear&&(gear.toHit!==0||gear.toDamage!==0||gear.toAC!==0||gear.cursed||gear.equipmentProperties))throw new Error("Devices cannot be equipped or enchanted here.");
            if(gear){if(typeof gear.known!=="boolean")throw new Error("Invalid device knowledge.");item.equipmentKnown=gear.known;}
            if(!item.equipmentKnown&&originalDeviceKind(item.originalKindId)?.category!=="rod"&&quantity!==1)throw new Error("Unidentified staves and wands must be granted one at a time.");
            item.quantity=quantity;const carried=this.player.addItem(item);if(!carried)throw new Error("Backpack full.");
            if(item.equipmentKnown)this.itemIdentification.identify(carried);
        }else if(item.type===ItemType.Consumable){item.quantity=quantity;if(!this.player.addItem(item))throw new Error("Backpack full.");}else{
            if(gear){
                if([gear.toHit,gear.toDamage,gear.toAC].some(n=>!Number.isInteger(n)||Math.abs(n)>50)||typeof gear.known!=="boolean"||typeof gear.cursed!=="boolean")throw new Error("Invalid gear configuration (bonuses -50 to +50).");
                if(!item.damage&&item.type!==ItemType.Launcher&&!(isJewellerySlot(item.equipmentSlot)||item.equipmentSlot===EquipmentSlot.Hands||item.equipmentSlot===EquipmentSlot.Cloak)&&gear.toDamage!==0)throw new Error("To-damage does not apply to this item.");
                const extra=normalizeEquipmentProperties(gear.equipmentProperties);
                assertWeaponDamageProperties(extra,(item.type===ItemType.Weapon||item.type===ItemType.Ammunition)&&!!item.damage);
                item.equipmentProperties=normalizeEquipmentProperties({flags:[...(item.equipmentProperties?.flags??[]),...(extra?.flags??[])],statBonuses:{...item.equipmentProperties?.statBonuses,...extra?.statBonuses}});
                item.toHit+=gear.toHit;
                if(item.damage)item.damage={...item.damage,bonus:item.damage.bonus+gear.toDamage};
                else if(item.type===ItemType.Launcher||isJewellerySlot(item.equipmentSlot)||item.equipmentSlot===EquipmentSlot.Hands||item.equipmentSlot===EquipmentSlot.Cloak)item.additionalDamage+=gear.toDamage;
                if(item.type===ItemType.Armor)item.defense+=gear.toAC;
                item.equipmentKnown=gear.known;item.cursed=item.cursed||gear.cursed;
                item.originalMagicBaseValue=item.baseValue??item.value;
            }
            if(item.type===ItemType.Ammunition)item.quantity=quantity;
            if(!this.player.canAddItem(item))throw new Error("Backpack full.");
            if(item.originalArtifactId!==undefined)this.groundItemSystem.artifacts.reserve(item.originalArtifactId);
            const carried=this.player.addItem(item)!;
            if(equip&&!this.player.equipItem(carried)){this.refreshArenaInventory();throw new Error(isRingSlot(item.equipmentSlot)?"Ring added to backpack; unequip a ring to free a slot.":"Item added to backpack; cursed equipment cannot be replaced.");}
        }
        this.refreshArenaInventory();this.arenaTelemetry?.record({kind:"give-item",id,quantity:item.quantity,equip,...(gear?{gear:{...gear}}:{})});
    }
    /** Test-only in-place editing. Unlike a grant, these are the actual final
     * hit/damage bonuses and AC bonus above original base AC, not extra rolls. */
    public editArenaEquipment(slot:EquipmentSlot, gear:ArenaGearOptions):void {
        if(!this.isArena || this.isGameOver) throw new Error("Enter or reset the arena first.");
        const item=slot===EquipmentSlot.MainHand?this.player.equippedWeapon:
            EQUIPPABLE_ARMOR_SLOTS.includes(slot as typeof EQUIPPABLE_ARMOR_SLOTS[number])?this.player.getEquippedArmor(slot as typeof EQUIPPABLE_ARMOR_SLOTS[number]):undefined;
        if(!item)throw new Error("No equipment in that slot.");
        if(item.originalArtifactId!==undefined)throw new Error("Original artifacts cannot be edited.");
        if(!gear||[gear.toHit,gear.toDamage,gear.toAC].some(n=>!Number.isInteger(n)||Math.abs(n)>50)||typeof gear.known!=="boolean"||typeof gear.cursed!=="boolean")throw new Error("Invalid gear configuration (bonuses -50 to +50).");
        if((!item.damage&&item.type!==ItemType.Launcher&&!(isJewellerySlot(item.equipmentSlot)||item.equipmentSlot===EquipmentSlot.Hands||item.equipmentSlot===EquipmentSlot.Cloak)&&gear.toDamage!==0)||(item.type!==ItemType.Armor&&gear.toAC!==0))throw new Error("Modifier does not apply to this item.");
        const properties=normalizeEquipmentProperties(gear.equipmentProperties);
        assertWeaponDamageProperties(properties,(item.type===ItemType.Weapon||item.type===ItemType.Ammunition)&&!!item.damage);
        const before=this.exportArenaPlayer();
        item.originalMagicBaseValue ??= item.baseValue??item.value;
        item.toHit=gear.toHit;
        if(item.damage)item.damage={...item.damage,bonus:gear.toDamage};
        else if(item.type===ItemType.Launcher||isJewellerySlot(item.equipmentSlot)||item.equipmentSlot===EquipmentSlot.Hands||item.equipmentSlot===EquipmentSlot.Cloak)item.additionalDamage=gear.toDamage;
        if(item.type===ItemType.Armor)item.defense=item.originalBaseDefense+gear.toAC;
        item.equipmentProperties=properties;
        item.equipmentKnown=gear.known;item.cursed=gear.cursed;item.equipmentSensed=false;
        const after=this.exportArenaPlayer();
        const snapshot=(profile:ArenaProfile)=>slot===EquipmentSlot.MainHand?profile.weapon:profile.armour.find(i=>i.equipmentSlot===slot);
        this.refreshArenaInventory();
        this.arenaTelemetry?.record({kind:"edit-equipment",slot,before:snapshot(before),after:snapshot(after)});
    }
    private refreshArenaInventory():void {
        this.hud.updateInventory(this.player.inventory,this.player.equippedWeapon,this.player.equippedArmor,this.player.equippedArmorSlots);
        this.updateHud();this.refreshLightVisibility();
    }
    /** Read-only loadout export is also available for the parked normal character. */
    public exportArenaPlayer():ArenaProfile {
        return exportArenaProfile(this.player,this.itemIdentification);
    }
    public importArenaPlayer(profile:ArenaProfile):void {
        if(!this.isArena||this.isGameOver||this.monsters.length||this.arenaTelemetry?.summary().elapsedMs)throw new Error("Import requires a fresh empty arena.");
        applyArenaProfile(this.player,this.itemIdentification,profile);
        this.groundItemSystem.artifacts.reset();
        for(const item of [...this.player.inventory,this.player.equippedWeapon,...Object.values(this.player.equippedArmorSlots)])if(item?.originalArtifactId!==undefined)this.groundItemSystem.artifacts.reserve(item.originalArtifactId);
        this.refreshArenaInventory();
        this.arenaTelemetry?.record({kind:"import-player",profile:this.exportArenaPlayer()});
    }
    public arenaState() {
        if (!this.isArena) throw new Error("Arena only.");
        const p=this.player; return {depth:this.depth, player:{x:p.x,y:p.y,hp:p.health,maxHP:p.maxHealth,level:p.level,xp:p.experience,stats:{...p.currentStats},effectiveStats:Object.fromEntries(Object.keys(p.currentStats).map(k=>[k,p.effectiveStat(k as keyof Player["currentStats"])])),defenses:{...p.effectiveStatusDefenses},weapon:p.equippedWeapon?.name??null}, monsters:this.monsters.map(m=>({type:m.type,x:m.x,y:m.y,hp:m.health,maxHP:m.maxHealth,sleep:m.originalSleep})), dead:this.isGameOver};
    }
    private arenaStatus = "";
    private observeArenaStatus(): void {
        if (!this.arenaTelemetry) return; const p=this.player;
        const status={poison:p.poisonRemainingMs>0, paralysis:p.isParalyzed, blind:p.isBlind, confusion:p.isConfused, fear:p.isAfraid, slow:p.isSlowed, haste:p.isHasted, fireOpposition:p.fireOppositionRemainingMs>0,coldOpposition:p.coldOppositionRemainingMs>0,acidOpposition:p.acidOppositionRemainingMs>0,elecOpposition:p.elecOppositionRemainingMs>0,poisonOpposition:p.poisonOppositionRemainingMs>0,heroism:p.heroismRemainingMs>0,berserk:p.berserkRemainingMs>0,blessing:p.blessingRemainingMs>0,bleeding:p.cutSeverity>0};
        const serialized=JSON.stringify(status); if (serialized!==this.arenaStatus) { this.arenaStatus=serialized; this.arenaTelemetry.record({kind:"status",status}); }
    }

    private updateRealtime(deltaMs: number): void {
        if(this.artifactFlashMs>0){
            this.artifactFlashMs=Math.max(0,this.artifactFlashMs-deltaMs);
            this.artifactOverlay.alpha=this.artifactFlashMs/240;
            if(!this.artifactFlashMs)this.artifactOverlay.clear();
        }
        this.playerRenderer.updateTween(deltaMs);
        if (!this.isGameOver && this.activePlayerStep && !this.playerRenderer.isMovementTweenActive) {
            this.activePlayerStep = null;
            this.completePlayerMovement();
        }
        this.dungeonRenderer.updateVisibilityTween(deltaMs);
        this.monsterRenderers.updateCombatEffects(deltaMs, this.combatTarget);
        this.playerRenderer.updateCombatEffects(deltaMs);
        this.playerHealthBarTimeMs = Math.max(0, this.playerHealthBarTimeMs - deltaMs);
        this.trapAlertRemainingMs = Math.max(0, this.trapAlertRemainingMs - deltaMs);
        this.playerRenderer.setHealthBar(this.player.health, this.player.maxHealth, this.playerHealthBarTimeMs > 0);
        this.camera.update(this.app.screen.width, this.app.screen.height);
        this.monsterStatusText.position.set(16, this.hud.topBarHeight + 8);
        this.monsterStatusText.style.wordWrap = true;
        this.monsterStatusText.style.wordWrapWidth = Math.max(1, this.app.screen.width - 32);
        this.monsterStatusText.visible = !this.hud.isInventoryOpen && !this.shopSystem.isOpen;
        const promptTarget = this.entrancePrompt.visible ? 1 : 0;
        this.entrancePromptOpacity += (promptTarget - this.entrancePromptOpacity) * Math.min(1, deltaMs / 110);
        this.entrancePrompt.alpha = this.entrancePromptOpacity;
        if (this.isGameOver) {
            return;
        }
        // Inventory and identification are menu decisions in the original
        // turn-based game. Don't let real-time monsters attack while a menu is open.
        const burden = this.syncEncumbrance();
        if (this.hud.isInventoryOpen || this.shopSystem.isOpen) return;
        if(this.pendingArtifactTarget){
            this.syncArtifactAimUI();
            return;
        }
        if(!this.isArena && this.depth>0)this.shopSystem.advanceDungeonTime?.(deltaMs);
        this.arenaTelemetry?.advance(deltaMs);
        this.equipmentSenseElapsedMs += deltaMs;
        while(this.equipmentSenseElapsedMs >= 10*ORIGINAL_ENERGY_STEP_MS) {
            this.equipmentSenseElapsedMs -= 10*ORIGINAL_ENERGY_STEP_MS;
            const worn = [this.player.equippedWeapon,...Object.values(this.player.equippedArmorSlots)].filter((i):i is Item=>!!i);
            const sensed=this.itemIdentification.senseEquipment(this.player.inventory,worn,this.player.level,this.player.isConfused);
            if(sensed.length) this.hud.showItemNotice(`You sense: ${sensed.map(i=>this.itemIdentification.displayName(i)).join(", ")}`);
        }
        this.playerCombatSystem.update(deltaMs);
        this.playerActionClock.update(deltaMs);
        this.input.update(
            deltaMs,
            !this.shopSystem.isOpen && !this.hud.isInventoryOpen && !this.rangedAim &&
                this.playerActionClock.isReady,
            key => this.handleMovementKey(key),
            () => this.followAutomaticMovement()
        );
        const wasBlind = this.player.isBlind;
        this.player.updateRegeneration(Math.min(deltaMs, 100));
        this.groundItemSystem.advanceDeviceRecharge(Math.min(deltaMs,100));
        const radiusBefore = playerLightRadius(this.player);
        if (this.depth > 0 && !this.player.isBlind) {
            this.lightElapsedMs += deltaMs;
            while (this.lightElapsedMs >= LIGHT_WORLD_TURN_MS) {
                this.lightElapsedMs -= LIGHT_WORLD_TURN_MS;
                const notice = burnLightFuel(this.player);
                if (notice) this.hud.showItemNotice(notice);
            }
        }
        if (wasBlind !== this.player.isBlind || radiusBefore !== playerLightRadius(this.player)) this.refreshLightVisibility();
        this.monsterStatusText.style.fill = this.player.isAfraid ? 0xff9b84 : 0xffdf85;
        this.monsterStatusText.text = [
            this.player.poisonRemainingMs > 0 ? `POISONED ${Math.ceil(this.player.poisonRemainingMs / 1000)}s` : "",
            this.player.isParalyzed ? `PARALYZED ${Math.ceil(this.player.paralysisRemainingMs / 1000)}s` : "",
            this.player.isBlind ? `BLIND ${Math.ceil(this.player.blindnessRemainingMs / 1000)}s` : "",
            this.player.isConfused ? `CONFUSED ${Math.ceil(this.player.confusionRemainingMs / 1000)}s` : "",
            this.player.isAfraid ? `FEARED — Cannot attack (${Math.ceil(this.player.fearRemainingMs / 1000)}s)` : "",
            burden.penalty > 0 ? `ENCUMBERED (-${burden.penalty} SPEED)` : "",
            this.player.isSlowed ? `SLOWED ${Math.ceil(this.player.slowRemainingMs / 1000)}s` : "",
            this.player.isHasted ? `FAST ${Math.ceil(this.player.hasteRemainingMs / 1000)}s` : "",
            this.player.acidOppositionRemainingMs > 0 ? `RESIST ACID ${Math.ceil(this.player.acidOppositionRemainingMs / 1000)}s` : "",
            this.player.elecOppositionRemainingMs > 0 ? `RESIST ELEC ${Math.ceil(this.player.elecOppositionRemainingMs / 1000)}s` : "",
            this.player.poisonOppositionRemainingMs > 0 ? `RESIST POISON ${Math.ceil(this.player.poisonOppositionRemainingMs / 1000)}s` : "",
            this.player.fireOppositionRemainingMs > 0 ? `RESIST FIRE ${Math.ceil(this.player.fireOppositionRemainingMs / 1000)}s` : "",
            this.player.coldOppositionRemainingMs > 0 ? `RESIST COLD ${Math.ceil(this.player.coldOppositionRemainingMs / 1000)}s` : "",
            this.player.heroismRemainingMs > 0 ? `HEROISM ${Math.ceil(this.player.heroismRemainingMs / 1000)}s` : "",
            this.player.berserkRemainingMs > 0 ? `BERSERK ${Math.ceil(this.player.berserkRemainingMs / 1000)}s` : "",
            this.player.blessingRemainingMs > 0 ? `BLESSED ${Math.ceil(this.player.blessingRemainingMs / 1000)}s` : "",
            this.player.recallRemainingMs > 0 ? `RECALL ${Math.ceil(this.player.recallRemainingMs / 1000)}s` : "",
            this.depth > 0 && !this.isArena && playerLightRadius(this.player) === 0 ? "NO LIGHT" : "",
            this.player.cutSeverity > 0 ? `BLEEDING ${this.player.cutSeverity}` : "",
            this.trapAlertRemainingMs > 0 ? this.trapAlertText : ""
        ].filter(Boolean).join("  ");
        if (this.player.isDead) { this.gameOver(); return; }
        if (this.advanceWordOfRecall(Math.min(deltaMs, 100))) return;
        // Both clocks use fixed steps; preserve fractional frame time and catch up
        // after slow frames. Original monsters use the reference energy table.
        this.originalMonsterUpdateTimer += deltaMs;
        while (this.originalMonsterUpdateTimer >= ORIGINAL_ENERGY_STEP_MS && !this.isGameOver) {
            this.originalMonsterUpdateTimer -= ORIGINAL_ENERGY_STEP_MS;
            this.updateMonsters();
            if(!this.isGameOver)this.stepRangedCombat();
            if (this.originalPressure && !this.isGameOver && !this.isArena) {
                const added = this.originalPressure.worldStep();
                if (added.length) {
                    this.monsterRenderers.add(added, this.level, this.player);
                    this.updateMonsterVisibility();
                }
            }
        }
        this.drawRangedProjectiles();
        if(this.rangedAim)this.syncRangedAimUI();
        this.monsterRenderers.updateTweens(deltaMs);
        this.observeArenaStatus();
    }

    private loadLevel(
        depth: number,
        enteringFrom: "up" | "down" = "up",
        seed?: number
    ): void {
        if (this.isArena) depth = this.arenaDepth!;
        if (depth > this.deepestDepthReached) {
            this.deepestDepthReached = depth;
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
        this.activePlayerStep = null;
        this.cancelArtifactAim();
        this.cancelRangedAim();
        this.rangedCombat.clear();
        this.rangedOverlay.clear();
        this.originalPressure = null;
        for (const marker of this.trapMarkers.values()) marker.destroy();
        this.trapMarkers.clear();
        this.playerHealthBarTimeMs = 0;
        this.trapAlertRemainingMs = 0;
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
        const levelRandom = new LevelRandomSession(depth === 0 || this.isArena ? null : seed ?? randomLevelSeed(), depth);
        this.levelSeed = levelRandom.seed;
        const existingPlayer = this.player ?? createStartingPlayer(0, 0);
        const generated = this.isArena ? (() => {
            const level = generateArena(depth);
            existingPlayer.x = level.rooms[0].centerX; existingPlayer.y = level.rooms[0].centerY;
            return {level, player: existingPlayer};
        })() : levelRandom.run(() => this.levelGeneration.generate(depth, enteringFrom, existingPlayer));
        recordStage("generation");
        this.level = generated.level;
        this.player = generated.player;
        if (this.arenaTelemetry) { this.player.combatObserver = this.arenaTelemetry.record; this.arenaStatus=""; }
        // Bind to the live Arena state, including across resets and scenario imports.
        this.player.damageProtection = this.isArena ? () => this.arenaGodMode : undefined;
        this.hud.setEquipmentComparisonPlayer(this.player);
        this.updateHud();
        this.updateStairPrompt();
        console.log(
            `[UTUMNO][BALANCE][DEPTH][ENTER] Depth ${depth} | Level ${this.player.level} | HP ${this.player.health}/${this.player.maxHealth} | Base DMG ${baseMeleeDamageLabel(this.player)} | Damage Bonus ${this.player.attackPower} | AC ${this.player.defensePower} | XP ${this.player.experience}/${this.player.experienceToNextLevel}${this.isArena ? " | Arena initialization (before encounter loadout)" : ""}`
        );
        this.monsters = depth === 0 || this.isArena
            ? []
            : levelRandom.run(() => this.monsterSpawner.spawn(this.level, this.player.x, this.player.y,
                { ignoreUniqueHistory: seed !== undefined }));
        recordStage("spawn");
        this.movementSystem = new MovementSystem(this.level);
        this.navigation = new PlayerNavigationSystem(this.level);
        this.monsterSystem = new MonsterSystem(this.level);
        this.monsterSystem.observer = this.arenaTelemetry?.record;
        this.monsterSystem.onSpellFeedback = (spell, damage, fearApplied) => {
            if(spell==="SCARE" && fearApplied) this.hud.showItemNotice("You are afraid! Melee attacks are blocked.");
            if(spell==="CAUSE_1" && damage>0) this.hud.showItemNotice(`Cause Light Wounds — ${damage} HP lost`);
        };
        this.monsterSystem.setReproductionBlocked((x,y) => !!this.monsterRenderers.getMonsterLeaving(x,y));
        this.visibilitySystem = new VisibilitySystem(this.level);
        this.visibilitySystem.update(this.player);
        recordStage("visibility");
        if (this.debugSystem.isMapRevealed && !this.player.isBlind) {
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
        this.rangedOverlay.zIndex=99999;
        this.world.addChild(this.rangedOverlay);
        if(this.artifactOverlay){
            this.artifactOverlay.zIndex=100000;
            this.world.addChild(this.artifactOverlay);
        }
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
        this.monsterRenderers.initialize(this.monsters, this.level, this.player);
        recordStage("monster-renderers");
        this.originalPressure = this.isArena
            ? new OriginalDungeonPressure(this.level, this.monsterSpawner, this.monsters, this.player,
                () => Math.random(), () => [...this.treasureChestSystem.listPositions(), ...this.groundItemSystem.listPositions()])
            : levelRandom.run(() => {
            this.treasureChestSystem.spawn(this.level, this.player, this.monsters);
            this.groundItemSystem.populateFloor(this.level, this.player, this.monsters);
            return createOriginalPressure(this.level, {
                monsterSpawner: this.monsterSpawner,
                treasureChests: this.treasureChestSystem,
                groundItems: this.groundItemSystem
            }, this.monsters, this.player);
        });
        this.monsterSystem.setSpellWorld({
            occupiedFloor: () => [...this.groundItemSystem.listPositions(), ...this.treasureChestSystem.listPositions(),
                ...[...(this.originalPressure?.traps.values() ?? [])].filter(t => !t.removed)],
            createTraps: () => this.originalPressure?.createAdjacentTraps() ?? 0,
            playerTeleported: () => {
                this.activePlayerStep = null;
                this.input.mouseDestination = null;
                this.combatTarget = null;
                this.playerRenderer.updatePosition();
                this.completePlayerMovement();
                this.trapAlertText = "TELEPORTED";
                this.trapAlertRemainingMs = 2600;
            },
            terrainDarkened: () => {
                if (this.debugSystem.isMapRevealed && !this.player.isBlind) this.debugSystem.revealMap(this.level);
                this.dungeonRenderer.updateVisibility();
                this.updateMonsterVisibility();
                this.trapAlertText = "DARKNESS";
                this.trapAlertRemainingMs = 2600;
            }
        });
        if (this.levelSeed !== null) {
            console.log(`[UTUMNO][LEVEL][SEED] Depth ${depth} | Seed ${this.levelSeed}${seed === undefined ? "" : " (manual)"}`);
        }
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
        const direction = movementVectorForKey(key);
        if (!direction) return;
        this.combatTarget = null;
        this.movePlayer(direction[0], direction[1]);
    }

    /** A turn during the movement tween can redirect the *same* paid tile step.
     * A perpendicular cardinal turn keeps the already-committed component of
     * this step: from (1, 0), Down -> Left arrives at (0, 1), not (0, 0).
     * Explicit diagonals remain absolute offsets from the action's origin.
     * The final destination must still be one of that origin's 8 neighbors.
     * We recheck collision/occupancy and pay for any extra visual travel.
     */
    /** Reject motion that sweeps through a stationary monster's sprite space.
     * Diagonals graze side-adjacent tile centres even if their destination is
     * unoccupied; integer-grid endpoint checks alone miss this case. */
    private playerPathTouchesMonster(from: GridPosition, to: GridPosition): boolean {
        const transit = {from, to};
        return this.monsters.some(monster => !monster.isDead && visuallyCrosses(
            transit, {from:{x:monster.x,y:monster.y},to:{x:monster.x,y:monster.y}}
        ));
    }

    private redirectPlayerStep(dx: number, dy: number): boolean {
        if (!this.activePlayerStep || this.player.isParalyzed) return false;
        const step = this.activePlayerStep;
        if (!Number.isInteger(dx) || !Number.isInteger(dy) ||
            Math.abs(dx) > 1 || Math.abs(dy) > 1 || (!dx && !dy)) return false;
        // A fresh cardinal input changes the requested axis but retains the
        // other axis of an unfinished step. This is especially important when
        // the old key was released before the new one was pressed.
        // A two-axis input explicitly specifies the whole diagonal instead.
        const stepDx = step.targetX - step.originX;
        const stepDy = step.targetY - step.originY;
        const nextDx = dx !== 0 ? dx : (dy !== 0 && stepDx !== 0 ? stepDx : 0);
        const nextDy = dy !== 0 ? dy : (dx !== 0 && stepDy !== 0 ? stepDy : 0);
        // Opposite directions on the *same* axis replace that axis; a
        // perpendicular direction preserves the committed component.
        const targetX = step.originX + nextDx;
        const targetY = step.originY + nextDy;
        if (targetX === step.targetX && targetY === step.targetY) return false;
        if (!this.movementSystem.canMoveFrom(step.originX, step.originY, nextDx, nextDy)) return false;
        if (this.monsters.some(monster => !monster.isDead && monster.x === targetX && monster.y === targetY)) return false;
        const playerFrom = this.playerRenderer.position
            ? {x:this.playerRenderer.position.x / TILE_SIZE,y:this.playerRenderer.position.y / TILE_SIZE}
            : {x:step.originX,y:step.originY};
        if (this.playerPathTouchesMonster(playerFrom, {x:targetX,y:targetY})) return false;
        if (this.monsterRenderers?.getMonsterLeaving?.(targetX,targetY)) return false;
        if (this.monsterRenderers?.crossesMovingMonster?.(
            playerFrom,{x:targetX,y:targetY})) return false;
        if (this.treasureChestSystem.getChestAt(targetX, targetY)) return false;

        // The renderer has already progressed partway through the old move.
        // Retarget from that actual drawn position, never from a tile center.
        const renderedX = this.playerRenderer.position.x;
        const renderedY = this.playerRenderer.position.y;
        const distanceInTiles = Math.max(
            Math.abs(targetX - renderedX / TILE_SIZE),
            Math.abs(targetY - renderedY / TILE_SIZE)
        );
        const remainingMs = Math.max(1, distanceInTiles * this.playerActionClock.moveActionMs);
        step.targetX = targetX;
        step.targetY = targetY;
        this.player.x = targetX;
        this.player.y = targetY;
        // Existing four-way art is only an approximation; face the newly
        // requested turn while the renderer follows the actual diagonal path.
        this.setPlayerTravelFacing(dx, dy);
        this.playerRenderer.tweenToEntity(remainingMs);
        this.playerActionClock.ensureWaitAtLeast(remainingMs);
        return true;
    }

    private setPlayerTravelFacing(dx: number, dy: number): void {
        // The existing artwork is four-directional. Prioritize the vertical
        // sprite when walking diagonally; visual sprites can be expanded later.
        if (dy > 0) this.playerRenderer.setDirection("down");
        else if (dy < 0) this.playerRenderer.setDirection("up");
        else if (dx > 0) this.playerRenderer.setDirection("right");
        else if (dx < 0) this.playerRenderer.setDirection("left");
    }

    private handleWorldClick(x: number, y: number): boolean {
        if(this.rangedAim){this.fireRangedAt(x,y);return true;}
        if(this.pendingArtifactTarget){
            const item=this.pendingArtifactTarget;
            if(item.type===ItemType.Device){
                if(!Number.isInteger(x)||!Number.isInteger(y)||!this.level.getTile(x,y)||x===this.player.x&&y===this.player.y){
                    this.artifactAimError="Choose a dungeon grid other than your own (Esc cancels).";this.syncArtifactAimUI();return true;
                }
                this.cancelArtifactAim();this.finishDeviceProjection(item,{x,y});return true;
            }
            if(!this.validArtifactTargets().some(m=>m.x===x&&m.y===y)){
                this.artifactAimError="Click a highlighted monster (Esc cancels).";
                this.syncArtifactAimUI();return true;
            }
            this.cancelArtifactAim();
            this.finishArtifactActivation(item,{x,y});return true;
        }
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
        if (this.player.isConfused) return; // Cannot navigate to a precise target.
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
        const distance = Math.max(Math.abs(target.x - this.player.x), Math.abs(target.y - this.player.y));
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

    private handleKeyDown(event: Pick<KeyboardEvent, "key" | "repeat"> & {code?:string}): void {
        if (this.arenaBetweenRounds) return;
        if(this.rangedAim){
            if(event.key==="Escape"||event.key.toLowerCase()==="f")this.cancelRangedAim();
            else {const direction=movementVectorForKey(movementKey(event));if(direction)this.fireRangedAt(this.player.x+direction[0],this.player.y+direction[1]);}
            return;
        }
        if(this.pendingArtifactTarget){
            if(event.key==="Escape"){this.cancelArtifactAim();this.input.clear();this.hud.showItemNotice("Activation cancelled.");}
            else if(this.pendingArtifactTarget.type===ItemType.Device){
                const direction=movementVectorForKey(movementKey(event));
                if(direction){const item=this.pendingArtifactTarget;this.cancelArtifactAim();this.finishDeviceProjection(item,{x:this.player.x+direction[0]*9,y:this.player.y+direction[1]*9});}
            }
            return;
        }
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
        if (this.hud.handleDropQuantityKey?.(event.key)) return;
        if (event.key === "m") {
            this.toggleDebugMap();
            return;
        }
        if (event.key.toLowerCase() === "i" && !event.repeat) {
            if (this.pendingIdentificationScroll) { this.cancelIdentification(); return; }
            this.hud.toggleInventory(
                this.player.inventory,
                this.player.equippedWeapon,
                this.player.equippedArmor
            , this.player.equippedArmorSlots);
            return;
        }
        if (this.hud.isInventoryOpen) {
            if (event.key === "Escape") {
                if (this.pendingIdentificationScroll) { this.cancelIdentification(); return; }
                this.hud.hideInventory();
                return;
            }
            // The character tab is read-only. Do not execute hidden backpack shortcuts.
            if (this.hud.isCharacterTabActive) return;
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
                if (this.pendingIdentificationScroll) return;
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
                if (this.pendingIdentificationScroll) {
                    this.identifySelectedItem(item);
                    return;
                }

                if (this.hud.isDroppingItem) {
                    this.requestInventoryDrop(item);
                    return;
                } else if(item.type===ItemType.Device){
                    this.useOriginalDevice(item);
                    return;
                } else if (item.type === ItemType.Consumable) {
                    if (!this.playerActionClock.isReady) return;
                    if (item.effect === ConsumableEffect.TownPortal) {
                        if (this.teleportToTown()) this.player.removeItem(item);
                    } else {
                        this.useOriginalConsumable(item);
                    }
                } else if (
                    this.player.equippedWeapon === item ||
                    this.player.isEquipped(item)
                ) {
                    if (!this.player.unequipItem(item, displaced => this.dropOverflow(displaced))) this.hud.showItemNotice(item.cursed?"The item is cursed and cannot be removed.":"Backpack full. Free a slot first.");
                } else {
                    if (!this.player.equipItem(item, displaced => this.dropOverflow(displaced))) this.hud.showItemNotice(isRingSlot(item.equipmentSlot)?"Both ring slots are occupied. Unequip a ring first.":"Cannot replace equipment: cursed item or full backpack.");
                    else if(item.cursed) this.hud.showItemNotice("The item is cursed! It binds to you.");
                }
                this.refreshLightVisibility();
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
        if(event.key.toLowerCase()==="f"&&!event.repeat){this.beginRangedAim();return;}
        if (event.key === "q") {
            this.debugChangeDepth(-1);
            return;
        }
        if (event.key.toLowerCase() === "c" && !event.repeat) {
            this.closeNearbyDoor();
            return;
        }
        if (event.key.toLowerCase() === "e" && !event.repeat) {
            if (!this.playerActionClock.isReady) return;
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

    private beginRangedAim():void {
        this.syncEncumbrance();
        const reason=this.rangedCombat.rejection(this.player,this.playerActionClock);
        if(reason||this.activePlayerStep){this.hud.showItemNotice(reason??"Wait until your next action.");return;}
        this.input.clear();this.combatTarget=null;this.rangedAim=true;this.syncRangedAimUI();
    }
    private syncRangedAimUI():void {
        if(!this.rangedAim)return;
        const visible=!this.suspended&&!this.disposed;
        this.artifactAimText.visible=visible;
        if(this.app.canvas.style)this.app.canvas.style.cursor=visible?"crosshair":"";
        this.artifactAimText.style.wordWrapWidth=Math.max(1,this.app.screen.width-32);
        this.artifactAimText.position.set(this.app.screen.width/2,this.app.screen.height-24);
        this.artifactAimText.text=`FIRE: ${this.itemIdentification.displayName(this.player.equippedLauncher!)} · ${this.player.equippedAmmunition?.quantity??0} ammo\nClick a direction or use movement keys · Esc cancels`;
    }
    private cancelRangedAim():void {
        if(!this.rangedAim)return;
        this.rangedAim=false;
        this.artifactAimText.visible=false;
        if(this.app.canvas.style?.cursor==="crosshair")this.app.canvas.style.cursor="";
        this.input?.clear();
    }
    private fireRangedAt(x:number,y:number):void {
        if(!this.level.getTile(x,y)||x===this.player.x&&y===this.player.y)return;
        this.cancelRangedAim();
        this.syncEncumbrance();
        if(!this.rangedCombat.fire(this.player,this.playerActionClock,{x,y})){this.hud.showItemNotice(this.rangedCombat.rejection(this.player,this.playerActionClock)??"Cannot fire.");return;}
        this.updateHud();this.drawRangedProjectiles();
    }
    private observeRanged(event:ShotEvent):void {
        this.arenaTelemetry?.record(event);
        console.log(`[UTUMNO][BALANCE][RANGED][${event.kind.slice(7).toUpperCase()}] ${JSON.stringify(event)}`);
    }
    private stepRangedCombat():void {
        if(!this.rangedCombat.active.length)return;
        this.rangedCombat.worldStep(this.level,this.player,this.monsters,(pos,ammo)=>{
            this.groundItemSystem.dropLoot(pos.x,pos.y,{gold:0,items:[ammo]});
        },(monster,hpLost)=>{
            if(hpLost>0)this.monsterRenderers.showHit(monster,this.player.x,this.player.y);
            if(monster.isDead){
                this.playerCombatSystem.awardKill(this.player,monster,this.depth);
                const index=this.monsters.indexOf(monster);if(index>=0)this.monsters.splice(index,1);
                this.monsterRenderers.remove(monster);
            }
        });
        this.updateHud();this.updateMonsterVisibility();
    }
    private drawRangedProjectiles():void {
        this.rangedOverlay.clear();
        for(const shot of this.rangedCombat.active){
            const p=projectileTile(shot);
            if(this.player.isBlind||this.level.getTile(p.x,p.y)?.visibility!==VisibilityState.Visible)continue;
            this.rangedOverlay.circle((shot.x+0.5)*TILE_SIZE,(shot.y+0.5)*TILE_SIZE-shot.z*5,3).fill(0xffdc91);
        }
    }

    private requestInventoryDrop(item: Item): void {
        if (this.arenaBetweenRounds || this.isGameOver || this.player.isParalyzed || !this.hud.isInventoryOpen || this.hud.isCharacterTabActive || this.pendingIdentificationScroll) return;
        this.hud.chooseDropQuantity(item, quantity => {
            const name = this.itemIdentification.displayName(item);
            if (!this.groundItemSystem.dropItem(this.player, item, quantity)) return;
            this.hud.showItemNotice(`Dropped ${quantity} × ${name}.`);
            console.log(`[UTUMNO][BALANCE][INVENTORY][DROP] ${name} | Qty ${quantity} | Weight ${(this.player.carriedWeight/10).toFixed(1)} lb | Slots ${this.player.inventory.length}/23`);
            this.refreshLightVisibility();
            this.updateHud();
            this.hud.updateInventory(this.player.inventory, this.player.equippedWeapon, this.player.equippedArmor, this.player.equippedArmorSlots);
        });
    }

    private dropOverflow(item: Item): void {
        this.groundItemSystem.dropDiscarded(this.player.x, this.player.y, item);
        const name = this.itemIdentification.displayName(item);
        this.hud.showItemNotice(`Backpack full. Dropped ${name}.`);
        console.log(`[UTUMNO][BALANCE][INVENTORY][OVERFLOW] ${name} | Qty ${item.quantity} | Weight ${(this.player.carriedWeight/10).toFixed(1)} lb`);
    }

    private validArtifactTargets(): Monster[] {
        const living=this.monsters.filter(m=>!m.isDead);
        return living.filter(m=>{
            if(this.level.getTile(m.x,m.y)?.visibility!==VisibilityState.Visible)return false;
            const geometry=traceOriginalProjection(this.level,this.player,m,{shape:"bolt",element:"ARROW",damage:0,range:9,radius:0},living);
            return geometry.impact?.x===m.x&&geometry.impact.y===m.y;
        });
    }
    private syncArtifactAimUI():void {
        const aiming=!!this.pendingArtifactTarget&&!this.suspended&&!this.disposed;
        this.artifactAimText.visible=aiming;
        // Canvas cursor is shared with the parked game; only the active game owns it.
        if(this.app.canvas.style){
            if(aiming)this.app.canvas.style.cursor="crosshair";
            else if(this.pendingArtifactTarget&&this.app.canvas.style.cursor==="crosshair")this.app.canvas.style.cursor="";
        }
        if(!aiming)return;
        const device=this.pendingArtifactTarget!.type===ItemType.Device;
        const targets=device?[]:this.validArtifactTargets();
        this.artifactFlashMs=0;this.artifactOverlay.clear();this.artifactOverlay.alpha=1;
        for(const m of targets)this.artifactOverlay.rect(m.x*TILE_SIZE-1,m.y*TILE_SIZE-1,TILE_SIZE+2,TILE_SIZE+2).stroke({color:0xffd75e,width:2});
        this.artifactAimText.style.wordWrapWidth=Math.max(1,this.app.screen.width-32);
        this.artifactAimText.position.set(this.app.screen.width/2,this.app.screen.height-24);
        const name=device?this.itemIdentification.displayName(this.pendingArtifactTarget!):this.pendingArtifactTarget!.equipmentLabel;
        this.artifactAimText.text=`TARGET: ${name}\n${this.artifactAimError||(device?"Click a grid or press a direction · Esc cancels":targets.length?"Click a highlighted monster to activate · Esc cancels":"No visible monster in range · Esc cancels")}`;
    }
    private cancelArtifactAim():void {
        if(this.pendingArtifactTarget&&this.app.canvas.style?.cursor==="crosshair")this.app.canvas.style.cursor="";
        this.pendingArtifactTarget=null;
        if(this.artifactAimText)this.artifactAimText.visible=false;
        this.artifactAimError="";this.artifactFlashMs=0;this.artifactOverlay?.clear();
    }
    private showArtifactFlash(path:readonly {x:number;y:number}[],element:string):void {
        const color:Record<string,number>={FIRE:0xff7a30,COLD:0x7edbff,ELEC:0xffff79,ACID:0x8bef60,ARROW:0xf0e0ff};
        this.artifactOverlay.clear();this.artifactOverlay.alpha=1;
        for(const p of path)this.artifactOverlay.circle((p.x+0.5)*TILE_SIZE,(p.y+0.5)*TILE_SIZE,3).fill(color[element]??0xffffff);
        this.artifactFlashMs=240;
    }
    private beginArtifactActivation(item:Item):void {
        if(this.suspended||this.disposed||this.arenaBetweenRounds||this.isGameOver||this.player.isParalyzed||!this.hud.isInventoryOpen||this.pendingIdentificationScroll)return;
        const definition=originalArtifactActivation(item.originalArtifactId);
        if(!definition||!item.equipmentKnown||!this.player.isEquipped(item))return;
        if(!this.playerActionClock.isReady||this.activePlayerStep){this.hud.showItemNotice("Wait until your next action.");return;}
        this.input.clear();this.combatTarget=null;
        this.hud.hideInventory();
        if(definition.effect==='bolt'&&!item.activationTimeout){
            this.pendingArtifactTarget=item;
            this.syncArtifactAimUI();
        }else this.finishArtifactActivation(item);
    }

    private finishArtifactActivation(item:Item,target?:{x:number;y:number}):void {
        this.input.clear();this.combatTarget=null;
        this.monsterStatusText.text="";
        const hpBefore=this.player.health;
        const result=activateOriginalArtifact(this.player,item,this.playerActionClock);
        this.arenaTelemetry?.record({kind:"artifact-activation",artifactId:item.originalArtifactId,outcome:result.outcome,timeout:item.activationTimeout,projection:result.projection,origin:{x:this.player.x,y:this.player.y},target:target??null,hpBefore,hpAfter:this.player.health});
        this.hud.showItemNotice(result.message);
        console.log(`[UTUMNO][ITEM][ACTIVATE] ${item.equipmentLabel} | ${result.outcome} | Recharge ${item.activationTimeout??0} turns`);
        if(result.illuminationDamage!==undefined){
            const raw=result.illuminationDamage;
            const area=illuminateOriginalArea(this.level,this.player,this.monsters,raw);
            this.arenaTelemetry?.record({kind:"artifact-illumination",artifactId:item.originalArtifactId,raw,tilesLit:area.tilesLit,roomTiles:area.roomTiles,awakened:area.awakened});
            for(const hit of area.hits){
                const victim=hit.monster,hpLost=hit.before-victim.health;
                this.arenaTelemetry?.record({kind:"artifact-hit",artifactId:item.originalArtifactId,monster:victim.type,hpLost,before:hit.before,after:victim.health,element:"LITE_WEAK",raw,adjusted:hit.damage,distance:hit.distance});
                console.log(`[UTUMNO][BALANCE][ARTIFACT][HIT] ${item.equipmentLabel} | ${MonsterType[victim.type]} | LITE_WEAK | Raw ${raw} | Damage ${hpLost} | HP ${hit.before} -> ${victim.health}`);
                if(hpLost>0)this.monsterRenderers.showHit(victim,this.player.x,this.player.y);
                if(victim.isDead){this.playerCombatSystem.awardKill(this.player,victim,this.depth);this.monsters.splice(this.monsters.indexOf(victim),1);this.monsterRenderers.remove(victim);}
            }
            this.showArtifactFlash(area.blast,"LITE");
            this.refreshLightVisibility();
            this.hud.showItemNotice(`The phial wells with clear light. ${area.hits.reduce((sum,hit)=>sum+hit.before-hit.monster.health,0)} damage to monsters.`);
            console.log(`[UTUMNO][ITEM][ILLUMINATE] Raw ${raw} | Tiles lit ${area.tilesLit} | Room tiles ${area.roomTiles} | Awakened ${area.awakened}`);
        }
        if(result.projection&&target){
            // Source PROJECT_THRU | PROJECT_STOP: continue along the chosen ray
            // until the first living monster, wall or original MAX_RANGE.
            const dx=target.x-this.player.x,dy=target.y-this.player.y;
            const end={x:this.player.x+dx*9,y:this.player.y+dy*9};
            const geometry=traceOriginalProjection(this.level,this.player,end,result.projection,this.monsters.filter(m=>!m.isDead));
            const victim=this.monsters.find(m=>!m.isDead&&geometry.impact?.x===m.x&&geometry.impact.y===m.y);
            this.showArtifactFlash(geometry.path,result.projection.element);
            this.arenaTelemetry?.record({kind:"artifact-projection",artifactId:item.originalArtifactId,target,path:geometry.path,impact:geometry.impact,monster:victim?.type??null});
            if(!victim){this.hud.showItemNotice("Activation fired, but hit no monster.");console.log("[UTUMNO][ITEM][ACTIVATE] Projectile missed.");}
            if(victim){
                const before=victim.health;
                const adjusted=applyOriginalProjectionToMonster(victim,result.projection.element,result.projection.damage,0,Math.random,true);
                const hpLost=before-victim.health;
                this.hud.showItemNotice(`${item.equipmentLabel}: ${MONSTER_DEFINITIONS[victim.type].name} takes ${hpLost} damage${adjusted<result.projection.damage?" (resisted)":""}.`);
                this.arenaTelemetry?.record({kind:"artifact-hit",artifactId:item.originalArtifactId,monster:victim.type,hpLost,before,after:victim.health,element:result.projection.element,raw:result.projection.damage,adjusted});
                console.log(`[UTUMNO][BALANCE][ARTIFACT][HIT] ${item.equipmentLabel} | ${MonsterType[victim.type]} | ${result.projection.element} | Raw ${result.projection.damage} | Damage ${hpLost} | HP ${before} -> ${victim.health}`);
                if(hpLost>0)this.monsterRenderers.showHit(victim,this.player.x,this.player.y);
                if(victim.isDead){
                    this.playerCombatSystem.awardKill(this.player,victim,this.depth);
                    this.monsters.splice(this.monsters.indexOf(victim),1);this.monsterRenderers.remove(victim);
                }
            }
        }
        this.updateHud();this.updateMonsterVisibility();
    }

    private cancelIdentification(): void {
        const device=this.pendingIdentificationScroll;
        this.pendingIdentificationScroll = null;
        this.hud.setIdentifyingTarget(false);
        this.hud.updateInventory(this.player.inventory, this.player.equippedWeapon, this.player.equippedArmor, this.player.equippedArmorSlots);
        if(device?.type===ItemType.Device){
            const result=finishOriginalDeviceUse(this.player,device,this.itemIdentification,{observed:true,consume:false},i=>this.dropOverflow(i));
            this.finishDeviceCommand(device,result,"Identification cancelled.");
        }
    }

    /** Identify only after a real target was selected. Cancel and empty targets
     * never consume the scroll or the action budget. */
    private identifySelectedItem(target: Item): void {
        const scroll = this.pendingIdentificationScroll;
        if (!scroll || !this.player.inventory.includes(scroll) || !(this.player.inventory.includes(target) || this.player.isEquipped(target))) {
            this.cancelIdentification(); return;
        }
        if(scroll.effect===ConsumableEffect.Recharge){
            const kind=originalDeviceKind(target.originalKindId);
            if(target.type!==ItemType.Device||!kind||!this.player.inventory.includes(target)||!this.playerActionClock.isReady)return;
            this.playerActionClock.tryMove();
            this.itemIdentification.identify(scroll);
            const result=originalDeviceRecharge(kind,target.devicePval!,60);
            const quantity=target.quantity;
            if(result.outcome==="destroyed")this.player.removeItem(target,quantity);
            else {
                if(result.forgetCharges&&target.equipmentKnown)this.itemIdentification.identify(target);
                target.devicePval=Math.min(32767,result.pval);
                if(result.forgetCharges)target.equipmentKnown=false;
                this.player.combineDeviceStacks();
            }
            this.player.removeItem(scroll);
            this.cancelIdentification();this.hud.hideInventory();this.updateHud();
            this.hud.showItemNotice(result.outcome==="destroyed"?`Recharge backfire! ${quantity} device(s) destroyed.`:result.outcome==="backfire"?"Recharge backfire! The rod takes longer to charge.":"The device is recharged.");
            console.log(`[UTUMNO][ITEM][RECHARGE] ${result.outcome} | Quantity ${quantity}`);
            return;
        }
        if (this.itemIdentification.isKnown(target)) return;
        if(scroll.type===ItemType.Device){
            this.pendingIdentificationScroll=null;this.hud.setIdentifyingTarget(false);
            // Discovery precedes identification, which precedes charge splitting/merging.
            const result=finishOriginalDeviceUse(this.player,scroll,this.itemIdentification,{observed:true,consume:true},i=>this.dropOverflow(i),()=>{this.itemIdentification.identify(target);});
            this.finishDeviceCommand(scroll,result,`Identified: ${this.itemIdentification.displayName(target)}`);
            return;
        }
        if (target === scroll || !this.playerActionClock.isReady) return;
        this.playerActionClock.tryMove();
        this.itemIdentification.identify(scroll);
        this.itemIdentification.identify(target);
        this.player.removeItem(scroll);
        this.cancelIdentification();
        this.hud.hideInventory(); // Resume the original action clock and monsters
        this.updateHud();
        this.hud.showItemNotice(`Identified: ${this.itemIdentification.displayName(target)}`);
        console.log(`[UTUMNO][ITEM][IDENTIFY] ${target.name}`);
    }

    private finishDeviceCommand(item:Item,result:DeviceUseResult,message:string):void {
        if(result.spendsAction)this.hud.hideInventory();
        this.hud.showItemNotice(message);
        this.updateHud();
        console.log(`[UTUMNO][ITEM][DEVICE] ${this.itemIdentification.displayName(item)} | ${result.outcome} | HP ${this.player.health}/${this.player.maxHealth}`);
    }

    private finishDeviceProjection(item:Item,target:{x:number;y:number}):void {
        const kind=originalDeviceKind(item.originalKindId);
        if(!kind||!(isOriginalProjectileDevice(kind.id)||isOriginalMonsterTargetDevice(kind.id))||this.suspended||this.disposed||this.arenaBetweenRounds||this.isGameOver||this.activePlayerStep||!this.playerActionClock.isReady)return;
        this.syncEncumbrance();
        const check=checkOriginalDeviceUse(this.player,item);
        if(check.spendsAction){this.playerActionClock.tryMove();this.input.clear();this.combatTarget=null;}
        if(check.outcome!=="ready"){
            this.finishDeviceCommand(item,check,check.outcome==="empty"?"The device has no charges left.":check.outcome==="charging"?"The rod is still charging.":"You failed to use the device properly.");return;
        }
        if(isOriginalMonsterTargetDevice(kind.id)){this.resolveMonsterDevice(item,target);return;}
        const spec=originalDeviceProjection(kind);
        const geometry=traceDeviceProjection(this.level,this.player,target,spec,this.monsters.filter(m=>!m.isDead));
        this.showArtifactFlash([...geometry.path,...geometry.cells],spec.element);
        // fire_ball requests PROJECT_ITEM, before PROJECT_KILL. Bolts and beams do not.
        const visibleGrid=(x:number,y:number)=>!this.player.isBlind&&this.level.getTile(x,y)?.visibility===VisibilityState.Visible;
        const destroyed=spec.shape==="ball"?this.groundItemSystem.destroyProjectedItems(geometry.cells,spec.element,
            pile=>!this.player.isBlind&&(pile.detectedObjects||visibleGrid(pile.x,pile.y))):[];
        const chests=spec.shape==="ball"?this.treasureChestSystem.destroyProjectedChests(geometry.cells,spec.element):[];
        const visibleDestroyed=destroyed.filter(d=>d.visible).reduce((sum,d)=>sum+d.quantity,0)+chests.filter(c=>!this.player.isBlind&&(c.detected||visibleGrid(c.x,c.y))).length;
        if(destroyed.length||chests.length)this.arenaTelemetry?.record({kind:"device-floor-destruction",deviceId:kind.id,element:spec.element,stacks:destroyed,chests:chests.map(c=>({x:c.x,y:c.y}))});
        const hits:{monster:MonsterType;before:number;after:number;adjusted:number;distance:number}[]=[];
        for(const cell of geometry.cells){
            const victim=this.monsters.find(m=>!m.isDead&&m.x===cell.x&&m.y===cell.y);
            if(!victim)continue;
            const before=victim.health;
            const adjusted=applyOriginalProjectionToMonster(victim,spec.element,spec.damage,cell.distance,Math.random,true);
            hits.push({monster:victim.type,before,after:victim.health,adjusted,distance:cell.distance});
            this.arenaTelemetry?.record({kind:"device-hit",deviceId:kind.id,monster:victim.type,before,after:victim.health,hpLost:before-victim.health,element:spec.element,raw:spec.damage,adjusted,distance:cell.distance});
            if(before>victim.health)this.monsterRenderers.showHit(victim,this.player.x,this.player.y);
            if(victim.isDead){this.playerCombatSystem.awardKill(this.player,victim,this.depth);this.monsters.splice(this.monsters.indexOf(victim),1);this.monsterRenderers.remove(victim);}
        }
        // cmd6.cpp marks these attacks identified even when nothing is hit.
        const result=finishOriginalDeviceUse(this.player,item,this.itemIdentification,{observed:true,consume:true},i=>this.dropOverflow(i));
        this.arenaTelemetry?.record({kind:"device-projection",deviceId:kind.id,target,spec,path:geometry.path,impact:geometry.impact,hits,outcome:result.outcome});
        const notice=hits.length?`${this.itemIdentification.displayName(item)}: ${hits.reduce((sum,h)=>sum+h.before-h.after,0)} damage.`:"The magic hits no monster.";
        this.finishDeviceCommand(item,result,visibleDestroyed?`${notice} ${visibleDestroyed} floor item(s) destroyed.`:notice);
        this.updateMonsterVisibility();
    }

    /** Called only after successful skill check and shared action payment. */
    private resolveMonsterDevice(item:Item,target?:{x:number;y:number}):void {
        const kind=originalDeviceKind(item.originalKindId)!;
        const effect=originalMonsterDeviceEffect(kind),power=originalMonsterDevicePower(effect,this.player.level);
        const {path,victims}=originalMonsterDeviceTargets(this.level,this.player,this.monsters,target,effect==='teleport');
        if(target)this.showArtifactFlash(path,"MISSILE");
        let observed=false,visibleApplied=0;
        for(const victim of victims){
            const from={x:victim.x,y:victim.y};
            const seen=!this.player.isBlind&&originalMonsterRendered(victim,this.level.getTile(victim.x,victim.y)?.visibility,this.player);
            const before={hp:victim.health,sleep:victim.originalSleep,fast:victim.originalDeviceFast,slow:victim.originalDeviceSlow,confusion:victim.originalConfusion};
            const result=applyOriginalMonsterDevice(effect,victim,power,seen,()=>teleportOriginalDeviceMonster(victim,this.player,this.monsters,this.level,power,Math.random));
            observed=observed||result.observed;if(seen&&result.applied)visibleApplied++;
            if(from.x!==victim.x||from.y!==victim.y)this.monsterRenderers.snapMonster(victim);
            this.arenaTelemetry?.record({kind:"device-monster-effect",deviceId:kind.id,effect,power,monster:victim.type,from,to:{x:victim.x,y:victim.y},before,after:{hp:victim.health,sleep:victim.originalSleep,fast:victim.originalDeviceFast,slow:victim.originalDeviceSlow,confusion:victim.originalConfusion},...result});
        }
        const result=finishOriginalDeviceUse(this.player,item,this.itemIdentification,{observed,consume:true},i=>this.dropOverflow(i));
        this.finishDeviceCommand(item,result,visibleApplied?`${this.itemIdentification.displayName(item)}: ${visibleApplied} monster(s) affected.`:"You notice nothing new.");
        this.updateMonsterVisibility();
    }

    private useOriginalDevice(item:Item):void {
        if(this.suspended||this.disposed||this.arenaBetweenRounds||this.isGameOver||this.player.isDead||this.player.isParalyzed||this.pendingIdentificationScroll||!this.hud.isInventoryOpen)return;
        const kind=originalDeviceKind(item.originalKindId);
        if(!kind||!isOriginalDeviceUsable(kind.id)){this.hud.showItemNotice("This device effect is not enabled yet.");return;}
        this.syncEncumbrance();
        if(!this.playerActionClock.isReady||this.activePlayerStep){this.hud.showItemNotice("Wait until your next action.");return;}
        // Original direction cancellation precedes the skill roll and paid action.
        if(isOriginalProjectileDevice(kind.id)||isOriginalMonsterTargetDevice(kind.id)){
            this.input.clear();this.combatTarget=null;this.hud.hideInventory();
            this.pendingArtifactTarget=item;this.syncArtifactAimUI();return;
        }
        const check=checkOriginalDeviceUse(this.player,item);
        if(check.spendsAction){this.playerActionClock.tryMove();this.input.clear();this.combatTarget=null;}
        if(check.outcome!=="ready"){
            const message=check.outcome==="empty"?"The device has no charges left.":check.outcome==="charging"?"The rod is still charging.":check.outcome==="failed"?"You failed to use the device properly.":"Cannot use that device.";
            this.finishDeviceCommand(item,check,message);return;
        }
        if(isOriginalMonsterAreaDevice(kind.id)){this.resolveMonsterDevice(item);return;}
        if(kind.effect==="IDENTIFY"){
            this.pendingIdentificationScroll=item;
            this.hud.setIdentifyingTarget(true);
            this.hud.updateInventory(this.player.inventory,this.player.equippedWeapon,this.player.equippedArmor,this.player.equippedArmorSlots);
            return;
        }
        const effect=applyOriginalDeviceUtility(kind,this.player,{
            explore:action=>{
                const result=applyExplorationScroll(action,this.level,this.player,this.groundItemSystem.listItems(),this.treasureChestSystem.listChests(),this.originalPressure);
                this.dungeonRenderer.updateVisibility();this.updateMonsterVisibility();return result;
            },teleport:distance=>this.teleportWithinDungeon(distance),
            illuminate:(damage,radius)=>{
                const area=illuminateOriginalArea(this.level,this.player,this.monsters,damage,Math.random,radius);
                for(const hit of area.hits){
                    const victim=hit.monster;
                    if(hit.before>victim.health)this.monsterRenderers.showHit(victim,this.player.x,this.player.y);
                    if(victim.isDead){this.playerCombatSystem.awardKill(this.player,victim,this.depth);const index=this.monsters.indexOf(victim);if(index>=0)this.monsters.splice(index,1);this.monsterRenderers.remove(victim);}
                }
                this.showArtifactFlash(area.blast,"LITE");this.refreshLightVisibility();
                console.log(`[UTUMNO][ITEM][DEVICE][ILLUMINATE] Raw ${damage} | Radius ${radius} | Tiles lit ${area.tilesLit} | Awakened ${area.awakened}`);
            }
        });
        const result=finishOriginalDeviceUse(this.player,item,this.itemIdentification,{observed:effect.observed,consume:true},i=>this.dropOverflow(i));
        this.finishDeviceCommand(item,result,`${effect.message}${effect.observed?` ${this.itemIdentification.displayName(item)}`:""}`);
    }

    private useOriginalConsumable(item: Item): void {
        if (item.effect === ConsumableEffect.RefuelLight) { this.refuelFromInventory(item); return; }
        if (originalConsumableKind(item.originalKindId)?.category === "scroll") {
            if (this.player.isBlind) { this.hud.showItemNotice("You cannot read a scroll while blind."); return; }
            if (this.depth > 0 && !this.isArena && playerLightRadius(this.player) === 0 && !this.level.getTile(this.player.x,this.player.y)?.permanentlyLit) {
                this.hud.showItemNotice("You need light to read a scroll."); return;
            }
        }
        const wasBlind = this.player.isBlind;
        const result = this.consumableSystem.useOriginal(item, this.player);
        if(result.worldAction==="recharge"){
            if(!this.player.inventory.some(i=>i.type===ItemType.Device)){this.hud.showItemNotice("No device to recharge.");return;}
            this.pendingIdentificationScroll=item;
            this.hud.setIdentifyingTarget(true,true);
            this.hud.updateInventory(this.player.inventory,this.player.equippedWeapon,this.player.equippedArmor,this.player.equippedArmorSlots);
            return;
        }
        if (result.worldAction === "identify") {
            if (!this.itemIdentification.hasUnknown([...this.player.inventory, ...(this.player.equippedWeapon?[this.player.equippedWeapon]:[]), ...Object.values(this.player.equippedArmorSlots).filter((i): i is Item => !!i)], item)) {
                this.hud.showItemNotice("Nothing unidentified to select.");
                return;
            }
            this.pendingIdentificationScroll = item;
            this.hud.setIdentifyingTarget(true);
            this.hud.updateInventory(this.player.inventory, this.player.equippedWeapon, this.player.equippedArmor, this.player.equippedArmorSlots);
            return;
        }
        if (!result.consumed) return;
        this.playerActionClock.tryMove();
        let observed = result.observed;
        let message = result.message;
        if (result.worldAction === "phase" || result.worldAction === "teleport") {
            observed = this.teleportWithinDungeon(result.worldAction === "phase" ? 10 : 100);
        } else if (result.worldAction === "light") {
            observed = this.lightNearbyTiles();
        } else if (isExplorationScrollAction(result.worldAction)) {
            const exploration = applyExplorationScroll(result.worldAction, this.level, this.player,
                this.groundItemSystem.listItems(), this.treasureChestSystem.listChests(), this.originalPressure);
            observed = exploration.observed;
            message = exploration.message;
            this.dungeonRenderer.updateVisibility();
            this.updateMonsterVisibility();
        } else if (result.worldAction === "summonMonster") {
            const added = this.originalPressure?.summonNearby() ?? [];
            observed = added.length > 0;
            message = observed ? "Monsters appear nearby!" : "Nothing happens.";
            if (added.length) {
                this.monsterRenderers.add(added, this.level, this.player);
                this.updateMonsterVisibility();
            }
        } else if (result.worldAction === "aggravateMonster") {
            for (const monster of this.monsters) {
                if (monster.isDead) continue;
                if (originalMonsterDistance(monster.x, monster.y, this.player.x, this.player.y) < 20) monster.originalSleep = 0;
                if (this.visibilitySystem.hasLineOfSight(this.player.x, this.player.y, monster.x, monster.y)) monster.applyOriginalHaste(10);
            }
        } else if (result.worldAction === "createTraps") {
            this.originalPressure?.createAdjacentTraps();
            message = "You feel no different.";
        } else if (result.worldAction === "destroyTraps") {
            observed = this.originalPressure?.destroyAdjacentTraps() ?? false;
            message = observed ? "There is a bright flash of light!" : "Nothing happens.";
            this.updateMonsterVisibility();
        } else if (result.worldAction === "darkness") {
            darkenOriginalTerrain(this.level,this.player);
            this.refreshLightVisibility();
            if (!this.player.effectiveStatusDefenses.blindnessResistance) {
                this.player.blindnessRemainingMs += (4 + Math.floor(Math.random() * 5)) * 10 * ORIGINAL_ENERGY_STEP_MS;
                observed = true;
            }
        }
        if (wasBlind !== this.player.isBlind) this.refreshLightVisibility();
        if (observed) this.itemIdentification.identify(item);
        else this.itemIdentification.markTried(item);
        this.player.removeItem(item);
        this.hud.hideInventory(); // One use = one world action, no paused-menu action spam
        this.hud.showItemNotice(`${message} ${observed ? this.itemIdentification.displayName(item) : "(tried)"}`);
        console.log(`[UTUMNO][ITEM][USE] ${item.name} | Observed ${observed} | HP ${this.player.health}/${this.player.maxHealth}`);
        if (this.player.isDead) this.gameOver();
    }

    private teleportWithinDungeon(radius: number): boolean {
        if (this.depth === 0) return false;
        const originX = this.player.x, originY = this.player.y;
        const candidates: {x:number;y:number;d:number}[] = [];
        for (let y = Math.max(1, originY - radius); y < Math.min(this.level.height - 1, originY + radius + 1); y++) {
            for (let x = Math.max(1, originX - radius); x < Math.min(this.level.width - 1, originX + radius + 1); x++) {
                const d = Math.max(Math.abs(x - originX), Math.abs(y - originY));
                if (d < 1 || d > radius || !canWalkAt(this.level,x,y) ||
                    this.monsters.some(monster => !monster.isDead && monster.x === x && monster.y === y)) continue;
                candidates.push({x,y,d});
            }
        }
        const preferred = candidates.filter(candidate => candidate.d >= Math.ceil(radius / 2));
        const pool = preferred.length ? preferred : candidates;
        if (!pool.length) return false;
        const target = pool[Math.floor(Math.random() * pool.length)];
        this.player.x = target.x; this.player.y = target.y;
        this.activePlayerStep = null;
        this.input.mouseDestination = null;
        this.playerRenderer.updatePosition();
        this.completePlayerMovement();
        return true;
    }

    private lightNearbyTiles(): boolean {
        if (this.depth === 0) return false;
        let changed = false;
        let relit = false;
        // Adapter: reveal explored terrain up to eight squares in line of sight.
        // Also remove the local magical-darkness adapter in the illuminated area.
        for (let y = this.player.y - 8; y <= this.player.y + 8; y++) {
            for (let x = this.player.x - 8; x <= this.player.x + 8; x++) {
                if ((x-this.player.x)**2 + (y-this.player.y)**2 > 64) continue;
                const tile = this.level.getTile(x,y);
                if (tile && this.visibilitySystem.hasLineOfSight(this.player.x,this.player.y,x,y)) {
                    if (tile.magicallyDarkened || !tile.permanentlyLit || tile.naturalRoomLight) { tile.magicallyDarkened = false; tile.permanentlyLit = true; tile.naturalRoomLight = false; changed = true; relit = true; }
                    if (tile.visibility === VisibilityState.Unexplored) {
                        tile.visibility = VisibilityState.Explored;
                        changed = true;
                    }
                }
            }
        }
        if (relit) {
            this.visibilitySystem.update(this.player);
            if (this.debugSystem.isMapRevealed && !this.player.isBlind) this.debugSystem.revealMap(this.level);
            this.updateMonsterVisibility();
        }
        this.dungeonRenderer.updateVisibility();
        return changed;
    }

    /** Recall uses normal level generation and preserves the character. Unlike
     * the prototype Town Portal, it creates no return portal. */
    private advanceWordOfRecall(deltaMs: number): boolean {
        if (!this.player.advanceRecall(deltaMs)) return false;
        if (this.isArena) { this.hud.showItemNotice("Recall cannot leave the test arena."); return false; }
        const goingUp = this.depth > 0;
        this.returnPortalDepth = null;
        this.depth = goingUp ? 0 : Math.max(1, this.deepestDepthReached);
        this.input.clear();
        this.loadLevel(this.depth);
        this.hud.showItemNotice(goingUp ? "You feel yourself yanked upwards!" : "You feel yourself yanked downwards!");
        return true;
    }

    private teleportToTown(): boolean {
        if (this.isArena) return false;
        if (this.depth === 0) {
            return false;
        }
        this.returnPortalDepth = this.depth;
        this.depth = 0;
        this.hud.hideInventory();
        this.loadLevel(0);
        return true;
    }

    private doorOccupied(x: number, y: number): boolean {
        return this.monsters.some(m => !m.isDead && m.x === x && m.y === y) ||
            !!this.monsterRenderers?.getMonsterLeaving?.(x, y) ||
            !!this.treasureChestSystem.getChestAt(x, y) ||
            this.groundItemSystem.listPositions().some(p => p.x === x && p.y === y);
    }

    private closeNearbyDoor(): void {
        if (this.depth <= 0 || this.level.terrainStyle !== "standard" || this.activePlayerStep ||
            !this.playerActionClock.isReady || this.player.isParalyzed || this.player.isConfused) return;
        const nearby = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const tile = this.level.getTile(this.player.x + dx, this.player.y + dy);
            if (tile?.type === TileType.DoorOpen && tile.visibility === VisibilityState.Visible) nearby.push(tile);
        }
        if (nearby.length !== 1) {
            this.hud.showItemNotice(nearby.length ? "Move beside just one open door to close it." : "No nearby open door.");
            return;
        }
        if (!changeAdjacentDoor(this.level, this.player, nearby[0], false, (x,y) => this.doorOccupied(x,y))) {
            this.hud.showItemNotice("The doorway is obstructed.");
            return;
        }
        this.playerActionClock.tryMove();
        this.input.clear();
        this.combatTarget = null;
        this.refreshLightVisibility();
        this.hud.showItemNotice("You close the door.");
    }

    private movePlayer(deltaX: number, deltaY: number): void {
        if (this.player.isParalyzed) return;
        if (!this.playerActionClock.isReady) return;
        // Confusion changes the intended direction of a paid tile action.
        if (this.player.isConfused) {
            [deltaX, deltaY] = this.player.confusedMovement(deltaX, deltaY);
        }
        this.setPlayerTravelFacing(deltaX, deltaY);
        const targetX = this.player.x + deltaX;
        const targetY = this.player.y + deltaY;
        if (this.level?.getTile?.(targetX, targetY)?.type === TileType.DoorClosed) {
            if (this.activePlayerStep || !changeAdjacentDoor(this.level, this.player, {x:targetX,y:targetY},
                true, (x,y) => this.doorOccupied(x,y))) return;
            this.playerActionClock.tryMove();
            this.refreshLightVisibility();
            this.hud.showItemNotice("You open the door.");
            return;
        }
        const monster = this.monsters.find(
            monster => !monster.isDead && monster.x === targetX && monster.y === targetY
        ) ?? this.monsterRenderers?.getMonsterLeaving?.(targetX,targetY);
        if (monster) {
            const healthBefore = monster.health;
            const killed = this.playerCombatSystem.attack(this.player, monster, this.depth, () => {
                this.playerActionClock.tryAttack(
                    this.player.equippedWeapon, this.player.strengthIndex, this.player.dexterityIndex
                );
                if (this.player.isAfraid) {
                    this.hud.showItemNotice("FEARED — Cannot attack! Retreat or remove fear.");
                } else {
                    this.playerRenderer.playAttack();
                }
            });
            if (monster.health !== healthBefore || killed) {
                if (monster.health < healthBefore) this.monsterRenderers.showHit(monster, this.player.x, this.player.y);
            }
            if (killed) {
                // Keep the same array reference: OriginalDungeonPressure owns the live list.
                this.monsters.splice(this.monsters.indexOf(monster), 1);
                this.monsterRenderers.remove(monster);
                if (this.combatTarget === monster) this.combatTarget = null;
            }
            return;
        }
        if (this.playerPathTouchesMonster(
            {x:this.player.x,y:this.player.y},{x:targetX,y:targetY})) return;
        // Two diagonals can cross at their midpoint without sharing an
        // endpoint. Wait for the monster's current animation to finish rather
        // than awarding a movement action that visually passes through it.
        if (this.monsterRenderers?.crossesMovingMonster?.(
            {x:this.player.x,y:this.player.y},{x:targetX,y:targetY})) return;
        const chest = this.treasureChestSystem.getChestAt(targetX, targetY);
        if (chest) {
            this.playerActionClock.tryMove();
            const loot = this.treasureChestSystem.open(chest, this.player, this.depth);
            this.hud.showLootNotification(loot.gold, loot.items);
            if (loot.overflow.length) {
                this.groundItemSystem.dropLoot(chest.x,chest.y,{gold:0,items:loot.overflow});
                this.hud.showItemNotice("Backpack full. Chest items remain on the floor.");
            }
            this.hud.updateInventory(this.player.inventory, this.player.equippedWeapon, this.player.equippedArmor, this.player.equippedArmorSlots);
            this.updateHud();
            return;
        }
        const originX = this.player.x;
        const originY = this.player.y;
        const moved = this.movementSystem.move(
            this.player,
            deltaX,
            deltaY
        );
        if (!moved) {
            return;
        }
        this.playerActionClock.tryMove();
        this.activePlayerStep = {
            originX, originY, targetX: this.player.x, targetY: this.player.y
        };
        this.arenaTelemetry?.record({kind:"player-move",from:{x:originX,y:originY},to:{x:this.player.x,y:this.player.y},actionMs:this.playerActionClock.waitMs});
        this.playerRenderer.tweenToEntity(this.playerActionClock.waitMs);
        // Finish tile effects after movement ends, so redirected steps cannot collect abandoned loot.
    }

    private completePlayerMovement(): void {
        if (this.originalPressure) {
            const effect = this.originalPressure.triggerAt(this.player.x, this.player.y);
            if (effect) {
                if (effect.addedMonsters.length) this.monsterRenderers.add(effect.addedMonsters, this.level, this.player);
                this.trapAlertText = `TRAP: ${effect.kind.replace(/_/g, " ")}`;
                this.trapAlertRemainingMs = 2600;
                this.refreshTrapMarkers();
                if (effect.damage) this.playerHealthBarTimeMs = this.playerHealthBarDurationMs;
                if (this.player.isDead) { this.gameOver(); return; }
                if (effect.descend && !this.isArena) {
                    this.depth++;
                    this.loadLevel(this.depth, "up");
                    return;
                }
                if (effect.moved) {
                    this.input.mouseDestination = null;
                    this.playerRenderer.updatePosition();
                }
            }
        }
        const loot = this.groundItemSystem.pickup(this.player, this.depth);
        if (loot && (loot.gold || loot.items.length)) {
            this.hud.showLootNotification(loot.gold, loot.items);
            this.hud.updateInventory(this.player.inventory, this.player.equippedWeapon, this.player.equippedArmor, this.player.equippedArmorSlots);
            this.updateHud();
        }
        if (loot?.blocked) {
            this.hud.showItemNotice("Backpack full. Items remain on the floor.");
            console.log(`[UTUMNO][BALANCE][INVENTORY][PICKUP_BLOCKED] Depth ${this.depth} | Tile (${this.player.x},${this.player.y}) | Slots ${this.player.inventory.length}/23`);
        }
        if (this.depth > 0 || this.player.isBlind) {
            this.visibilitySystem.update(this.player);
            if (this.debugSystem.isMapRevealed && !this.player.isBlind) this.debugSystem.revealMap(this.level);
        }
        this.playerRenderer.zIndex = this.player.y;
        this.dungeonRenderer.updateVisibility();
        this.updateMonsterVisibility();
        this.refreshTrapMarkers();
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
            if (!this.playerActionClock.tryStairs()) return false;
            this.returnPortalDepth = null;
            this.depth++;
            this.loadLevel(this.depth, "up");
            return true;
        }

        if (transition === "up") {
            if (!this.playerActionClock.tryStairs()) return false;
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

    private updateMonsters(): void {
        const previousPositions = new Map(this.monsters.map(monster => [monster, { x: monster.x, y: monster.y }] as const));
        const healthBefore = this.player.health;
        const wasBlind = this.player.isBlind;
        this.monsterSystem.setPlayerInFlight(this.activePlayerStep ? {
            from:{x:this.activePlayerStep.originX,y:this.activePlayerStep.originY},
            to:{x:this.activePlayerStep.targetX,y:this.activePlayerStep.targetY}
        } : null);
        this.monsterSystem.update(this.monsters, this.player);
        if (this.arenaTelemetry) for (const m of this.monsters) { const old=previousPositions.get(m); if (old && (old.x!==m.x||old.y!==m.y)) this.arenaTelemetry.record({kind:"monster-move",monster:m.type,from:old,to:{x:m.x,y:m.y}}); }
        const offspring = this.monsters.filter(monster => !previousPositions.has(monster) && !monster.isDead);
        if (offspring.length) this.arenaTelemetry?.record({kind:"reproduction",offspring:offspring.map(m=>({type:m.type,x:m.x,y:m.y,hp:m.health}))});
        if (offspring.length) this.monsterRenderers.add(offspring, this.level, this.player);
        // Collateral projection deaths drop loot but grant no player XP.
        // Preserve the shared live-array reference used by dungeon pressure.
        for (let i = this.monsters.length - 1; i >= 0; i--) {
            const monster = this.monsters[i];
            if (!monster.isDead) continue;
            this.groundItemSystem.drop(monster, this.depth);
            this.monsterRenderers.remove(monster);
            if (this.combatTarget === monster) this.combatTarget = null;
            this.monsters.splice(i, 1);
        }
        if (this.player.isBlind !== wasBlind) this.refreshLightVisibility();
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

    /** Previously triggered traps remain visible in revealed/explored tiles.
     * They remain hidden until triggered or magically detected. */
    private refreshTrapMarkers(): void {
        if (!this.originalPressure) return;
        for (const [key, trap] of this.originalPressure.traps) {
            let marker = this.trapMarkers.get(key);
            if (!marker && trap.known && !trap.removed) {
                marker = new Graphics();
                marker.circle(0, 0, 5).fill(0xab2727);
                marker.circle(0, 0, 2).fill(0xffd580);
                marker.position.set(trap.x * TILE_SIZE + TILE_SIZE / 2, trap.y * TILE_SIZE + TILE_SIZE / 2);
                marker.zIndex = -0.5;
                this.world.addChild(marker);
                this.trapMarkers.set(key, marker);
            }
            if (marker) marker.visible = !trap.removed && trap.known &&
                this.level.getTile(trap.x, trap.y)?.visibility !== VisibilityState.Unexplored;
        }
    }

    private refreshLightVisibility(): void {
        this.visibilitySystem.update(this.player);
        if (this.debugSystem?.isMapRevealed && !this.player.isBlind) this.debugSystem.revealMap(this.level);
        this.dungeonRenderer.updateVisibility();
        this.updateMonsterVisibility();
    }

    private refuelFromInventory(item: Item): void {
        if (!this.playerActionClock.isReady) return;
        const result = refuelLight(this.player, item);
        this.hud.showItemNotice(result.message);
        if (!result.ok) return;
        this.playerActionClock.tryMove();
        this.hud.hideInventory();
        this.refreshLightVisibility();
        this.updateHud();
    }

    private updateMonsterVisibility(): void {
        this.monsterRenderers.updateVisibility(this.monsters, this.level, this.player);
        this.treasureChestSystem.updateVisibility(this.level,this.player.isBlind);
        this.groundItemSystem.updateVisibility(this.level,this.player.isBlind);
        this.refreshTrapMarkers();
    }

    private gameOver(): void {
        if (this.isGameOver) {
            return;
        }
        // Defensive fallback for a protected Arena character already at zero HP.
        // Ordinary combat damage is intercepted before HP loss in Player.
        if (this.resolveArenaGodMode()) return;
        if(this.isArena){
            this.arenaFinalPlayer=this.exportArenaPlayer();
            this.arenaTelemetry?.record({kind:"arena-death",godMode:this.arenaGodMode,hp:this.player.health});
            console.log(`[UTUMNO][ARENA][DEATH] God mode ${this.arenaGodMode?"ON":"OFF"} | HP ${this.player.health}`);
        }
        this.isGameOver = true;
        this.cancelRangedAim();
        this.rangedCombat.clear();
        this.rangedOverlay.clear();
        this.cancelArtifactAim();
        this.combatTarget = null;
        this.input.clear();
        this.hud.showGameOver(
            this.app.screen.width,
            this.app.screen.height
        );
    }

    private restart(): void {
        this.isGameOver = false;
        this.depth = this.arenaDepth ?? this.startingDepth ?? 0;
        this.deepestDepthReached = Math.max(1, this.depth);
        this.shopSystem.resetForNewCharacter();
        this.itemIdentification = new ItemIdentification(Math.random);
        this.pendingIdentificationScroll = null;
        this.cancelArtifactAim();
        this.equipmentSenseElapsedMs = 0;
        this.lightElapsedMs = 0;
        this.hud.setItemIdentification(this.itemIdentification);
        this.hud.setIdentifyingTarget(false);
        this.shopSystem.setItemIdentification(this.itemIdentification);
        this.player = createStartingPlayer(0, 0);
        this.hud.setEquipmentComparisonPlayer(this.player);
        this.returnPortalDepth = null;
        this.originalMonsterUpdateTimer = 0;
        this.playerActionClock.reset();
        this.lastEncumbranceLog = "";
        if (this.isArena) this.playerCombatSystem.resetCooldown();
        this.monsterSpawner.uniqueRegistry.reset();
        this.groundItemSystem.artifacts.reset();
        this.hud.hideInventory();
        this.hud.hideLootNotification();
        this.hud.hideGameOver();
        this.loadLevel(this.depth);
    }

    private syncEncumbrance() {
        const state = this.player.encumbrance;
        this.playerActionClock.setSpeed(state.speed);
        const message = `Weight ${(state.weight/10).toFixed(1)} lb | Reference ${(state.reference/10).toFixed(1)} lb | STR index ${this.player.strengthIndex} | Penalty ${state.penalty} | Speed ${state.speed} | Move ${Math.round(this.playerActionClock.moveActionMs)}ms`;
        if (message !== this.lastEncumbranceLog) {
            this.lastEncumbranceLog = message;
            console.log(`[UTUMNO][BALANCE][PLAYER][ENCUMBRANCE] ${message}`);
        }
        return state;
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
        const attackLabel = baseMeleeDamageLabel(this.player);
        const unknownGear=this.player.wornEquipment().some(i=>!i.equipmentKnown);
        this.hud.setCombatStats(unknownGear?"?":attackLabel, unknownGear?"?":this.player.defensePower);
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
        if (revealed && this.player.isBlind) this.visibilitySystem.update(this.player);
        this.dungeonRenderer.updateVisibility();
        this.updateMonsterVisibility();
    }

    private debugChangeDepth(change: number): void {
        if (this.isArena) return;
        const newDepth = this.depth + change;
        if (newDepth < 1) {
            return;
        }
        this.depth = newDepth;
        this.loadLevel(this.depth, change > 0 ? "up" : "down");
    }

    private debugLoadSeededLevel(depth: number, seed?: number): void {
        if (this.isArena) return;
        if (!Number.isSafeInteger(depth) || depth < 1) throw new Error(`Invalid dungeon depth: ${depth}`);
        if (seed !== undefined && !isValidLevelSeed(seed)) throw new Error(`Invalid level seed: ${seed}`);
        this.returnPortalDepth = null;
        this.depth = depth;
        this.loadLevel(depth, "up", seed);
    }
}
