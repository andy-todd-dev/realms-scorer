import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Trophy from "lucide-react-native/icons/trophy";
import X from "lucide-react-native/icons/x";
import { ReactNode, useCallback, useEffect, useRef } from "react";
import { BackHandler, ScrollView, type ScrollViewInstance } from "react-native";
import { useAppSelector } from "../state/hooks";
import {
  addSheetOpened,
  cardRevealRequested,
  playerHandClosed,
  screenOpened,
} from "./navigation";
import { useNavigation } from "./NavigationProvider";
import {
  BreakdownRow,
  selectBreakdown,
  selectHandProgress,
  selectPlayerHand,
  selectScore,
} from "../state/selectors";
import { Box } from "./gluestack/box";
import { Button, ButtonIcon, ButtonText } from "./gluestack/button";
import { Divider } from "./gluestack/divider";
import { Heading } from "./gluestack/heading";
import { HStack } from "./gluestack/hstack";
import { Icon } from "./gluestack/icon";
import { Pressable } from "./gluestack/pressable";
import { Text } from "./gluestack/text";
import { VStack } from "./gluestack/vstack";
import { CardChip } from "./CardChip";
import { RowBadge } from "./RowBadge";
import { describeBlankReason, describeScoreLine } from "./score-wording";
import { placeText } from "./scoreboard-wording";
import { Screen } from "./Screen";
import { useUseCases } from "./UseCasesProvider";
import { StripedFill } from "./StripedFill";
import { SuitDot } from "./SuitDot";
import { NO_VALUE, SUITS } from "./theme";

// NativeWind has no class for this on native, so it has to be a style.
const TABULAR_NUMBERS = { fontVariant: ["tabular-nums" as const] };

// One line under a card's name, such as its base strength or a bonus and its reason. Struck through for a figure that doesn't count.
function FigureLine({
  label,
  value,
  valueClassName,
  struck = false,
  readOnly,
}: {
  label: string;
  value: string;
  valueClassName: string;
  struck?: boolean;
  readOnly: boolean;
}) {
  return (
    <HStack
      className={
        readOnly
          ? "justify-between gap-3 pr-2.5 pl-5"
          : "justify-between gap-3 pr-13.5 pl-5"
      }
    >
      <Text
        size="sm"
        // Long reasons wrap rather than push the value off the row.
        className={
          struck
            ? "flex-1 text-muted-foreground line-through"
            : "flex-1 text-subtle-foreground"
        }
      >
        {label}
      </Text>
      <Text
        size="sm"
        className={
          struck ? "text-muted-foreground line-through" : valueClassName
        }
        style={TABULAR_NUMBERS}
      >
        {value}
      </Text>
    </HStack>
  );
}

function CardFigures({
  row,
  readOnly,
}: {
  row: BreakdownRow;
  readOnly: boolean;
}) {
  const { blanked, blankReason, figures } = row;

  if (!figures) {
    return null;
  }

  // A blanked card's text doesn't apply, so only its base strength is shown, struck through, with why it was blanked.
  return (
    <>
      <FigureLine
        label="Base strength"
        value={figures.base}
        valueClassName="text-subtle-foreground"
        struck={blanked}
        readOnly={readOnly}
      />
      {blanked && blankReason && (
        <Text
          testID={`blank-reason-${row.id}`}
          size="sm"
          className={
            readOnly
              ? "pr-2.5 pl-5 text-foreground"
              : "pr-13.5 pl-5 text-foreground"
          }
        >
          {describeBlankReason(blankReason)}
        </Text>
      )}
      {!blanked &&
        figures.lines.map((line, index) => (
          <FigureLine
            key={index}
            label={describeScoreLine(line)}
            value={line.value}
            valueClassName={
              line.ability === "bonus" ? "text-success" : "text-destructive"
            }
            readOnly={readOnly}
          />
        ))}
    </>
  );
}

// The row's own choice, first under its name: "Chose [Swamp]", or "Chose [Bell Tower] → Wizard" with a suit.
function ChoseLine({
  row,
  onGoToCard,
  readOnly,
}: {
  row: BreakdownRow;
  onGoToCard: (cardId: string) => void;
  readOnly: boolean;
}) {
  const { chosen, chosenSuit } = row;

  if (!chosen) {
    return null;
  }

  return (
    <HStack
      className={
        readOnly
          ? "flex-wrap items-center gap-1.5 pr-2.5 pl-5"
          : "flex-wrap items-center gap-1.5 pr-13.5 pl-5"
      }
    >
      <Text size="sm" className="text-subtle-foreground">
        Chose
      </Text>
      <CardChip
        testID={`chosen-card-${row.id}`}
        name={chosen.name}
        suit={chosen.suit}
        variant="chose"
        accessibilityLabel={
          chosen.inHand
            ? `${row.name} chose ${chosen.name}. Go to ${chosen.name}`
            : `${row.name} chose ${chosen.name}`
        }
        onPress={chosen.inHand ? () => onGoToCard(chosen.id) : undefined}
      />
      {chosenSuit && (
        <Text size="sm" className="text-subtle-foreground">
          → {SUITS[chosenSuit].label}
        </Text>
      )}
    </HStack>
  );
}

