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

    const walkingFrames = ["down", "left", "right", "up"].flatMap(direction =>
        Array.from({ length: 6 }, (_, i) => `assets/sprites/player-walk/${direction}-${i}.png`)
    );
    const attackFrames = ["down", "left", "right", "up"].flatMap(direction =>
        Array.from({ length: 6 }, (_, i) => `assets/sprites/player-attack/${direction}-${i}.png`)
    );
    await Assets.load([...walkingFrames, ...attackFrames,
        "assets/sprites/player.png",
        "assets/tiles/floor.png",
        "assets/tiles/corridor.png",
        "assets/tiles/wall.png",
        "assets/tiles/wall-edge-0.png",
        "assets/tiles/wall-edge-1.png",
        "assets/tiles/wall-edge-2.png",
        "assets/tiles/wall-edge-3.png",
        "assets/tiles/wall-edge-4.png",
        "assets/tiles/wall-edge-5.png",
        "assets/tiles/wall-edge-6.png",
        "assets/tiles/wall-edge-7.png",
        "assets/tiles/wall-edge-8.png",
        "assets/tiles/wall-edge-9.png",
        "assets/tiles/wall-edge-10.png",
        "assets/tiles/wall-edge-11.png",
        "assets/tiles/wall-edge-12.png",
        "assets/tiles/wall-edge-13.png",
        "assets/tiles/wall-edge-14.png",
        "assets/tiles/wall-edge-15.png",
        "assets/tiles/wall-step-right.png",
        "assets/tiles/wall-step-left.png",
        "assets/tiles/stairs-up.png",
        "assets/tiles/stairs-down.png",
        "assets/sprites/rat.png",
        "assets/sprites/rat-down.png",
        "assets/sprites/rat-right.png",
        "assets/sprites/rat-left.png",
        "assets/sprites/rat-up.png",
        "assets/sprites/goblin-down.png",
        "assets/sprites/goblin-right.png",
        "assets/sprites/goblin-left.png",
        "assets/sprites/goblin-up.png",
        "assets/sprites/orc-down.png",
        "assets/sprites/orc-right.png",
        "assets/sprites/orc-left.png",
        "assets/sprites/orc-up.png",
        "assets/sprites/loot-bag.png",
        "assets/sprites/treasure-chest.png",
    ]);
    new Game(app);
}

main();