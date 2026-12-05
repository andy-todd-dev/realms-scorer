# Fantasy Realms Scorer: design notes

These notes cover the intent behind the mockups in this folder: the things that can't be read from the screens themselves. Use the HTML files for exact colours, fonts and spacing; use this file for behaviour and reasoning.

## About the mockup files

- Each `*.dc.html` file is one phone screen at 390 × 844.
- They are written in a mockup format: `{{…}}` placeholders, `<sc-for>` / `<sc-if>` tags and a `class Component extends DCLogic` script that fills in sample data. Treat them as a visual and style reference. Rebuild the screens as React Native components; don't port the markup or the script.
- All card data in them (names, base strengths, bonus text, the example hand and its score) is sample data written from memory. The real card list and rules must come from the game itself, not from the mockups.

## Screens and flow

| File                        | Screen                 | Purpose                                                                                                                                                     |
| --------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Main.dc.html`              | Home: pick your hand   | The app opens here. Tap grid of every card, the hand so far, and a live score                                                                               |
| `MainScrolled.dc.html`      | Home, scrolled         | The home screen with the grid scrolled to the end, showing the last suits and the version line (it imports `Main.dc.html`; not a separate screen)           |
| `ChooseCard.dc.html`        | Choosing a card        | The home screen with the choice sheet open for Shapeshifter (it imports `Main.dc.html`; not a separate screen in the app)                                   |
| `Scan.dc.html`              | Scan your hand         | Camera view; one photo captures the whole hand                                                                                                              |
| `ScanReview.dc.html`        | Check your cards       | Confirm uncertain matches from the scan, then return home with the cards selected                                                                           |
| `BreakdownScrolled.dc.html` | Breakdown, scrolled    | The breakdown with its list scrolled to the end, showing Island's choice and the blanked Smoke card (it imports `Breakdown.dc.html`; not a separate screen) |
| `Breakdown.dc.html`         | Hand & score breakdown | Every card in the hand and how the total was calculated; also where the hand is reviewed and cards removed                                                  |

Flows:

- **Manual:** Home (tap cards; score updates live) → "Breakdown" → Breakdown screen.
- **Scan:** Home → Scan → Check → Home (cards already selected, score shown) → Breakdown if wanted.
- **Scoreboard:** Home or Breakdown → Add → name → Home, with the scoreboard panel open on the new entry and the hand cleared for the next player. From the panel, a player's row opens their saved hand, read-only. See "Scoreboard" below.

There is no separate "hand" screen. An earlier version had one, but every visit led straight on to Scan or the picker, so it was a wasted step. On the home screen the hand is shown by the selected tiles and the progress pips; the full hand by name is on the breakdown, which lists every card anyway.

## Core principle: minimise taps to a score

Entering a hand card by card was too slow, so the design is built around the fact that the game has a small, fixed set of cards (53) and a hand is almost always 7.

1. **Open straight onto the cards.** The picker is the home screen, so the first tap can already be a card. Scan is a prominent gold button in the header for players who prefer the camera.
2. **Tap grid instead of search.** Every card is visible at once, grouped by suit. One tap adds, a second tap removes. No typing, no navigating back and forth.
3. **Live score.** The score updates with every tap (a partial hand is still scorable), so there is no "done" step. The "Breakdown" button opens the breakdown whenever the player wants it.
4. **Edit, don't re-enter.** The hand persists, so trying a "what if" swap is a couple of taps. "Clear" empties the hand for the next game.

### Home screen layout

- **Compact header:** app name, "Clear" (text button) and "Scan" (gold pill). No screen title, to leave room for the grid.
- **The header hides on scroll:** it slides away as the grid scrolls down and comes back as soon as the player scrolls up (or reaches the top), giving the grid nearly the full screen height while picking. The mockup can't show this; implement it with an animated header driven by scroll direction (e.g. Reanimated's `useAnimatedScrollHandler`). The bottom bar never hides.
- **Grid** fills all the space between the header and the bottom bar and scrolls on its own.
- **App version** sits at the very end of the grid, below the last suit: one centred line in `text-xs` `muted-foreground`, "Version 0.3.0 (42)" (version, then build number in brackets). It costs no space while picking and is easy to find for bug reports ("scroll to the bottom"). Read both values at runtime, never hard-code them: `Application.nativeApplicationVersion` and `Application.nativeBuildVersion` from `expo-application`. If over-the-air updates (`expo-updates`) are used later, the running JavaScript can be newer than the native build, so consider appending a short update ID then.
- **Suit headings are just the suit dot and name.** A per-suit count of selected cards was tried and removed as noise: the gold selected tiles already show where the selections are.
- **Bottom bar is a single row with a fixed height** (about 56pt plus the safe-area inset), whatever the hand size. There is deliberately no list of card names here: an earlier version had a row of name chips, which looked cluttered and duplicated the gold selected tiles. Spacing: `pt-3` above, safe-area inset below, `px-4` sides, `gap-4` between the three groups, which are vertically centred. The score sits left, the button right, and the pips group (pips plus count line) is centred in the space between them, so the bar reads as balanced rather than left-heavy. The bar stays at the bottom rather than moving into the header, because that is where one-handed thumbs reach easily and it keeps the score large. Left to right it holds:
  - the **score** (gold, `text-3xl`) under a small "SCORE" label;
  - **Progress pips:** seven small circles (more if the hand legitimately grows to 8). Each selected card fills one pip in the gold accent; empty slots are dashed outlines. They are a count, nothing more, so they use **one colour only**: suit colours were tried and rejected, because coloured dots next to a suit-coloured grid read as if they meant something specific (which card, which suit) and could mislead. Beneath them, "N of 7 cards", which turns gold and reads "7 cards ✓" once the hand is full. Tapping the pips opens the breakdown, same as the button.
  - a compact **"Breakdown ›"** button (48pt tall, 14pt text) on the right, with the accessibility label "Show score breakdown". The label is deliberately one word: the chevron already says "go to", and the shorter label keeps the one-row bar from overflowing on narrow phones (360pt wide). With an empty hand the count reads "Tap cards or scan" and the button is disabled. Otherwise it is always enabled, even while a choice is pending (see "Cards that need a choice").

## Behaviour to implement

### Hand size

- The target is 7, but the picker must not block an 8th card: the Necromancer lets a player end with 8. Adjust the counter wording when a hand is legitimately larger.
- A card can be in the hand only once.

### Cards that need a choice

Some cards only score once the player picks another card. **The player always makes the choice; the app never picks one for them, not even as a default.**

| Card            | Chooses                          | From                                                                    |
| --------------- | -------------------------------- | ----------------------------------------------------------------------- |
| Shapeshifter    | A card to copy (name and suit)   | Any Artifact, Leader, Wizard, Weapon or Beast in the game               |
| Mirage          | A card to copy (name and suit)   | Any Army, Land, Weather, Flood or Flame in the game                     |
| Doppelgänger    | A card to duplicate              | Another card in the hand                                                |
| Island          | A card whose penalty is cleared  | A Flood or Flame card in the hand                                       |
| Book of Changes | A card, then the suit it becomes | Another card in the hand, then any suit except Wild and its current one |

Check the exact eligibility rules against the rulebook when implementing. Expansions add more cards like these, so model this as a general "choose a card" effect in the card definitions, not as special cases.

**Where the choice happens: on the home grid, on the card's own tile.**

- When a choice card is selected, its tile grows a second strip underneath (a separate 44pt button, never nested inside the tile's own button).
  - **Pending:** orange strip reading "Choose… ›" (`warning-muted` background, `warning` border, `warning-foreground` text).
  - **Chosen:** gold strip showing the result, e.g. "as Dragon (Beast)", "copies Unicorn", "clears Swamp", "Bell Tower → Wizard". Tapping it reopens the choice to change it.
  - Tapping the tile itself still adds or removes the card, as with every other card. Removing the card discards its choice.
- The strip makes that grid row a little taller. That's accepted: it only happens for these few cards, at the moment they're selected.
- Tapping the strip opens a **bottom sheet** listing only the valid options, grouped by suit for "any card in the game", or as "In your hand" for hand-based choices. **Nothing is preselected**; a current choice (when changing it) shows a tick. Choosing closes the sheet. Book of Changes is two steps: the card, then its new suit, with a back button between them.
- If a hand-based choice has no valid options yet (e.g. Island with no Flood or Flame in the hand), the sheet says so and asks the player to add one and come back.

**While any choice is pending:**

- The bottom bar shows the **score as far as it can be calculated**, styled exactly as usual (no special "provisional" styling), with each pending choice card scoring as if it had no effect yet. What signals that action is needed is the count line, which reads **"1 choice needed ›"** in orange (semibold) instead of "N of 7 cards", together with the orange "Choose…" strip on the card's tile.
- Tapping the count line (or pips) scrolls the grid to the first card that needs a choice.
- **The "Breakdown" button is always available** whenever the hand has cards, including while choices are pending. On the breakdown:
  - a made choice is displayed on the card's row ("Shapeshifter → as Dragon (Beast)");
  - a pending choice card is listed with its row marked in orange (see "Breakdown row states"), scoring as if it had no effect yet, and the footer shows "1 choice needed" in orange above the total.
  - Choices are made and changed on the grid only, so there is one place to edit them. The orange note on the breakdown row can link back to the grid, scrolled to that card.

**Keeping choices valid:**

- A choice sticks until the hand changes in a way that makes it invalid (its target was removed, or no longer fits the rules). It then goes back to pending, in orange, and the bottom bar flags it again. It is never changed silently.
- Some choices affect others: Book of Changes alters a suit, which can change what Island may target. Apply choices in the order the rulebook sets out; if an earlier choice invalidates a later one, the later one resets to pending.
- Scanned hands arrive on the grid with any choice cards pending, flagged the same way.
- "Clear" removes all choices with the hand.
- **Necromancer** needs nothing extra: choosing the card from the discard is done by selecting the 8th card on the grid. The pips show 8 slots when Necromancer is in the hand.

### Card picker order

- Suits are listed in alphabetical order (Army, Artifact, Beast, Flame, Flood, Land, Leader, Weapon, Weather, Wild, Wizard), and cards are alphabetical within each suit. Players find cards by suit colour first, then scan down a predictable list.
- Sort in code with `localeCompare` rather than relying on data order, so cards added later land in the right place. Wild sits in its alphabetical slot, not at the end.

### Scanning and matching

- Card recognition reads card names and matches them against the fixed card list. Use fuzzy matching (edit distance or similar), since OCR will misread letters.
- Each match has a confidence. Confident matches go straight into the "Matched" list; low-confidence ones go into "Not sure about this card" with the top 2–3 candidates, best first and preselected.
- "None of these" returns to the home grid to choose the right card by hand. Confirming ("Looks right: add to hand") also returns home, with the scanned cards selected and the score showing. Decide whether a scan replaces the current hand or adds to it; replacing is the likelier intent, but say so if cards were already selected.
- If the scan finds more or fewer than 7 cards, say so on the check screen rather than failing silently.
- "Photos" picks an existing image and follows the same path as a camera capture.
- The same name-matching logic can later support voice entry.

### Scoring and the breakdown

- The live score on the home screen and the breakdown total must always agree. Recalculate on every change to the hand.
- **Layout: one total, shown once.** The header is just the back button and the title **"Score breakdown"**. The total appears only in the fixed footer: a small "TOTAL" label and the large gold number (`font-heading text-4xl`). There is deliberately no base / bonuses / penalties summary and no list of blanked cards: an earlier version had both (plus the total repeated in the header), and they only duplicated what the rows already show. Players check the maths card by card, and the row totals add up to the footer total.
- **The footer only adds a line when something needs attention**, in orange above the total: "5 of 7 cards" when the hand is incomplete (so a partial total isn't mistaken for a final score) or "1 choice needed" when a choice is pending (which takes priority). A complete hand shows no count at all.
- The breakdown lists each card with its base strength, then each bonus or penalty that applied **and the reason in plain words, naming the other cards involved** (e.g. "+10 × 2 Lands (Bell Tower, Mountain)"). The aim is that a player can check the maths against the physical cards.
- **Only show effects that actually applied.** A bonus or penalty that didn't trigger gets no line at all: no "Bonus needs Lands" style notes explaining why something didn't take effect. They were tried and removed as clutter; a card with no effects simply shows its base strength.
- **The breakdown is also the hand review.** It is the only place the whole hand is listed by name, so:
  - each row has a remove button (accessibility label "Remove Unicorn from hand"); removing re-runs the scoring and updates the screen in place. Swapping a card for another is done back on the home grid;
  - every card in the hand appears, including **blanked cards**, which must be shown clearly as scoring 0 (a blanked card scores nothing and its text doesn't apply).
- Order cards by contribution, highest first, with blanked cards last. If checking the hand by suit proves awkward, add a "Points / Suit" sort switch later.

#### Breakdown row states

Every card row has a header (suit dot, name, suit, optional badge, the card's total, remove button), a "Base strength" line, then one line per effect. The mockup's sample hand shows each state (toggle "showPendingChoice" in Tweaks for the pending one).

| State                                       | How it looks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Normal**                                  | `muted` background. Total in gold.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Bonus line**                              | Explanation in `subtle-foreground`, naming the cards involved ("+8 × 2 (Rangers, Enchantress)"); value in `success` with a plus sign.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Penalty line**                            | Same layout; value in `destructive` with a minus sign.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **No effects** (e.g. Rangers with no Lands) | Just the header and "Base strength". No note about effects that didn't apply.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Blanked card**                            | Row has a **diagonal-stripe fill** (alternating dark greys, about 6pt bands at −45°, close enough in lightness that all text keeps full contrast) and a dashed `border-strong` outline, so it reads as void at a glance. In React Native the stripes need an SVG pattern (e.g. `react-native-svg` `Pattern`) or a small tiled image behind the row. A grey outlined **BLANKED** badge after the name. Base strength struck through. A line in full-strength text giving the reason ("Blanked: needs at least one Flame card in your hand." or "Blanked by Great Flood."). Total shows 0 in muted grey. Listed last, and named in the footer ("Blanked cards: Smoke"). Other cards' rows don't mention that a blanked card was ignored: the blanked row itself is enough, and extra notes are clutter. |
| **Card that made a choice** (e.g. Island)   | The **first line of the row, above base strength**: **"Chose"** then a **card chip** for the chosen card (suit dot + name in a small pill with a gold `primary` border): "Chose **[● Swamp]**". Nothing else on the line: the chosen card's own row says what the choice did, so repeating it here is noise. The chip looks like the cards everywhere else in the app, so the choice reads at a glance. No value of its own. Other choice cards use the same form: "Chose [● Dragon]" (Shapeshifter, Mirage), "Chose [● Unicorn]" (Doppelgänger), "Chose [● Bell Tower] → Wizard" (Book of Changes).                                                                                                                                                                                                  |
| **Card affected by a choice** (e.g. Swamp)  | The cancelled penalty stays visible but **struck through** in muted grey ("−3 × 1 Army (Rangers)"), followed by a line with a card chip for the card responsible (grey `border-strong` border): **[● Island]** "cleared this penalty". A card changed by Book of Changes gets "[● Book of Changes] changed its suit to Wizard".                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

**Card chips link the two ends of a choice:** tapping a chip scrolls the breakdown to that card's row. In the app give each chip a full accessibility label ("Island cleared the penalty on Swamp. Go to Swamp") and enough `hitSlop` to make a 44pt touch target, since the visible pill is smaller.
| **Choice still pending** | `warning-muted` background, `warning` border, orange **CHOICE NEEDED** badge, total 0 in grey, a line explaining it scores nothing until chosen, and a "Choose on the cards screen ›" link back to the grid (scrolled to the card). The footer shows "1 choice needed" in orange. |
| **Penalty applied** (e.g. Doppelgänger copying Swamp) | A penalty line in `subtle-foreground` naming the cards involved, value in `destructive` with a minus sign, and included in the row total. |
| **Card that copies another** (Doppelgänger, Shapeshifter, Mirage) | First line "Chose **[● Swamp]**" as for any choice. The header shows the **copied suit** (dot colour and text: "Flood · copied from Swamp"), the base line is labelled as copied ("Base strength (Swamp's)"), and any copied penalty is labelled with its source ("Swamp's penalty: …"). Doppelgänger copies name, base strength, suit and penalty but not the bonus; Shapeshifter and Mirage copy name and suit only. Check these rules against the rulebook. |

Showing both ends of a choice (the "Chose" chip on the chooser and the struck-through, attributed line on the target) lets a player check the maths from either card.

- The scoring engine should produce this breakdown as structured data (per card: base, a list of modifiers with amount and reason, blanked flag), not just a total, so the UI can render it directly.

### Scoreboard

One game at a time, with the phone passed round: each player scores their hand and adds it under their name. The design is on the "Scoreboard — pull-up game strip" row of the Realms Scorer design artifact; the mockup files here predate it.

- **Held in memory only,** so restarting the app clears the game. Recent player names (the "Recent players" chips in the design) are left for later, as is the line "Player names stay in your recent list" in the Clear dialog.
- **One pull-up panel:** collapsed, it's the strip; open, it's the panel, nearly full height over the cards. Drag the strip up to open it and the panel's top down to close it, or tap: the strip or its chevron-up to open, the chevron-down ("Back to your hand"), the dimmed cards, or Back to close. As it rises, the strip widens to the screen's edges, its corners grow from 18 to 24, and the score bar fades out, following the drag. While it's up, the cards and score bar can't be touched or read by a screen reader.
- **Strip:** between the grid and the score bar, always shown, even before the first score. It reads as a tab pulled up from the bottom: `mx-3`, rounded top corners only, `scoreboard` background, a `scoreboard-border` border without a bottom edge, and a small drag handle. Left to right: the trophy (gold), "Scoreboard" in `font-heading` `accent-foreground`, a count badge (`scoreboard-badge`) once there are scores, a gold-outlined **+ Add** pill, and a chevron-up. With an empty hand, Add is dashed and disabled in `scoreboard-muted-foreground`. Its accessibility label says who leads: "Scoreboard, 3 players, Beth leads with 142. Open scoreboard", or "Beth and Cai share the lead on 118".
- **Panel:** the strip becomes its header, with a chevron-down in place of the chevron-up, over a `popover` body.
  - Players are listed highest first, on `raised` rows. First place shows the trophy instead of a number, with its score in gold.
  - Equal scores share a place: "=2" in the rank column, and "Tied for 2nd" under the name. Ties keep the order the scores were added in. The rules have no tie-break, so the app doesn't invent one.
  - Each row opens that player's hand, and has an × to remove the score. The list ends with "Tap a player to see their hand" and a **Clear** button.
  - Empty: "No scores yet. Score a hand, then tap Add."
  - Straight after an add, the new row is highlighted (`accent` background, `primary` border, "Just added") and a **Score the next player** button closes the panel. The highlight goes when the panel closes.
- **Add sheet:** opened from Add on the strip or the panel, or **Add to scoreboard** on the breakdown's footer.
  - It shows "142 points · 7 cards" and a player name field.
  - A choice still to make never blocks adding. It brings a warning instead: "Shapeshifter has no choice yet, so it scores 0. You can still add this score."
  - Names match ignoring case and surrounding spaces. A name already on the board turns the field's border to `warning` and says "Cai is already in the current game with 118. Adding to it replaces that score."
  - Buttons: **Add** on an empty board. Otherwise **Add to current game**, or **Replace Cai's score**, plus a quieter outlined **Start new game (clears N scores)**. Both stay disabled until a name is typed.
  - Adding clears the hand and returns to the cards with the panel open. If adding fails, the sheet stays open with the name and the hand, and says so.
- **A player's hand:** the breakdown, read-only. The title is "Beth's hand", with "2nd on the scoreboard" or "Tied for 2nd on the scoreboard" underneath. It has no remove buttons, no "Choose on the cards screen" link, no Add and no footer warning. Back returns to the panel. The hand and score are saved as they were when added, so the breakdown never changes afterwards.
- **Confirm dialogs** for the two changes that can't be undone:
  - "Clear the scoreboard?" / "This removes all 3 scores, ready for a new game." / Cancel and **Clear**.
  - "Remove Cai's score?" / "Cai scored 118. You can add their hand again from the breakdown." / Cancel and **Remove**.

  The dialog sits on `raised`. The destructive button has a `destructive` border, a `destructive-muted` fill and `destructive-foreground` text. Cancel is a plain text button.

## Visual decisions

- **Dark tabletop theme**, chosen to suit evening play at a table and to feel like a fantasy game rather than a utility app. Gold (`#E3B75B`) is the single accent, used for the total score and primary actions.
- **Typography:** Marcellus (serif) for titles and the big score only; Inter for everything else.
- **Suit colours:** each of the 11 suits has its own colour dot, matching the colour printed on the physical cards so players recognise them instantly. Colour is never the only signal: the suit name always appears as text too, for colour-blind players. Keep the suit-to-colour mapping in one place (a theme file) so it is identical on every screen.
- **Uncertain scan results use orange** (`#F08A5D`), deliberately distinct from the gold accent and from the green used for bonuses, so "needs attention" can't be mistaken for "good".
- **Positive modifiers are green**; penalties should use a contrasting colour that also differs in lightness, plus a minus sign.

