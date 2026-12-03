const { withAppBuildGradle } = require('expo/config-plugins');

const stagingConfig = `    externalNativeBuild {
        cmake {
            buildStagingDirectory file("../../cxx")
        }
    }
`;

const objectPathConfig = `        externalNativeBuild {
            cmake {
            arguments "-DCMAKE_OBJECT_PATH_MAX=240"
            }
        }
`;

module.exports = function withShortCmakeStaging(config) {
  return withAppBuildGradle(config, (config) => {
    let gradle = config.modResults.contents;
    if (!gradle.includes('buildStagingDirectory file("../../cxx")')) {
      const marker = /android \{\r?\n\s*ndkVersion rootProject\.ext\.ndkVersion/;
      if (!marker.test(gradle)) {
        throw new Error('Could not find the Android block for the short CMake staging directory.');
      }
      gradle = gradle.replace(
        marker,
        (match) => `android {\n${stagingConfig}${match.slice('android {\n'.length)}`,
      );
    }

    if (!gradle.includes('arguments "-DCMAKE_OBJECT_PATH_MAX=240"')) {
      const marker = /(defaultConfig \{\r?\n)/;
      if (!marker.test(gradle)) {
        throw new Error('Could not find defaultConfig for the CMake object path limit.');
      }
      gradle = gradle.replace(marker, `$1${objectPathConfig}`);
    }

    if (!gradle.includes("pickFirsts += ['**/libworklets.so']")) {
      const marker = /(packagingOptions \{\r?\n\s*jniLibs \{\r?\n)/;
      if (!marker.test(gradle)) {
        throw new Error('Could not find Android JNI packaging options for the Worklets native library.');
      }
      gradle = gradle.replace(marker, `$1                pickFirsts += ['**/libworklets.so']\n`);
    }

    config.modResults.contents = gradle;
    return config;
  });
};
