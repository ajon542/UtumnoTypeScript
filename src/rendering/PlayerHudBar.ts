import { Assets, Container, Graphics, Sprite, Text, Texture } from "pixi.js";

export const HUD_ASSET_PATHS = ["logo", "icon-health", "icon-scroll", "icon-sword", "icon-shield", "icon-gold", "icon-stairs",
    "icon-backpack", "icon-helmet", "frame-left", "frame-middle", "frame-right"].map(name => `assets/hud/${name}.png`);
export type HudMenu = "inventory" | "character";
type Bounds = { x: number; y: number; width: number; height: number };
const GOLD = 0xe2bb80;
const INK = 0xf1d6aa;
const inside = (b: Bounds, x: number, y: number) => x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height;
export function depthLabel(depth: number): string { return depth === 0 ? "Town" : `${depth * 50} ft`; }

/** Screen-space HUD. All values are live text; no baked-in character statistics. */
export class PlayerHudBar extends Container {
    private readonly backdrop = new Graphics();
    private readonly frame = new Container();
    private readonly content = new Container();
    private readonly left = this.art("frame-left");
    private readonly middle = this.art("frame-middle");
    private readonly right = this.art("frame-right");
    private readonly logo = this.art("logo");
    private readonly stairs = this.art("icon-stairs");
    private readonly flask = this.art("icon-health");
    private readonly scroll = this.art("icon-scroll");
    private readonly sword = this.art("icon-sword");
    private readonly shield = this.art("icon-shield");
    private readonly coins = this.art("icon-gold");
    private readonly inventory = this.createButton("Inventory", "icon-backpack");
    private readonly character = this.createButton("Character", "icon-helmet");
    private readonly separators = new Graphics();
    private readonly healthBar = new Graphics();
    private readonly xpBar = new Graphics();
    private readonly depthText = this.createLabel("Town", 22);
    private readonly healthText = this.createLabel("0/0", 18);
    private readonly experienceText = this.createLabel("0/0", 18);
    private readonly levelText = this.createLabel("Lv 1", 21);
    private readonly attackText = this.createLabel("?", 17);
    private readonly defenseText = this.createLabel("?", 17);
    private readonly hpLabel = this.createLabel("HP", 18);
    private readonly xpLabel = this.createLabel("XP", 18);
    private readonly damageLabel = this.createLabel("DMG", 17);
    private readonly armourLabel = this.createLabel("DEF", 17);
    private readonly goldText = this.createLabel("0", 22, 0xffce65);
    private readonly goldLabel = this.createLabel("Gold", 13, GOLD);
    private healthFraction = 0;
    private xpFraction = 0;
    private barWidth = 128;
    private logicalScale = 1;
    private originX = 0;
    private screenWidth = 0;
    private screenHeight = 0;
    private inventoryBounds: Bounds = { x: 0, y: 0, width: 0, height: 0 };
    private characterBounds: Bounds = { x: 0, y: 0, width: 0, height: 0 };
    private menusEnabled = true;
    private textWidths = new Map<Text, number>();

    constructor() {
        super();
        this.eventMode = "passive";
        this.frame.eventMode = "none";
        this.backdrop.eventMode = "none";
        for (const value of [this.healthText, this.experienceText, this.attackText, this.defenseText]) value.anchor.set(1, 0.5);
        this.levelText.anchor.set(0.5);
        this.frame.addChild(this.left, this.middle, this.right);
        this.content.addChild(this.separators, this.logo, this.stairs, this.flask, this.scroll, this.sword, this.shield, this.coins,
            this.healthBar, this.xpBar, this.depthText, this.healthText, this.experienceText, this.levelText,
            this.attackText, this.defenseText, this.hpLabel, this.xpLabel, this.damageLabel, this.armourLabel,
            this.goldLabel, this.goldText, this.inventory.root, this.character.root);
        this.addChild(this.backdrop, this.frame, this.content);
        for (const button of [this.inventory.root, this.character.root]) {
            button.eventMode = "static";
            button.cursor = "pointer";
            button.on("pointerover", () => { if (this.menusEnabled) button.alpha = 0.82; });
            button.on("pointerout", () => { button.alpha = this.menusEnabled ? 1 : 0.4; });
        }
    }