## Target stack: gluestack-ui v5 + NativeWind v5

The app is being built with gluestack-ui components styled through NativeWind v5, which runs on **Tailwind CSS v4**. (gluestack-ui v4 pairs with NativeWind v4 and Tailwind 3; v5 is the gluestack release built for NativeWind v5.) What that means for this design:

- **CSS-first theming.** There is no `tailwind.config.js`. All tokens (colours, fonts, any extra spacing) live in `global.css`, using `@theme` / `@theme inline`.
- **Semantic colour tokens.** gluestack v5 uses purpose-named tokens (`background`, `foreground`, `primary`, `primary-foreground`, `muted`, `border`…) instead of numbered scales like `primary-500` or `typography-700`. The tokens below follow that.
- **Same Tailwind scales.** Font sizes, spacing and the radii used here (`rounded-lg`, `-xl`, `-2xl`, `-full`) are unchanged in Tailwind v4, so every size in the mockups still maps to a class (e.g. 14px → `text-sm`, 16px radius → `rounded-2xl`, 56px → `h-14`).
- Never hard-code a hex in a component; use the token class (`bg-muted`, `text-muted-foreground`, `bg-suit-army`).

Both NativeWind v5 and gluestack v5 were pre-release (preview / alpha) when this was written. Check the docs for the version you install, and re-add components with the gluestack CLI rather than copying older ones.

