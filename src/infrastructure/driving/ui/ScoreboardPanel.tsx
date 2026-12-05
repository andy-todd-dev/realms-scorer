import BottomSheet, {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ChevronUp from "lucide-react-native/icons/chevron-up";
import Plus from "lucide-react-native/icons/plus";
import Trophy from "lucide-react-native/icons/trophy";
import X from "lucide-react-native/icons/x";
import { styled } from "nativewind";
import {
  type ComponentType,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BackHandler,
  type LayoutChangeEvent,
  type ScrollViewProps,
} from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useAppSelector } from "../state/hooks";
import {
  ScoreboardRow,
  selectHandProgress,
  selectScoreboard,
} from "../state/selectors";
import { ConfirmDialog } from "./ConfirmDialog";
import { Box } from "./gluestack/box";
import { Button, ButtonIcon, ButtonText } from "./gluestack/button";
import { HStack } from "./gluestack/hstack";
import { Icon } from "./gluestack/icon";
import { Pressable } from "./gluestack/pressable";
import { Text } from "./gluestack/text";
import { VStack } from "./gluestack/vstack";
import {
  addSheetOpened,
  playerHandOpened,
  scoreboardClosed,
  scoreboardOpened,
} from "./navigation";
import { useNavigation } from "./NavigationProvider";
import {
  clearConfirmBody,
  rankText,
  removeConfirmBody,
  removeConfirmTitle,
  rowLabel,
  stripLabel,
  tiedText,
} from "./scoreboard-wording";
import { useUseCases } from "./UseCasesProvider";

// Typed with only the props used here: since React Native 0.87, styled's mapping type
// is too complex for TypeScript over the full ScrollView props, or the sheet's own type.
const StyledScrollView = styled(
  BottomSheetScrollView as ComponentType<{
    style?: ScrollViewProps["style"];
    contentContainerStyle?: ScrollViewProps["contentContainerStyle"];
    children?: ReactNode;
  }>,
  {
    className: "style",
    contentContainerClassName: "contentContainerStyle",
  },
);

// NativeWind has no class for this on native, so it has to be a style.
const TABULAR_NUMBERS = { fontVariant: ["tabular-nums" as const] };

// Space below the last control, on top of the bottom inset.
const BOTTOM_PADDING = 20;

// The strip's height until it has been measured, close enough that the first frame doesn't jump.
const STRIP_HEIGHT_ESTIMATE = 60;

// Collapsed, the panel is the strip: inset from the screen's sides, with smaller corners. It widens as it opens.
const STRIP_INSET = 12;
const STRIP_RADIUS = 18;
const PANEL_RADIUS = 24;

// The panel shows from any movement at all, so its content is there as it rises, and stops only once it's back
// at rest collapsed. The gap between them stops a drag that hovers near the bottom mounting and unmounting it.
const SHOWING_FROM = 0.01;
const COLLAPSED_BELOW = 0.001;
// How close to a snap point the panel counts as there, allowing for rounding in the sheet's index.
const AT_SNAP_POINT = 0.001;

type Confirming =
  | { readonly kind: "clear" }
  | {
      readonly kind: "remove";
      readonly player: string;
      readonly total: number;
    };

// Where the panel is, shared with the home screen, which leaves room for the strip and fades the score bar as
// the panel rises. `animatedIndex` runs from 0 (collapsed to the strip) to 1 (open), following a drag.
export function useScoreboardPanel() {
  const { scoreboardOpen } = useNavigation().navigation;
  const animatedIndex = useSharedValue(0);
  const [moving, setMoving] = useState(false);
  const raised = useSharedValue(false);
  const [stripHeight, setStripHeight] = useState(STRIP_HEIGHT_ESTIMATE);

  // Runs each frame on the UI thread, but only reaches React when the panel starts to rise or comes to rest.
  // Not the sheet's onChange, which doesn't fire when a short drag springs back to the strip it started from.
  useAnimatedReaction(
    () => animatedIndex.get(),
    (index) => {
      if (!raised.get() && index > SHOWING_FROM) {
        raised.set(true);
        scheduleOnRN(setMoving, true);
      } else if (raised.get() && index < COLLAPSED_BELOW) {
        raised.set(false);
        scheduleOnRN(setMoving, false);
      }
    },
  );

  return {
    animatedIndex,
    // Open, or on its way up or down: the cards and score bar are behind it.
    showing: scoreboardOpen || moving,
    stripHeight,
    onStripLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
      setStripHeight(layout.height),
  };
}

export type ScoreboardPanelState = ReturnType<typeof useScoreboardPanel>;

