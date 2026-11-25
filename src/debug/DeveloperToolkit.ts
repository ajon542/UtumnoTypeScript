import { buildArenaControls, type ArenaControls } from "./ArenaControls";
import { TEST_STATUS_EFFECTS, type StatusTestingControls } from "./StatusTesting";

/** Development-only DOM overlay. Never constructed in production builds. */
export class DeveloperToolkit {
    private readonly root: HTMLDivElement;
    private readonly goldLabel: HTMLSpanElement;
    private readonly depthLabel: HTMLSpanElement;
    private readonly upButton: HTMLButtonElement;
    private readonly seedLabel: HTMLSpanElement;
    private readonly positionLabel: HTMLSpanElement;
    private readonly seedDepthInput: HTMLInputElement;
    private readonly seedNotice: HTMLDivElement;
    private readonly reloadSeedButton: HTMLButtonElement;
    private readonly itemPicker: HTMLSelectElement;
    private readonly itemPreview: HTMLDivElement;
    private readonly itemNotice: HTMLDivElement;
    private readonly statusPreview: HTMLDivElement;
    private readonly tabButtons: HTMLButtonElement[] = [];
    private readonly tabPanels: HTMLElement[] = [];
    private selectedTab = 0;
    private readonly refreshArena: () => void;
    public isOpen = false;

