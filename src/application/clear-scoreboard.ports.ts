import { Scoreboard } from "../domain/scoreboard";

// The current game's scores. Async, as a stored board would be written through I/O.
export interface Scores {
  save(board: Scoreboard): Promise<void>;
}

// Runs one change to the hand or the scoreboard at a time, so overlapping changes can't overwrite each other.
export interface HandLock {
  runExclusive<T>(change: () => Promise<T>): Promise<T>;
}

export interface ClearScoreboardPorts {
  scoreboard: Scores;
  handLock: HandLock;
}
