import { Scoreboard } from "../domain/scoreboard";

// The current game's scores. Async, as a stored board would be read and written through I/O.
export interface Scores {
  get(): Promise<Scoreboard>;
  save(board: Scoreboard): Promise<void>;
}

// Runs one change to the hand or the scoreboard at a time, so overlapping changes can't overwrite each other.
export interface HandLock {
  runExclusive<T>(change: () => Promise<T>): Promise<T>;
}

export interface RemoveFromScoreboardPorts {
  scoreboard: Scores;
  handLock: HandLock;
}
