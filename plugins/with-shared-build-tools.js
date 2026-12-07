const { withProjectBuildGradle } = require("expo/config-plugins");

/*
  Expo gives the app React Native's build tools version, but the library modules don't set one, so they get the
  Android Gradle plugin's default instead, and the build needs two versions installed. This gives them the app's.
*/
const MARKER = "// with-shared-build-tools";

const BLOCK = `
${MARKER}: library modules use the app's build tools, not the Android Gradle plugin's default.
subprojects { project ->
  project.plugins.withId("com.android.library") {
    project.android.buildToolsVersion = rootProject.ext.buildToolsVersion
  }
}
`;

module.exports = function withSharedBuildTools(config) {
  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.language !== "groovy") {
      throw new Error(
        "with-shared-build-tools: expected a Groovy android/build.gradle",
      );
    }

    if (!config.modResults.contents.includes(MARKER)) {
      config.modResults.contents += BLOCK;
    }

    return config;
  });
};
