// src/index.js
// Re-exports the agent and services for use by the Electron main process.

const { runDsaAgent } = require("./agent/dsaAgent");
const { resolveAllSettings, getStoredSettings, saveSettings, hasRequiredSettings } = require("./services/settingsResolver");
const logger = require("./utils/logger");

module.exports = {
  runDsaAgent,
  resolveAllSettings,
  getStoredSettings,
  saveSettings,
  hasRequiredSettings,
  logger,
};
