// Mocks and settings every component test needs, once the test framework has loaded.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// Their native modules don't exist under Jest. Reanimated's mock needs Worklets, so mock that too.
jest.mock("react-native-worklets", () =>
  jest.requireActual("react-native-worklets/lib/module/mock"),
);
jest.mock("react-native-reanimated", () => ({
  ...jest.requireActual("react-native-reanimated/mock"),
  // Missing from Reanimated's mock.
  useReducedMotion: () => false,
}));

// The bottom sheet's mock renders its children, without the gestures or animation. It's CommonJS
// with a `default` key but no `__esModule` flag, so without one the default import is the whole object.
jest.mock("@gorhom/bottom-sheet", () => ({
  __esModule: true,
  ...jest.requireActual("@gorhom/bottom-sheet/mock"),
}));

// The first render loads all of React Native, which takes over 5s without a Jest cache.
jest.setTimeout(30000);
