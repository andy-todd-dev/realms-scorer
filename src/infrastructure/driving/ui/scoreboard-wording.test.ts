import {
  addLabel,
  clearConfirmBody,
  handSummary,
  newGameLabel,
  ordinal,
  pendingChoiceWarning,
  placeText,
  rankText,
  rowLabel,
  stripLabel,
  tiedText,
} from "./scoreboard-wording";

describe("ordinal", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
    [22, "22nd"],
    [101, "101st"],
    [111, "111th"],
  ])("%i is %s", (n, text) => {
    expect(ordinal(n)).toBe(text);
  });
});

describe("ranks", () => {
  it("marks a shared rank", () => {
    expect(rankText(2, true)).toBe("=2");
    expect(rankText(2, false)).toBe("2");
  });

  it("says a tie only when there is one", () => {
    expect(tiedText(2, true)).toBe("Tied for 2nd");
    expect(tiedText(2, false)).toBeNull();
  });

  it("places a saved hand on the scoreboard", () => {
    expect(placeText(4, false)).toBe("4th on the scoreboard");
    expect(placeText(2, true)).toBe("Tied for 2nd on the scoreboard");
  });
});

describe("stripLabel", () => {
  it("says when there are no scores", () => {
    expect(stripLabel(0, [], null)).toBe(
      "Scoreboard, no scores yet. Open scoreboard",
    );
  });

  it("names a single leader", () => {
    expect(stripLabel(1, ["Beth"], 142)).toBe(
      "Scoreboard, 1 player, Beth leads with 142. Open scoreboard",
    );
  });

  it("names every player sharing the lead", () => {
    expect(stripLabel(4, ["Beth", "Cai", "Dee"], 118)).toBe(
      "Scoreboard, 4 players, Beth, Cai and Dee share the lead on 118. Open scoreboard",
    );
  });
});

describe("rowLabel", () => {
  it("reads out the place and score", () => {
    expect(rowLabel("Beth", 1, false, 142)).toBe(
      "Beth, 1st, 142 points. Show their hand",
    );
    expect(rowLabel("Cai", 2, true, 1)).toBe(
      "Cai, tied for 2nd, 1 point. Show their hand",
    );
  });
});

describe("the add sheet", () => {
  it("summarises the hand, without points until it's scored", () => {
    expect(handSummary(142, 7)).toBe("142 points · 7 cards");
    expect(handSummary(1, 1)).toBe("1 point · 1 card");
    expect(handSummary(null, 2)).toBe("2 cards");
  });

  it("warns about each card still waiting for a choice", () => {
    expect(pendingChoiceWarning(["Shapeshifter"])).toBe(
      "Shapeshifter has no choice yet, so it scores 0. You can still add this score.",
    );
    expect(pendingChoiceWarning(["Island", "Mirage"])).toBe(
      "Island and Mirage have no choice yet, so they score 0. You can still add this score.",
    );
  });

  it("labels the main button for the board it adds to", () => {
    expect(addLabel(0, null)).toBe("Add");
    expect(addLabel(3, null)).toBe("Add to current game");
    expect(addLabel(3, "Cai")).toBe("Replace Cai’s score");
  });

  it("says how many scores a new game clears", () => {
    expect(newGameLabel(1)).toBe("Start new game (clears 1 score)");
    expect(newGameLabel(3)).toBe("Start new game (clears 3 scores)");
  });
});

describe("clearConfirmBody", () => {
  it("counts the scores it removes", () => {
    expect(clearConfirmBody(1)).toBe(
      "This removes 1 score, ready for a new game.",
    );
    expect(clearConfirmBody(3)).toBe(
      "This removes all 3 scores, ready for a new game.",
    );
  });
});
