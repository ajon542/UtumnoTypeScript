import { TownShopType } from "../dungeon/TownGenerator";
import { statIndex } from "../systems/WarriorStartingAttributes";

// AngbandPlus init2.cpp store_table, resolved through dat/k_info.txt tval/sval.
// Armory's omitted 32nd initializer is skipped by init2.cpp.
export const ORIGINAL_SHOP_TICKETS: Record<TownShopType, readonly number[]> = {
    [TownShopType.GeneralStore]: [21,21,21,21,21,21,22,23,27,26,84,87,123,123,123,123,224,224,224,223,346,346,346,346,347,347,348,348,348,348,348,348],
    [TownShopType.Armoury]: [91,91,92,92,94,94,95,96,101,101,103,103,105,105,106,107,107,108,109,109,111,112,113,121,125,125,126,128,128,129,130],
    [TownShopType.Weaponsmith]: [43,38,44,46,35,45,39,33,34,42,32,41,31,64,62,65,63,59,70,66,68,49,77,73,74,75,82,83,78,78,80,80],
    [TownShopType.Alchemist]: [173,174,175,176,176,176,176,181,185,185,185,188,189,192,193,194,197,201,206,210,220,220,220,220,261,262,227,230,233,252,253,236,
        // Supported Temple consumables are folded into the four-shop town.
        180,217,218,259,257,237,240,240,241,241,260,260,260,
        // Original Magic-User store device tickets, including unsupported misses.
        277,278,279,282,290,292,306,328,300,316,301,302,313,318,303,326],
};
export interface OriginalShopOwner { readonly name: string; readonly maxCost: number; readonly minInflate: number; readonly humanRaceFactor: number; }
// tables.cpp owners and store.cpp rgold_adj (Human player column).
export const ORIGINAL_SHOP_OWNERS: Record<TownShopType, readonly OriginalShopOwner[]> = {
    [TownShopType.GeneralStore]: [
        {name:"Bilbo the Friendly",maxCost:200,minInflate:108,humanRaceFactor:115},
        {name:"Rincewind the Chicken",maxCost:250,minInflate:108,humanRaceFactor:100},
        {name:"Sultan the Midget",maxCost:250,minInflate:107,humanRaceFactor:115},
        {name:"Lyar-el the Comely",maxCost:300,minInflate:107,humanRaceFactor:110}],
    [TownShopType.Armoury]: [
        {name:"Kon-Dar the Ugly",maxCost:10000,minInflate:115,humanRaceFactor:115},
        {name:"Darg-Low the Grim",maxCost:15000,minInflate:111,humanRaceFactor:100},
        {name:"Decado the Handsome",maxCost:25000,minInflate:112,humanRaceFactor:100},
        {name:"Mauglin the Grumpy",maxCost:30000,minInflate:112,humanRaceFactor:115}],
    [TownShopType.Weaponsmith]: [
        {name:"Ithyl-Mak the Beastly",maxCost:10000,minInflate:115,humanRaceFactor:110},
        {name:"Arndal Beast-Slayer",maxCost:15000,minInflate:110,humanRaceFactor:110},
        {name:"Tarl Beast-Master",maxCost:25000,minInflate:115,humanRaceFactor:115},
        {name:"Oglign Dragon-Slayer",maxCost:30000,minInflate:112,humanRaceFactor:115}],
    [TownShopType.Alchemist]: [
        {name:"Mauser the Chemist",maxCost:10000,minInflate:111,humanRaceFactor:110},
        {name:"Wizzle the Chaotic",maxCost:10000,minInflate:110,humanRaceFactor:115},
        {name:"Ga-nat the Greedy",maxCost:15000,minInflate:116,humanRaceFactor:115},
        {name:"Sasha the Slender",maxCost:15000,minInflate:111,humanRaceFactor:110}],
};
const CHARISMA_GOLD = [130,125,122,120,118,116,114,112,110,108,106,104,103,102,101,100,99,98,97,96,95,94,93,92,91,90,89,88,87,86,85,84,83,82,81,80,80,80];
export function originalShopPrice(value: number, owner: OriginalShopOwner, charisma: number, sellingToShop: boolean): number {
    if (!Number.isSafeInteger(value) || value <= 0) return 0;
    const factor = owner.minInflate + owner.humanRaceFactor + CHARISMA_GOLD[statIndex(charisma)];
    const adjust = sellingToShop ? Math.min(100,400-factor) : Math.max(100,factor-200);
    const price = Math.max(1,Math.floor((value*adjust+50)/100));
    return sellingToShop ? Math.min(owner.maxCost,price) : price;
}
export const STORE_MIN_KEEP = 6;
export const STORE_MAX_KEEP = 18;
export const STORE_TURNOVER = 9;
// Original game_turn % (10 * STORE_TURNS); one world turn is 300ms here.
export const STORE_MAINTENANCE_MS = 1000 * 300;
