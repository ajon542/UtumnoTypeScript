import { MONSTER_DEFINITIONS, type MonsterType } from "../data/MonsterConfig";

import type { EquipmentSlot } from "../items/EquipmentSlot";
import type { ArenaProfile, ArenaGearOptions } from "../systems/ArenaProfile";
import { buildArenaItemBrowser } from "./ArenaItemBrowser";
import type { ArenaScenario } from "./ArenaSession";
import type { CombatTelemetry } from "../systems/CombatTelemetry";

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
    load(s:ArenaScenario):number;
    telemetry():ReturnType<CombatTelemetry["export"]>;
    resetStats():void;
    showStats(show:boolean):void;
}

/** All widgets stay in the development-only overlay. */
export function buildArenaControls(panel: HTMLElement, controls?: ArenaControls, onChange: () => void = () => {}): () => void {
    if (!controls) { panel.textContent = "Arena unavailable."; return () => {}; }
    const intro = document.createElement("p");
    intro.textContent = "A private outdoor training courtyard. Your normal character and dungeon are paused. Arena loot, XP and deaths cannot affect your run. Start with a fresh test warrior, or export your current dungeon character and import the scenario to test its loadout.";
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
    const encounterSection=section;
    const heading=(text:string)=>{const d=document.createElement("details");d.style.cssText="margin:14px 0;padding:10px;border:1px solid #535d67;border-radius:5px";const h=document.createElement("summary");h.textContent=text;h.style.cssText="cursor:pointer;color:#f2c879;font-weight:bold";d.append(h);panel.append(d);section=d;return d;};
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
    const scenarioText=document.createElement("textarea");scenarioText.rows=5;scenarioText.placeholder="Paste an exported scenario JSON here to import";scenarioText.style.cssText="width:100%;box-sizing:border-box;background:#0c131c;color:white;font:12px monospace";section.append(scenarioText);
    const file=document.createElement("input");file.type="file";file.accept=".json,application/json";file.addEventListener("change",async()=>{try{const f=file.files?.[0];if(f){if(f.size>1000000)throw new Error("Scenario exceeds 1 MB.");scenarioText.value=await f.text();transferNotice.textContent="Scenario file loaded. Click Import & start scenario.";}}catch(e){transferNotice.textContent=String(e);}finally{file.value="";}});const fileRow=row("Load scenario file",file);
    const live=document.createElement("input");live.type="checkbox";live.addEventListener("change",()=>controls.showStats(live.checked));row("Live stats outside F9",live);
    const buttons=document.createElement("div");buttons.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0";encounterSection.insertBefore(buttons,playerSection);encounterSection.insertBefore(notice,playerSection);
    const button=(label:string, action:()=>string, feedback=notice) => {
        const b=document.createElement("button");b.type="button";b.textContent=label;b.style.cssText="background:#334052;color:#fff0ce;border:1px solid #8a754f;padding:9px 12px;cursor:pointer;border-radius:4px;font:inherit";
        b.addEventListener("click",()=>{try{feedback.textContent=action();}catch(e){feedback.textContent=e instanceof Error?e.message:String(e);}refresh();onChange();});buttons.append(b);return b;
    };
    const enter=button("Enter arena",()=>{controls.enter(Number(depth.value),Number(seed.value));return "Arena ready. Spawn a monster, then close F9.";});
    const spawn=button("Spawn",()=>`Spawned ${controls.spawn(Number(monster.value) as MonsterType,Number(quantity.value),Number(distance.value),sleeping.checked,companions.checked,Number(monsterHP.value)||undefined)} monsters. Close F9 to resume.`);
    const clear=button("Clear monsters",()=>{controls.clear();return "Monsters cleared; arena loot and character retained.";});
    const reset=button("Reset arena",()=>{controls.reset();return "Clean arena and fresh test warrior restored.";});
    const exit=button("Exit arena",()=>{controls.exit();return "Returned to the original run.";});
    const apply=button("Apply player setup",()=>{const stats:Partial<ArenaProfile["stats"]>={};statKeys.forEach((k,i)=>{const v=Number(attributes[i].value);if(v)stats[k]=v;});const defenses:Partial<ArenaProfile["defenses"]>={savingThrowPercent:Number(save.value)};defenseKeys.forEach((k,i)=>defenses[k]=resistance[i].checked);controls.configure(Number(playerLevel.value),Number(playerHP.value)||null,stats,defenses);return "Player setup applied.";},playerNotice);
    playerSection.append(apply,playerNotice);
    const download=(filename:string,data:unknown)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
    const getScenario=():ArenaScenario=>({version:1,depth:Number(depth.value),seed:Number(seed.value),player:controls.profile(),encounter:{type:Number(monster.value) as MonsterType,quantity:Number(quantity.value),distance:Number(distance.value),sleeping:sleeping.checked,companions:companions.checked,startingHP:Number(monsterHP.value)||undefined}});
    const exportSetup=button("Export scenario",()=>{const s=getScenario();if(s.player.hp<=0)throw new Error("Export a living character to start a scenario.");scenarioText.value=JSON.stringify(s,null,2);download("utumno-arena-scenario.json",s);return "Scenario saved: current player loadout and selected encounter, not live combat state.";},transferNotice);
    const load=button("Import & start scenario",()=>{const s=JSON.parse(scenarioText.value) as ArenaScenario;const n=controls.load(s);depth.value=String(s.depth);seed.value=String(s.seed);monster.value=String(s.encounter.type);quantity.value=String(s.encounter.quantity);distance.value=String(s.encounter.distance);sleeping.checked=s.encounter.sleeping;companions.checked=s.encounter.companions;monsterHP.value=String(s.encounter.startingHP??0);playerLevel.value=String(s.player.level);playerHP.value=String(s.player.hp);statKeys.forEach((k,i)=>attributes[i].value=String(s.player.stats[k]));defenseKeys.forEach((k,i)=>resistance[i].checked=s.player.defenses[k]);save.value=String(s.player.defenses.savingThrowPercent);return `Scenario loaded; ${n} monsters spawned. Close F9 to begin.`;},transferNotice);
    const exportLog=button("Export combat log",()=>{download("utumno-arena-telemetry.json",{version:1,depth:Number(depth.value),seed:Number(seed.value),player:controls.profile(),...controls.telemetry()});return "Combat telemetry exported (player profile is the final state).";},logNotice);
    const resetStats=button("Reset statistics",()=>{controls.resetStats();return "Statistics reset; encounter unchanged.";},logNotice);
    logSection.append(exportSetup,load,exportLog,resetStats,logNotice);
    const refresh=()=>{
        const active=controls.active(); state.textContent=active?"ARENA ACTIVE — TEST CHARACTER":"Arena inactive";
        enter.disabled=active;depth.disabled=active;seed.disabled=active;
        refreshItems(active);
        for(const detail of [playerSection,itemSection,logSection]) {
            if(!active) detail.open=false;
            detail.style.opacity=active?"1":"0.5";
            detail.inert=!active;
        }
        for(const control of [spawn,clear,reset,exit,playerLevel,playerHP,...attributes,...resistance,save,apply,exportLog,resetStats,live]) control.disabled=!active;
    };
    // Keep read-only normal-character export and import-start available without opening inactive sections.
    const transfer=document.createElement("div"); transfer.style.cssText="display:grid;gap:8px;margin:12px 0";
    transfer.append(scenarioText,fileRow,exportSetup,load,transferNotice);
    panel.insertBefore(transfer,playerSection);
    refresh();return refresh;
}
