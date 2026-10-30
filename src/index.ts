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