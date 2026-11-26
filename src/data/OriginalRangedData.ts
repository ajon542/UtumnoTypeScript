export type MissileFamily = "shot" | "arrow" | "bolt";
export interface OriginalRangedKind {
    readonly id: number; readonly name: string; readonly depth: number; readonly value: number;
    readonly weight: number; readonly family: MissileFamily; readonly multiplier?: number;
    readonly dice?: readonly [number,number];
}
/** Original dat/k_info.txt N/I/W/P. Original base kinds; natural allocation enabled in 51c. */
export const ORIGINAL_RANGED_KINDS: readonly OriginalRangedKind[] = [
    {id:73,name:"Shortbow",depth:3,value:50,weight:30,family:"arrow",multiplier:2},
    {id:74,name:"Longbow",depth:10,value:120,weight:40,family:"arrow",multiplier:3},
    {id:75,name:"Light Crossbow",depth:15,value:140,weight:110,family:"bolt",multiplier:3},
    {id:76,name:"Heavy Crossbow",depth:30,value:300,weight:200,family:"bolt",multiplier:4},
    {id:77,name:"Sling",depth:1,value:5,weight:5,family:"shot",multiplier:2},
    {id:78,name:"Arrow",depth:3,value:1,weight:2,family:"arrow",dice:[1,4]},
    {id:79,name:"Seeker Arrow",depth:55,value:20,weight:2,family:"arrow",dice:[4,4]},
    {id:80,name:"Bolt",depth:3,value:2,weight:3,family:"bolt",dice:[1,5]},
    {id:81,name:"Seeker Bolt",depth:65,value:25,weight:3,family:"bolt",dice:[4,5]},
    {id:82,name:"Rounded Pebble",depth:0,value:1,weight:4,family:"shot",dice:[1,2]},
    {id:83,name:"Iron Shot",depth:3,value:2,weight:5,family:"shot",dice:[1,3]},
];
/** src/tables.cpp adj_str_hold, pounds; not the carrying-weight table. */
export const ORIGINAL_LAUNCHER_HOLD = [4,5,6,7,8,10,12,14,16,18,20,22,24,26,28,30,30,35,40,45,50,55,60,65,70,80,80,80,80,80,90,90,90,90,90,100,100,100] as const;
export function originalRangedKind(id?: number): OriginalRangedKind | undefined { return ORIGINAL_RANGED_KINDS.find(k=>k.id===id); }
