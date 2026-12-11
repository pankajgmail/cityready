// Expo auto-configures Metro for npm workspaces (watchFolders + node_modules resolution),
// so the default config is enough to import @cityready/core (TS source) and ../../config/*.json.
const { getDefaultConfig } = require("expo/metro-config");
module.exports = getDefaultConfig(__dirname);
