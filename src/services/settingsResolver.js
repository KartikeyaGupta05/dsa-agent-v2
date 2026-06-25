// src/services/settingsResolver.js
// Resolves settings with priority: electron-store → .env → error
// Must only be used from the MAIN process.

const path = require("path");

// Load .env from project root (only useful during development)
require("dotenv").config({ path: path.join(__dirname, "../../.env") });

const store = require("../config/store");

/**
 * Resolves a single setting by key.
 * @param {string} storeKey - Key in electron-store
 * @param {string} envKey   - Fallback env variable name
 * @returns {string|null}
 */
function resolveSetting(storeKey, envKey) {
  const fromStore = store.get(storeKey);
  if (fromStore && fromStore.trim() !== "") return fromStore.trim();

  const fromEnv = process.env[envKey];
  if (fromEnv && fromEnv.trim() !== "") return fromEnv.trim();

  return null;
}

/**
 * Resolves all required settings and returns them as an object.
 * Throws if a required setting is missing.
 * @returns {{ geminiKey, placementRepoPath, leetcodeSession, leetcodeCsrf, preferredLanguage }}
 */
function resolveAllSettings() {
  const geminiKey = resolveSetting("geminiKey", "GEMINI_API_KEY");
  const placementRepoPath = resolveSetting("placementRepoPath", "PLACEMENT_REPO_PATH");
  const leetcodeSession = resolveSetting("leetcodeSession", "LEETCODE_SESSION");
  const leetcodeCsrf = resolveSetting("leetcodeCsrf", "LEETCODE_CSRF");
  const preferredLanguage = store.get("preferredLanguage") || "java";

  const missing = [];
  if (!geminiKey) missing.push("Gemini API Key");
  if (!placementRepoPath) missing.push("Placement Repo Path");
  if (!leetcodeSession) missing.push("LeetCode Session Cookie");

  if (missing.length > 0) {
    throw new Error(`Missing required settings: ${missing.join(", ")}. Please open ⚙ Settings.`);
  }

  return { geminiKey, placementRepoPath, leetcodeSession, leetcodeCsrf, preferredLanguage };
}

/**
 * Returns the current settings as stored (for displaying in UI).
 * Does not throw — missing values returned as empty strings.
 */
function getStoredSettings() {
  return {
    geminiKey: store.get("geminiKey") || "",
    placementRepoPath: store.get("placementRepoPath") || "",
    leetcodeSession: store.get("leetcodeSession") || "",
    leetcodeCsrf: store.get("leetcodeCsrf") || "",
    preferredLanguage: store.get("preferredLanguage") || "java",
  };
}

/**
 * Saves settings from the UI into electron-store.
 * @param {{ geminiKey, placementRepoPath, leetcodeSession, leetcodeCsrf }} settings
 */
function saveSettings(settings) {
  if (settings.geminiKey !== undefined) store.set("geminiKey", settings.geminiKey.trim());
  if (settings.placementRepoPath !== undefined) store.set("placementRepoPath", settings.placementRepoPath.trim());
  if (settings.leetcodeSession !== undefined) store.set("leetcodeSession", settings.leetcodeSession.trim());
  if (settings.leetcodeCsrf !== undefined) store.set("leetcodeCsrf", settings.leetcodeCsrf.trim());
}

/**
 * Returns true if all required settings are present.
 */
function hasRequiredSettings() {
  try {
    resolveAllSettings();
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  resolveSetting,
  resolveAllSettings,
  getStoredSettings,
  saveSettings,
  hasRequiredSettings,
};