### Colour tokens

Values are space-separated RGB channels, set per scheme and exposed as utilities with `@theme inline` in `global.css` (the gluestack CLI generates this structure; add to it rather than replacing it). The app is dark-only: give the variables a single set of dark values and render `<GluestackUIProvider mode="dark">`, so it never follows the phone's light mode.

**gluestack's semantic tokens:**

| Token                  | Hex       | RGB           | Used for                                                     |
| ---------------------- | --------- | ------------- | ------------------------------------------------------------ |
| `background`           | `#141821` | `20 24 33`    | Screen background                                            |
| `foreground`           | `#EDE9E0` | `237 233 224` | Primary text                                                 |
| `card`                 | `#1E2430` | `30 36 48`    | Raised surfaces, e.g. the choice sheet                       |
| `card-foreground`      | `#EDE9E0` | `237 233 224` | Text on cards                                                |
| `popover`              | `#1E2430` | `30 36 48`    | Sheets / menus, if added                                     |
| `popover-foreground`   | `#EDE9E0` | `237 233 224` | Text on popovers                                             |
| `primary`              | `#E3B75B` | `227 183 91`  | Gold accent: total score, primary buttons, selection borders |
| `primary-foreground`   | `#1A1408` | `26 20 8`     | Text and icons on gold buttons                               |
| `secondary`            | `#2A3242` | `42 50 66`    | Secondary buttons, if needed                                 |
| `secondary-foreground` | `#EDE9E0` | `237 233 224` | Text on secondary buttons                                    |
| `muted`                | `#1A1F2A` | `26 31 42`    | List rows, grid tiles, home bottom bar                       |
| `muted-foreground`     | `#A9B0BD` | `169 176 189` | Captions, suit names, counters                               |
| `accent`               | `#2E2A1E` | `46 42 30`    | Selected tile / selected radio background                    |
| `accent-foreground`    | `#F3E4BE` | `243 228 190` | Text on a selected background                                |
| `destructive`          | `#FF8A8A` | `255 138 138` | Penalties (always with a minus sign)                         |
| `border`               | `#2C3343` | `44 51 67`    | Tile and card borders, dividers                              |
| `input`                | `#3A4252` | `58 66 82`    | Outline buttons, input borders                               |
| `ring`                 | `#E3B75B` | `227 183 91`  | Focus ring                                                   |

