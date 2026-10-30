import { PLAYER_STARTING_GOLD } from "../core/GameConfig";
import { Player } from "../entities/Player";

export function createStartingPlayer(x: number, y: number): Player {
    const player = new Player(x, y);
    player.addGold(PLAYER_STARTING_GOLD);
    return player;
}
