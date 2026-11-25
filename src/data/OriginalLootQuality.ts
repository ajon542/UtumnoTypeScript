/** Source object.cpp:kind_is_good and m_bonus; random.cpp:randnor.
 * The ID filter includes unsupported object categories: no reroll into gear.
 * Artifact generation remains deliberately deferred. */
export const ORIGINAL_GOOD_KIND_IDS: ReadonlySet<number> = new Set([31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,90,91,92,93,94,95,96,97,98,99,100,101,103,104,105,106,107,108,109,111,112,113,114,115,116,117,118,119,120,121,122,123,124,125,126,127,128,129,130,131,136,171,379,380,381,382,383,384,385,386,387,388,400,401,402,403,404,405,406,407,408,409,410,411,412,498,499]);
const NORMAL_TABLE: readonly number[] = [
    206,613,1022,1430,1838,2245,2652,3058,3463,3867,4271,4673,5075,5475,5874,6271,
    6667,7061,7454,7845,8234,8621,9006,9389,9770,10148,10524,10898,11269,11638,12004,12367,
    12727,13085,13440,13792,14140,14486,14828,15168,15504,15836,16166,16492,16814,17133,17449,17761,
    18069,18374,18675,18972,19266,19556,19842,20124,20403,20678,20949,21216,21479,21738,21994,22245,
    22493,22737,22977,23213,23446,23674,23899,24120,24336,24550,24759,24965,25166,25365,25559,25750,
    25937,26120,26300,26476,26649,26818,26983,27146,27304,27460,27612,27760,27906,28048,28187,28323,
    28455,28585,28711,28835,28955,29073,29188,29299,29409,29515,29619,29720,29818,29914,30007,30098,
    30186,30272,30356,30437,30516,30593,30668,30740,30810,30879,30945,31010,31072,31133,31192,31249,
    31304,31358,31410,31460,31509,31556,31601,31646,31688,31730,31770,31808,31846,31882,31917,31950,
    31983,32014,32044,32074,32102,32129,32155,32180,32205,32228,32251,32273,32294,32314,32333,32352,
    32370,32387,32404,32420,32435,32450,32464,32477,32490,32503,32515,32526,32537,32548,32558,32568,
    32577,32586,32595,32603,32611,32618,32625,32632,32639,32645,32651,32657,32662,32667,32672,32677,
    32682,32686,32690,32694,32698,32702,32705,32708,32711,32714,32717,32720,32722,32725,32727,32729,
    32731,32733,32735,32737,32739,32740,32742,32743,32745,32746,32747,32748,32749,32750,32751,32752,
    32753,32754,32755,32756,32757,32757,32758,32758,32759,32760,32760,32761,32761,32761,32762,32762,
    32763,32763,32763,32764,32764,32764,32764,32765,32765,32765,32765,32766,32766,32766,32766,32767,
];
export type OriginalLootQuality = 'normal' | 'good' | 'great';
const int = (rng:()=>number, n:number) => Math.min(n-1,Math.floor(rng()*n));
export function originalMagicBonus(max:number, depth:number, rng:()=>number=Math.random):number {
    const level = Math.max(0, Math.min(127,Math.floor(depth)));
    const mean = Math.floor(max*level/128) + (int(rng,128)<max*level%128 ? 1 : 0);
    const stand = Math.floor(max/4) + (int(rng,4)<max%4 ? 1 : 0);
    if (stand<1) return mean;
    const roll=int(rng,32768);
    let low=0,high=NORMAL_TABLE.length;
    while(low<high){const mid=(low+high)>>1;if(NORMAL_TABLE[mid]<roll)low=mid+1;else high=mid;}
    const offset=Math.floor(stand*low/64);
    return Math.max(0,Math.min(max,mean+(int(rng,100)<50?-offset:offset)));
}
/** Forced good/great numeric enchantments from a_m_aux_1/2. Great rewards
 * get the extra numeric bonus, not the production ego/artifact roll. */
export function originalQualityBonus(depth:number, quality: 'good'|'great', rng:()=>number):number {
    return 1+int(rng,5)+originalMagicBonus(5,depth,rng)+(quality==='great'?originalMagicBonus(10,depth,rng):0);
}
export function resolveOriginalQuality(depth:number, quality:'good'|'great', rng:()=>number):'good'|'great' {
    return quality==='great' || int(rng,100)<Math.min(20,Math.floor((Math.min(75,depth+10))/2))?'great':'good';
}

/** Numeric portion of object.cpp apply_magic. Artifact and dice boosts deferred; production ego rolls follow this function. */
export function rollEquipmentPower(depth:number, quality:OriginalLootQuality, rng:()=>number):number {
    const good=Math.min(75,Math.max(0,Math.floor(depth))+10), great=Math.min(20,Math.floor(good/2));
    if(quality==='great')return 2;
    if(quality==='good'||int(rng,100)<good)return int(rng,100)<great?2:1;
    if(int(rng,100)<good)return int(rng,100)<great?-2:-1;
    return 0;
}
export function rollEquipmentBonuses(depth:number,power:number,count:number,rng:()=>number):number[] {
    if(!power)return Array(count).fill(0);
    const first=Array.from({length:count},()=>1+int(rng,5)+originalMagicBonus(5,depth,rng));
    const second=Array.from({length:count},()=>originalMagicBonus(10,depth,rng));
    return first.map((n,i)=>Math.sign(power)*(n+(Math.abs(power)>1?second[i]:0)));
}
