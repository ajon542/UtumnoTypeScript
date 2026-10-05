import { Application, Container } from "pixi.js";
import { DungeonGenerator } from "./dungeon/DungeonGenerator";
import { Player } from "./entities/Player";
import { DungeonRenderer } from "./rendering/DungeonRenderer";
import { EntityRenderer } from "./rendering/EntityRenderer";
import { MovementSystem } from "./systems/MovementSystem";
import { Camera } from "./rendering/Camera";

async function main(): Promise<void> {
    const app = new Application();

    await app.init({
        resizeTo: window,
        backgroundColor: 0x000000,
        antialias: false
    });

    document.body.appendChild(app.canvas);

    const generator = new DungeonGenerator();

    const level = generator.generate(
        60,
        40,
        1
    );

    const firstRoom = level.rooms[0];

    if (!firstRoom) {
        throw new Error("Dungeon generation produced no rooms.");
    }

    const player = new Player(
        firstRoom.centerX,
        firstRoom.centerY
    );

    const movementSystem = new MovementSystem(level);

    const dungeonRenderer = new DungeonRenderer(level);
    const playerRenderer = new EntityRenderer(player);

    const world = new Container();

    world.addChild(dungeonRenderer);
    world.addChild(playerRenderer);

    app.stage.addChild(world);

    const camera = new Camera(world, player);

    camera.update(
        app.screen.width,
        app.screen.height
    );

    window.addEventListener("keydown", (event: KeyboardEvent) => {
        let moved = false;

        switch (event.key.toLowerCase()) {
            case "w":
                moved = movementSystem.move(player, 0, -1);
                break;

            case "s":
                moved = movementSystem.move(player, 0, 1);
                break;

            case "a":
                moved = movementSystem.move(player, -1, 0);
                break;

            case "d":
                moved = movementSystem.move(player, 1, 0);
                break;
        }

        if (moved) {
            playerRenderer.updatePosition();

            camera.update(
                app.screen.width,
                app.screen.height
            );
        }
    });
}

main();