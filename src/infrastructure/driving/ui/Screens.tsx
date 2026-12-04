import { useEffect } from "react";
import { StatusBar, View } from "react-native";
import { useAppSelector } from "../state/hooks";
import { selectHand } from "../state/selectors";
import { AddToScoreboardSheet } from "./AddToScoreboardSheet";
import { BreakdownScreen, PlayerHandScreen } from "./BreakdownScreen";
import { HomeScreen } from "./HomeScreen";
import { useNavigation, useNavigationFollowsHand } from "./NavigationProvider";
import { ScanProgress } from "./ScanProgress";
import { ScanReviewScreen } from "./ScanReviewScreen";
import { ScoreboardPanel } from "./ScoreboardPanel";
import { useScan } from "./ScanProvider";
import { useUseCases } from "./UseCasesProvider";

export function Screens() {
  const { loadAppInfo, loadVariant } = useUseCases();
  const { screen, playerHandFor } = useNavigation().navigation;
  const hand = useAppSelector(selectHand);
  // A scan being checked shows over whichever screen it started from, and leaves it as it was.
  const reviewingScan = useScan().scan.status === "review";

  // Loading the variant scores the starting hand under it. Without app info, the version just isn't shown.
  useEffect(() => {
    loadVariant.execute();
    loadAppInfo.execute().catch(() => undefined);
  }, [loadAppInfo, loadVariant]);

  useNavigationFollowsHand(hand.cardIds);

  return (
    <>
      <StatusBar barStyle="light-content" />
      {/* Home stays mounted behind the breakdown, to keep its scroll position and header state. */}
      <View
        className={screen === "home" && !reviewingScan ? "flex-1" : "hidden"}
      >
        <HomeScreen />
      </View>
      {screen === "breakdown" && !reviewingScan && <BreakdownScreen />}
      {screen === "playerHand" && playerHandFor !== null && !reviewingScan && (
        <PlayerHandScreen player={playerHandFor} />
      )}
      {/* Over whichever screen opened them: the add sheet opens from the breakdown as well as the cards. */}
      <ScoreboardPanel />
      <AddToScoreboardSheet />
      {reviewingScan && <ScanReviewScreen />}
      <ScanProgress />
    </>
  );
}
