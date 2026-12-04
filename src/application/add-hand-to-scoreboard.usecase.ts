import { emptyHand } from "../domain/hand";
import { emptyScoreboard, withEntry } from "../domain/scoreboard";
import { AddHandToScoreboardPorts } from "./add-hand-to-scoreboard.ports";
import { scoreHandUnder } from "./hand-rules";

export interface AddHandToScoreboard {
  execute(request: { player: string; newGame: boolean }): Promise<void>;
}

export class AddHandToScoreboardUseCase implements AddHandToScoreboard {
  private readonly ports: AddHandToScoreboardPorts;

  constructor({
    hands,
    scoreboard,
    variant,
    handLock,
    rescore,
    cardCatalog,
    variantCatalog,
  }: AddHandToScoreboardPorts) {
    this.ports = {
      hands,
      scoreboard,
      variant,
      handLock,
      rescore,
      cardCatalog,
      variantCatalog,
    };
  }

  /*
    Scores the hand and adds it to the scoreboard under the player's name, then empties the hand for the next player and
    rescores it. The player's earlier score in this game, if any, is replaced. With newGame, the other scores are
    cleared first. A card with a pending choice scores as it does in the hand, so it doesn't stop the hand being added.

    The hand is scored here rather than taken from the latest score, which can lag the hand while a rescore is on its
    way. Rejects an empty name or an empty hand, or a hand that can't be scored, leaving the hand and the board as they
    were.
  */
  async execute({
    player,
    newGame,
  }: {
    player: string;
    newGame: boolean;
  }): Promise<void> {
    const { hands, scoreboard, variant, handLock, rescore } = this.ports;
    const name = player.trim();

    if (name === "") {
      throw new Error("A score needs a player's name");
    }

    await handLock.runExclusive(async () => {
      const hand = hands.get();

      if (hand.cardIds.length === 0) {
        throw new Error("An empty hand can't be added to the scoreboard");
      }

      const score = await scoreHandUnder(this.ports, variant.get(), hand);
      const board = newGame ? emptyScoreboard() : await scoreboard.get();

      await scoreboard.save(withEntry(board, { player: name, hand, score }));
      hands.save(emptyHand());
    });
    await rescore.execute();
  }
}
