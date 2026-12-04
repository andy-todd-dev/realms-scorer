import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { Scoreboard } from "../../../domain/scoreboard";

// The current game's scores, which the scoreboard use cases save whole. Held only in memory, so it starts empty.
const scoreboardSlice = createSlice({
  name: "scoreboard",
  initialState: [] as Scoreboard,
  reducers: {
    // Returns the payload as the new state, as an Immer draft can't hold the board's readonly arrays.
    scoreboardSaved: (_, action: PayloadAction<Scoreboard>) => action.payload,
  },
});

export const { scoreboardSaved } = scoreboardSlice.actions;
export const scoreboardReducer = scoreboardSlice.reducer;
