import type { Item } from "../items/Item";
import { ORIGINAL_KIND_TVAL_GROUPS, ORIGINAL_KIND_ELEMENT_IGNORES } from "../data/OriginalFloorElementData";
import { ORIGINAL_EGO_BY_ID } from "../data/OriginalEgos";
import type { ProjectionElement } from "./OriginalProjection";

// spells1.cpp CItem::hatesAcid/Elec/Fire/Cold, using consts.h tvals.
// Shot, digging tools, food, rods, amulets and gold are intentionally absent.
const vulnerable: Readonly<Partial<Record<ProjectionElement, ReadonlySet<number>>>> = {
    ACID: new Set([17,18,19,21,22,23,30,31,32,33,34,35,36,37,38,55,70,7,1,2]),
    ELEC: new Set([45,65]),
    FIRE: new Set([39,17,19,21,22,30,31,35,36,90,91,7,55,70]),
    COLD: new Set([75,77,2])
};
const tvals=new Map<number,number>();
for(const [tval,ids] of Object.entries(ORIGINAL_KIND_TVAL_GROUPS)) for(const id of ids)tvals.set(id,Number(tval));
export function originalFloorTypeVulnerable(tval:number,element:ProjectionElement):boolean {
    return vulnerable[element]?.has(tval)??false;
}
/** project_i: destruction is deterministic, regardless of adjusted damage.
 * Knowledge does not affect protection. Legacy items lacking source identity
 * are left intact rather than guessing a source type from a display name. */
export function originalFloorItemDestroyed(item:Item,element:ProjectionElement):boolean {
    if(item.originalArtifact||item.originalKindId===undefined)return false;
    const type=tvals.get(item.originalKindId);
    if(type===undefined||!originalFloorTypeVulnerable(type,element))return false;
    if(ORIGINAL_KIND_ELEMENT_IGNORES[item.originalKindId]?.includes(element))return false;
    const ego=item.originalEgoId===undefined?undefined:ORIGINAL_EGO_BY_ID.get(item.originalEgoId);
    return !ego?.flags.includes(`IGNORE_${element}`);
}
export interface DestroyedFloorStack { readonly x:number; readonly y:number; readonly kindId:number|undefined; readonly quantity:number; readonly visible:boolean; }