// The trophy, "Scoreboard" and, once there are scores, how many.
function ScoreboardTitle({ count }: { count: number }) {
  return (
    <HStack className="flex-1 items-center gap-2.5">
      <Icon as={Trophy} className="h-4.5 w-4.5 text-primary" />
      <Text
        accessibilityRole="header"
        className="font-heading text-xl text-accent-foreground"
      >
        Scoreboard
      </Text>
      {count > 0 && (
        <Box
          testID="strip-count"
          className="h-5.5 min-w-5.5 items-center justify-center rounded-full bg-scoreboard-badge px-1.5"
        >
          <Text
            size="xs"
            className="font-body-bold text-accent-foreground"
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            {count}
          </Text>
        </Box>
      )}
    </HStack>
  );
}

// Adds the current hand under a player's name. Disabled while the hand is empty, as there's nothing to add.
function AddScorePill({ testID }: { testID: string }) {
  const { navigate } = useNavigation();
  const { isEmpty } = useAppSelector(selectHandProgress);

  return isEmpty ? (
    <Button
      // border-dashed sets a CSS variable, and react-native-css needs a new component when that changes.
      key="empty"
      testID={testID}
      accessibilityLabel="Add to scoreboard"
      size="sm"
      variant="outline"
      isDisabled
      className="gap-1 border border-dashed border-scoreboard-border pr-3.5 pl-2.5 data-[disabled=true]:opacity-100"
    >
      <ButtonIcon
        as={Plus}
        className="h-4 w-4 text-scoreboard-muted-foreground"
      />
      <ButtonText className="font-body-semibold text-scoreboard-muted-foreground">
        Add
      </ButtonText>
    </Button>
  ) : (
    <Button
      key="ready"
      testID={testID}
      accessibilityLabel="Add to scoreboard"
      size="sm"
      variant="outline"
      onPress={() => navigate(addSheetOpened())}
      // Solid set explicitly, rather than left to the border-style variable's default, so it can't show the empty hand's dashes.
      className="gap-1 border-[1.5px] border-solid border-primary pr-3.5 pl-2.5"
    >
      <ButtonIcon as={Plus} className="h-4 w-4 text-primary" />
      <ButtonText className="font-body-semibold text-primary">Add</ButtonText>
    </Button>
  );
}

function Backdrop(props: BottomSheetBackdropProps) {
  return (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={1}
      disappearsOnIndex={0}
      pressBehavior="collapse"
    />
  );
}

// The current game's scores. Collapsed, it's the strip above the score bar, shown even before the first score;
// dragged or tapped open, it covers the cards. Navigation's `scoreboardOpen` says where it should be: taps
// change that and the sheet follows, and a drag that settles open or closed changes it in turn.
export function ScoreboardPanel({
  panel: { animatedIndex, showing, onStripLayout },
  collapsedHeight,
}: {
  panel: ScoreboardPanelState;
  // The strip and the score bar under it, measured by the home screen.
  collapsedHeight: number;
}) {
  const { navigation, navigate } = useNavigation();
  const { scoreboardOpen, screen } = navigation;
  const sheetRef = useRef<BottomSheet>(null);
  // The latest state, for reaching a snap point, which only acts when the sheet and navigation disagree.
  const openRef = useRef(scoreboardOpen);
  // The snap point the sheet last reached. It mounts collapsed, whatever navigation says.
  const reached = useSharedValue(0);
  const snapPoints = useMemo(
    () => [Math.max(collapsedHeight, 1), "92%"],
    [collapsedHeight],
  );

  useEffect(() => {
    openRef.current = scoreboardOpen;
    const index = scoreboardOpen ? 1 : 0;
    // Not when it's already there, perhaps held by a finger, which the snap would pull against.
    if (Math.abs(animatedIndex.get() - index) > AT_SNAP_POINT) {
      sheetRef.current?.snapToIndex(index);
    }
  }, [scoreboardOpen, animatedIndex]);

  const onReached = (index: number) => {
    if (index === 1 && !openRef.current) {
      navigate(scoreboardOpened());
    } else if (index === 0 && openRef.current) {
      navigate(scoreboardClosed());
    }
  };

  // Watches the sheet itself rather than its onChange, which only fires after a settling animation: a drag
  // that ends right on a snap point has nothing to animate, so the sheet would be open with the strip's header.
  useAnimatedReaction(
    () => {
      const index = animatedIndex.get();
      if (index >= 1 - AT_SNAP_POINT) {
        return 1;
      }
      return index <= AT_SNAP_POINT ? 0 : -1;
    },
    (index) => {
      if (index !== -1 && index !== reached.get()) {
        reached.set(index);
        scheduleOnRN(onReached, index);
      }
    },
  );

  // Back closes the panel, while it's the screen in front.
  const closesOnBack = scoreboardOpen && screen === "home";

  useEffect(() => {
    if (!closesOnBack) {
      return;
    }

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        navigate(scoreboardClosed());
        return true;
      },
    );

    return () => subscription.remove();
  }, [closesOnBack, navigate]);

  const frameStyle = useAnimatedStyle(() => {
    const open = interpolate(
      animatedIndex.get(),
      [0, 1],
      [0, 1],
      Extrapolation.CLAMP,
    );
    const radius = STRIP_RADIUS + (PANEL_RADIUS - STRIP_RADIUS) * open;

    return {
      marginHorizontal: STRIP_INSET * (1 - open),
      borderTopLeftRadius: radius,
      borderTopRightRadius: radius,
    };
  });

  const cornerStyle = useAnimatedStyle(() => {
    const radius = interpolate(
      animatedIndex.get(),
      [0, 1],
      [STRIP_RADIUS, PANEL_RADIUS],
      Extrapolation.CLAMP,
    );

    return { borderTopLeftRadius: radius, borderTopRightRadius: radius };
  });

  return (
    <BottomSheet
      ref={sheetRef}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      // The strip is the handle, as the first child: the sheet's own handle and background aren't used.
      handleComponent={null}
      backgroundComponent={null}
      backdropComponent={Backdrop}
      animatedIndex={animatedIndex}
    >
      {/* Its own background, so nothing shows through below the strip before the body has rendered. */}
      <Animated.View
        style={frameStyle}
        className="flex-1 overflow-hidden bg-popover"
      >
        {/* Its own corners as well as the frame's, so the border follows them. */}
        <Animated.View
          style={cornerStyle}
          onLayout={onStripLayout}
          className="border-[1.5px] border-b-0 border-scoreboard-border bg-scoreboard"
        >
          <Strip open={scoreboardOpen} />
        </Animated.View>
        {showing && <Body />}
      </Animated.View>
    </BottomSheet>
  );
}

