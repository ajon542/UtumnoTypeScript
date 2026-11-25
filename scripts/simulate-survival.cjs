'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {createRuntime,FRAME_MS,modules}=require('./survival/headless-runtime.cjs');
const {createBasicPolicy}=require('./survival/basic-policy.cjs');
const {createCautiousPolicy}=require('./survival/cautious-policy.cjs');
const {createResourcePolicy}=require('./survival/resource-policy.cjs');
const {createTacticalPolicy}=require('./survival/tactical-policy.cjs');
const args=process.argv.slice(2);
const options={seed:12345,runs:3,'max-frames':3600,out:'simulation-results/survival-prototype.json',
    'dungeon-seed':undefined,depth:1,benchmark:false,policy:'basic'};
const specified=new Set();
for(let i=0;i<args.length;i++){
    const token=args[i], name=token.replace(/^--/,'');
    if(!token.startsWith('--')||!Object.hasOwn(options,name)||specified.has(name))
        throw new Error(`Unknown or duplicate option: ${token}`);
    specified.add(name);
    if(name==='benchmark'){options.benchmark=true;continue;}
    const value=args[++i];
    if(value===undefined||value.startsWith('--')||value.trim()==='') throw new Error(`Incomplete option: ${token}`);
    if(!['out','policy'].includes(name)&&!/^\d+$/.test(value)) throw new Error(`Invalid integer for ${token}: ${value}`);
    options[name]=['out','policy'].includes(name)?value:Number(value);
}
if(!['basic','cautious','resource','tactical'].includes(options.policy)) throw new Error('Unknown policy: '+options.policy);
if(options.benchmark){
    if(specified.has('dungeon-seed')||specified.has('depth')) throw new Error('--benchmark selects its own dungeon seeds and depths');
    if(!specified.has('runs')) options.runs=1;
    if(!specified.has('seed')) options.seed=42;
    if(!specified.has('out')) options.out='simulation-results/survival-benchmark.json';
}
if(!modules.isValidLevelSeed(options.seed)||
    (options['dungeon-seed']!==undefined&&!modules.isValidLevelSeed(options['dungeon-seed']))||
    !Number.isSafeInteger(options.depth)||options.depth<1||options.depth>1000||
    !Number.isSafeInteger(options.runs)||options.runs<1||options.runs>100||
    !Number.isSafeInteger(options['max-frames'])||options['max-frames']<1) throw new Error('Invalid seed, depth (1–1000), runs (1–100) or max-frames');

// Permanent development scenarios. Keep these unchanged across policy versions.
const benchmarkScenarios=[
    {id:'A',dungeonSeed:12345,depth:1}, {id:'B',dungeonSeed:99999,depth:1},
    {id:'C',dungeonSeed:42,depth:1}, {id:'D',dungeonSeed:12345,depth:3},
    {id:'E',dungeonSeed:99999,depth:3}, {id:'F',dungeonSeed:12345,depth:5}
];
const scenarios=options.benchmark?benchmarkScenarios:[{id:'custom',dungeonSeed:options['dungeon-seed'],depth:options.depth}];

