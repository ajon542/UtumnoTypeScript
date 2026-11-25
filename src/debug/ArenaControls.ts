import { MONSTER_DEFINITIONS, type MonsterType } from "../data/MonsterConfig";

export interface ArenaControls {
    active(): boolean;
    enter(depth: number): void;
    exit(): void;
    reset(): void;
    clear(): void;
    spawn(type: MonsterType, quantity: number, distance: number, sleeping: boolean, companions: boolean): number;
}

/** All widgets stay in the development-only overlay. */
export function buildArenaControls(panel: HTMLElement, controls?: ArenaControls, onChange: () => void = () => {}): () => void {
    if (!controls) { panel.textContent = "Arena unavailable."; return () => {}; }
    const intro = document.createElement("p");
    intro.textContent = "A private outdoor training courtyard. Your normal character and dungeon are paused. Arena loot, XP and deaths cannot affect your run. Start with a fresh test warrior; use Player and Items tabs to configure it.";
    intro.style.cssText = "font-size:12px;line-height:1.5;color:#aab2c0;margin:0 0 12px";
    panel.append(intro);
    const state = document.createElement("p"); state.style.cssText = "color:#f2c879;font-weight:bold"; panel.append(state);
    const notice = document.createElement("p"); notice.setAttribute("aria-live","polite"); notice.style.cssText = "font-size:12px;color:#c4e6ae;min-height:18px";
    const row = (label: string, control: HTMLElement) => {
        const line = document.createElement("label"); line.textContent = label; line.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0";
        control.style.cssText = "min-width:80px;max-width:70%;background:#0c131c;color:white;border:1px solid #8a754f;padding:8px;font:inherit";
        line.append(control); panel.append(line);
    };
    const number = (label:string,value:number,min:number,max:number) => {
        const input=document.createElement("input"); input.type="number";input.value=String(value);input.min=String(min);input.max=String(max);input.step="1";row(label,input);return input;
    };
    const depth=number("Combat depth",10,1,100);
    const monster=document.createElement("select");
    for (const [id,race] of Object.entries(MONSTER_DEFINITIONS).sort((a,b)=>(a[1].originalDepth??0)-(b[1].originalDepth??0)||(a[1].name??"").localeCompare(b[1].name??""))) {
        const option=document.createElement("option");option.value=id;option.textContent=`D${race.originalDepth} · ${race.name} (#${race.originalId})`;monster.append(option);
    }
    row("Monster",monster);
    const quantity=number("Quantity (leaders)",1,1,20);
    const distance=number("Spawn distance",4,1,12);
    const sleeping=document.createElement("input");sleeping.type="checkbox";row("Original starting sleep",sleeping);
    const companions=document.createElement("input");companions.type="checkbox";row("Include original groups/escorts",companions);
    const buttons=document.createElement("div");buttons.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0";panel.append(buttons,notice);
    const button=(label:string, action:()=>string) => {
        const b=document.createElement("button");b.type="button";b.textContent=label;b.style.cssText="background:#334052;color:#fff0ce;border:1px solid #8a754f;padding:9px 12px;cursor:pointer;border-radius:4px;font:inherit";
        b.addEventListener("click",()=>{try{notice.textContent=action();}catch(e){notice.textContent=e instanceof Error?e.message:String(e);}refresh();onChange();});buttons.append(b);return b;
    };
    const enter=button("Enter arena",()=>{controls.enter(Number(depth.value));return "Arena ready. Spawn a monster, then close F9.";});
    const spawn=button("Spawn",()=>`Spawned ${controls.spawn(Number(monster.value) as MonsterType,Number(quantity.value),Number(distance.value),sleeping.checked,companions.checked)} monsters. Close F9 to resume.`);
    const clear=button("Clear monsters",()=>{controls.clear();return "Monsters cleared; arena loot and character retained.";});
    const reset=button("Reset arena",()=>{controls.reset();return "Clean arena and fresh test warrior restored.";});
    const exit=button("Exit arena",()=>{controls.exit();return "Returned to the original run.";});
    const refresh=()=>{
        const active=controls.active(); state.textContent=active?"ARENA ACTIVE — TEST CHARACTER":"Arena inactive";
        enter.disabled=active;depth.disabled=active;
        for(const control of [monster,quantity,distance,sleeping,companions,spawn,clear,reset,exit]) control.disabled=!active;
    };
    refresh();return refresh;
}