**App-specific tokens** (add alongside the semantic ones, same format):

| Token                         | Hex       | RGB           | Used for                                                            |
| ----------------------------- | --------- | ------------- | ------------------------------------------------------------------- |
| `primary-pressed`             | `#F0CD82` | `240 205 130` | Pressed / hover state of primary                                    |
| `subtle-foreground`           | `#C9CED8` | `201 206 216` | Secondary text: explanations, sub-totals                            |
| `icon`                        | `#8D95A3` | `141 149 163` | Decorative icons only (too low-contrast for text)                   |
| `border-strong`               | `#4A5262` | `74 82 98`    | Unselected radio rings, empty progress pips (dashed)                |
| `warning`                     | `#F08A5D` | `240 138 93`  | Warning border, uncertain scan outlines                             |
| `warning-muted`               | `#2A1F1A` | `42 31 26`    | "Not sure about this card" panel background                         |
| `warning-foreground`          | `#F8B596` | `248 181 150` | Warning text                                                        |
| `success`                     | `#9DD49A` | `157 212 154` | Bonuses, matched-card ticks                                         |
| `camera`                      | `#0B0D12` | `11 13 18`    | Camera screen background                                            |
| `destructive-muted`           | `#3A1F22` | `58 31 34`    | Destructive confirm button background (with a `destructive` border) |
| `destructive-foreground`      | `#FFB3B3` | `255 179 179` | Destructive confirm button text                                     |
| `raised`                      | `#262D3B` | `38 45 59`    | Scoreboard rows and confirm dialogs, raised above a `popover` sheet |
| `scoreboard`                  | `#2A2519` | `42 37 25`    | Scoreboard strip and the top of its panel                           |
| `scoreboard-border`           | `#6B5A33` | `107 90 51`   | Scoreboard strip border, drag handle, disabled Add outline          |
| `scoreboard-badge`            | `#4A3D22` | `74 61 34`    | Player-count badge on the scoreboard strip                          |
| `scoreboard-muted-foreground` | `#A99A74` | `169 154 116` | Disabled Add text on the scoreboard strip                           |
| `suit-army`                   | `#000000` | `0 0 0`       | Black                                                               |
| `suit-artifact`               | `#E67E22` | `230 126 34`  | Orange                                                              |
| `suit-beast`                  | `#1E7B3A` | `30 123 58`   | Green                                                               |
| `suit-flame`                  | `#D93636` | `217 54 54`   | Red                                                                 |
| `suit-flood`                  | `#1F4FA8` | `31 79 168`   | Dark blue                                                           |
| `suit-land`                   | `#8B5A2B` | `139 90 43`   | Brown                                                               |
| `suit-leader`                 | `#8E44C9` | `142 68 201`  | Purple                                                              |
| `suit-weapon`                 | `#B4B8BE` | `180 184 190` | Grey                                                                |
| `suit-weather`                | `#7CC4EE` | `124 196 238` | Light blue                                                          |
| `suit-wild`                   | `#E6E8EA` | `230 232 234` | White                                                               |
| `suit-wizard`                 | `#EE7FB8` | `238 127 184` | Pink                                                                |
| `suit-dot-ring`               | `#8D95A3` | `141 149 163` | 1px ring round every suit dot                                       |

