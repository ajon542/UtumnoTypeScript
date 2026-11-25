'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createRuntime} = require('./survival/headless-runtime.cjs');
const rt = createRuntime(12345,{startInTown:true});
try {
    const {game,app,window} = rt, hud=game.hud, bar=hud.playerBar;
    const root=path.resolve(__dirname,'..');
    for (const asset of ['logo','icon-health','icon-scroll','icon-sword','icon-shield','icon-gold','icon-stairs','icon-backpack','icon-helmet','frame-left','frame-middle','frame-right']) {
        const bytes=fs.readFileSync(path.join(root,'public/assets/hud',asset+'.png'));
        assert.equal(bytes.subarray(1,4).toString(),'PNG');
    }
    assert.equal(bar.depthText.text,'Town');
    for(const [depth,label] of [[1,'50 ft'],[2,'100 ft'],[3,'150 ft'],[100,'5000 ft']]) {
        hud.setDepth(depth); assert.equal(bar.depthText.text,label);
    }
    hud.setHealth(7,19); assert.equal(bar.healthText.text,'7/19'); assert.equal(bar.healthFraction,7/19);
    hud.setHealth(-1,19); assert.equal(bar.healthFraction,0);
    hud.setHealth(20,19); assert.equal(bar.healthFraction,1);
    hud.setExperience(3,10); assert.equal(bar.experienceText.text,'3/10'); assert.equal(bar.xpFraction,.3);
    hud.setLevel(50); assert.equal(bar.levelText.text,'Lv 50');
    hud.setGold(1000000); assert.equal(bar.goldText.text,'1000000');
    hud.setCombatStats('?', '?'); assert.equal(bar.attackText.text,'?'); assert.equal(bar.defenseText.text,'?');
    console.log('PASS bundled PNGs, depth labels, live statistics, clamped HP/XP bars and hidden combat values');

    const resize=(w,h)=>{window.innerWidth=w;window.innerHeight=h;app.screen.width=w;app.screen.height=h;window.dispatch('resize',{});};
    const buttonCenter=b=>[bar.originX+(b.x+b.width/2)*bar.logicalScale,(b.y+b.height/2)*bar.logicalScale];
    for(const [w,h] of [[1920,1080],[1024,768],[900,600],[899,600],[660,480],[375,667],[700,300]]) {
        resize(w,h);
        assert.equal(bar.healthText.anchor.x,1); assert.equal(bar.experienceText.anchor.x,1);
        assert.equal(bar.healthText.x,bar.experienceText.x);
        assert.equal(bar.hpLabel.x,bar.xpLabel.x);
        assert.equal(bar.healthBar.x,bar.xpBar.x);
        assert(bar.barWidth>=174);
        assert.equal(bar.levelText.anchor.x,.5);
        assert.equal(bar.attackText.x,bar.defenseText.x);
        assert.equal(bar.damageLabel.x,bar.armourLabel.x);
        assert.equal(bar.inventoryBounds.width,bar.characterBounds.width);
        assert.equal(bar.inventoryBounds.height,bar.characterBounds.height);
        assert.equal(bar.inventory.root.y,bar.character.root.y);
        assert.equal(bar.children[0],bar.backdrop);
        const a=buttonCenter(bar.inventoryBounds),b=buttonCenter(bar.characterBounds);
        assert.equal(hud.playerMenuAt(...a),'inventory'); assert.equal(hud.playerMenuAt(...b),'character');
        assert(hud.isPlayerBarAt(...a)); assert(hud.isPlayerBarAt(...b));
        assert(hud.isPlayerBarAt(w-1,hud.topBarHeight-.1)); assert(!hud.isPlayerBarAt(w-1,hud.topBarHeight+1));
        assert(a[0]<b[0] && b[0]<w); assert(hud.topBarHeight<=h/2);
        assert(hud.stairPromptText.position.y>hud.topBarHeight); assert(hud.lootNotificationText.position.y>hud.topBarHeight);
    }
    resize(1024,768);
    // Native pointer handler: include CSS scaling and canvas offset.
    app.canvas.getBoundingClientRect=()=>({left:12,top:20,width:512,height:384});
    const click=(x,y)=>app.canvas.dispatch('pointerdown',{button:0,clientX:x/2+12,clientY:y/2+20});
    game.input.mouseDestination={x:1,y:1};
    click(15,15); assert.deepEqual(game.input.mouseDestination,{x:1,y:1}); assert(!hud.isInventoryOpen);
    click(...buttonCenter(bar.characterBounds)); assert(hud.isInventoryOpen); assert(hud.isCharacterTabActive); assert.equal(game.input.mouseDestination,null);
    assert.equal(hud.playerMenuAt(...buttonCenter(bar.inventoryBounds)),undefined);
    rt.tap('Escape'); assert(!hud.isInventoryOpen);
    click(...buttonCenter(bar.inventoryBounds)); assert(hud.isInventoryOpen); assert(!hud.isCharacterTabActive);
    rt.tap('i'); assert(!hud.isInventoryOpen); rt.tap('i'); assert(hud.isInventoryOpen); rt.tap('Escape');
    game.setRuntimeSuspended(true); assert(!hud.isPlayerBarAt(15,15)); game.setRuntimeSuspended(false);
    assert(hud.isPlayerBarAt(15,15));
    game.gameOver(); assert.equal(hud.playerMenuAt(...buttonCenter(bar.characterBounds)),undefined);
    rt.tap('Enter'); assert.equal(bar.depthText.text,'Town'); assert.equal(hud.playerMenuAt(...buttonCenter(bar.characterBounds)),'character');
    console.log('PASS responsive layout, screen-scaled clicks, menu targeting, header click shielding, hotkey, suspension and restart');
} finally {rt.dispose();}
