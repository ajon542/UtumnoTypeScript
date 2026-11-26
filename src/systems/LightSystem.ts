import { isPermanentLight, lightKind, OIL_KIND_ID } from "../data/OriginalLight";
import { EquipmentSlot } from "../items/EquipmentSlot";
import type { Item } from "../items/Item";
import type { Player } from "../entities/Player";
import { ORIGINAL_ENERGY_STEP_MS } from "./OriginalEnergy";

export const LIGHT_WORLD_TURN_MS = 10 * ORIGINAL_ENERGY_STEP_MS;
/** One fuel per source world turn, paused by menus/blindness by the caller. */
export function burnLightFuel(player: Player): string | undefined {
    const light = player.getEquippedArmor(EquipmentSlot.Light);
    if (!light || !lightKind(light) || player.isBlind || !light.fuel) return;
    light.fuel--;
    if (light.fuel === 0) return "Your light has gone out!";
    if (light.fuel < 100 && light.fuel % 10 === 0) return "Your light is growing faint.";
}
export function playerLightRadius(player: Player): number {
    const light = player.getEquippedArmor(EquipmentSlot.Light);
    return light && (isPermanentLight(light)||(light.fuel ?? 0) > 0) ? lightKind(light)?.radius ?? 0 : 0;
}
/** Only consume a compatible, carried fuel item when there is capacity. */
export function refuelLight(player: Player, source: Item): {ok: boolean; message: string} {
    const light = player.getEquippedArmor(EquipmentSlot.Light);
    const kind = lightKind(light);
    if (!light || !kind) return {ok:false,message:"Equip a light source first."};
    if(isPermanentLight(light))return {ok:false,message:"Your light never needs fuel."};
    if (!player.inventory.includes(source) || source === light) return {ok:false,message:"Choose a fuel item in your backpack."};
    const amount = kind.id === 347 && source.originalKindId === OIL_KIND_ID ? 7500 :
        kind.id === 346 && lightKind(source)?.id === 346 && !source.cursed ? (source.fuel ?? 0) + 5 : 0;
    if (amount <= 0) return {ok:false,message:"That fuel cannot refill your equipped light."};
    const current = light.fuel ?? 0;
    if (current >= kind.capacity) return {ok:false,message:"Your light is already full."};
    if (!player.removeItem(source)) return {ok:false,message:"Fuel is unavailable."};
    light.fuel = Math.min(kind.capacity, current + amount);
    return {ok:true,message:`You refuel your ${light.name.toLowerCase()} (${light.fuel}/${kind.capacity}).`};
}
