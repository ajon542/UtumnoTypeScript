/** Source: AngbandPlus cmd6.cpp do_activate. Only effects implemented end-to-end
 * are listed; other ACTIVATE artifacts remain capability gated. */
export type ArtifactActivation = {
    readonly label: string; readonly recharge: number; readonly extraRecharge: number;
} & ({readonly effect:'bolt'; readonly element:'FIRE'|'COLD'|'ELEC'|'ACID'|'ARROW'; readonly dice:readonly [number,number]; readonly flat?:number}
    | {readonly effect:'opposition'|'heal'|'haste'|'illumination'});
const fire = {label:'Fire bolt (9d8)',effect:'bolt',element:'FIRE',dice:[9,8],recharge:8,extraRecharge:8} as const;
const cold = {label:'Cold bolt (6d8)',effect:'bolt',element:'COLD',dice:[6,8],recharge:7,extraRecharge:7} as const;
const elec = {label:'Lightning bolt (4d8)',effect:'bolt',element:'ELEC',dice:[4,8],recharge:6,extraRecharge:6} as const;
const activations: Readonly<Record<number,ArtifactActivation>> = {
    1:{label:'Illuminate area (2d15 weak light)',effect:'illumination',recharge:10,extraRecharge:10},
    44:{label:'Resist five elements',effect:'opposition',recharge:111,extraRecharge:0},
    54:fire,55:cold,56:elec,
    57:{label:'Acid bolt (5d8)',effect:'bolt',element:'ACID',dice:[5,8],recharge:5,extraRecharge:5},
    59:{label:'Magical spikes (150)',effect:'bolt',element:'ARROW',dice:[0,0],flat:150,recharge:90,extraRecharge:90},
    66:fire,67:cold,68:elec,
    104:{label:'Heal 4d8; reduce cuts',effect:'heal',recharge:3,extraRecharge:3},
    116:{label:'Haste self',effect:'haste',recharge:100,extraRecharge:100},
};
export function originalArtifactActivation(id:number|undefined):ArtifactActivation|undefined {
    return id===undefined?undefined:activations[id];
}
