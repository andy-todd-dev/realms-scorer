import { withoutPlayer } from "../domain/scoreboard";
import { RemoveFromScoreboardPorts } from "./remove-from-scoreboard.ports";

export interface RemoveFromScoreboard {
  execute(player: string): Promise<void>;
}

export class RemoveFromScoreboardUseCase implements RemoveFromScoreboard {
  private readonly ports: RemoveFromScoreboardPorts;

  constructor({ scoreboard, handLock }: RemoveFromScoreboardPorts) {
    this.ports = { scoreboard, handLock };
  }

  // Removes the player's score from the current game. A player who isn't on the board changes nothing.
  async execute(player: string): Promise<void> {
    const { scoreboard, handLock } = this.ports;

    await handLock.runExclusive(async () => {
      const board = await scoreboard.get();
      const updated = withoutPlayer(board, player);

      if (updated !== board) {
        await scoreboard.save(updated);
      }
    });
  }
}