// The panel's top: the strip when collapsed, the panel's header when open. Tapping it, or its chevron, opens it.
function Strip({ open }: { open: boolean }) {
  const { navigate } = useNavigation();
  const { count, leaders, topScore } = useAppSelector(selectScoreboard);
  const openPanel = () => navigate(scoreboardOpened());
  const closePanel = () => navigate(scoreboardClosed());

  return (
    <HStack className="items-center gap-1 pt-2.5 pr-2 pb-1 pl-1">
      <Box className="absolute top-1.5 left-1/2 -ml-4.5 h-1 w-9 rounded-full bg-scoreboard-border" />
      {open ? (
        <Box className="min-h-11 flex-1 flex-row items-center pr-1.5 pl-2.5">
          <ScoreboardTitle count={count} />
        </Box>
      ) : (
        <Pressable
          testID="scoreboard-strip"
          accessibilityRole="button"
          accessibilityLabel={stripLabel(count, leaders, topScore)}
          onPress={openPanel}
          className="min-h-11 flex-1 flex-row items-center pr-1.5 pl-2.5"
        >
          <ScoreboardTitle count={count} />
        </Pressable>
      )}
      <AddScorePill testID={open ? "panel-add-score" : "strip-add-score"} />
      {open ? (
        <Button
          testID="close-scoreboard"
          accessibilityLabel="Back to your hand"
          variant="ghost"
          size="icon"
          onPress={closePanel}
        >
          <ButtonIcon
            as={ChevronDown}
            className="h-5.5 w-5.5 text-accent-foreground"
          />
        </Button>
      ) : (
        <Button
          testID="open-scoreboard"
          accessibilityLabel="Open scoreboard"
          variant="ghost"
          size="icon"
          onPress={openPanel}
        >
          <ButtonIcon
            as={ChevronUp}
            className="h-5.5 w-5.5 text-accent-foreground"
          />
        </Button>
      )}
    </HStack>
  );
}

// Everything below the strip, there only while the panel is open or moving.
function Body() {
  const { navigation, navigate } = useNavigation();
  const { clearScoreboard, removeFromScoreboard } = useUseCases();
  const { rows, count } = useAppSelector(selectScoreboard);
  const { justAdded } = navigation;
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
    <VStack
      testID="scoreboard-panel"
      className="flex-1 border-t-[1.5px] border-scoreboard-border bg-popover"
      style={{ paddingBottom: showNextPlayer ? 0 : bottom }}
    >
      {count === 0 ? (
        <Text
          testID="scoreboard-empty"
          className="flex-1 px-8 py-6 text-center leading-normal text-muted-foreground"
        >
          No scores yet. Score a hand, then tap Add.
        </Text>
      ) : (
        <StyledScrollView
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
        </StyledScrollView>
      )}

      {showNextPlayer && (
        <Box
          className="border-t border-border px-4 pt-3"
          style={{ paddingBottom: bottom + BOTTOM_PADDING }}
        >
          <Button
            testID="score-next-player"
            onPress={() => navigate(scoreboardClosed())}
          >
            <ButtonText>Score the next player</ButtonText>
          </Button>
        </Box>
      )}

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
    </VStack>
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
