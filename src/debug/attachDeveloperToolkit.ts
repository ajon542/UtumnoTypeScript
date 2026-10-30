import type { Application } from "pixi.js";
import type { Game } from "../core/Game";
import { DeveloperToolkit } from "./DeveloperToolkit";
import { GameAdapter } from "./GameAdapter";

/** Development-only overlay. The game never imports or owns this module. */
export function attachDeveloperToolkit(game: Game, app: Application): () => void {
    const adapter = new GameAdapter(game);
    const toolkit = new DeveloperToolkit(
        () => adapter.getGold(),
        amount => adapter.addGold(amount),
        amount => adapter.setGold(amount)
    );
    let wasRunning = false;
    const onKeyDown = (event: KeyboardEvent): void => {
        if (event.key === "F9" || (toolkit.isOpen && event.key === "Escape")) {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (!toolkit.isOpen) {
                adapter.clearInput();
                wasRunning = app.ticker.started;
                app.ticker.stop();
            }
            toolkit.toggle();
            if (!toolkit.isOpen && wasRunning) app.ticker.start();
            return;
        }
        if (toolkit.isOpen) {
            // Block gameplay input without blocking typing in the debug panel.
            const target = event.target;
            const isEditable =
                target instanceof HTMLInputElement ||
                target instanceof HTMLTextAreaElement ||
                target instanceof HTMLSelectElement ||
                (target instanceof HTMLElement && target.isContentEditable);

            if (!isEditable) {
                event.preventDefault();
            }

            event.stopImmediatePropagation();
        }
    };
    const onKeyUp = (event: KeyboardEvent): void => {
        if (!toolkit.isOpen) return;
        event.preventDefault();
        event.stopImmediatePropagation();
    };
    const onBlur = (): void => { adapter.clearInput(); };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur, true);
    return () => {
        window.removeEventListener("keydown", onKeyDown, true);
        window.removeEventListener("keyup", onKeyUp, true);
        window.removeEventListener("blur", onBlur, true);
        if (toolkit.isOpen && wasRunning) app.ticker.start();
        toolkit.destroy();
    };
}

