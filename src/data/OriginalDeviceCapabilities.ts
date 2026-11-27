/** M2.39.52c: only these effects have a live player command.
 * This does NOT enable natural allocation or shop stock. */
const UTILITY_DEVICE_IDS = new Set([300,301,302,303,306,312,314,315,316,317,326,328,351,352,354,355,371,372,377]);
export const isOriginalUtilityDevice = (id?:number):boolean => id!==undefined && UTILITY_DEVICE_IDS.has(id);
// Keep the UI capability gate independent of effect implementation.
export const ORIGINAL_PROJECTILE_DEVICE_IDS = Object.freeze([270,271,272,282,287,288,289,290,291,294,295,296,297,357,358,359,366,367,368,369,370]);
export const isOriginalProjectileDevice = (id?:number):boolean => id!==undefined && ORIGINAL_PROJECTILE_DEVICE_IDS.includes(id);
export function isOriginalDeviceUsable(id?:number):boolean {
    return id!==undefined && (UTILITY_DEVICE_IDS.has(id)||isOriginalProjectileDevice(id));
}
