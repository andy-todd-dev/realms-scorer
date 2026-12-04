import { Mutex } from "async-mutex";
import { HandScore } from "../domain/score";
import { Scoreboard } from "../domain/scoreboard";
import { ClearScoreboardUseCase } from "./clear-scoreboard.usecase";
import { InMemoryStore } from "./testing/in-memory-store";

const score: HandScore = { cards: [], base: 8, bonus: 0, penalty: 0, total: 8 };

describe("ClearScoreboardUseCase", () => {
  it("removes every score", async () => {
    const boards = new InMemoryStore<Scoreboard>([
      { player: "Beth", hand: { cardIds: ["king"], choices: {} }, score },
    ]);
    const useCase = new ClearScoreboardUseCase({
      scoreboard: { save: async (value) => boards.save(value) },
      handLock: new Mutex(),
    });

    await useCase.execute();

    expect(boards.get()).toEqual([]);
  });
});
