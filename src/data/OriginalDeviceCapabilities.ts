/** M2.39.52a: only these effects have a live player command.
 * This does NOT enable natural allocation or shop stock. */
const UTILITY_DEVICE_IDS = new Set([300,301,302,303,306,312,314,315,316,317,326,328,351,352,354,355,371,372,377]);
export function isOriginalDeviceUsable(id?:number):boolean {
    return id!==undefined && UTILITY_DEVICE_IDS.has(id);
}
