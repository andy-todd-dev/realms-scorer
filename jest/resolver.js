// Reanimated's resolver sends some of its modules to their web versions, which work under Jest, and passes the
// rest to Worklets', which does the same for Worklets. Both call Jest's default resolver, so this hands them the
// one jest-expo sets instead, to keep it in the chain.
const reactNativeResolver = require("jest-expo/jest-preset").resolver;
const reanimatedResolver = require("react-native-reanimated/jest/resolver");

const nextResolver = require(reactNativeResolver);

/** @type {import('jest-resolve').SyncResolver} */
module.exports = (request, options) =>
  reanimatedResolver(request, {
    ...options,
    defaultResolver: (path, nextOptions) =>
      nextResolver(path, {
        ...nextOptions,
        defaultResolver: options.defaultResolver,
      }),
  });
