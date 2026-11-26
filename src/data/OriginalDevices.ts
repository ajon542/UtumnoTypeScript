import { Item, ItemType } from "../items/Item";
import { originalDeviceKind } from "./OriginalDeviceData";
import { originalInitialDevicePval } from "../systems/OriginalDeviceRules";
export function createOriginalDevice(id:number,rng:()=>number=Math.random,known=false):Item|null {
    const kind=originalDeviceKind(id); if(!kind)return null;
    return new Item(kind.name,ItemType.Device,{originalKindId:id,baseValue:kind.value,devicePval:originalInitialDevicePval(kind,rng),equipmentKnown:known});
}
export function deviceDescription(item:Item):string|null {
    if(item.type!==ItemType.Device)return null;
    const kind=originalDeviceKind(item.originalKindId)!;
    if(!item.equipmentKnown)return "Charges unknown";
    return kind.category==="rod"?(item.devicePval?`Charging: ${item.devicePval} turns`:"Ready"):`${item.devicePval} charges${item.quantity>1?" each":""}`;
}