// Without a remove button, the total sits nearer the row's edge.
function rowClassName(
  { blanked, choicePending }: BreakdownRow,
  readOnly: boolean,
): string {
  if (blanked) {
    return readOnly
      ? "gap-1.5 overflow-hidden rounded-2xl border-[1.5px] border-dashed border-border-strong pt-1 pr-3.5 pb-3 pl-3.5"
      : "gap-1.5 overflow-hidden rounded-2xl border-[1.5px] border-dashed border-border-strong pt-1 pr-1 pb-3 pl-3.5";
  }

  if (choicePending) {
    return readOnly
      ? "gap-1.5 rounded-2xl border-[1.5px] border-warning bg-warning-muted pt-1 pr-3.5 pb-3 pl-3.5"
      : "gap-1.5 rounded-2xl border-[1.5px] border-warning bg-warning-muted pt-1 pr-1 pb-3 pl-3.5";
  }

  return readOnly
    ? "gap-1.5 rounded-2xl border-[1.5px] border-transparent bg-muted pt-1 pr-3.5 pb-3 pl-3.5"
    : "gap-1.5 rounded-2xl border-[1.5px] border-transparent bg-muted pt-1 pr-1 pb-3 pl-3.5";
}

// Back returns to the screen the breakdown was opened from, on the hardware button as on the header's.
function useBackButton(onBack: () => void) {
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onBack();
        return true;
      },
    );

    return () => subscription.remove();
  }, [onBack]);
}

// The live hand's breakdown, where cards can be removed and the hand added to the scoreboard.
export function BreakdownScreen() {
  const { navigate } = useNavigation();
  const { rows } = useAppSelector(selectBreakdown);
  const { breakdownWarning } = useAppSelector(selectHandProgress);
  const score = useAppSelector(selectScore) ?? NO_VALUE;
  const back = useCallback(() => navigate(screenOpened("home")), [navigate]);

  useBackButton(back);

  return (
    <BreakdownView
      title="Score breakdown"
      subtitle={null}
      back={{ testID: "back-to-cards", label: "Back to cards", onPress: back }}
      rows={rows}
      warning={breakdownWarning}
      total={score}
      readOnly={false}
    >
      <Button
        testID="add-to-scoreboard"
        onPress={() => navigate(addSheetOpened())}
        className="mt-2.5 -ml-1 min-h-12 gap-2"
      >
        <ButtonIcon as={Trophy} className="h-4.5 w-4.5" />
        <ButtonText>Add to scoreboard</ButtonText>
      </Button>
    </BreakdownView>
  );
}

// A player's hand as it was added to the scoreboard, read-only. Back returns to the panel it was opened from.
export function PlayerHandScreen({ player }: { player: string }) {
  const { navigate } = useNavigation();
  const hand = useAppSelector((state) => selectPlayerHand(state, player));
  const back = useCallback(() => navigate(playerHandClosed()), [navigate]);

  useBackButton(back);

  if (!hand) {
    return null;
  }

  return (
    <BreakdownView
      title={`${player}’s hand`}
      subtitle={placeText(hand.rank, hand.tied)}
      back={{
        testID: "back-to-scoreboard",
        label: "Back to scoreboard",
        onPress: back,
      }}
      rows={hand.breakdown.rows}
      warning={null}
      total={hand.total}
      readOnly
    />
  );
}

