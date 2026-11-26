import { OriginalDeviceKind } from "../data/OriginalDeviceData";

/** Source tables.cpp adj_int_dev. */
export const ORIGINAL_INT_DEVICE = [0,0,0,0,0,1,1,1,1,1,1,1,2,2,2,3,3,4,4,5,5,6,6,7,7,8,9,10,11,12,13,14,15,16,17,18,19,20] as const;
const rand1=(n:number,rng:()=>number)=>1+Math.min(n-1,Math.floor(rng()*n));
/** Source object.cpp charge_up; rods start ready. pval is per physical item. */
export function originalInitialDevicePval(kind:OriginalDeviceKind,rng:()=>number=Math.random):number {
    return kind.category==="rod"?0:2+rand1(1+Math.floor(60/(kind.level+2)),rng);
}
/** Source xtra1.cpp, Human Warrior tables (racial 0, class 18, growth 7). */
export function warriorDeviceSkill(intIndex:number,level:number):number {
    return 18+ORIGINAL_INT_DEVICE[intIndex]+Math.floor(7*level/10);
}
/** Source cmd6.cpp use_magic; confusion halves before level subtraction. */
export function originalDeviceUseChance(skill:number,level:number,confused:boolean):number {
    return (confused?Math.floor(skill/2):skill)-Math.min(level,50);
}
export function originalDeviceUseSucceeds(skill:number,level:number,confused:boolean,rng:()=>number=Math.random):boolean {
    let chance=originalDeviceUseChance(skill,level,confused);
    if(chance<3&&rand1(4-chance,rng)===1)chance=3;
    return chance>=3&&rand1(chance,rng)>=3;
}
export function originalDeviceValue(kind:OriginalDeviceKind,pval:number):number {
    return kind.value+(kind.category==="rod"?0:Math.floor(kind.value/20)*pval);
}
export function originalUnawareDeviceValue(kind:OriginalDeviceKind):number {
    return kind.category==="wand"?50:kind.category==="staff"?70:90;
}
export function originalDeviceDiscoveryExperience(kind:OriginalDeviceKind,playerLevel:number):number {
    return Math.floor((kind.level+Math.floor(playerLevel/2))/playerLevel);
}
/** Source spells2.cpp recharge; applies to the entire selected stack, unlike zapping. */
export type DeviceRechargeResult = {outcome:"destroyed"}|{outcome:"backfire"|"recharged";pval:number;forgetCharges:boolean};
export function originalDeviceRecharge(kind:OriginalDeviceKind,pval:number,power:number,rng:()=>number=Math.random):DeviceRechargeResult {
    if(kind.category==="rod"){
        const n=Math.max(1,Math.trunc((100-kind.level+power)/5));
        if(rand1(n,rng)===1)return {outcome:"backfire",pval:pval<10000?(pval+100)*2:pval,forgetCharges:false};
        return {outcome:"recharged",pval:Math.max(0,pval-power*(rand1(4,rng)+rand1(4,rng))),forgetCharges:false};
    }
    const n=Math.max(1,Math.trunc((power+100-kind.level-10*pval)/15));
    if(rand1(n,rng)===1)return {outcome:"destroyed"};
    return {outcome:"recharged",pval:pval+2+rand1(Math.floor(power/(kind.level+2))+1,rng),forgetCharges:true};
}
