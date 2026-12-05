// react-aria has test-only code that reads window.screen.orientation as it loads. React Native's
// Jest environment defines window but not screen, so without this any import of Gluestack throws.
window.screen = { orientation: { angle: 0 } };

// Gesture Handler's native module doesn't exist under Jest.
require("react-native-gesture-handler/jestSetup");
