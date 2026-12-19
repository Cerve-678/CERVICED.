const { getSentryExpoConfig } = require("@sentry/react-native/metro");

const config = getSentryExpoConfig(__dirname);

// SVG transformer configuration
config.transformer.babelTransformerPath = require.resolve(
  "react-native-svg-transformer",
);
config.resolver.assetExts = config.resolver.assetExts.filter(
  (ext) => ext !== "svg",
);
config.resolver.sourceExts = [...config.resolver.sourceExts, "svg"];

module.exports = config;

// Web build only: every `expo-blur` import gets the website's BlurView, which
// keeps a component's own background colour the way the phone does (see
// src/web/WebBlurView.tsx). That file imports expo-blur itself, so it's left
// to the normal resolver. The phone app's bundles never see this.
const path = require("path");
const WEB_BLUR_VIEW = path.join(__dirname, "src/web/WebBlurView.tsx");
// Web build only: react-native-web's Text gives way to the website's, which
// shrinks a name or a heading to fit as the phone does (see
// src/web/WebText.tsx). That file imports the original, so it's left alone.
const WEB_TEXT = path.join(__dirname, "src/web/WebText.tsx");
const BASE_WEB_TEXT = path.join("react-native-web", "dist", "exports", "Text", "index.js");
const resolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === "web" && moduleName === "expo-blur" && context.originModulePath !== WEB_BLUR_VIEW) {
    return { type: "sourceFile", filePath: WEB_BLUR_VIEW };
  }
  const resolved = (resolveRequest ?? context.resolveRequest)(context, moduleName, platform);
  if (platform === "web" && resolved.type === "sourceFile" && resolved.filePath.endsWith(BASE_WEB_TEXT) && context.originModulePath !== WEB_TEXT) {
    return { type: "sourceFile", filePath: WEB_TEXT };
  }
  return resolved;
};
