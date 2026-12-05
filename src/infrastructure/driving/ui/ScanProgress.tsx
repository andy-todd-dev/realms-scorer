import { styled } from "nativewind";
import { type ComponentType, useEffect, useMemo } from "react";
import {
  ActivityIndicator,
  type ActivityIndicatorProps,
  BackHandler,
  View,
} from "react-native";
import { scanSheetOpened } from "./navigation";
import { useNavigation } from "./NavigationProvider";
import { Button, ButtonText } from "./gluestack/button";
import { Heading } from "./gluestack/heading";
import { Text } from "./gluestack/text";
import { VStack } from "./gluestack/vstack";
import { scanProgress } from "./scan";
import { useScan } from "./ScanProvider";

// ActivityIndicator takes its colour as a prop, so NativeWind is told to pass the text colour class through as one.
// Typed with only the props used here, as styled's mapping type is too complex over its full props.
const Spinner = styled(
  ActivityIndicator as ComponentType<
    Pick<ActivityIndicatorProps, "color" | "size">
  >,
  {
    className: { target: false, nativeStyleMapping: { color: true } },
  },
);

// Covers the home screen while a photo is read, and explains when reading it failed.
export function ScanProgress() {
  const { scan, dismiss } = useScan();
  const { navigate } = useNavigation();
  const progress = useMemo(() => scanProgress(scan), [scan]);
  const failed = progress !== null && !progress.reading;

  // Back leaves a failed scan for the cards. While reading, it does nothing, as the result is on its way.
  useEffect(() => {
    if (progress === null) {
      return;
    }

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (failed) {
          dismiss();
        }
        return true;
      },
    );

    return () => subscription.remove();
  }, [dismiss, progress, failed]);

  if (progress === null) {
    return null;
  }

  return (
    <View
      testID="scan-progress"
      className="absolute inset-0 items-center justify-center bg-camera px-8"
    >
      {progress.reading ? (
        <VStack className="items-center gap-4">
          <Spinner size="large" className="text-primary" />
          <Text testID="scan-reading" className="text-subtle-foreground">
            Reading your cards…
          </Text>
        </VStack>
      ) : (
        <VStack className="w-full items-stretch gap-3">
          <Heading
            testID="scan-failure-title"
            size="xl"
            accessibilityRole="header"
            className="text-center"
          >
            {progress.title}
          </Heading>
          <Text className="mb-3 text-center text-subtle-foreground">
            {progress.detail}
          </Text>
          <Button
            testID="scan-try-again"
            size="lg"
            onPress={() => {
              dismiss();
              navigate(scanSheetOpened());
            }}
          >
            <ButtonText>Try again</ButtonText>
          </Button>
          <Button
            testID="scan-pick-by-hand"
            variant="ghost"
            size="lg"
            onPress={dismiss}
          >
            <ButtonText>Pick cards by hand</ButtonText>
          </Button>
        </VStack>
      )}
    </View>
  );
}