Sketch of the additions in `global.css` (match the exact variable naming the CLI generated for the semantic tokens):

```css
@layer theme {
  :root {
    --success: 157 212 154;
    --suit-army: 0 0 0;
    /* …the rest of the app-specific tokens… */
  }
}

@theme inline {
  --color-success: rgb(var(--success));
  --color-suit-army: rgb(var(--suit-army));
  /* … */

  --font-heading: "Marcellus_400Regular";
  --font-body: "Inter_400Regular";
  --font-body-medium: "Inter_500Medium";
  --font-body-semibold: "Inter_600SemiBold";
  --font-body-bold: "Inter_700Bold";
}
```

The suit colours match the printed cards and the `SUITS` map in `src/infrastructure/driving/ui/theme.ts`, which is the source of truth. Several are dark (Army is black, Flood and Land are dark), so every suit dot has a 1px `suit-dot-ring` border to stay visible on the dark background, as `SuitDot.tsx` already does. Once the tokens exist, `theme.ts` should hold class names (or nothing) rather than hex values, so there's one source of colour.

Keep a `SUIT_COLOR_CLASS` map in code (`{ army: 'bg-suit-army', … }`) rather than building class names from strings: Tailwind v4 still only generates classes it finds written out in full.

### Type, spacing and radius scales

