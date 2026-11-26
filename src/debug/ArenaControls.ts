import { MONSTER_DEFINITIONS, type MonsterType } from "../data/MonsterConfig";

import type { EquipmentSlot } from "../items/EquipmentSlot";
import type { ArenaProfile, ArenaGearOptions } from "../systems/ArenaProfile";
import { buildArenaItemBrowser } from "./ArenaItemBrowser";
import type { ArenaScenario, ArenaEncounter, ArenaSeriesMode, ArenaSession } from "./ArenaSession";

export interface ArenaControls {
    active(): boolean;
    enter(depth: number, seed:number): void;
    exit(): void;
    reset(): void;
    clear(): void;
    spawn(type: MonsterType, quantity: number, distance: number, sleeping: boolean, companions: boolean, startingHP?:number): number;
    profile():ArenaProfile;
    configure(level:number,hp:number|null,stats:Partial<ArenaProfile["stats"]>,defenses:Partial<ArenaProfile["defenses"]>):void;
    give(id:string,qty:number,equip:boolean,gear?:ArenaGearOptions):void;
    editEquipment(slot:EquipmentSlot,gear:ArenaGearOptions):void;
    load(s:ArenaScenario,start?:boolean):number;
    loadPlayer(profile:ArenaProfile,depth:number,seed:number):void;
    telemetry():ReturnType<ArenaSession["exportCombatLog"]>;
    resetStats():void;
    showStats(show:boolean):void;
    copyNormal(depth:number,seed:number):void;
    godMode():boolean;
    setGodMode(enabled:boolean):void;
    seriesReport():ReturnType<ArenaSession["seriesReport"]>;
    startSeries(mode:ArenaSeriesMode,depth:number,seed:number,encounters:ArenaEncounter[],timeoutSeconds:number,cooldownSeconds:number):void;
    stopSeries():void;
    restartSeries():void;
}