    constructor(private readonly getGold: () => number, private readonly addGold: (amount: number) => void,
        private readonly setGold: (amount: number) => void,
        private readonly getRoomLabelsEnabled: () => boolean,
        private readonly setRoomLabelsEnabled: (enabled: boolean) => void,
        private readonly getDepth: () => number,
        private readonly changeDepth: (change: number) => void,
        private readonly getPlayerLevel: () => number,
        private readonly setPlayerLevel: (level: number) => void,
        private readonly restoreHealth: () => void,
        private readonly restockShops: () => void,
        private readonly getTestableItems: () => readonly {id: number; name: string; category: "potion" | "scroll"}[],
        private readonly getItemTestingState: (kindId: number) => {displayName: string; state: "unknown" | "tried" | "identified"; quantity: number} | null,
        private readonly giveTestItem: (kindId: number) => boolean,
        private readonly resetItemKnowledge: () => void,
        private readonly getLevelSeed: () => number | null = () => null,
        private readonly loadSeededLevel: (depth: number, seed?: number) => void = () => undefined,
        private readonly getPlayerPosition: () => {x: number; y: number} | null = () => null,
        private readonly statusTesting?: StatusTestingControls,
        private readonly getMonsterCoverage: () => string = () => "",
        private readonly arenaControls?: ArenaControls) {
        this.root = document.createElement("div");
        this.root.id = "utumno-dev-toolkit";
        this.root.style.cssText = "position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;background:#05080dcc;font:15px monospace;color:#f0dfbd";
        // Keep all feedback scoped to the development-only overlay.
        const style = document.createElement("style");
        style.textContent = `
            #utumno-dev-toolkit button:not(:disabled):hover { filter: brightness(1.18); }
            #utumno-dev-toolkit button:not(:disabled):active { transform: translateY(2px); filter: brightness(1.4); }
            #utumno-dev-toolkit button:disabled { cursor: not-allowed !important; }
            #utumno-dev-toolkit button:focus-visible { outline: 2px solid #f2c879; outline-offset: 2px; }
            #utumno-dev-toolkit button.dev-click-feedback { animation: utumno-dev-click 400ms ease-out; }
            @keyframes utumno-dev-click {
                0% { filter: brightness(1.65); box-shadow: 0 0 0 2px #f2c879; }
                100% { filter: none; box-shadow: none; }
            }
        `;
        this.root.append(style);
        this.root.addEventListener("click", event => {
            const target = event.target;
            if (!(target instanceof HTMLElement)) return;
            const button = target.closest("button");
            if (!button || button.disabled) return;
            // Restart the flash even for rapid repeated clicks. No delayed game actions.
            button.classList.remove("dev-click-feedback");
            void button.offsetWidth;
            button.classList.add("dev-click-feedback");
        }, true);
        const panel = document.createElement("div");
        panel.style.cssText = "width:min(620px,90vw);box-sizing:border-box;max-height:85vh;overflow-y:auto;background:#18202b;border:2px solid #9d7948;padding:22px;box-shadow:0 12px 45px #000;border-radius:8px";
        const title = document.createElement("h2");
        title.textContent = "UTUMNO  /  DEVELOPER TOOLKIT";
        title.style.cssText = "font-size:18px;color:#f2c879;margin:0 0 6px";
        panel.append(title);
        const subtitle = document.createElement("p");
        subtitle.textContent = "Development tools  /  F9 or Esc to close";
        subtitle.style.cssText = "font-size:12px;color:#9da8b8;margin:0 0 20px";
        panel.append(subtitle);
        this.goldLabel = document.createElement("span");
        this.goldLabel.style.cssText = "display:block;margin-bottom:15px";

        this.depthLabel = document.createElement("span");
        this.depthLabel.style.cssText = "display:block;margin-bottom:10px";
        panel.append(this.depthLabel);
        const tabs = document.createElement("div");
        tabs.setAttribute("role", "tablist");
        tabs.setAttribute("aria-label", "Developer toolkit sections");
        tabs.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 16px";
        panel.append(tabs);
        for (const [index, label] of ["Dungeon", "Player", "Items", "Status Effects", "Arena"].entries()) {
            const button = document.createElement("button");
            button.type = "button";
            button.id = `dev-tab-${index}`;
            button.textContent = label;
            button.setAttribute("role", "tab");
            button.setAttribute("aria-controls", `dev-panel-${index}`);
            button.addEventListener("click", () => this.selectTab(index));
            const section = document.createElement("section");
            section.id = `dev-panel-${index}`;
            section.setAttribute("role", "tabpanel");
            section.setAttribute("aria-labelledby", button.id);
            this.tabButtons.push(button);
            this.tabPanels.push(section);
            tabs.append(button);
            panel.append(section);
        }
        const [dungeonTab, playerTab, itemsTab, statusTab, arenaTab] = this.tabPanels;
        playerTab.append(this.goldLabel);
        const depthButtons = document.createElement("div");
        depthButtons.style.cssText = "display:flex;gap:8px;margin-bottom:16px";
        const makeDepthButton = (label: string, change: number): HTMLButtonElement => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = label;
            button.style.cssText = "background:#334052;color:#fff0ce;border:1px solid #8a754f;padding:9px 12px;cursor:pointer;border-radius:4px;font:inherit";
            button.addEventListener("click", () => { this.changeDepth(change); this.refresh(); });
            depthButtons.append(button);
            return button;
        };
        this.upButton = makeDepthButton("Go Up One Level", -1);
        makeDepthButton("Go Down One Level", 1);
        dungeonTab.append(depthButtons);
        const seedSection = document.createElement("section");
        seedSection.style.cssText = "border:1px solid #59606b;border-radius:4px;padding:10px;margin-bottom:16px";
        this.seedLabel = document.createElement("span");
        this.seedLabel.style.cssText = "display:block;margin-bottom:8px";
        this.seedLabel.setAttribute("data-testid", "level-seed");
        this.positionLabel = document.createElement("span");
        this.positionLabel.style.cssText = "display:block;margin-bottom:8px";
        this.positionLabel.setAttribute("data-testid", "player-position");
        // Keep coordinates and seed visible regardless of the selected tab.
        panel.insertBefore(this.seedLabel, tabs);
        panel.insertBefore(this.positionLabel, tabs);
        const seedForm = document.createElement("form");
        seedForm.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px";
        this.seedDepthInput = document.createElement("input");
        this.seedDepthInput.type = "number";
        this.seedDepthInput.min = "1";
        const position = this.getPlayerPosition();
        this.positionLabel.textContent = position === null
            ? "Player position: unavailable"
            : `Player position: X: ${position.x}, Y: ${position.y}`;
        this.seedDepthInput.placeholder = "Depth";
        this.seedDepthInput.setAttribute("aria-label", "Dungeon depth to load");
        this.seedDepthInput.style.cssText = "width:90px;background:#0c131c;color:white;border:1px solid #8a754f;padding:9px;font:inherit";
        const seedInput = document.createElement("input");
        seedInput.type = "text";
        seedInput.inputMode = "numeric";
        seedInput.pattern = "[0-9]*";
        seedInput.placeholder = "Seed (blank = random)";
        seedInput.setAttribute("aria-label", "Level seed");
        seedInput.style.cssText = "flex:1;min-width:0;background:#0c131c;color:white;border:1px solid #8a754f;padding:9px;font:inherit";
        const seedSubmit = document.createElement("button");
        seedSubmit.type = "submit";
        seedSubmit.textContent = "Load level";
        seedSubmit.style.cssText = "background:#6b5633;color:white;border:1px solid #b89657;padding:9px;cursor:pointer;font:inherit";
        seedForm.append(this.seedDepthInput, seedInput, seedSubmit);
        this.seedNotice = document.createElement("div");
        this.seedNotice.style.cssText = "color:#c4e6ae;font-size:12px;margin-top:7px";
        this.seedNotice.setAttribute("aria-live", "polite");
        seedForm.addEventListener("submit", event => {
            event.preventDefault();
            const depthText = this.seedDepthInput.value.trim();
            const depth = depthText === "" ? Math.max(1, this.getDepth()) : Number(depthText);
            if (!Number.isSafeInteger(depth) || depth < 1) {
                this.seedNotice.textContent = "Depth must be a whole number of 1 or more.";
                return;
            }
            const seedText = seedInput.value.trim();
            const seed = seedText === "" ? undefined : Number(seedText);
            if (seed !== undefined && (!/^[0-9]+$/.test(seedText) || !Number.isSafeInteger(seed) || seed > 0xFFFFFFFF)) {
                this.seedNotice.textContent = "Seed must be a whole number from 0 to 4294967295.";
                return;
            }
            this.loadSeededLevel(depth, seed);
            this.seedNotice.textContent = `Loaded depth ${depth} with seed ${this.getLevelSeed() ?? "none"}.`;
            seedInput.value = "";
            this.refresh();
        });
        seedSection.append(seedForm);
        this.reloadSeedButton = document.createElement("button");
        this.reloadSeedButton.type = "button";
        this.reloadSeedButton.textContent = "Regenerate current level from seed";
        this.reloadSeedButton.style.cssText = "background:#334052;color:#fff0ce;border:1px solid #8a754f;padding:9px 12px;cursor:pointer;border-radius:4px;font:inherit";
        this.reloadSeedButton.addEventListener("click", () => {
            const seed = this.getLevelSeed();
            if (seed === null) return;
            this.loadSeededLevel(this.getDepth(), seed);
            this.seedNotice.textContent = `Regenerated depth ${this.getDepth()} with seed ${seed}.`;
            this.refresh();
        });
        seedSection.append(this.reloadSeedButton, this.seedNotice);
        dungeonTab.append(seedSection);
        const buttons = document.createElement("div");
        buttons.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin-bottom:15px";
        const makeButton = (label: string, action: () => void) => {
            const button = document.createElement("button");
            button.textContent = label;
            button.type = "button";
            button.style.cssText = "background:#334052;color:#fff0ce;border:1px solid #8a754f;padding:9px 12px;cursor:pointer;border-radius:4px;font:inherit";
            button.addEventListener("click", () => { action(); this.refresh(); });
            buttons.append(button);
        };
        makeButton("+1,000 gold", () => this.addGold(1000));
        makeButton("+10,000 gold", () => this.addGold(10000));
        makeButton("Reset to 100", () => this.setGold(100));
        makeButton("Restore full HP", () => this.restoreHealth());
        makeButton("Restock All Shops", () => this.restockShops());
        playerTab.append(buttons);
        const levelForm = document.createElement("form");
        levelForm.style.cssText = "display:flex;gap:8px;margin:10px 0";
        const levelInput = document.createElement("input");
        levelInput.type = "number"; levelInput.min = "1"; levelInput.max = "50";
        levelInput.placeholder = "Character level (1–50)";
        levelInput.style.cssText = "flex:1;min-width:0;background:#0c131c;color:white;padding:9px";
        const levelButton = document.createElement("button");
        levelButton.type = "submit"; levelButton.textContent = "Set level";
        levelButton.style.cssText = "background:#6b5633;color:white;padding:9px";
        levelForm.append(levelInput, levelButton);
        levelForm.addEventListener("submit", event => {
            event.preventDefault();
            const level = Number(levelInput.value);
            if (Number.isSafeInteger(level) && level >= 1 && level <= 50) {
                this.setPlayerLevel(level); this.refresh(); levelInput.value = "";
            }
        });
        playerTab.append(levelForm);
        const roomRow = document.createElement("label");
        roomRow.style.cssText = "display:flex;gap:10px;align-items:center;margin:12px 0 18px;cursor:pointer";
        const roomToggle = document.createElement("input");
        roomToggle.type = "checkbox";
        roomToggle.checked = this.getRoomLabelsEnabled();
        roomToggle.addEventListener("change", () => this.setRoomLabelsEnabled(roomToggle.checked));
        roomRow.append(roomToggle, document.createTextNode("Show room type labels (close F9 to inspect)"));
        dungeonTab.append(roomRow);
        const form = document.createElement("form");
        form.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap";
        const input = document.createElement("input");
        input.type = "text";
        input.inputMode = "numeric";
        input.pattern = "[0-9]*";
        input.placeholder = "Exact gold amount";
        input.setAttribute("aria-label", "Exact gold amount");
        input.style.cssText = "background:#0c131c;color:white;border:1px solid #8a754f;padding:9px;min-width:0;flex:1;font:inherit";
        const submit = document.createElement("button");
        submit.type = "submit";
        submit.textContent = "Set gold";
        submit.style.cssText = "background:#6b5633;color:white;border:1px solid #b89657;padding:9px;cursor:pointer;font:inherit";
        form.append(input, submit);
        form.addEventListener("submit", event => {
            event.preventDefault();
            const value = Number(input.value);
            if (input.value.trim() !== "" && Number.isSafeInteger(value) && value >= 0) {
                this.setGold(value);
                this.refresh();
                input.value = "";
            }
        });
        playerTab.append(form);
        // Item testing is intentionally on the existing F9 menu: real items,
        // real per-character knowledge, no simulated consumable state.
        const itemSection = document.createElement("section");
        itemSection.style.cssText = "border-top:1px solid #59606b;padding-top:14px;margin-top:16px";
        const itemHeading = document.createElement("h3");
        itemHeading.textContent = "ITEM TESTING / POTIONS & SCROLLS";
        itemHeading.style.cssText = "font-size:14px;color:#f2c879;margin:0 0 8px";
        itemSection.append(itemHeading);
        const itemHelp = document.createElement("p");
        itemHelp.textContent = "Select the actual kind for testing. Its current in-game appearance is shown below.";
        itemHelp.style.cssText = "font-size:12px;color:#aab2c0;margin:0 0 9px";
        itemSection.append(itemHelp);
        this.itemPicker = document.createElement("select");
        this.itemPicker.setAttribute("aria-label", "Select real potion or scroll type");
        this.itemPicker.style.cssText = "width:100%;background:#0c131c;color:#fff0ce;border:1px solid #8a754f;padding:9px;font:inherit";
        for (const kind of this.getTestableItems()) {
            const option = document.createElement("option");
            option.value = String(kind.id);
            option.textContent = kind.name;
            this.itemPicker.append(option);
        }
        this.itemPicker.addEventListener("change", () => this.refresh());
        itemSection.append(this.itemPicker);
        this.itemPreview = document.createElement("div");
        this.itemPreview.style.cssText = "background:#0c131c;border:1px solid #576170;border-radius:4px;margin:9px 0;padding:10px;white-space:pre-wrap;line-height:1.5";
        this.itemPreview.setAttribute("aria-live", "polite");
        itemSection.append(this.itemPreview);
        const itemButtons = document.createElement("div");
        itemButtons.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
        const makeItemButton = (label: string, action: () => void) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = label;
            button.style.cssText = "background:#334052;color:#fff0ce;border:1px solid #8a754f;padding:9px 12px;cursor:pointer;border-radius:4px;font:inherit";
            button.addEventListener("click", () => { action(); this.refresh(); });
            itemButtons.append(button);
        };
        this.itemNotice = document.createElement("div");
        this.itemNotice.style.cssText = "color:#c4e6ae;font-size:12px;margin-top:7px";
        this.itemNotice.setAttribute("aria-live", "polite");
        makeItemButton("Give selected", () => {
            const kindId = Number(this.itemPicker.value);
            if (this.giveTestItem(kindId)) this.itemNotice.textContent = "Added item to inventory. Close F9 to use it.";
            else this.itemNotice.textContent = "Unable to create selected item.";
        });
        makeItemButton("Give Identify Scroll", () => {
            if (this.giveTestItem(176)) this.itemNotice.textContent = "Identify scroll added to inventory.";
        });
        makeItemButton("Reset knowledge", () => {
            this.resetItemKnowledge();
            this.itemNotice.textContent = "All consumable identities forgotten; appearances remain unchanged.";
        });
        itemSection.append(itemButtons, this.itemNotice);
        itemsTab.append(itemSection);
        const statusHelp = document.createElement("p");
        statusHelp.textContent = "Apply real gameplay conditions. Durations stack on repeated clicks. Timers are paused while F9 is open. Poison can kill; clear effects or restore HP before it is too late.";
        statusHelp.style.cssText = "font-size:12px;color:#aab2c0;line-height:1.5;margin:0 0 12px";
        statusTab.append(statusHelp);
        const durationRow = document.createElement("label");
        durationRow.textContent = "Duration (seconds): ";
        durationRow.style.cssText = "display:flex;align-items:center;gap:8px;margin:0 0 12px";
        const duration = document.createElement("input");
        duration.type = "number";
        duration.min = "1";
        duration.max = "60";
        duration.step = "1";
        duration.value = "30";
        duration.style.cssText = "width:80px;background:#0c131c;color:white;border:1px solid #8a754f;padding:9px;font:inherit";
        durationRow.append(duration);
        statusTab.append(durationRow);
        const statusButtons = document.createElement("div");
        statusButtons.style.cssText = "display:flex;flex-wrap:wrap;gap:8px";
        const statusNotice = document.createElement("div");
        statusNotice.setAttribute("aria-live", "polite");
        statusNotice.style.cssText = "color:#c4e6ae;font-size:12px;margin-top:10px";
        const statusButton = (label: string, action: () => void): void => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = label;
            button.style.cssText = "background:#334052;color:#fff0ce;border:1px solid #8a754f;padding:9px 12px;cursor:pointer;border-radius:4px;font:inherit";
            button.disabled = !this.statusTesting;
            button.addEventListener("click", () => { action(); this.refresh(); });
            statusButtons.append(button);
        };
        for (const effect of TEST_STATUS_EFFECTS) {
            statusButton(`Apply ${effect.label}`, () => {
                const seconds = Number(duration.value);
                statusNotice.textContent = this.statusTesting?.apply(effect.id, seconds) ?? "Status testing unavailable.";
            });
        }
        statusButton("Clear all status effects", () => {
            this.statusTesting?.clear();
            statusNotice.textContent = "Cleared active conditions (HP and drained attributes unchanged).";
        });
        statusButton("Restore full HP", () => { this.restoreHealth(); statusNotice.textContent = "Restored HP."; });
        this.statusPreview = document.createElement("div");
        this.statusPreview.style.cssText = "background:#0c131c;border:1px solid #576170;border-radius:4px;margin:12px 0;padding:10px;line-height:1.5";
        this.statusPreview.setAttribute("aria-live", "polite");
        statusTab.append(statusButtons, this.statusPreview, statusNotice);
        this.refreshArena = buildArenaControls(arenaTab, this.arenaControls, () => this.refresh());
        this.selectTab(this.selectedTab);
        const note = document.createElement("p");
        note.textContent = "Development build only. More tools will be added as needed.";
        note.style.cssText = "color:#9da8b8;font-size:11px;margin:20px 0 0";
        panel.append(note);
        this.root.append(panel);
        document.body.append(this.root);
    }
    private selectTab(index: number): void {
        this.selectedTab = index;
        this.tabButtons.forEach((button, i) => {
            const active = i === index;
            button.setAttribute("aria-selected", String(active));
            button.tabIndex = active ? 0 : -1;
            button.style.cssText = `flex:1 1 auto;background:${active ? "#78562e" : "#334052"};color:#fff0ce;border:1px solid ${active ? "#f2c879" : "#8a754f"};padding:9px 10px;cursor:pointer;border-radius:4px;font:inherit`;
            this.tabPanels[i].hidden = !active;
        });
    }
    public destroy(): void { this.root.remove(); }
    public toggle(): void {
        this.isOpen = !this.isOpen;
        this.root.style.display = this.isOpen ? "flex" : "none";
        if (this.isOpen) {
            this.refresh();
            this.tabButtons[this.selectedTab].focus();
        }
    }
    private refresh(): void {
        this.refreshArena();
        if (this.arenaControls) this.tabPanels[0].inert = this.arenaControls.active();
        this.statusPreview.textContent = this.statusTesting?.describe() ?? "Status testing unavailable.";
        this.goldLabel.textContent = `Current gold: ${this.getGold().toLocaleString()}`;
        this.depthLabel.textContent = `Current dungeon depth: ${this.getDepth()} | Character level: ${this.getPlayerLevel()}${this.getMonsterCoverage() ? ` | ${this.getMonsterCoverage()}` : ""}`;
        this.upButton.disabled = this.getDepth() <= 1;
        this.upButton.style.opacity = this.upButton.disabled ? "0.45" : "1";
        const seed = this.getLevelSeed();
        this.seedLabel.textContent = seed === null
            ? "Current level seed: none (town)"
            : `Current level seed: ${seed}  (depth ${this.getDepth()})`;
        const position = this.getPlayerPosition();
        this.positionLabel.textContent = position === null
            ? "Player position: unavailable"
            : `Player position: X: ${position.x}, Y: ${position.y}`;
        this.seedDepthInput.placeholder = `Depth (${Math.max(1, this.getDepth())})`;
        this.reloadSeedButton.disabled = seed === null;
        this.reloadSeedButton.style.opacity = this.reloadSeedButton.disabled ? "0.45" : "1";
        // Keep the entire selector in sync with discoveries made during play.
        for (const option of Array.from(this.itemPicker.options)) {
            const state = this.getItemTestingState(Number(option.value));
            const kind = this.getTestableItems().find(candidate => candidate.id === Number(option.value));
            if (state && kind) option.textContent = `${state.displayName}  [DEV: ${kind.name}]`;
        }
        const itemState = this.getItemTestingState(Number(this.itemPicker.value));
        this.itemPreview.textContent = itemState
            ? `In-game name: ${itemState.displayName}\nKnowledge: ${itemState.state}  |  In inventory: ${itemState.quantity}`
            : "No item selected.";
    }
}

