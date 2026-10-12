import { DiceRoll } from "../core/DiceRoll";

export class DiceSystem {
    public static roll(dice: DiceRoll): number {
        if (!Number.isInteger(dice.count) || dice.count < 1 ||
            !Number.isInteger(dice.sides) || dice.sides < 1 ||
            !Number.isInteger(dice.bonus)) {
            throw new Error("Invalid dice configuration");
        }

        let total = dice.bonus;

        for (let i = 0; i < dice.count; i++) {
            total += Math.floor(Math.random() * dice.sides) + 1;
        }

        return total;
    }

    public static minimum(dice: DiceRoll): number {
        return dice.count + dice.bonus;
    }

    public static maximum(dice: DiceRoll): number {
        return dice.count * dice.sides + dice.bonus;
    }

    public static average(dice: DiceRoll): number {
        return dice.count * (dice.sides + 1) / 2 + dice.bonus;
    }
}