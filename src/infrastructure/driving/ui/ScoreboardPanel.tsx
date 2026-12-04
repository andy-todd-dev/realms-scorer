import ChevronDown from "lucide-react-native/icons/chevron-down";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Trophy from "lucide-react-native/icons/trophy";
import X from "lucide-react-native/icons/x";
import { useState } from "react";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppSelector } from "../state/hooks";
import { ScoreboardRow, selectScoreboard } from "../state/selectors";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
} from "./gluestack/actionsheet";
import { Box } from "./gluestack/box";
import { Button, ButtonIcon, ButtonText } from "./gluestack/button";
import { HStack } from "./gluestack/hstack";
import { Icon } from "./gluestack/icon";
import { Pressable } from "./gluestack/pressable";
import { Text } from "./gluestack/text";
import { VStack } from "./gluestack/vstack";
import { playerHandOpened, scoreboardClosed } from "./navigation";
import { useNavigation } from "./NavigationProvider";
import { AddScorePill, ScoreboardTitle } from "./ScoreboardStrip";
import {
  clearConfirmBody,
  rankText,
  removeConfirmBody,
  removeConfirmTitle,
  rowLabel,
  tiedText,
} from "./scoreboard-wording";
import { useUseCases } from "./UseCasesProvider";

// NativeWind has no class for this on native, so it has to be a style.
const TABULAR_NUMBERS = { fontVariant: ["tabular-nums" as const] };

// Space below the last control, on top of the bottom inset.
const BOTTOM_PADDING = 20;

type Confirming =
  | { readonly kind: "clear" }
  | {
      readonly kind: "remove";
      readonly player: string;
      readonly total: number;
    };

// The current game's scores, pulled up over the cards from the strip.
export function ScoreboardPanel() {
  const { navigation, navigate } = useNavigation();
  const { clearScoreboard, removeFromScoreboard } = useUseCases();
  const { rows, count } = useAppSelector(selectScoreboard);
  const { scoreboardOpen, justAdded } = navigation;
  // What the dialog asks, kept while it fades out after closing, so its wording doesn't change as it goes.
  const [dialog, setDialog] = useState<{
    isOpen: boolean;
    confirming: Confirming;
  }>({ isOpen: false, confirming: { kind: "clear" } });
  const setConfirming = (confirming: Confirming | null) =>
    setDialog((current) =>
      confirming ? { isOpen: true, confirming } : { ...current, isOpen: false },
    );
  const shown = dialog.confirming;
  const { bottom } = useSafeAreaInsets();
  const close = () => navigate(scoreboardClosed());
  // Straight after an add, the next player is who the panel is for.
  const showNextPlayer = justAdded !== null && count > 0;

  // A failed change leaves the board as it was, still showing.
  const confirm = () => {
    if (shown.kind === "clear") {
      clearScoreboard.execute().catch(() => undefined);
    } else {
      removeFromScoreboard.execute(shown.player).catch(() => undefined);
    }
    setConfirming(null);
  };

  return (
    <>
      <Actionsheet isOpen={scoreboardOpen} onClose={close}>
        <ActionsheetBackdrop />
        <ActionsheetContent
          testID="scoreboard-panel"
          className="h-[92%] max-h-[92%] items-stretch rounded-t-3xl border-t-0 bg-popover p-0"
          style={{ paddingBottom: showNextPlayer ? 0 : bottom }}
        >
          <VStack className="rounded-t-3xl border-[1.5px] border-scoreboard-border bg-scoreboard pt-2">
            <ActionsheetDragIndicatorWrapper className="py-0">
              <ActionsheetDragIndicator className="h-1 w-9 bg-scoreboard-border" />
            </ActionsheetDragIndicatorWrapper>
            <HStack className="items-center gap-2.5 pt-0.5 pr-2 pb-1.5 pl-4">
              <ScoreboardTitle count={count} countTestID="panel-count" />
              <AddScorePill testID="panel-add-score" />
              <Button
                testID="close-scoreboard"
                accessibilityLabel="Back to your hand"
                variant="ghost"
                size="icon"
                onPress={close}
              >
                <ButtonIcon
                  as={ChevronDown}
                  className="h-5.5 w-5.5 text-accent-foreground"
                />
              </Button>
            </HStack>
          </VStack>

          {count === 0 ? (
            <Text
              testID="scoreboard-empty"
              className="flex-1 px-8 py-6 text-center leading-normal text-muted-foreground"
            >
              No scores yet. Score a hand, then tap Add.
            </Text>
          ) : (
            <ScrollView
              className="flex-1"
              contentContainerClassName="gap-2 px-4 pt-3 pb-4"
            >
              {rows.map((row) => (
                <EntryRow
                  key={row.player}
                  row={row}
                  justAdded={row.player === justAdded}
                  onOpen={() => navigate(playerHandOpened(row.player))}
                  onRemove={() =>
                    setConfirming({
                      kind: "remove",
                      player: row.player,
                      total: row.total,
                    })
                  }
                />
              ))}
              <HStack className="items-center justify-between gap-2 pt-1 pl-1">
                <Text size="sm" className="text-muted-foreground">
                  Tap a player to see their hand
                </Text>
                <Button
                  testID="clear-scoreboard"
                  variant="outline"
                  size="default"
                  onPress={() => setConfirming({ kind: "clear" })}
                  className="rounded-xl px-3"
                >
                  <ButtonText className="font-body-medium text-sm text-subtle-foreground">
                    Clear
                  </ButtonText>
                </Button>
              </HStack>
            </ScrollView>
          )}

          {showNextPlayer && (
            <Box
              className="border-t border-border px-4 pt-3"
              style={{ paddingBottom: bottom + BOTTOM_PADDING }}
            >
              <Button testID="score-next-player" onPress={close}>
                <ButtonText>Score the next player</ButtonText>
              </Button>
            </Box>
          )}
        </ActionsheetContent>
      </Actionsheet>

      <ConfirmDialog
        isOpen={dialog.isOpen}
        title={
          shown.kind === "remove"
            ? removeConfirmTitle(shown.player)
            : "Clear the scoreboard?"
        }
        body={
          shown.kind === "remove"
            ? removeConfirmBody(shown.player, shown.total)
            : clearConfirmBody(count)
        }
        action={shown.kind === "remove" ? "Remove" : "Clear"}
        onCancel={() => setConfirming(null)}
        onConfirm={confirm}
      />
    </>
  );
}

