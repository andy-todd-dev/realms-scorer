import ChevronUp from "lucide-react-native/icons/chevron-up";
import Plus from "lucide-react-native/icons/plus";
import Trophy from "lucide-react-native/icons/trophy";
import { useAppSelector } from "../state/hooks";
import { selectHandProgress, selectScoreboard } from "../state/selectors";
import { Box } from "./gluestack/box";
import { Button, ButtonIcon, ButtonText } from "./gluestack/button";
import { HStack } from "./gluestack/hstack";
import { Icon } from "./gluestack/icon";
import { Pressable } from "./gluestack/pressable";
import { Text } from "./gluestack/text";
import { addSheetOpened, scoreboardOpened } from "./navigation";
import { useNavigation } from "./NavigationProvider";
import { stripLabel } from "./scoreboard-wording";

// The trophy, "Scoreboard" and, once there are scores, how many: the strip's title and the panel's.
export function ScoreboardTitle({
  count,
  countTestID,
}: {
  count: number;
  countTestID: string;
}) {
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
          testID={countTestID}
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
export function AddScorePill({ testID }: { testID: string }) {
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

// The current game, pulled up from the bottom of the cards screen. It shows even before the first score.
export function ScoreboardStrip() {
  const { navigate } = useNavigation();
  const { count, leaders, topScore } = useAppSelector(selectScoreboard);
  const open = () => navigate(scoreboardOpened());

  return (
    <HStack className="mx-3 items-center gap-1 rounded-t-[18px] border-[1.5px] border-b-0 border-scoreboard-border bg-scoreboard pt-2.5 pr-2 pb-1 pl-1">
      <Box className="absolute top-1.5 left-1/2 -ml-4.5 h-1 w-9 rounded-full bg-scoreboard-border" />
      <Pressable
        testID="scoreboard-strip"
        accessibilityRole="button"
        accessibilityLabel={stripLabel(count, leaders, topScore)}
        onPress={open}
        className="min-h-11 flex-1 flex-row items-center pr-1.5 pl-2.5"
      >
        <ScoreboardTitle count={count} countTestID="strip-count" />
      </Pressable>
      <AddScorePill testID="strip-add-score" />
      <Button
        testID="open-scoreboard"
        accessibilityLabel="Open scoreboard"
        variant="ghost"
        size="icon"
        onPress={open}
      >
        <ButtonIcon
          as={ChevronUp}
          className="h-5.5 w-5.5 text-accent-foreground"
        />
      </Button>
    </HStack>
  );
}
