import { Application, Container } from "pixi.js";
import { DungeonGenerator } from "../dungeon/DungeonGenerator";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { Player } from "../entities/Player";
import { Camera } from "../rendering/Camera";
import { DungeonRenderer } from "../rendering/DungeonRenderer";
import { EntityRenderer } from "../rendering/EntityRenderer";
import { MovementSystem } from "../systems/MovementSystem";
import { HudRenderer } from "../rendering/HudRenderer";

export class Game {
    private readonly world = new Container();
    private readonly generator = new DungeonGenerator();
    private readonly hud = new HudRenderer();

    private level!: DungeonLevel;
    private player!: Player;
    private playerRenderer!: EntityRenderer;
    private movementSystem!: MovementSystem;
    private camera!: Camera;

    private depth = 1;

    constructor(
        private readonly app: Application
    ) {
        this.app.stage.addChild(this.world);
        this.app.stage.addChild(this.hud);

        this.loadLevel(this.depth);
        this.setupInput();
    }

    private loadLevel(
        depth: number,
        enteringFrom: "up" | "down" = "up"
    ): void {
        this.world.removeChildren();

        this.level = this.generator.generate(
            60,
            40,
            depth
        );
        this.hud.setDepth(depth);

        const spawnRoom =
            enteringFrom === "up"
                ? this.level.rooms[0]
                : this.level.rooms[this.level.rooms.length - 1];

        if (!spawnRoom) {
            throw new Error("Dungeon generation produced no rooms.");
        }

        this.player = new Player(
            spawnRoom.centerX,
            spawnRoom.centerY
        );

        this.movementSystem = new MovementSystem(this.level);

        const dungeonRenderer =
            new DungeonRenderer(this.level);

        this.playerRenderer =
            new EntityRenderer(this.player);

        this.world.addChild(dungeonRenderer);
        this.world.addChild(this.playerRenderer);

        this.camera = new Camera(
            this.world,
            this.player
        );

        this.camera.update(
            this.app.screen.width,
            this.app.screen.height
        );
    }

    private setupInput(): void {
        window.addEventListener(
            "keydown",
            (event: KeyboardEvent) => {
                this.handleKeyDown(event);
            }
        );
    }

    private handleKeyDown(event: KeyboardEvent): void {
        let moved = false;

        switch (event.key.toLowerCase()) {
            case "w":
                moved = this.movementSystem.move(
                    this.player,
                    0,
                    -1
                );
                break;

            case "s":
                moved = this.movementSystem.move(
                    this.player,
                    0,
                    1
                );
                break;

            case "a":
                moved = this.movementSystem.move(
                    this.player,
                    -1,
                    0
                );
                break;

            case "d":
                moved = this.movementSystem.move(
                    this.player,
                    1,
                    0
                );
                break;
        }

        if (!moved) {
            return;
        }

        this.playerRenderer.updatePosition();

        this.camera.update(
            this.app.screen.width,
            this.app.screen.height
        );

        this.checkStairs();
    }

    private checkStairs(): void {
        const tile = this.level.getTile(
            this.player.x,
            this.player.y
        );

        if (!tile) {
            return;
        }

        if (tile.type === TileType.StairsDown) {
            this.depth++;

            this.loadLevel(
                this.depth,
                "up"
            );

            return;
        }

        if (
            tile.type === TileType.StairsUp &&
            this.depth > 1
        ) {
            this.depth--;

            this.loadLevel(
                this.depth,
                "down"
            );
        }
    }
}