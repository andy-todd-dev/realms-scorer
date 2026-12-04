import { Card, CardId } from "../domain/card";
import { emptyHand, Hand } from "../domain/hand";
import { HandScore } from "../domain/score";
import { Scoreboard, ScoreboardEntry } from "../domain/scoreboard";
import { Variant } from "../domain/variant";
import { AddHandToScoreboardUseCase } from "./add-hand-to-scoreboard.usecase";
import { catalogOf, handState } from "./testing/hand-state";

const card = (id: string, suit: Card["suit"], baseStrength: number): Card => ({
  id,
  name: id,
  suit,
  baseStrength,
});

// Clears the penalty on a Flood in the hand of the player's choice.
const island: Card = {
  ...card("island", "flood", 14),
  choice: { kind: "cardInHand", from: [{ suit: "flood" }] },
};
const deck = [island, card("swamp", "flood", 18), card("king", "leader", 8)];

const variant: Variant = {
  id: "variant",
  name: "Variant",
  deckId: "deck",
  handSize: 7,
  preScoring: [],
};

const handOf = (...cardIds: CardId[]): Hand => ({ cardIds, choices: {} });

const entry = (player: string, total: number): ScoreboardEntry => {
  const score: HandScore = {
    cards: [],
    base: total,
    bonus: 0,
    penalty: 0,
    total,
  };

  return { player, hand: handOf("king"), score };
};

function setUp(hand: Hand, board: Scoreboard = []) {
  const state = handState({
    cardCatalog: catalogOf(deck),
    variant,
    hand,
    board,
  });

  return { ...state, useCase: new AddHandToScoreboardUseCase(state.ports) };
}

describe("AddHandToScoreboardUseCase", () => {
  it("adds the hand and its score under the player's name", async () => {
    const beth = entry("Beth", 142);
    const { boards, useCase } = setUp(handOf("king", "swamp"), [beth]);

    await useCase.execute({ player: "Andy", newGame: false });

    expect(boards.get()).toEqual([
      beth,
      {
        player: "Andy",
        hand: handOf("king", "swamp"),
        score: expect.objectContaining({ total: 26 }),
      },
    ]);
  });

  it("empties the hand for the next player and rescores it", async () => {
    const { hands, scores, useCase } = setUp(handOf("king"));

    await useCase.execute({ player: "Andy", newGame: false });

    expect(hands.get()).toEqual(emptyHand());
    expect(scores.get()).toMatchObject({ total: 0 });
  });

  it("scores the hand itself, not the latest score, which can lag the hand", async () => {
    const { scores, boards, useCase } = setUp(handOf("king"));
    expect(scores.get()).toBeNull();

    await useCase.execute({ player: "Andy", newGame: false });

    expect(boards.get()[0].score.total).toBe(8);
  });

  it("trims the player's name", async () => {
    const { boards, useCase } = setUp(handOf("king"));

    await useCase.execute({ player: "  Andy ", newGame: false });

    expect(boards.get()[0].player).toBe("Andy");
  });

  it("replaces the player's earlier score, matching the name without case or spaces", async () => {
    const beth = entry("Beth", 142);
    const { boards, useCase } = setUp(handOf("swamp"), [
      entry("Cai", 118),
      beth,
    ]);

    await useCase.execute({ player: " cai", newGame: false });

    expect(boards.get()).toEqual([
      expect.objectContaining({ player: "cai", hand: handOf("swamp") }),
      beth,
    ]);
  });

  it("with newGame, clears the other scores first", async () => {
    const { boards, useCase } = setUp(handOf("king"), [
      entry("Beth", 142),
      entry("Cai", 118),
    ]);

    await useCase.execute({ player: "Andy", newGame: true });

    expect(boards.get()).toEqual([expect.objectContaining({ player: "Andy" })]);
  });

  it("adds a hand with a choice still to make, scored as the hand is", async () => {
    const { boards, useCase } = setUp(handOf("island", "swamp"));

    await useCase.execute({ player: "Andy", newGame: false });

    expect(boards.get()[0]).toMatchObject({
      hand: handOf("island", "swamp"),
      score: { total: 32 },
    });
  });

  it("rejects an empty name, leaving the hand and the board as they were", async () => {
    const { hands, boards, useCase } = setUp(handOf("king"));

    await expect(
      useCase.execute({ player: "  ", newGame: false }),
    ).rejects.toThrow("A score needs a player's name");
    expect(hands.get()).toEqual(handOf("king"));
    expect(boards.get()).toEqual([]);
  });

  it("rejects an empty hand", async () => {
    const { boards, useCase } = setUp(emptyHand());

    await expect(
      useCase.execute({ player: "Andy", newGame: false }),
    ).rejects.toThrow("An empty hand can't be added to the scoreboard");
    expect(boards.get()).toEqual([]);
  });

  it("rejects a hand that can't be scored, leaving the hand and the board as they were", async () => {
    const beth = entry("Beth", 142);
    const { hands, boards, useCase } = setUp(handOf("unknown"), [beth]);

    await expect(
      useCase.execute({ player: "Andy", newGame: true }),
    ).rejects.toThrow("Unknown card: unknown");
    expect(hands.get()).toEqual(handOf("unknown"));
    expect(boards.get()).toEqual([beth]);
  });
});