function EntryRow({
  row: { player, total, rank, tied, top },
  justAdded,
  onOpen,
  onRemove,
}: {
  row: ScoreboardRow;
  justAdded: boolean;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const meta = [tiedText(rank, tied), justAdded ? "Just added" : null]
    .filter((part) => part !== null)
    .join(" · ");

  return (
    <HStack
      testID={`scoreboard-entry-${player}`}
      className={
        justAdded
          ? "items-center rounded-2xl border-[1.5px] border-primary bg-accent"
          : "items-center rounded-2xl border-[1.5px] border-transparent bg-raised"
      }
    >
      <Pressable
        testID={`open-player-${player}`}
        accessibilityRole="button"
        accessibilityLabel={rowLabel(player, rank, tied, total)}
        onPress={onOpen}
        className="min-h-17 flex-1 flex-row items-center gap-3 py-2 pr-1 pl-3"
      >
        <Box className="w-8 items-center">
          {top ? (
            <Icon as={Trophy} className="h-5.5 w-5.5 text-primary" />
          ) : (
            <Text
              testID={`rank-${player}`}
              className="font-body-semibold text-muted-foreground"
              style={TABULAR_NUMBERS}
            >
              {rankText(rank, tied)}
            </Text>
          )}
        </Box>
        <VStack className="flex-1 gap-0.5">
          <Text
            size="lg"
            numberOfLines={1}
            className="font-body-semibold text-foreground"
          >
            {player}
          </Text>
          {meta !== "" && (
            <Text
              testID={`meta-${player}`}
              size="xs"
              className={
                justAdded
                  ? "font-body-semibold text-primary"
                  : "font-body-semibold text-muted-foreground"
              }
            >
              {meta}
            </Text>
          )}
        </VStack>
        <Text
          testID={`score-${player}`}
          className={
            top
              ? "font-heading text-3xl leading-none text-primary"
              : "font-heading text-3xl leading-none text-foreground"
          }
          style={TABULAR_NUMBERS}
        >
          {total}
        </Text>
        <Icon as={ChevronRight} className="h-4 w-4 text-icon" />
      </Pressable>
      <Button
        testID={`remove-score-${player}`}
        accessibilityLabel={`Remove ${player}’s score`}
        variant="ghost"
        size="icon"
        onPress={onRemove}
        className="mr-1"
      >
        <ButtonIcon as={X} className="h-4.5 w-4.5 text-icon" />
      </Button>
    </HStack>
  );
}
