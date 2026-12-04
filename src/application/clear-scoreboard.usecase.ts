import { emptyScoreboard } from "../domain/scoreboard";
import { ClearScoreboardPorts } from "./clear-scoreboard.ports";

export interface ClearScoreboard {
  execute(): Promise<void>;
}

export class ClearScoreboardUseCase implements ClearScoreboard {
  private readonly ports: ClearScoreboardPorts;

  constructor({ scoreboard, handLock }: ClearScoreboardPorts) {
    this.ports = { scoreboard, handLock };
  }

  // Removes every score, ready for a new game. The hand is left as it is.
  async execute(): Promise<void> {
    const { scoreboard, handLock } = this.ports;

    await handLock.runExclusive(() => scoreboard.save(emptyScoreboard()));
  }
}