/** All widgets stay in the development-only overlay. */
export function buildArenaControls(panel: HTMLElement, controls?: ArenaControls, onChange: () => void = () => {}): () => void {
    if (!controls) { panel.textContent = "Arena unavailable."; return () => {}; }
    const intro = document.createElement("p");
    intro.textContent = "A private outdoor training courtyard. Your normal character and dungeon are paused. Arena loot, XP and deaths cannot affect your run. Start with a fresh test warrior or copy your normal character directly. Choose a monster, then spawn one encounter or start a series. You control combat; automatic rounds advance after the cooldown.";
    intro.style.cssText = "font-size:12px;line-height:1.5;color:#aab2c0;margin:0 0 12px";
    panel.append(intro);
    const state = document.createElement("p"); state.style.cssText = "color:#f2c879;font-weight:bold"; panel.append(state);
    // Feedback belongs to the relevant section, in normal document flow.
    // A sticky footer inside the scrolling toolkit obscures buttons above it.
    const makeNotice = () => {
        const message = document.createElement("p");
        message.setAttribute("aria-live", "polite");
        message.style.cssText = "font-size:12px;color:#c4e6ae;line-height:1.5;margin:8px 0 0;overflow-wrap:anywhere";
        return message;
    };
    const notice = makeNotice(), playerNotice = makeNotice(), itemNotice = makeNotice(), logNotice = makeNotice(), transferNotice=makeNotice();
    let section:HTMLElement=panel;
    const row = (label: string, control: HTMLElement) => {
        const line = document.createElement("label"); line.textContent = label; line.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0";
        control.style.cssText = "min-width:80px;max-width:70%;background:#0c131c;color:white;border:1px solid #8a754f;padding:8px;font:inherit";
        line.append(control); section.append(line); return line;
    };
    const number = (label:string,value:number,min:number,max:number) => {
        const input=document.createElement("input"); input.type="number";input.value=String(value);input.min=String(min);input.max=String(max);input.step="1";row(label,input);return input;
    };
    const depth=number("Combat depth",10,1,100);
    const seed=number("Gameplay seed",12345,0,4294967295);
    const monsterHeader=document.createElement("h3");monsterHeader.textContent="2 · Select monster and encounter settings";monsterHeader.style.cssText="font-size:14px;color:#f2c879;margin:18px 0 8px";panel.append(monsterHeader);
    const monster=document.createElement("select");
    for (const [id,race] of Object.entries(MONSTER_DEFINITIONS).sort((a,b)=>(a[1].originalDepth??0)-(b[1].originalDepth??0)||(a[1].name??"").localeCompare(b[1].name??""))) {
        const option=document.createElement("option");option.value=id;option.textContent=`D${race.originalDepth} · ${race.name} (#${race.originalId})`;monster.append(option);
    }
    row("Monster",monster);
    const quantity=number("Quantity (leaders)",1,1,20);
    const distance=number("Spawn distance",4,1,12);
    const monsterHP=number("Monster starting HP (0 = normal)",0,0,100000);
    const sleeping=document.createElement("input");sleeping.type="checkbox";row("Original starting sleep",sleeping);
    const companions=document.createElement("input");companions.type="checkbox";row("Include original groups/escorts",companions);
    const god=document.createElement("input");god.type="checkbox";row("God mode (prevent all HP damage)",god);
    const encounterSection=section;
    const heading=(text:string)=>{const d=document.createElement("details");d.style.cssText="margin:14px 0;padding:10px;border:1px solid #535d67;border-radius:5px";const h=document.createElement("summary");h.textContent=text;h.style.cssText="cursor:pointer;color:#f2c879;font-weight:bold";d.append(h);panel.append(d);section=d;return d;};
    const seriesSection=heading("3 · Repeated encounters / gauntlet");
    const seriesHelp=document.createElement("p");seriesHelp.textContent="Choose a monster above. Start repeated encounters to fight it several times with a reset character, or add waves to a gauntlet to retain your character's state. Close F9 to fight and resume the countdown.";seriesHelp.style.cssText="font-size:12px;line-height:1.5;color:#aab2c0";seriesSection.append(seriesHelp);
    const repetitions=number("Repeat count",10,1,100);
    const timeout=number("Round timeout (seconds)",120,1,3600);
    const cooldown=number("Between-round cooldown (seconds)",5,0,60);
    const queue:ArenaEncounter[]=[];
    const queueText=document.createElement("p");queueText.style.cssText="white-space:pre-wrap;font-size:12px";seriesSection.append(queueText);
    const seriesText=document.createElement("pre");seriesText.style.cssText="white-space:pre-wrap;font-size:12px;overflow-wrap:anywhere";seriesSection.append(seriesText);
    const seriesNotice=makeNotice();
    let lastSeriesPhase: string | undefined;
    const playerSection=heading("Player setup");
    const playerLevel=number("Player level",1,1,50), playerHP=number("Current HP (0 = full)",0,0,100000);
    const statKeys=["str","dex","con","int","wis","chr"] as const;
    const attributes=statKeys.map(k=>number(k.toUpperCase()+" (0 = unchanged)",0,0,238));
    const defenseKeys=["fireResistance","coldResistance","acidResistance","elecResistance","poisonResistance","lightResistance","darkResistance","freeAction","seeInvisible","fearResistance","confusionResistance","blindnessResistance"] as const;
    const resistance=defenseKeys.map(k=>{const c=document.createElement("input");c.type="checkbox";row(k.replace(/([A-Z])/g," $1"),c);return c;});
    const save=number("Saving throw %",0,0,100);
    const itemSection=heading("Give test items");
    const refreshItems=buildArenaItemBrowser(itemSection,itemNotice,{
        give:(id,qty,equip,gear)=>controls.give(id,qty,equip,gear),
        profile:()=>controls.profile(),
        edit:(slot,gear)=>controls.editEquipment(slot,gear),
        onChange:()=>{refresh();onChange();}
    });
    const logSection=heading("Scenario and telemetry");
    const scenarioText=document.createElement("textarea");scenarioText.rows=5;scenarioText.placeholder="Paste a scenario or player profile JSON here";scenarioText.style.cssText="width:100%;box-sizing:border-box;background:#0c131c;color:white;font:12px monospace";section.append(scenarioText);
    const file=document.createElement("input");file.type="file";file.accept=".json,application/json";file.addEventListener("change",async()=>{try{const f=file.files?.[0];if(f){if(f.size>1000000)throw new Error("Scenario exceeds 1 MB.");scenarioText.value=await f.text();transferNotice.textContent="JSON loaded. Choose Import configuration, Import & start, or Import player.";}}catch(e){transferNotice.textContent=String(e);}finally{file.value="";}});const fileRow=row("Load JSON file",file);
    const live=document.createElement("input");live.type="checkbox";live.addEventListener("change",()=>controls.showStats(live.checked));row("Live stats outside F9",live);
    const buttons=document.createElement("div");buttons.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0";encounterSection.insertBefore(buttons,seriesSection);encounterSection.insertBefore(notice,seriesSection);
    const button=(label:string, action:()=>string, feedback=notice) => {
        const b=document.createElement("button");b.type="button";b.textContent=label;b.style.cssText="background:#334052;color:#fff0ce;border:1px solid #8a754f;padding:9px 12px;cursor:pointer;border-radius:4px;font:inherit";
        b.addEventListener("click",()=>{try{feedback.textContent=action();}catch(e){feedback.textContent=e instanceof Error?e.message:String(e);}refresh();onChange();});buttons.append(b);return b;
    };
    const enter=button("Enter arena",()=>{controls.enter(Number(depth.value),Number(seed.value));seriesSection.open=true;return "Arena ready. Select a monster, then Spawn or Start repeated encounters below.";});
    const copy=button("Copy normal character",()=>{controls.copyNormal(Number(depth.value),Number(seed.value));seriesSection.open=true;return "Normal loadout copied into a fresh arena. Timed effects and combat position are not copied.";});
    const spawn=button("Spawn",()=>`Spawned ${controls.spawn(Number(monster.value) as MonsterType,Number(quantity.value),Number(distance.value),sleeping.checked,companions.checked,Number(monsterHP.value)||undefined)} monsters. Close F9 to resume.`);
    const clear=button("Clear monsters",()=>{controls.clear();return "Monsters cleared; arena loot and character retained.";});
    const reset=button("Reset arena",()=>{controls.reset();return "Clean arena and fresh test warrior restored.";});
    const exit=button("Exit arena",()=>{controls.exit();return "Returned to the original run.";});
    const group=(title:string,...children:HTMLElement[])=>{
        const block=document.createElement("div");block.style.cssText="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0";
        const label=document.createElement("strong");label.textContent=title;label.style.cssText="flex-basis:100%;font-size:13px;color:#f2c879";block.append(label,...children);return block;
    };
    panel.insertBefore(group("1 · Arena character and session",enter,copy,reset,exit),monsterHeader);
    buttons.append(group("Single encounter — uses the monster selected above",spawn,clear));
    buttons.style.display="block";
    spawn.style.background="#425a46";
    const apply=button("Apply player setup",()=>{const stats:Partial<ArenaProfile["stats"]>={};statKeys.forEach((k,i)=>{const v=Number(attributes[i].value);if(v)stats[k]=v;});const defenses:Partial<ArenaProfile["defenses"]>={savingThrowPercent:Number(save.value)};defenseKeys.forEach((k,i)=>defenses[k]=resistance[i].checked);controls.configure(Number(playerLevel.value),Number(playerHP.value)||null,stats,defenses);return "Player setup applied.";},playerNotice);
    playerSection.append(apply,playerNotice);
    const download=(filename:string,data:unknown)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
    const selectedEncounter=():ArenaEncounter=>({type:Number(monster.value) as MonsterType,quantity:Number(quantity.value),distance:Number(distance.value),sleeping:sleeping.checked,companions:companions.checked,startingHP:Number(monsterHP.value)||undefined});
    const getScenario=():ArenaScenario=>({version:1,depth:Number(depth.value),seed:Number(seed.value),player:controls.profile(),godMode:controls.godMode(),encounter:selectedEncounter()});
    const addWave=button("Add selected encounter to gauntlet",()=>{if(queue.length>=100)throw new Error("Maximum 100 waves.");queue.push(selectedEncounter());return "Wave added.";},seriesNotice);
    const clearQueue=button("Clear gauntlet queue",()=>{queue.length=0;return "Queue cleared.";},seriesNotice);
    const repeat=button("Start repeated encounters",()=>{const n=Number(repetitions.value);if(!Number.isInteger(n)||n<1||n>100)throw new Error("Repeat count must be 1–100.");controls.startSeries("repeat",Number(depth.value),Number(seed.value),Array.from({length:n},selectedEncounter),Number(timeout.value),Number(cooldown.value));notice.textContent="";return "Repeated encounters ready. Close F9 to fight.";},seriesNotice);
    const gauntlet=button("Start gauntlet",()=>{controls.startSeries("gauntlet",Number(depth.value),Number(seed.value),queue,Number(timeout.value),Number(cooldown.value));notice.textContent="";return "Gauntlet ready. Close F9 to fight.";},seriesNotice);
    const stop=button("Stop series",()=>{controls.stopSeries();return "Automatic progression stopped; current encounter retained.";},seriesNotice);
    const restart=button("Restart series",()=>{controls.restartSeries();return "Original series loadout and seed restored.";},seriesNotice);
    const exportSeries=button("Export series results",()=>{const report=controls.seriesReport();if(!report)throw new Error("No series.");download("utumno-arena-series.json",report);return "Series results exported.";},seriesNotice);
    repeat.style.background=gauntlet.style.background="#425a46";
    seriesSection.append(group("Repeated encounters",repeat),group("Gauntlet queue",addWave,clearQueue,queueText,gauntlet),group("Series controls",stop,restart,exportSeries),seriesNotice,seriesText);
    queueText.style.flexBasis="100%";
    god.addEventListener("change",()=>{try{controls.setGodMode(god.checked);notice.textContent=god.checked?"God mode enabled; incoming damage cannot reduce HP.":"God mode disabled.";}catch(e){notice.textContent=String(e);}refresh();onChange();});
    const exportSetup=button("Export scenario",()=>{const s=getScenario();if(s.player.hp<=0)throw new Error("Export a living character to start a scenario.");scenarioText.value=JSON.stringify(s,null,2);download("utumno-arena-scenario.json",s);return "Scenario saved: current player loadout and selected encounter, not live combat state.";},transferNotice);
    const syncPlayer=(p:ArenaProfile)=>{playerLevel.value=String(p.level);playerHP.value=String(p.hp);statKeys.forEach((k,i)=>attributes[i].value=String(p.stats[k]));defenseKeys.forEach((k,i)=>resistance[i].checked=p.defenses[k]);save.value=String(p.defenses.savingThrowPercent);};
    const importScenario=(start:boolean)=>{const s=JSON.parse(scenarioText.value) as ArenaScenario;const n=controls.load(s,start);depth.value=String(s.depth);seed.value=String(s.seed);monster.value=String(s.encounter.type);quantity.value=String(s.encounter.quantity);distance.value=String(s.encounter.distance);sleeping.checked=s.encounter.sleeping;companions.checked=s.encounter.companions;monsterHP.value=String(s.encounter.startingHP??0);syncPlayer(controls.profile());return start?`Scenario loaded; ${n} monsters spawned. Close F9 to begin.`:`Configuration loaded: level ${s.player.level}, HP ${s.player.hp}, God mode ${controls.godMode()?"ON":"OFF"}. No monsters spawned. Inspect setup, then click Spawn or start a series.`;};
    const loadConfig=button("Import configuration (no combat)",()=>importScenario(false),transferNotice);
    const load=button("Import & start scenario",()=>importScenario(true),transferNotice);
    const importPlayer=button("Import player only",()=>{const p=JSON.parse(scenarioText.value) as ArenaProfile;controls.loadPlayer(p,Number(depth.value),Number(seed.value));syncPlayer(controls.profile());return `Player imported: level ${p.level}, HP ${p.hp}. No monsters spawned.`;},transferNotice);
    const exportPlayer=button("Export player only",()=>{const p=controls.profile();scenarioText.value=JSON.stringify(p,null,2);download("utumno-arena-player.json",p);return "Standalone player profile exported.";},transferNotice);
    const exportLog=button("Export combat log",()=>{download("utumno-arena-telemetry.json",controls.telemetry());return "Combat telemetry exported (starting, final and current player profiles).";},logNotice);
    const resetStats=button("Reset statistics",()=>{controls.resetStats();return "Statistics reset; encounter unchanged.";},logNotice);
    logSection.append(exportSetup,load,exportLog,resetStats,logNotice);
    const refresh=()=>{
        const active=controls.active(), report=controls.seriesReport(), running=report?.running??false;
        if(report?.phase!==lastSeriesPhase){
            lastSeriesPhase=report?.phase;
            if(report?.phase==="finished")seriesNotice.textContent="Series finished. Review or export results below.";
            else if(report?.phase==="error")seriesNotice.textContent=`Series failed: ${report.error??"Unknown error"}`;
            else if(report?.phase==="cooldown")seriesNotice.textContent="Between rounds. Close F9 to resume countdown.";
            else if(!report)seriesNotice.textContent="";
        }
        if(report?.phase==="combat"&&report.round>1&&/ready|countdown/i.test(seriesNotice.textContent??""))seriesNotice.textContent="Series in progress. Close F9 to fight.";
        god.checked=controls.godMode();
        queueText.textContent=queue.length?queue.map((e,i)=>`${i+1}. ${MONSTER_DEFINITIONS[e.type].name} × ${e.quantity} (distance ${e.distance})`).join("\n"):"Gauntlet queue empty. Select a monster above and add a wave.";
        seriesText.textContent=report?`${report.mode.toUpperCase()} · ${report.phase==="cooldown"?`NEXT ROUND IN ${(report.remainingMs/1000).toFixed(1)}s (paused in F9)`:report.phase.toUpperCase()} · Round ${report.round}/${report.total}\nWins ${report.victories} | Defeats ${report.defeats} | Timeouts ${report.timeouts}\n${report.results.map(r=>`#${r.round} ${r.outcome} · HP ${r.hp} · ${(r.stats.elapsedMs/1000).toFixed(1)}s · dealt ${r.stats.damageDealt} / received ${r.stats.damageReceived}${r.stats.damagePrevented ? ` / prevented ${r.stats.damagePrevented}` : ""}`).join("\n")}${report.error?`\n${report.error}`:""}`:"No series started.";
        copy.disabled=running;god.disabled=!active||running;repeat.disabled=!active||running;gauntlet.disabled=!active||running||!queue.length;addWave.disabled=!active||running;clearQueue.disabled=!active||running;stop.disabled=!running;restart.disabled=!active||!report;exportSeries.disabled=!report;
        repetitions.disabled=timeout.disabled=cooldown.disabled=!active||running;
        state.textContent=active?"ARENA ACTIVE — TEST CHARACTER":"Arena inactive";
        enter.disabled=active;depth.disabled=active;seed.disabled=active;
        for(const control of [monster,quantity,distance,monsterHP,sleeping,companions])control.disabled=running;
        refreshItems(active&&!running);
        for(const detail of [seriesSection,playerSection,itemSection,logSection]) {
            if(!active) detail.open=false;
            detail.style.opacity=active?"1":"0.5";
            detail.inert=!active||(running&&(detail===playerSection||detail===itemSection));
        }
        for(const control of [spawn,clear,reset,exit,playerLevel,playerHP,...attributes,...resistance,save,apply,exportLog,resetStats,live]) control.disabled=!active;
        for(const control of [spawn,clear,reset,resetStats,load,loadConfig,importPlayer,apply])control.disabled=running||(!active&&control!==load&&control!==loadConfig&&control!==importPlayer);
    };
    // Keep read-only normal-character export and import-start available without opening inactive sections.
    const transfer=document.createElement("div"); transfer.style.cssText="display:grid;gap:8px;margin:12px 0";
    transfer.append(scenarioText,fileRow,exportSetup,exportPlayer,loadConfig,load,importPlayer,transferNotice);
    panel.insertBefore(transfer,playerSection);
    refresh();return refresh;
}
