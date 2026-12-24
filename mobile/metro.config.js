const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const web = path.resolve(__dirname, "..");

// The money, date and Firefly code is shared with the web app in ../src, which
// also reads ../backend-compatibility.json. Nothing else there is needed.
config.watchFolders = [web];
const unused = new RegExp(
  `^${web.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/(node_modules|\\.next|\\.data|\\.git|data|docs|plans|public|scripts|shots|tests|test-results|playwright-report|mobile/android|mobile/ios)/`,
);
config.resolver.blockList = [config.resolver.blockList ?? []]
  .flat()
  .concat(unused);

module.exports = config;
