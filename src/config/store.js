// src/config/store.js
// Initializes and exports the electron-store instance.
// This file must only be required from the MAIN process (not renderer).

const Store = require("electron-store");

const schema = {
  geminiKey: {
    type: "string",
    default: "",
  },
  placementRepoPath: {
    type: "string",
    default: "",
  },
  leetcodeSession: {
    type: "string",
    default: "",
  },
  leetcodeCsrf: {
    type: "string",
    default: "",
  },
  preferredLanguage: {
    type: "string",
    default: "java",
  },
};

const store = new Store({ schema, name: "dsa-agent-settings" });

module.exports = store;
