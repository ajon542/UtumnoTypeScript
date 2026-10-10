import { Container, Graphics } from "pixi.js";
import { TILE_SIZE } from "../core/GameConfig";

export class PortalRenderer extends Container {
    constructor(x: number, y: number) {
        super();

        const portal = new Graphics();

        portal.circle(0, 0, TILE_SIZE * 0.4);
        portal.fill({ color: 0x9933ff, alpha: 0.35 });

        portal.circle(0, 0, TILE_SIZE * 0.3);
        portal.stroke({ color: 0xcc66ff, width: 3 });

        portal.circle(0, 0, TILE_SIZE * 0.15);
        portal.fill({ color: 0xdd99ff, alpha: 0.8 });

        this.position.set(
            (x + 0.5) * TILE_SIZE,
            (y + 0.5) * TILE_SIZE
        );

        this.zIndex = y - 0.1;
        this.addChild(portal);
    }
}