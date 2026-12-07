const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// NativeWind silences these from 5.0.0-rc.2: they list classes that do nothing on native.
module.exports = withNativewind(config, { inlineRem: 16, warnings: "verbose" });
