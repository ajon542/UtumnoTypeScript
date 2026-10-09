import { 
    Application,
    Assets
 } from "pixi.js";
import { Game } from "./core/Game";

async function main(): Promise<void> {
    const app = new Application();

    await app.init({
        resizeTo: window,
        backgroundColor: 0x000000,
        antialias: false
    });

    document.body.appendChild(app.canvas);

    await Assets.load([
        "assets/sprites/player.png",
        "assets/tiles/floor.png",
        "assets/tiles/corridor.png",
        "assets/tiles/wall.png",
        "assets/sprites/rat.png",
        "assets/sprites/rat-down.png",
        "assets/sprites/rat-right.png",
        "assets/sprites/rat-left.png",
        "assets/sprites/rat-up.png",
    ]);
    new Game(app);
}

main();