function simulate(seed,scenario){
    const saved={log:console.log,info:console.info,debug:console.debug};
    let r;
    const events=[],trace=[];
    const capture=(...parts)=>{
        const message=parts.join(' ');
        if(/\[MONSTER\]\[(KILL|HIT|MISS)\]|\[PLAYER\]\[(HIT|DAMAGE|DEATH)\]|\[ITEM\]\[USE\]/.test(message)) events.push(message);
    };
    try{
        console.log=console.info=console.debug=capture;
        r=createRuntime(seed,{dungeonSeed:scenario.dungeonSeed,depth:scenario.depth});
        const start=r.observe();
        // Never expose the full snapshot or fingerprint to the policy.
        const initialDungeonSha256=createHash('sha256').update(JSON.stringify(r.snapshotLevel())).digest('hex');
        // Equip the standard starting gear using normal inventory shortcuts.
        // No special items, healing or extra gold are granted.
        r.tap('i');
        while(true){
            const item=r.observe().inventory.find(i=>i.type===modules.ItemType.Weapon||i.type===modules.ItemType.Armor);
            if(!item)break;
            if(item.index>=9) throw new Error('Unexpected starting inventory layout');
            const beforeCount=r.observe().inventory.length;
            r.tap(String(item.index+1));
            if(r.observe().inventory.length>=beforeCount) throw new Error('Starting equipment action did not equip an item');
        }
        r.tap('i');
        const resource=['resource','tactical'].includes(options.policy);
        const policy=options.policy==='tactical'?createTacticalPolicy():resource?createResourcePolicy():options.policy==='cautious'?createCautiousPolicy():createBasicPolicy();
        let moves=0, decisions=0;
        const maxFrames=options['max-frames'];
        while(true){
            const before=r.observe(resource);
            if(before.dead||before.frames>=maxFrames||before.depth!==start.depth)break;
            if(!before.ready||before.paralyzed){r.tick(Math.min(3,maxFrames-before.frames));continue;}
            const action=policy(before);decisions++;
            if(action.kind==='move')r.tap(action.code.slice(-1),action.code);
            if(action.kind==='use')r.useInventoryItem(action.index,action.targetIndex);
            r.tick(Math.min(action.kind==='wait'?6:1,maxFrames-before.frames));
            const after=r.observe();
            if(before.x!==after.x||before.y!==after.y)moves++;
            trace.push({frame:before.frames,x:before.x,y:before.y,hp:before.hp,action,
                afterX:after.x,afterY:after.y,afterHp:after.hp});
        }
        const final=r.observe();
        return {scenario:scenario.id,runSeed:seed,dungeonSeed:start.seed,startDepth:start.depth,initialDungeonSha256,stop:final.dead?'death':final.depth!==start.depth?'level_transition':'frame_limit',
            frames:final.frames,simulatedSeconds:final.frames*FRAME_MS/1000,decisions,moves,
            finalLevelExploredTiles:final.tiles.reduce((n,row)=>n+[...row].filter(c=>c!=='?').length,0),
            kills:events.filter(m=>m.includes('[MONSTER][KILL]')).length,
            final:{depth:final.depth,hp:final.hp,maxHp:final.maxHp,level:final.level,xp:final.xp,gold:final.gold,
                weapon:final.weapon,armour:final.armour,inventory:final.inventory},trace,events};
    }finally{r?.dispose();Object.assign(console,saved);}
}
const results=[];
for(const scenario of scenarios){
    for(let i=0;i<options.runs;i++){
        const r=simulate((options.seed+i)>>>0,scenario);results.push(r);
        console.log(`Run ${results.length}/${scenarios.length*options.runs} | scenario=${r.scenario} | seed=${r.runSeed} | dungeon=${r.dungeonSeed} depth=${r.startDepth} | ${r.stop} | HP ${r.final.hp}/${r.final.maxHp} | kills=${r.kills} | moves=${r.moves} | gold=${r.final.gold}`);
    }
}
const output={version:'survival-prototype-v2',policy:options.policy==='tactical'?'tactical single-floor exploration':options.policy==='resource'?'resource-aware single-floor exploration':options.policy==='basic'?'basic single-floor exploration':'cautious single-floor exploration',
    limitations:[options.policy==='tactical'?'Visible threat estimates, observed damage, bounded retreats and mystery experiments; no shopping or deliberate descent.':options.policy==='resource'?'Visible loot, equipment comparisons, known consumables and bounded mystery experiments; no shopping or deliberate descent.':options.policy==='basic'?'No shopping, consumable use after initial equipment, gear upgrades or deliberate descent.':'Known healing, poison, fear and escape consumables only; no shopping, gear upgrades or deliberate descent.','Fixed 60 Hz clock; no human timing variation.','Stops on any level transition; deeper starting scenarios use the original level-1 character.','Gameplay seed also controls character setup; different actions may consume different random draws.','Basic policy has no random choices. Only the initial dungeon is explicitly seeded.'],
    options:{seed:options.seed,runs:options.runs,maxFrames:options['max-frames'],benchmark:options.benchmark,
        scenarios:scenarios.map(s=>({...s,dungeonSeed:s.dungeonSeed??null}))},results};
fs.mkdirSync(path.dirname(path.resolve(options.out)),{recursive:true});
fs.writeFileSync(options.out,JSON.stringify(output,null,2)+'\n');
console.log(`Wrote ${options.out}`);
