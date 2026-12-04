import { HandScore } from "../domain/score";
import { Scoreboard, ScoreboardEntry } from "../domain/scoreboard";
import { RemoveFromScoreboardUseCase } from "./remove-from-scoreboard.usecase";
import { InMemoryStore } from "./testing/in-memory-store";
import { Mutex } from "async-mutex";

const entry = (player: string, total: number): ScoreboardEntry => {
  const score: HandScore = {
    cards: [],
    base: total,
    bonus: 0,
    penalty: 0,
    total,
  };

  return { player, hand: { cardIds: ["king"], choices: {} }, score };
};

function setUp(board: Scoreboard) {
  const boards = new InMemoryStore(board);
  const save = jest.fn(async (value: Scoreboard) => boards.save(value));
  const useCase = new RemoveFromScoreboardUseCase({
    scoreboard: { get: async () => boards.get(), save },
    handLock: new Mutex(),
  });

  return { boards, save, useCase };
}

describe("RemoveFromScoreboardUseCase", () => {
  it("removes the player's score, keeping the others in order", async () => {
    const beth = entry("Beth", 142);
    const dee = entry("Dee", 90);
    const { boards, useCase } = setUp([beth, entry("Cai", 118), dee]);

    await useCase.execute("Cai");

    expect(boards.get()).toEqual([beth, dee]);
  });

  it("matches the name without case or spaces", async () => {
    const { boards, useCase } = setUp([entry("Cai", 118)]);

    await useCase.execute(" cai ");

    expect(boards.get()).toEqual([]);
  });

  it("saves nothing when the player isn't on the board", async () => {
    const { save, useCase } = setUp([entry("Beth", 142)]);

    await useCase.execute("Cai");

    expect(save).not.toHaveBeenCalled();
  });
});
