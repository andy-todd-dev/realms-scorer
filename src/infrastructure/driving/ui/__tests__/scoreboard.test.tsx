import { screen, userEvent, waitFor } from "@testing-library/react-native";
import type { Hand } from "../../../../domain/hand";
import type { HandScore } from "../../../../domain/score";
import { sumStrengths, totalOnly, withIsland } from "../testing/fixtures";
import { expectScore, renderApp } from "../testing/render-app";

type App = Awaited<ReturnType<typeof renderApp>>;

const user = userEvent.setup();

// Opens the add sheet from the strip and types the name, leaving the sheet open.
async function startAdding({ press }: App, player: string) {
  await press("strip-add-score");
  await user.type(await screen.findByTestId("player-name"), player);
}

// Adds the current hand under this name, then closes the panel the add opens, ready for the next player.
async function addHand(
  app: App,
  player: string,
  cardIds: readonly string[],
  { newGame = false } = {},
) {
  for (const cardId of cardIds) {
    await app.tapCard(cardId);
  }
  await startAdding(app, player);
  await app.press(newGame ? "add-score-new-game" : "add-score");
  await screen.findByTestId("score-next-player");
  await app.press("score-next-player");
  await waitFor(() =>
    expect(screen.queryByTestId("scoreboard-panel")).toBeNull(),
  );
}

// The players on the panel, top to bottom.
const playersShown = () =>
  screen
    .getAllByTestId(/^scoreboard-entry-/)
    .map((row) => row.props.testID.replace("scoreboard-entry-", ""));

describe("the scoreboard strip", () => {
  it("shows before the first score, with Add disabled until there's a hand", async () => {
    const { tapCard } = await renderApp();

    expect(screen.getByTestId("scoreboard-strip")).toHaveProp(
      "accessibilityLabel",
      "Scoreboard, no scores yet. Open scoreboard",
    );
    expect(screen.queryByTestId("strip-count")).toBeNull();
    expect(screen.getByTestId("strip-add-score")).toBeDisabled();

    await tapCard("king");

    expect(screen.getByTestId("strip-add-score")).toBeEnabled();
  });

  it("opens an empty panel that says how to add a score", async () => {
    const { press } = await renderApp();

    await press("open-scoreboard");

    expect(await screen.findByTestId("scoreboard-empty")).toHaveTextContent(
      "No scores yet. Score a hand, then tap Add.",
    );
    expect(screen.queryByTestId("clear-scoreboard")).toBeNull();
    expect(screen.queryByTestId("score-next-player")).toBeNull();
  });
});

