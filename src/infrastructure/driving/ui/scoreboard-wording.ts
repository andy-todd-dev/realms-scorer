import { joinWith } from "./choice-wording";

// The wording on the scoreboard strip, panel, add sheet and confirm dialogs.

const plural = (count: number, one: string, many: string) =>
  count === 1 ? `1 ${one}` : `${count} ${many}`;

// 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st.
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  const last = n % 10;
  const suffix =
    lastTwo >= 11 && lastTwo <= 13
      ? "th"
      : last === 1
        ? "st"
        : last === 2
          ? "nd"
          : last === 3
            ? "rd"
            : "th";

  return `${n}${suffix}`;
}

export const playersText = (count: number) =>
  plural(count, "player", "players");

// The rank beside a row, "=2" when it's shared.
export const rankText = (rank: number, tied: boolean) =>
  tied ? `=${rank}` : String(rank);

// Under a tied player's name: "Tied for 2nd". Nothing when the rank is theirs alone.
export const tiedText = (rank: number, tied: boolean) =>
  tied ? `Tied for ${ordinal(rank)}` : null;

// Under a saved hand's title: "4th on the scoreboard", or "Tied for 2nd on the scoreboard".
export const placeText = (rank: number, tied: boolean) =>
  `${tied ? "Tied for " : ""}${ordinal(rank)} on the scoreboard`;

// "Beth leads with 142", or "Beth and Cai share the lead on 142".
function leadText(leaders: readonly string[], topScore: number): string {
  return leaders.length === 1
    ? `${leaders[0]} leads with ${topScore}`
    : `${joinWith(leaders, "and")} share the lead on ${topScore}`;
}

// The strip's label for screen readers, which can't see the panel behind it.
export function stripLabel(
  count: number,
  leaders: readonly string[],
  topScore: number | null,
): string {
  return count === 0 || topScore === null
    ? "Scoreboard, no scores yet. Open scoreboard"
    : `Scoreboard, ${playersText(count)}, ${leadText(leaders, topScore)}. Open scoreboard`;
}

// A row's label: "Cai, tied for 2nd, 118 points. Show their hand".
export function rowLabel(
  player: string,
  rank: number,
  tied: boolean,
  total: number,
): string {
  return `${player}, ${tied ? "tied for " : ""}${ordinal(rank)}, ${plural(total, "point", "points")}. Show their hand`;
}

// Under the add sheet's title: "142 points · 7 cards".
export const handSummary = (total: number | null, cardCount: number) =>
  total === null
    ? plural(cardCount, "card", "cards")
    : `${plural(total, "point", "points")} · ${plural(cardCount, "card", "cards")}`;

// Adding is never blocked by a choice still to make, so this only warns.
export function pendingChoiceWarning(cardNames: readonly string[]): string {
  return cardNames.length === 1
    ? `${cardNames[0]} has no choice yet, so it scores 0. You can still add this score.`
    : `${joinWith(cardNames, "and")} have no choice yet, so they score 0. You can still add this score.`;
}

export const replaceWarning = (player: string, total: number) =>
  `${player} is already in the current game with ${total}. Adding to it replaces that score.`;

/*
  The main button: "Add" on an empty board, where there's no current game to choose, "Replace Cai’s score" for a name
  already on it, and "Add to current game" otherwise.
*/
export function addLabel(boardCount: number, replacing: string | null): string {
  if (boardCount === 0) {
    return "Add";
  }

  return replacing === null
    ? "Add to current game"
    : `Replace ${replacing}’s score`;
}

export const newGameLabel = (boardCount: number) =>
  `Start new game (clears ${plural(boardCount, "score", "scores")})`;

export const clearConfirmBody = (boardCount: number) =>
  boardCount === 1
    ? "This removes 1 score, ready for a new game."
    : `This removes all ${boardCount} scores, ready for a new game.`;

export const removeConfirmTitle = (player: string) =>
  `Remove ${player}’s score?`;

export const removeConfirmBody = (player: string, total: number) =>
  `${player} scored ${total}. You can add their hand again from the breakdown.`;
