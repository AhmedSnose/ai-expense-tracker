const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// --- Hermes-compat shim for @supabase/supabase-js -----------------------------
// The package's ESM bundle (dist/index.mjs) contains a soft-load OpenTelemetry
// dynamic import:
//   import(/* webpackIgnore */ /* turbopackIgnore */ /* @vite-ignore */ OTEL_PKG)
// Hermes' release compiler can't statically resolve that and the build fails
// with "Invalid expression encountered". The CJS bundle (dist/index.cjs) uses
// `require()` instead, which Hermes parses fine. Force CJS resolution for the
// supabase-js entry point only.
const supabaseCjs = path.join(
  __dirname,
  "node_modules/@supabase/supabase-js/dist/index.cjs"
);

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "@supabase/supabase-js") {
    return { filePath: supabaseCjs, type: "sourceFile" };
  }
  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = withNativewind(config, {
  inlineVariables: false,
  globalClassNamePolyfill: false,
});
