import { Application } from "pixi.js";
import { Game } from "./core/Game";

async function main(): Promise<void> {
    const app = new Application();

    await app.init({
        resizeTo: window,
        backgroundColor: 0x000000,
        antialias: false
    });

    document.body.appendChild(app.canvas);

    new Game(app);
}

main();