jest.mock("pixi.js", () => ({
    Application: class {}, Container: class {}, Graphics: class {}, Sprite: class {},
    Text: class {}, Texture: class {}, Assets: {}, Rectangle: class {},
    AnimatedSprite: class {}, Ticker: class {}
}));

import { Game } from "../src/core/Game";
import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { PlayerCombatSystem } from "../src/systems/PlayerCombatSystem";
import { GroundItemSystem } from "../src/systems/GroundItemSystem";

describe("M2.39.48b4 fear attack feedback", () => {
    afterEach(() => jest.restoreAllMocks());

    test("fear spends the attempted attack action, displays a notice, and does not animate or roll damage", () => {
        const game = Object.create(Game.prototype) as any;
        const player = new Player(3, 3);
        const monster = new Monster(4, 3, MonsterType.NoviceWarrior, 1);
        const health = monster.health;
        const drop = jest.fn();
        const attack = jest.fn();
        const notice = jest.fn();
        game.player = player;
        game.monsters = [monster];
        game.depth = 1;
        game.playerActionClock = new PlayerActionClock();
        game.playerCombatSystem = new PlayerCombatSystem({ drop } as unknown as GroundItemSystem);
        game.playerRenderer = { setDirection: jest.fn(), playAttack: attack };
        game.hud = { showItemNotice: notice };
        player.applyOriginalSpellStatus("SCARE", 4);
        const random = jest.spyOn(Math, "random").mockReturnValue(0.07);

        game.movePlayer(1, 0);
        expect(notice.mock.calls).toEqual([["FEARED — Cannot attack! Retreat or remove fear."]]);
        expect(attack.mock.calls.length).toBe(0);
        expect(random.mock.calls.length).toBe(0);
        expect(monster.health).toBe(health);
        expect(drop.mock.calls.length).toBe(0);
        expect(game.playerActionClock.waitMs).toBeGreaterThan(0);
        expect([player.x, player.y]).toEqual([3, 3]);

        // Held movement must not repeatedly display a notice before another action is available.
        game.movePlayer(1, 0);
        expect(notice.mock.calls.length).toBe(1);

        // After fear and cooldown expire, an ordinary missed attack still animates.
        player.updateMonsterStatuses(10_000);
        game.playerActionClock.update(10_000);
        game.playerCombatSystem.update(10_000);
        game.movePlayer(1, 0);
        expect(attack.mock.calls.length).toBe(1);
        expect(notice.mock.calls.length).toBe(1);
        expect(monster.health).toBe(health);
    });
});