    private art(name: string): Sprite {
        const sprite = new Sprite(Assets.get<Texture>(`assets/hud/${name}.png`) ?? Texture.WHITE);
        sprite.eventMode = "none";
        return sprite;
    }
    private createLabel(text: string, fontSize: number, fill = INK): Text {
        const label = new Text({ text, style: { fontFamily: "Georgia, serif", fontSize, fill } });
        label.anchor.set(0, 0.5);
        label.eventMode = "none";
        return label;
    }
    private createButton(text: string, iconName: string) {
        const root = new Container();
        const left = this.art("frame-left"), middle = this.art("frame-middle"), right = this.art("frame-right");
        const icon = this.art(iconName), label = this.createLabel(text, 17);
        root.addChild(left, middle, right, icon, label);
        return { root, left, middle, right, icon, label };
    }
    private layoutButton(button: ReturnType<PlayerHudBar["createButton"]>, b: Bounds): void {
        button.root.position.set(b.x, b.y);
        const edge = 17;
        this.place(button.left, 0, 0, edge, b.height);
        this.place(button.middle, edge, 0, b.width-2*edge, b.height);
        this.place(button.right, b.width-edge, 0, edge, b.height);
        this.fit(button.icon, 9, 5, 27, b.height-10);
        this.placeLabel(button.label, 40, b.height/2, b.width-48);
    }
    private place(sprite: Sprite, x: number, y: number, width: number, height: number): void {
        sprite.position.set(x, y); sprite.width = width; sprite.height = height;
    }
    private fit(sprite: Sprite, x: number, y: number, width: number, height: number): void {
        const aspect = sprite.texture ? sprite.texture.width / Math.max(1, sprite.texture.height) : 1;
        const w = Math.min(width, height * aspect), h = w / aspect;
        this.place(sprite, x + (width-w)/2, y + (height-h)/2, w, h);
    }
    private placeLabel(label: Text, x: number, y: number, width: number): void {
        label.position.set(x, y); this.textWidths.set(label, width); this.fitLabel(label);
    }
    private fitLabel(label: Text): void {
        label.scale.set(1);
        const limit = this.textWidths.get(label);
        if (limit !== undefined && label.width > limit) label.scale.set(limit / label.width);
    }
    private write(label: Text, value: string): void {
        if (label.text !== value) { label.text = value; this.fitLabel(label); }
    }
    private divider(x: number, y: number, height: number): void {
        this.separators.rect(x, y, 1, height).fill(0x987044);
    }
    private progress(x: number, y: number, width: number): void {
        this.fit(this.flask, x, y+5, 27, 27); this.fit(this.scroll, x, y+35, 27, 27);
        this.placeLabel(this.hpLabel, x+32, y+19, 30);
        this.placeLabel(this.xpLabel, x+32, y+49, 30);
        this.placeLabel(this.healthText, x+123, y+19, 58);
        this.placeLabel(this.experienceText, x+123, y+49, 58);
        this.barWidth = width-136;
        this.healthBar.position.set(x+132, y+11); this.xpBar.position.set(x+132, y+41);
    }
    private combat(x: number, y: number): void {
        this.fit(this.sword, x, y+5, 25, 25); this.fit(this.shield, x, y+35, 25, 25);
        this.placeLabel(this.damageLabel, x+29, y+19, 43);
        this.placeLabel(this.armourLabel, x+29, y+49, 43);
        this.placeLabel(this.attackText, x+114, y+19, 36);
        this.placeLabel(this.defenseText, x+114, y+49, 36);
    }
    private wealth(x: number, y: number): void {
        this.fit(this.coins, x, y+16, 33, 36);
        this.placeLabel(this.goldLabel, x+39, y+20, 65);
        this.placeLabel(this.goldText, x+39, y+44, 67);
    }
    public resize(width: number, height: number): void {
        if (width === this.screenWidth && height === this.screenHeight) return;
        this.screenWidth = Math.max(1, width); this.screenHeight = Math.max(1, height);
        const compact = width < 900;
        const logicalWidth = compact ? 660 : 1200, logicalHeight = compact ? 142 : 74;
        const s = Math.min(1.15, this.screenWidth/logicalWidth, this.screenHeight/(logicalHeight*2));
        this.logicalScale = s; this.originX = (this.screenWidth-logicalWidth*s)/2;
        this.content.scale.set(s); this.content.position.set(this.originX, 0);
        // Fixed-width frame ends preserve the beveled corners; only the middle stretches.
        const h = logicalHeight*s, edge = Math.min(34*s, this.screenWidth/2);
        this.backdrop.clear().rect(0, 0, this.screenWidth, h).fill(0x211811);
        this.place(this.left, 0, 0, edge, h);
        this.place(this.middle, edge, 0, this.screenWidth-2*edge, h);
        this.place(this.right, this.screenWidth-edge, 0, edge, h);
        this.separators.clear();
        this.fit(this.logo, 13, 5, 161, 62);
        this.fit(this.stairs, 183, 21, 30, 32);
        this.placeLabel(this.depthText, 219, 37, 91);
        if (compact) {
            this.placeLabel(this.levelText, 343.5, 37, 54);
            this.combat(381, 3); this.wealth(525, 3);
            this.progress(16, 72, 315);
            this.inventoryBounds = {x: 347, y: 89, width: 145, height: 47};
            this.characterBounds = {x: 501, y: 89, width: 145, height: 47};
            for (const x of [178, 312, 375, 519]) this.divider(x, 12, 50);
            this.separators.rect(14, 71, 632, 1).fill(0x987044);
            this.divider(338, 81, 51);
        } else {
            this.progress(319, 3, 310);
            this.placeLabel(this.levelText, 665, 37, 56);
            this.combat(705, 3); this.wealth(831, 3);
            this.inventoryBounds = {x: 943, y: 16, width: 121, height: 42};
            this.characterBounds = {x: 1068, y: 16, width: 121, height: 42};
            for (const x of [178, 311, 633, 697, 825, 939]) this.divider(x, 12, 50);
        }
        for (const [button, b] of [[this.inventory, this.inventoryBounds], [this.character, this.characterBounds]] as const) {
            this.layoutButton(button, b);
        }
        this.drawBars();
    }
    public get topHeight(): number { return (this.screenWidth < 900 ? 142 : 74)*this.logicalScale; }
    public containsScreenPoint(x: number, y: number): boolean {
        return x >= 0 && x < this.screenWidth && y >= 0 && y < this.topHeight;
    }
    public menuAt(x: number, y: number): HudMenu | undefined {
        if (!this.menusEnabled) return undefined;
        const localX = (x-this.originX)/this.logicalScale, localY = y/this.logicalScale;
        if (inside(this.inventoryBounds, localX, localY)) return "inventory";
        if (inside(this.characterBounds, localX, localY)) return "character";
        return undefined;
    }
    public setMenusEnabled(enabled: boolean): void {
        this.menusEnabled = enabled;
        for (const button of [this.inventory.root, this.character.root]) { button.alpha = enabled ? 1 : 0.4; button.cursor = enabled ? "pointer" : "default"; }
    }
    private drawBar(bar: Graphics, fraction: number, color: number): void {
        const w = this.barWidth;
        bar.clear().roundRect(0, 0, w, 16, 4).fill(0x0c111a).roundRect(0, 0, w, 16, 4).stroke({color:0xb78b50,width:1.5});
        if (fraction > 0) {
            const filled = (w-6)*fraction;
            bar.roundRect(3, 3, filled, 10, Math.min(2,filled/2)).fill(color);
            bar.rect(4, 4, Math.max(0,filled-2), 2).fill({color:0xffffff,alpha:0.19});
        }
    }
    private drawBars(): void {
        this.drawBar(this.healthBar, this.healthFraction, this.healthFraction > 0.6 ? 0x389447 : this.healthFraction > 0.3 ? 0xc28c39 : 0xb84038);
        this.drawBar(this.xpBar, this.xpFraction, 0x365eaf);
    }
    public setDepth(depth: number): void { this.write(this.depthText, depthLabel(depth)); }
    public setHealth(health: number, max: number): void {
        this.write(this.healthText, `${health}/${max}`);
        const f = Math.max(0,Math.min(1,health/Math.max(1,max)));
        if (f !== this.healthFraction) { this.healthFraction=f; this.drawBars(); }
    }
    public setLevel(level: number): void { this.write(this.levelText, `Lv ${level}`); }
    public setExperience(xp: number, max: number): void {
        this.write(this.experienceText, `${xp}/${max}`);
        const f = Math.max(0,Math.min(1,xp/Math.max(1,max)));
        if (f !== this.xpFraction) { this.xpFraction=f; this.drawBars(); }
    }
    public setCombatStats(attack: number|string, defense: number|string): void {
        this.write(this.attackText, String(attack)); this.write(this.defenseText, String(defense));
    }
    public setGold(gold: number): void { this.write(this.goldText, String(gold)); }
}

