const { getDefaultConfig } = require("expo/metro-config");
const exclusionList =
  require("metro-config/private/defaults/exclusionList").default;
const { withNativewind } = require("nativewind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// expo-sqlite ships a WASM build for web; Metro must treat .wasm as an asset.
config.resolver.assetExts.push("wasm");

// Keep Metro from crawling large native build output trees.
config.resolver.blockList = exclusionList([
  /android\/build\/.*/,
  /android\/app\/build\/.*/,
  /android\/app\/intermediates\/.*/,
  /ios\/build\/.*/,
  /ios\/Pods\/.*/,
  /coverage\/.*/,
]);

module.exports = withNativewind(config, {
  inlineVariables: false,
  globalClassNamePolyfill: false,
});