| Role                                                   | Class                   | Size |
| ------------------------------------------------------ | ----------------------- | ---- |
| Breakdown total                                        | `font-heading text-4xl` | 36   |
| Live score (home bottom bar)                           | `font-heading text-3xl` | 30   |
| Screen titles                                          | `font-heading text-2xl` | 24   |
| Camera title, stat-tile numbers                        | `text-xl`               | 20   |
| Section headings, card points                          | `text-lg`               | 18   |
| Body, buttons, list names                              | `text-base`             | 16   |
| Secondary text, tiles                                  | `text-sm`               | 14   |
| Captions, suit headings (uppercase, `tracking-widest`) | `text-xs`               | 12   |

- **Fonts:** `heading` = Marcellus (regular only, so never bold a heading), `body` = Inter. In React Native each Inter weight is its own font family (`Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`, `Inter_700Bold` from `@expo-google-fonts/inter`), so `font-medium` alone won't switch weight. The `--font-*` entries in `@theme inline` above create `font-heading`, `font-body`, `font-body-medium`, `font-body-semibold` and `font-body-bold`; use those instead of `font-*` weight classes. The family names must match the ones `expo-font` registers (already listed in `theme.ts`).
- **Spacing:** 4px grid. Screen side padding `px-4`, gaps between list rows `gap-1`, between tiles `gap-1.5`, between sections `gap-3.5` / `gap-4`.
- **Heights:** full-width primary buttons and hand rows `h-14` (56), the home "Breakdown" button, tiles and radio rows `min-h-12` (48), icon buttons `h-11 w-11` (44), progress pips `h-3 w-3` (12, filled `bg-primary`) with `gap-1`, shutter `h-20 w-20` (80).
- **Radii:** tiles `rounded-lg` (8), list rows and secondary buttons `rounded-xl` (12), cards, primary buttons and the viewfinder `rounded-2xl` (16), pills, pips and dots `rounded-full`.

