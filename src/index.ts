import { Application, Text } from "pixi.js";

async function main(): Promise<void> {
    const app = new Application();

    await app.init({
        resizeTo: window,
        backgroundColor: 0x111111,
        antialias: false
    });

    document.body.appendChild(app.canvas);

    const title = new Text({
        text: "DEPTHS",
        style: {
            fill: 0xffffff,
            fontSize: 48
        }
    });

    title.anchor.set(0.5);

    title.position.set(
        app.screen.width / 2,
        app.screen.height / 2
    );

    app.stage.addChild(title);
}

main();