import { Card, CardId } from "../domain/card";
import { DeckId } from "../domain/deck";
import { Hand } from "../domain/hand";
import { Scoreboard } from "../domain/scoreboard";
import { Variant, VariantId } from "../domain/variant";

export interface Hands {
  get(): Hand;
  save(hand: Hand): void;
}

// The current game's scores. Async, as a stored board would be read and written through I/O.
export interface Scores {
  get(): Promise<Scoreboard>;
  save(board: Scoreboard): Promise<void>;
}

export interface CurrentVariant {
  get(): VariantId;
}

// Runs one change to the hand or the scoreboard at a time, so overlapping changes can't overwrite each other.
export interface HandLock {
  runExclusive<T>(change: () => Promise<T>): Promise<T>;
}

export interface Rescore {
  execute(): Promise<void>;
}

export interface CardCatalog {
  // Every card in the deck, for choices from the discard area.
  getAll(deckId: DeckId): Promise<Card[]>;
  getByIds(deckId: DeckId, cardIds: readonly CardId[]): Promise<Card[]>;
}

export interface VariantCatalog {
  getById(variantId: VariantId): Promise<Variant>;
}

export interface AddHandToScoreboardPorts {
  hands: Hands;
  scoreboard: Scores;
  variant: CurrentVariant;
  handLock: HandLock;
  rescore: Rescore;
  cardCatalog: CardCatalog;
  variantCatalog: VariantCatalog;
}