### Component mapping

| Mockup element                                 | gluestack-ui component                                                                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Screen layouts, rows                           | `Box`, `VStack`, `HStack`                                                                                                                                    |
| Titles / body text                             | `Heading`, `Text`                                                                                                                                            |
| "Breakdown" (home), "Looks right: add to hand" | `Button`, primary / solid style, large size, + `ButtonText` (+ `ButtonIcon`)                                                                                 |
| "Scan" (home header)                           | `Button`, primary / solid style, small size, fully rounded                                                                                                   |
| "Clear" (home header)                          | `Button`, link / ghost style                                                                                                                                 |
| Choice strip under a tile                      | `Pressable` (separate from the tile's own `Pressable`), `accessibilityLabel` "Choose a card for Shapeshifter" or "Shapeshifter: as Dragon (Beast). Change"   |
| Choice options sheet                           | `Actionsheet` with `ActionsheetDragIndicator`, a scrollable list (`ActionsheetScrollView` / `ActionsheetSectionList`) of `ActionsheetItem`s                  |
| Progress pips                                  | `Pressable` (opens the breakdown) wrapping an `HStack` of `Box` circles; give the `Pressable` an `accessibilityLabel` such as "5 of 7 cards. Show breakdown" |
| Breakdown row remove                           | `Button`, link / ghost style, icon only, `accessibilityLabel="Remove <card> from hand"`                                                                      |
| Back, close, flash, remove-card                | `Button`, link / ghost style with `ButtonIcon` only, plus `accessibilityLabel`                                                                               |
| Breakdown rows, "not sure" panel               | `Card`                                                                                                                                                       |
| Grid tiles                                     | `Pressable` with `accessibilityRole="checkbox"` and `accessibilityState={{ checked }}`                                                                       |
| Scan candidates                                | `RadioGroup` → `Radio`, `RadioIndicator`, `RadioIcon`, `RadioLabel`                                                                                          |
| Dividers above bottom bars                     | `Divider`                                                                                                                                                    |
| Scoreboard panel, add-to-scoreboard sheet      | `Actionsheet`, the add sheet inside a `KeyboardAvoidingView` so it rises with the keyboard                                                                   |
| Player name field                              | `Input` with `InputField`                                                                                                                                    |
| Clear / remove-score confirmation              | `AlertDialog`                                                                                                                                                |
| Icons                                          | `Icon` with `lucide-react-native` (see below)                                                                                                                |
| Camera                                         | `CameraView` from `expo-camera`, with detection boxes as absolutely positioned `Box`es                                                                       |

Button styles are described rather than given as exact prop values: use the `variant` / `action` / `size` options defined in the v5 `Button` the CLI adds to `components/ui/button`, since that file is the reference for its API.

Icons used, by lucide name: `ChevronLeft` (back), `ChevronRight` (show breakdown), `RotateCcw` (clear hand), `Camera` (scan), `X` (close / remove card), `ZapOff` (flash), `Image` (photos), `Check` (selected / matched), `CircleAlert` (not sure), `Trophy` (scoreboard, first place), `Plus` (add to scoreboard), `ChevronUp` / `ChevronDown` (open / close the scoreboard).

### Translating the mockup CSS

- **CSS grid doesn't exist in React Native,** even with NativeWind v5. The tile grid uses `display: grid` in the HTML; build them as `flex-row flex-wrap` with each tile `basis-[31%]` (or measure widths). gluestack's `Grid`/`GridItem` is another option but was still marked alpha.
- **Scrolling:** the tile list and breakdown list are `ScrollView`s (or `FlatList` / `SectionList` for the suit-grouped tiles). The suit filter strip, if it comes back, would be a horizontal `ScrollView`.
- **Tabular numbers:** points columns use tabular figures; use the `tabular-nums` class (maps to `fontVariant`).
- **Safe areas:** the mockups use fixed top and bottom padding. In the app, use `SafeAreaView` (or `useSafeAreaInsets`) instead, so bars clear the notch and home indicator.
- **Selected states:** drive selected styling from props (`className={checked ? 'border-primary bg-accent' : 'border-border bg-muted'}`), keeping both strings written out in full.

## Accessibility

- Touch targets are at least 44 × 44 pt; the main action buttons are 52–56 pt tall.
- Icon-only buttons (remove card, close camera, flash) need accessibility labels, e.g. "Remove Unicorn".
- Grid tiles are toggles: expose their selected state to screen readers (`accessibilityState={{ selected }}`).
- Text colours were chosen for at least 4.5:1 contrast on the dark background; keep that when adjusting greys. `icon` is for icons only.

## Open questions

- Should the scoreboard survive restarting the app, and should finished games be kept as a history? Today it holds one game, in memory.
- Recent player names, to pick from when adding a score, are designed but not built.
- Which recognition approach to use: on-device text recognition (offline, free, needs a development build) or a cloud service (simpler, better on angled cards, small cost per scan).
