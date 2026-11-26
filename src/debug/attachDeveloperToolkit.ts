import type { Application, Ticker } from "pixi.js";
import type { Game } from "../core/Game";
import { RoomType } from "../dungeon/Room";
import { TILE_SIZE } from "../core/GameConfig";
import { DeveloperToolkit } from "./DeveloperToolkit";
import { ArenaSession } from "./ArenaSession";
import { updateArenaBanner } from "./ArenaBanner";
import { GameAdapter } from "./GameAdapter";
import { getOriginalMonsterCoverage } from "../data/OriginalMonsterCapabilities";

/** Development-only overlay. The game never imports or owns this module. */
export function attachDeveloperToolkit(game: Game, app: Application): () => void {
    const arena = new ArenaSession(game, app);
    let adapter = new GameAdapter(game);
    const banner = document.createElement("div");
    banner.textContent = "COMBAT ARENA  ·  TEST CHARACTER  ·  F9 for controls";
    banner.style.cssText = "position:fixed;top:0;left:50%;transform:translateX(-50%);max-width:calc(100vw - 24px);box-sizing:border-box;text-align:center;white-space:pre;overflow:hidden;z-index:8999;pointer-events:none;padding:7px 14px;background:#17241ded;color:#e3d39b;border:1px solid #ad9563;border-radius:4px;font:600 12px/16px monospace;display:none";
    document.body.append(banner);
    const liveStats=document.createElement("pre");liveStats.style.cssText="position:fixed;top:0;right:12px;margin:0;z-index:8999;pointer-events:none;padding:10px;background:#0c131ce8;color:#e4eadf;border:1px solid #8a754f;border-radius:5px;font:12px monospace;display:none";document.body.append(liveStats);
    let statsEnabled=false;
    const updateArenaStats=()=>{
        if(!arena.active){liveStats.style.display="none";return;}
        const rect=app.canvas.getBoundingClientRect();
        const top=rect.top+arena.currentGame.playerHudHeight*rect.height/Math.max(1,app.screen.height)+8;
        banner.style.top=`${top}px`;banner.style.left=`${rect.left+rect.width/2}px`;
        updateArenaBanner(banner, rect.width, arena.godModeEnabled, arena.seriesReport());
        liveStats.style.top=`${top+banner.offsetHeight+8}px`;
        const stats=statsEnabled?arena.currentGame.arenaTelemetry?.summary():null;
        liveStats.style.display=stats?"block":"none";
        if(stats)liveStats.textContent=`ARENA STATS\nTime: ${(stats.elapsedMs/1000).toFixed(1)}s\nDealt: ${stats.damageDealt} (${stats.dealtPerSecond.toFixed(1)} DPS)\nReceived: ${stats.damageReceived} (${stats.receivedPerSecond.toFixed(1)} DPS)\nPrevented: ${stats.damagePrevented}\nCalculated incoming: ${stats.calculatedDamageReceived}\nPlayer hits/misses: ${stats.playerHits}/${stats.playerMisses}\nMonster hits/misses: ${stats.monsterHits}/${stats.monsterMisses}\nSpells: ${Object.values(stats.spells).reduce((a,b)=>a+b,0)}\nMonster actions: ${stats.counts["monster-energy-action"]??0}`;
    };
    const refreshAdapter=()=>{adapter=new GameAdapter(arena.currentGame);banner.style.display=arena.active?"block":"none";updateArenaStats();};
    const coverage = getOriginalMonsterCoverage();
    const overlay = document.createElement("div");
    overlay.id = "utumno-debug-room-labels";
    overlay.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9000;overflow:hidden;display:none";
    document.body.append(overlay);
    let labelsEnabled = false;
    let lastLevel = adapter.getLevel();
    const roomLabels: HTMLDivElement[] = [];
    const names: Record<RoomType, string> = {
        [RoomType.Ordinary]: "Ordinary Chamber",
        [RoomType.MonsterDen]: "Monster Den",
        [RoomType.Guardroom]: "Guardroom",
        [RoomType.TreasureChamber]: "Treasure Chamber"
    };
    const rebuildLabels = (): void => {
        overlay.replaceChildren();
        roomLabels.length = 0;
        for (const room of lastLevel.rooms) {
            const label = document.createElement("div");
            label.textContent = names[room.type] ?? room.type;
            label.style.cssText = "position:absolute;white-space:nowrap;transform:translate(-50%,-50%);background:#0b1429e8;color:#ffdf90;border:1px solid #b99552;border-radius:4px;padding:3px 6px;font:600 11px monospace;text-shadow:0 1px 2px #000";
            overlay.append(label);
            roomLabels.push(label);
        }
    };
    const updateLabels = (): void => {
        if (!labelsEnabled) return;
        const level = adapter.getLevel();
        if (level !== lastLevel) { lastLevel = level; rebuildLabels(); }
        const rect = app.canvas.getBoundingClientRect();
        const sx = rect.width / app.screen.width;
        const sy = rect.height / app.screen.height;
        level.rooms.forEach((room, i) => {
            const point = (arena.currentGame as unknown as { world: import("pixi.js").Container }).world.toGlobal({
                x: (room.centerX + 0.5) * TILE_SIZE,
                y: (room.centerY + 0.5) * TILE_SIZE
            });
            const x = rect.left + point.x * sx;
            const y = rect.top + point.y * sy;
            roomLabels[i].style.left = `${x}px`;
            roomLabels[i].style.top = `${y}px`;
            roomLabels[i].style.display = x < rect.left || x > rect.right || y < rect.top || y > rect.bottom ? "none" : "block";
        });
    };
    const toolkit = new DeveloperToolkit(
        () => adapter.getGold(),
        amount => adapter.addGold(amount),
        amount => adapter.setGold(amount),
        () => labelsEnabled,
        enabled => {
            labelsEnabled = enabled;
            overlay.style.display = enabled ? "block" : "none";
            if (enabled) { lastLevel = adapter.getLevel(); rebuildLabels(); updateLabels(); }
        },
        () => adapter.getDepth(),
        change => adapter.changeDepth(change),
        () => adapter.getPlayerLevel(),
        level => adapter.setPlayerLevel(level),
        () => adapter.restoreHealth(),
        () => adapter.restockShops(),
        () => adapter.getTestableItems(),
        kindId => adapter.getItemTestingState(kindId),
        kindId => adapter.giveTestItem(kindId),
        () => adapter.resetItemKnowledge(),
        () => adapter.getLevelSeed(),
        (depth, seed) => adapter.loadSeededLevel(depth, seed),
        () => adapter.getPlayerPosition(),
        {
            apply: (effect, seconds) => adapter.applyTestStatus(effect, seconds),
            clear: () => adapter.clearTestStatuses(),
            describe: () => adapter.getStatusTestingState()
        },
        () => arena.active ? "ARENA — isolated test character" : `${coverage.activeCount}/${coverage.dungeonCount} races active; native depth ${coverage.maxActiveNativeDepth}${adapter.getDepth() > coverage.maxActiveNativeDepth ? " (beyond reviewed depth)" : ""}`,
        {
            active: () => arena.active,
            enter: (depth,seed) => { arena.enter(depth,seed); refreshAdapter(); },
            exit: () => { arena.exit(); refreshAdapter(); },
            reset: () => {arena.reset();refreshAdapter();}, clear: () => arena.clear(),
            spawn: (type, quantity, distance, sleeping, companions, startingHP) => arena.spawn(type, quantity, distance, sleeping, companions,startingHP),
            profile:()=>arena.currentGame.exportArenaPlayer(),
            configure:(level,hp,stats,defenses)=>arena.currentGame.configureArenaPlayer(level,hp,stats,defenses),
            give:(id,qty,equip,gear)=>arena.currentGame.giveArenaItem(id,qty,equip,gear),
            editEquipment:(slot,gear)=>arena.currentGame.editArenaEquipment(slot,gear),
            load:(s,start)=>{const n=arena.loadScenario(s,start);refreshAdapter();return n;},
            loadPlayer:(p,depth,seed)=>{arena.loadPlayer(p,depth,seed);refreshAdapter();},
            telemetry:()=>arena.exportCombatLog(),
            resetStats:()=>{arena.currentGame.resetArenaCombatTelemetry();updateArenaStats();},
            showStats:show=>{statsEnabled=show;updateArenaStats();},
            copyNormal:(depth,seed)=>{arena.copyNormal(depth,seed);refreshAdapter();},
            godMode:()=>arena.godModeEnabled,
            setGodMode:enabled=>{arena.setGodMode(enabled);updateArenaStats();},
            seriesReport:()=>arena.seriesReport(),
            startSeries:(mode,depth,seed,encounters,timeout,cooldown)=>{arena.startSeries(mode,depth,seed,encounters,timeout,cooldown);refreshAdapter();},
            stopSeries:()=>{arena.stopSeries();updateArenaStats();},
            restartSeries:()=>{arena.restartSeries();refreshAdapter();}
        }
    );
    const advanceSeries=(ticker:Ticker)=>{if(arena.updateSeries(ticker.deltaMS)){refreshAdapter();}};
    app.ticker.add(advanceSeries);
    app.ticker.add(updateLabels);
    app.ticker.add(updateArenaStats);
    let wasRunning = false;
    const onKeyDown = (event: KeyboardEvent): void => {
        if (event.key === "F9" || (toolkit.isOpen && event.key === "Escape")) {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (!toolkit.isOpen) {
                adapter.clearInput();
                wasRunning = app.ticker.started;
                app.ticker.stop();
            }
            toolkit.toggle();
            if (!toolkit.isOpen && wasRunning) app.ticker.start();
            return;
        }
        if (toolkit.isOpen) {
            // Block gameplay input without blocking typing in the debug panel.
            const target = event.target;
            const isEditable =
                target instanceof HTMLInputElement ||
                target instanceof HTMLTextAreaElement ||
                target instanceof HTMLSelectElement ||
                (target instanceof HTMLElement && target.isContentEditable);

            const isButton = target instanceof HTMLButtonElement;
            if (isButton && target.getAttribute("role") === "tab" && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
                const tabs = Array.from(target.parentElement?.querySelectorAll<HTMLButtonElement>('button[role="tab"]') ?? []);
                const index = tabs.indexOf(target);
                if (index >= 0) {
                    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
                    tabs[next].click(); tabs[next].focus();
                }
                event.preventDefault();
            } else if (!isEditable && event.key !== "Tab" && !(isButton && (event.key === "Enter" || event.key === " "))) {
                event.preventDefault();
            }

            event.stopImmediatePropagation();
        }
    };
    const onKeyUp = (event: KeyboardEvent): void => {
        if (!toolkit.isOpen) return;
        if (!(event.target instanceof HTMLButtonElement && event.key === " ")) event.preventDefault();
        event.stopImmediatePropagation();
    };
    const onBlur = (): void => { adapter.clearInput(); };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur, true);
    return () => {
        window.removeEventListener("keydown", onKeyDown, true);
        window.removeEventListener("keyup", onKeyUp, true);
        window.removeEventListener("blur", onBlur, true);
        if (toolkit.isOpen && wasRunning) app.ticker.start();
        app.ticker.remove(advanceSeries);
        app.ticker.remove(updateLabels);
        app.ticker.remove(updateArenaStats);liveStats.remove();
        arena.exit();
        banner.remove();
        overlay.remove();
        toolkit.destroy();
    };
}