describe("adding a hand to the scoreboard", () => {
  it("adds the hand under the name, clears it for the next player, and opens the panel on the new entry", async () => {
    const app = await renderApp();

    await app.tapCard("king");
    await app.tapCard("queen");
    await expectScore("14");
    await app.press("strip-add-score");

    expect(await screen.findByTestId("add-score-summary")).toHaveTextContent(
      "14 points · 2 cards",
    );
    // The first score of a game has nothing to choose between.
    expect(screen.getByTestId("add-score")).toHaveTextContent("Add");
    expect(screen.queryByTestId("add-score-new-game")).toBeNull();

    await user.type(screen.getByTestId("player-name"), "Beth");
    await app.press("add-score");

    expect(await screen.findByTestId("score-Beth")).toHaveTextContent("14");
    expect(screen.getByTestId("meta-Beth")).toHaveTextContent("Just added");
    expect(screen.getByTestId("strip-count")).toHaveTextContent("1");

    // The cards and score bar are behind the panel, out of reach until it closes.
    await app.press("score-next-player");
    await expectScore("0");
    expect(screen.getByTestId("card-tile-king")).not.toBeChecked();
  });

  it("closes the panel for the next player, and stops calling the entry new", async () => {
    const app = await renderApp();

    await addHand(app, "Beth", ["king"]);
    await app.press("open-scoreboard");

    expect(
      await screen.findByTestId("scoreboard-entry-Beth"),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("meta-Beth")).toBeNull();
    expect(screen.queryByTestId("score-next-player")).toBeNull();
  });

  it("can't add until a name is typed", async () => {
    const app = await renderApp();

    await app.tapCard("king");
    await startAdding(app, "  ");

    expect(screen.getByTestId("add-score")).toBeDisabled();
  });

  it("warns that a name already on the board replaces that player's score", async () => {
    const app = await renderApp();

    await addHand(app, "Beth", ["king", "queen"]);
    await app.tapCard("knights");
    await startAdding(app, " beth");

    expect(screen.getByTestId("add-score-replaces")).toHaveTextContent(
      "Beth is already in the current game with 14. Adding to it replaces that score.",
    );
    expect(screen.getByTestId("add-score")).toHaveTextContent(
      "Replace Beth’s score",
    );

    await app.press("add-score");

    expect(await screen.findByTestId("score-beth")).toHaveTextContent("20");
    expect(playersShown()).toEqual(["beth"]);
  });

  it("adds to the current game, or starts a new one that clears the other scores", async () => {
    const app = await renderApp();

    await addHand(app, "Beth", ["king"]);
    await app.tapCard("queen");
    await startAdding(app, "Cai");

    expect(screen.getByTestId("add-score")).toHaveTextContent(
      "Add to current game",
    );
    expect(screen.getByTestId("add-score-new-game")).toHaveTextContent(
      "Start new game (clears 1 score)",
    );

    await app.press("add-score-new-game");

    expect(await screen.findByTestId("scoreboard-entry-Cai")).toBeOnTheScreen();
    expect(playersShown()).toEqual(["Cai"]);
  });

  it("warns about a choice still to make, but still adds the hand", async () => {
    const app = await renderApp({ loadCards: async () => withIsland });

    await app.tapCard("island");
    await startAdding(app, "Beth");

    expect(screen.getByTestId("add-score-pending")).toHaveTextContent(
      "Island has no choice yet, so it scores 0. You can still add this score.",
    );

    await app.press("add-score");

    expect(
      await screen.findByTestId("scoreboard-entry-Beth"),
    ).toBeOnTheScreen();
  });

  it("adds from the breakdown, returning to the cards with the panel open", async () => {
    const app = await renderApp();

    await app.tapCard("knights");
    await app.showBreakdown();
    await app.press("add-to-scoreboard");
    await user.type(await screen.findByTestId("player-name"), "Dee");
    await app.press("add-score");

    expect(await screen.findByTestId("score-Dee")).toHaveTextContent("20");
    expect(screen.queryByTestId("breakdown-title")).toBeNull();
  });

  it("keeps showing the hand and board as they were while the add finishes", async () => {
    // Holds the rescore of the emptied hand, which the add waits for, so the sheet stays up after the board has changed.
    let finishRescore: () => void = () => {};
    const scoreHand = (hand: Hand) =>
      hand.cardIds.length > 0
        ? sumStrengths(hand)
        : new Promise<HandScore>((resolve) => {
            finishRescore = () => resolve(totalOnly(0));
          });
    const app = await renderApp({ scoreHand });

    await app.tapCard("king");
    await expectScore("8");
    await startAdding(app, "Beth");
    await app.press("add-score");

    // The board now has Beth and the hand is empty, but this is still the add the player pressed.
    await waitFor(() =>
      expect(screen.getByTestId("card-tile-king")).not.toBeChecked(),
    );
    expect(screen.queryByTestId("add-score-replaces")).toBeNull();
    expect(screen.getByTestId("add-score")).toHaveTextContent("Add");
    expect(screen.getByTestId("add-score")).toBeDisabled();
    expect(screen.getByTestId("add-score-summary")).toHaveTextContent(
      "8 points · 1 card",
    );

    finishRescore();

    expect(await screen.findByTestId("score-Beth")).toHaveTextContent("8");
  });

  it("disables the buttons while adding, and keeps the sheet and hand if adding fails", async () => {
    let fail: (error: Error) => void = () => {};
    const addHandToScoreboard = jest.fn(
      () =>
        new Promise<void>((_, reject) => {
          fail = reject;
        }),
    );
    const app = await renderApp({ addHandToScoreboard });

    await app.tapCard("king");
    await startAdding(app, "Beth");
    await app.press("add-score");

    expect(addHandToScoreboard).toHaveBeenCalledWith({
      player: "Beth",
      newGame: false,
    });
    expect(screen.getByTestId("add-score")).toBeDisabled();

    fail(new Error("Store unavailable"));

    expect(await screen.findByTestId("add-score-failed")).toHaveTextContent(
      "Couldn’t add this score. Try again.",
    );
    expect(screen.getByTestId("add-score")).toBeEnabled();
    expect(screen.getByTestId("player-name")).toHaveDisplayValue("Beth");
    expect(screen.getByTestId("card-tile-king")).toBeChecked();
  });
});

