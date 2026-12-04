import { Hand } from "./hand";
import { HandScore } from "./score";

// One player's score in the current game, with the hand it came from, both as they were when it was added.
export type ScoreboardEntry = {
  readonly player: string;
  readonly hand: Hand;
  readonly score: HandScore;
};

// The current game's scores, in the order they were added. One entry per player.
export type Scoreboard = readonly ScoreboardEntry[];

export function emptyScoreboard(): Scoreboard {
  return [];
}

// Names match ignoring case and surrounding spaces, so "cai " is the same player as "Cai".
export function samePlayer(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

// Adds the entry, replacing the player's earlier score in this game, if any, in its place.
export function withEntry(
  board: Scoreboard,
  entry: ScoreboardEntry,
): Scoreboard {
  const index = board.findIndex((e) => samePlayer(e.player, entry.player));

  return index === -1
    ? [...board, entry]
    : board.map((e, i) => (i === index ? entry : e));
}

// Removing a player who isn't on the board changes nothing.
export function withoutPlayer(board: Scoreboard, player: string): Scoreboard {
  return board.some((e) => samePlayer(e.player, player))
    ? board.filter((e) => !samePlayer(e.player, player))
    : board;
}
