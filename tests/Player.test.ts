import { Player } from "../src/entities/Player";

describe("Player", () => {
    test("starts at level one with zero experience", () => {
        const player = new Player(0, 0);

        expect(player.level).toBe(1);
        expect(player.experience).toBe(0);
        expect(player.experienceToNextLevel).toBe(10);
    });

    test("gains experience", () => {
        const player = new Player(0, 0);

        player.gainExperience(5);

        expect(player.level).toBe(1);
        expect(player.experience).toBe(5);
    });

    test("levels up when enough experience is gained", () => {
        const player = new Player(0, 0);

        player.gainExperience(10);

        expect(player.level).toBe(2);
        expect(player.experience).toBe(0);
        expect(player.experienceToNextLevel).toBe(20);
    });

    test("carries excess experience into the next level", () => {
        const player = new Player(0, 0);

        player.gainExperience(15);

        expect(player.level).toBe(2);
        expect(player.experience).toBe(5);
    });

    test("increases max health and heals on level up", () => {
        const player = new Player(0, 0);

        player.takeDamage(5);

        expect(player.health).toBe(5);

        player.gainExperience(10);

        expect(player.maxHealth).toBe(12);
        expect(player.health).toBe(12);
    });

    test("can gain multiple levels from one experience reward", () => {
        const player = new Player(0, 0);

        player.gainExperience(35);

        expect(player.level).toBe(3);
        expect(player.experience).toBe(5);
        expect(player.maxHealth).toBe(14);
    });
});

test("regenerates one health after five safe turns", () => {
    const player = new Player(0, 0);

    player.takeDamage(5);

    for (let i = 0; i < 5; i++) {
        player.completeTurn();
    }

    expect(player.health).toBe(6);
});

test("does not regenerate before five safe turns", () => {
    const player = new Player(0, 0);

    player.takeDamage(5);

    for (let i = 0; i < 4; i++) {
        player.completeTurn();
    }

    expect(player.health).toBe(5);
});

test("taking damage resets regeneration progress", () => {
    const player = new Player(0, 0);

    player.takeDamage(5);

    for (let i = 0; i < 4; i++) {
        player.completeTurn();
    }

    player.takeDamage(1);

    for (let i = 0; i < 4; i++) {
        player.completeTurn();
    }

    expect(player.health).toBe(4);

    player.completeTurn();

    expect(player.health).toBe(5);
});

test("does not regenerate above maximum health", () => {
    const player = new Player(0, 0);

    for (let i = 0; i < 10; i++) {
        player.completeTurn();
    }

    expect(player.health).toBe(
        player.maxHealth
    );
});