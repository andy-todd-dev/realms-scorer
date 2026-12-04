import { HandScore } from "./score";
import {
  emptyScoreboard,
  samePlayer,
  ScoreboardEntry,
  withEntry,
  withoutPlayer,
} from "./scoreboard";

const entry = (player: string, total: number): ScoreboardEntry => {
  const score: HandScore = {
    cards: [],
    base: total,
    bonus: 0,
    penalty: 0,
    total,
  };

  return { player, hand: { cardIds: [], choices: {} }, score };
};

describe("emptyScoreboard", () => {
  it("has no entries", () => {
    expect(emptyScoreboard()).toEqual([]);
  });
});

describe("samePlayer", () => {
  it("ignores case and surrounding spaces", () => {
    expect(samePlayer(" cai ", "Cai")).toBe(true);
  });

  it("tells different names apart", () => {
    expect(samePlayer("Cai", "Caitlin")).toBe(false);
  });
});

describe("withEntry", () => {
  it("adds a new player at the end", () => {
    const beth = entry("Beth", 142);
    const cai = entry("Cai", 118);

    expect(withEntry([beth], cai)).toEqual([beth, cai]);
  });

  it("replaces the same player's earlier score in its place", () => {
    const beth = entry("Beth", 142);
    const dee = entry("Dee", 90);
    const newCai = entry("cai", 120);

    expect(withEntry([beth, entry("Cai", 118), dee], newCai)).toEqual([
      beth,
      newCai,
      dee,
    ]);
  });
});

describe("withoutPlayer", () => {
  it("removes the player, matching as samePlayer does", () => {
    const beth = entry("Beth", 142);

    expect(withoutPlayer([beth, entry("Cai", 118)], "CAI")).toEqual([beth]);
  });

  it("leaves the board unchanged when the player isn't on it", () => {
    const board = [entry("Beth", 142)];

    expect(withoutPlayer(board, "Cai")).toBe(board);
  });
});