function BreakdownView({
  title,
  subtitle,
  back,
  rows,
  warning,
  total,
  readOnly,
  children,
}: {
  title: string;
  subtitle: string | null;
  back: { testID: string; label: string; onPress: () => void };
  rows: readonly BreakdownRow[];
  warning: string | null;
  total: string | number;
  readOnly: boolean;
  // Below the total, for the live hand's actions.
  children?: ReactNode;
}) {
  const { removeCardFromHand } = useUseCases();
  const { navigate } = useNavigation();
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Where each card's row starts in the list, so a card chip can scroll to it.
  const rowOffsets = useRef(new Map<string, number>());

  const goToCard = (cardId: string) => {
    const y = rowOffsets.current.get(cardId);

    if (y !== undefined) {
      scrollRef.current?.scrollTo({ y, animated: true });
    }
  };

  return (
    <Screen>
      <HStack className="items-center gap-1 px-3 pt-4 pb-1">
        <Button
          testID={back.testID}
          accessibilityLabel={back.label}
          variant="ghost"
          size="icon"
          onPress={back.onPress}
        >
          <ButtonIcon as={ChevronLeft} className="h-5.5 w-5.5" />
        </Button>
        <VStack className="flex-1">
          <Heading
            testID="breakdown-title"
            size="xl"
            accessibilityRole="header"
          >
            {title}
          </Heading>
          {subtitle !== null && (
            <Text
              testID="breakdown-subtitle"
              size="sm"
              className="text-muted-foreground"
            >
              {subtitle}
            </Text>
          )}
        </VStack>
      </HStack>

      <ScrollView
        ref={scrollRef}
        className="mt-2 flex-1"
        contentContainerClassName="gap-2 px-4 pb-3"
      >
        {rows.map((row) => (
          <VStack
            // border-dashed sets a CSS variable, and react-native-css needs a new component when that changes.
            key={`${row.id}-${row.blanked}`}
            testID={`breakdown-card-${row.id}`}
            onLayout={(event) =>
              rowOffsets.current.set(row.id, event.nativeEvent.layout.y)
            }
            className={rowClassName(row, readOnly)}
          >
            {row.blanked && <StripedFill />}
            <HStack className="min-h-11 items-center gap-2.5">
              <SuitDot suit={row.suit} />
              <HStack className="flex-1 flex-wrap items-center gap-x-1.5">
                <Text
                  className={
                    row.blanked
                      ? "font-body-semibold text-subtle-foreground"
                      : "font-body-semibold text-foreground"
                  }
                >
                  {row.name}
                </Text>
                <Text size="xs" className="text-muted-foreground">
                  {SUITS[row.suit].label}
                  {row.addedByName && ` · added by ${row.addedByName}`}
                </Text>
                {row.blanked && (
                  <RowBadge testID={`row-badge-${row.id}`} kind="blanked" />
                )}
                {row.choicePending && (
                  <RowBadge
                    testID={`row-badge-${row.id}`}
                    kind="choiceNeeded"
                  />
                )}
              </HStack>
              <Text
                testID={`card-total-${row.id}`}
                size="lg"
                className={
                  row.blanked || row.choicePending
                    ? "font-body-bold text-muted-foreground"
                    : "font-body-bold text-primary"
                }
                style={TABULAR_NUMBERS}
              >
                {row.figures?.total ?? NO_VALUE}
              </Text>
              {!readOnly &&
                (row.addedByName === null ? (
                  <Button
                    testID={`remove-card-${row.id}`}
                    accessibilityLabel={`Remove ${row.name} from hand`}
                    variant="ghost"
                    size="icon"
                    // A failed removal leaves the hand as it was.
                    onPress={() =>
                      removeCardFromHand.execute(row.id).catch(() => undefined)
                    }
                  >
                    <ButtonIcon as={X} className="h-4.5 w-4.5 text-icon" />
                  </Button>
                ) : (
                  // Keeps the total lined up with the rows that have a remove button. The card is changed through its chooser's choice.
                  <Box className="h-11 w-11" />
                ))}
            </HStack>
            <ChoseLine row={row} onGoToCard={goToCard} readOnly={readOnly} />
            <CardFigures row={row} readOnly={readOnly} />
            {row.choicePending && !readOnly && (
              <Pressable
                testID={`choice-needed-${row.id}`}
                accessibilityRole="button"
                onPress={() => navigate(cardRevealRequested(row.id))}
                className="ml-5 min-h-11 flex-row items-center gap-1 self-start"
              >
                <Text
                  size="sm"
                  className="font-body-semibold text-warning-foreground"
                >
                  Choose on the cards screen
                </Text>
                <Icon
                  as={ChevronRight}
                  className="h-4 w-4 text-warning-foreground"
                />
              </Pressable>
            )}
          </VStack>
        ))}
      </ScrollView>

      <Divider />
      <VStack className="gap-0.5 px-5 pt-3 pb-4">
        {warning && (
          <Text
            testID="breakdown-warning"
            size="sm"
            className="font-body-semibold text-warning-foreground"
          >
            {warning}
          </Text>
        )}
        <HStack className="items-baseline justify-between">
          <Text
            size="xs"
            className="font-body-semibold tracking-widest text-muted-foreground uppercase"
          >
            Total
          </Text>
          <Text
            testID="breakdown-total"
            className="font-heading text-4xl text-primary"
          >
            {total}
          </Text>
        </HStack>
        {children}
      </VStack>
    </Screen>
  );
}
