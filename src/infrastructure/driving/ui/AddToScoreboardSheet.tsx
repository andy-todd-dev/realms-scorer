import X from "lucide-react-native/icons/x";
import { useState } from "react";
import { KeyboardAvoidingView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppSelector } from "../state/hooks";
import {
  selectHandCardIds,
  selectPendingChoiceCardNames,
  selectScore,
  selectScoreboard,
  selectScoreboardEntryFor,
} from "../state/selectors";
import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
} from "./gluestack/actionsheet";
import { Button, ButtonIcon, ButtonText } from "./gluestack/button";
import { Heading } from "./gluestack/heading";
import { HStack } from "./gluestack/hstack";
import { Input, InputField } from "./gluestack/input";
import { Text } from "./gluestack/text";
import { VStack } from "./gluestack/vstack";
import { addSheetClosed, scoreAdded } from "./navigation";
import { useNavigation } from "./NavigationProvider";
import {
  addLabel,
  handSummary,
  newGameLabel,
  pendingChoiceWarning,
  replaceWarning,
} from "./scoreboard-wording";
import { useUseCases } from "./UseCasesProvider";

// Space below the buttons, on top of the bottom inset.
const BOTTOM_PADDING = 28;

// Adds the hand to the scoreboard under a player's name, from the strip, the panel or the breakdown.
export function AddToScoreboardSheet() {
  const { navigation, navigate } = useNavigation();
  const isOpen = navigation.addSheetOpen;
  const { bottom } = useSafeAreaInsets();
  const close = () => navigate(addSheetClosed());

  return (
    <Actionsheet isOpen={isOpen} onClose={close}>
      <ActionsheetBackdrop />
      {/* Gluestack's sheet doesn't move for the keyboard, and Android leaves a modal's size alone when it opens. */}
      <KeyboardAvoidingView behavior="padding" className="w-full">
        <ActionsheetContent
          testID="add-score-sheet"
          className="items-stretch gap-4 rounded-t-3xl border-t-0 bg-popover px-4 pt-2"
          style={{ paddingBottom: bottom + BOTTOM_PADDING }}
        >
          <ActionsheetDragIndicatorWrapper className="py-0">
            <ActionsheetDragIndicator className="h-1 w-9 bg-border-strong" />
          </ActionsheetDragIndicatorWrapper>
          {/* Mounted only while open, so the name starts empty each time. */}
          {isOpen && <SheetBody onClose={close} />}
        </ActionsheetContent>
      </KeyboardAvoidingView>
    </Actionsheet>
  );
}

function SheetBody({ onClose }: { onClose: () => void }) {
  const { navigate } = useNavigation();
  const { addHandToScoreboard } = useUseCases();
  const [name, setName] = useState("");
  const [failed, setFailed] = useState(false);
  const live = {
    score: useAppSelector(selectScore),
    cardCount: useAppSelector(selectHandCardIds).length,
    pendingCards: useAppSelector(selectPendingChoiceCardNames),
    boardCount: useAppSelector(selectScoreboard).count,
    existing: useAppSelector((state) => selectScoreboardEntryFor(state, name)),
  };
  /*
    What the sheet showed when Add was pressed, kept until the add finishes. The add saves the board and empties the
    hand before it returns, and the sheet would otherwise show the player as already on the board, and the empty hand.
  */
  const [adding, setAdding] = useState<typeof live | null>(null);
  const [addCompleted, setAddCompleted] = useState(false);
  const { score, cardCount, pendingCards, boardCount, existing } =
    adding ?? live;
  const player = name.trim();
  const canAdd = player !== "" && adding === null;

  // Changing the name clears the last failure, so the player can try again.
  const changeName = (text: string) => {
    setName(text);
    setFailed(false);
  };

  // The sheet stays open, with the name, if adding fails, so nothing typed is lost.
  const add = async (newGame: boolean) => {
    setAdding(live);
    setFailed(false);
    try {
      await addHandToScoreboard.execute({ player, newGame });
      setAddCompleted(true);
      navigate(scoreAdded(player));
    } catch {
      setFailed(true);
    } finally {
      setAdding(null);
    }
  };

  return (
    <>
      <HStack className="-mr-2 items-start gap-1">
        <VStack className="flex-1 gap-0.5 pt-1.5">
          <Heading size="lg" accessibilityRole="header">
            Add to scoreboard
          </Heading>
          <Text
            testID="add-score-summary"
            size="sm"
            className="text-muted-foreground"
          >
            {handSummary(score, cardCount)}
          </Text>
        </VStack>
        <Button
          testID="close-add-score"
          accessibilityLabel="Close"
          variant="ghost"
          size="icon"
          onPress={onClose}
        >
          <ButtonIcon as={X} className="h-5 w-5 text-subtle-foreground" />
        </Button>
      </HStack>

      {pendingCards.length > 0 && (
        <Warning testID="add-score-pending">
          {pendingChoiceWarning(pendingCards)}
        </Warning>
      )}

      <VStack className="gap-1.5">
        <Text
          size="xs"
          className="font-body-semibold tracking-widest text-subtle-foreground uppercase"
        >
          Player name
        </Text>
        <Input
          className={
            existing
              ? "min-h-12 rounded-xl border-[1.5px] border-warning bg-background px-3.5"
              : player !== ""
                ? "min-h-12 rounded-xl border-[1.5px] border-primary bg-background px-3.5"
                : "min-h-12 rounded-xl border-[1.5px] border-input bg-background px-3.5"
          }
        >
          <InputField
            testID="player-name"
            accessibilityLabel="Player name"
            placeholder="Type a name"
            autoCapitalize="words"
            autoCorrect={false}
            autoFocus
            returnKeyType="done"
            value={name}
            onChangeText={changeName}
            onSubmitEditing={() => canAdd && add(false)}
            className="font-body-medium text-base text-foreground"
          />
        </Input>
      </VStack>

      {existing && !addCompleted && (
        <Warning testID="add-score-replaces">
          {replaceWarning(existing.player, existing.total)}
        </Warning>
      )}

      {failed && (
        <Text
          testID="add-score-failed"
          size="sm"
          className="font-body-semibold text-destructive"
        >
          Couldn’t add this score. Try again.
        </Text>
      )}

      <VStack className="gap-2">
        <Button
          testID="add-score"
          isDisabled={!canAdd}
          onPress={() => add(false)}
          className="min-h-12"
        >
          <ButtonText>
            {addLabel(boardCount, existing?.player ?? null)}
          </ButtonText>
        </Button>
        {boardCount > 0 && (
          <Button
            testID="add-score-new-game"
            variant="outline"
            isDisabled={!canAdd}
            onPress={() => add(true)}
            className="min-h-12 border-[1.5px] border-border-strong"
          >
            <ButtonText>{newGameLabel(boardCount)}</ButtonText>
          </Button>
        )}
      </VStack>
    </>
  );
}

function Warning({ testID, children }: { testID: string; children: string }) {
  return (
    <Text
      testID={testID}
      accessibilityRole="alert"
      size="sm"
      className="rounded-xl border border-warning bg-warning-muted px-3.5 py-3 leading-normal text-warning-foreground"
    >
      {children}
    </Text>
  );
}