describe("the scoreboard panel", () => {
  it("ranks players highest first, with equal scores sharing a place", async () => {
    const app = await renderApp();

    await addHand(app, "Beth", ["king", "queen"]);
    await addHand(app, "Cai", ["knights"]);
    await addHand(app, "Dee", ["king", "queen"]);

    expect(screen.getByTestId("scoreboard-strip")).toHaveProp(
      "accessibilityLabel",
      "Scoreboard, 3 players, Cai leads with 20. Open scoreboard",
    );

    await app.press("open-scoreboard");
    await screen.findByTestId("scoreboard-panel");

    expect(playersShown()).toEqual(["Cai", "Beth", "Dee"]);
    // The leader has the trophy in place of a rank.
    expect(screen.queryByTestId("rank-Cai")).toBeNull();
    expect(screen.getByTestId("rank-Beth")).toHaveTextContent("=2");
    expect(screen.getByTestId("meta-Beth")).toHaveTextContent("Tied for 2nd");
    expect(screen.getByTestId("rank-Dee")).toHaveTextContent("=2");
    expect(screen.getByTestId("open-player-Beth")).toHaveProp(
      "accessibilityLabel",
      "Beth, tied for 2nd, 14 points. Show their hand",
    );
  });

  it("shows a player's saved hand read-only, and goes back to the panel", async () => {
    const app = await renderApp();

    await addHand(app, "Beth", ["king", "queen"]);
    await addHand(app, "Cai", ["knights"]);
    await app.press("open-scoreboard");
    await screen.findByTestId("open-player-Beth");
    await app.press("open-player-Beth");

    expect(await screen.findByTestId("breakdown-title")).toHaveTextContent(
      "Beth’s hand",
    );
    expect(screen.getByTestId("breakdown-subtitle")).toHaveTextContent(
      "2nd on the scoreboard",
    );
    expect(screen.getByTestId("breakdown-total")).toHaveTextContent("14");
    expect(
      screen.getAllByTestId(/^breakdown-card-/).map((row) => row.props.testID),
    ).toEqual(["breakdown-card-king", "breakdown-card-queen"]);
    expect(screen.queryByTestId(/^remove-card-/)).toBeNull();
    expect(screen.queryByTestId("add-to-scoreboard")).toBeNull();
    expect(screen.queryByTestId("breakdown-warning")).toBeNull();

    await app.press("back-to-scoreboard");

    expect(await screen.findByTestId("scoreboard-panel")).toBeOnTheScreen();
    expect(screen.queryByTestId("breakdown-title")).toBeNull();
  });

  it("removes a player's score once confirmed", async () => {
    const app = await renderApp();

    await addHand(app, "Beth", ["king"]);
    await addHand(app, "Cai", ["knights"]);
    await app.press("open-scoreboard");
    await screen.findByTestId("remove-score-Beth");
    await app.press("remove-score-Beth");

    expect(await screen.findByTestId("confirm-dialog")).toHaveTextContent(
      "Remove Beth’s score?Beth scored 8. You can add their hand again from the breakdown.",
      { exact: false },
    );

    await app.press("confirm-cancel");
    await waitFor(() =>
      expect(screen.queryByTestId("confirm-dialog")).toBeNull(),
    );
    expect(playersShown()).toEqual(["Cai", "Beth"]);

    await app.press("remove-score-Beth");
    await screen.findByTestId("confirm-action");
    await app.press("confirm-action");

    await waitFor(() => expect(playersShown()).toEqual(["Cai"]));
  });

  it("clears every score once confirmed", async () => {
    const app = await renderApp();

    await addHand(app, "Beth", ["king"]);
    await addHand(app, "Cai", ["knights"]);
    await app.press("open-scoreboard");
    await screen.findByTestId("clear-scoreboard");
    await app.press("clear-scoreboard");

    expect(await screen.findByTestId("confirm-dialog")).toHaveTextContent(
      "Clear the scoreboard?This removes all 2 scores, ready for a new game.",
      { exact: false },
    );
    expect(screen.getByTestId("confirm-action")).toHaveTextContent("Clear");

    await app.press("confirm-action");

    expect(await screen.findByTestId("scoreboard-empty")).toBeOnTheScreen();
    expect(screen.queryByTestId("strip-count")).toBeNull();
  });
});
