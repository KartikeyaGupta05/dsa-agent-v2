// electron/preload.js
// Exposes a safe, typed API to the renderer via contextBridge.
// The renderer ONLY has access to window.dsaAgent — nothing else from Node.

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("dsaAgent", {
  // ── Agent ──────────────────────────────────────────────────────────────
  /**
   * Run the DSA agent workflow.
   * @param {{ leetcodeUrl: string, localJavaPath?: string }} input
   */
  runAgent: (input) => ipcRenderer.invoke("run-agent", input),

  // ── Settings ───────────────────────────────────────────────────────────
  /**
   * Get current stored settings.
   * @returns {Promise<{ geminiKey, placementRepoPath, leetcodeSession, leetcodeCsrf }>}
   */
  getSettings: () => ipcRenderer.invoke("get-settings"),

  /**
   * Save settings from the UI form.
   * @param {{ geminiKey, placementRepoPath, leetcodeSession, leetcodeCsrf }} settings
   */
  saveSettings: (settings) => ipcRenderer.invoke("save-settings", settings),

  /**
   * Returns true if all required settings are already configured.
   */
  hasRequiredSettings: () => ipcRenderer.invoke("has-required-settings"),

  // ── File dialog ────────────────────────────────────────────────────────
  /**
   * Opens a native file picker for .java files.
   * @returns {Promise<string|null>} - Selected file path or null if cancelled
   */
  browseJavaFile: () => ipcRenderer.invoke("browse-java-file"),

  // ── Log listener ───────────────────────────────────────────────────────
  /**
   * Register a callback for log messages streamed from the main process.
   * @param {function({ level: string, message: string, timestamp: string }): void} callback
   */
  onLog: (callback) => {
    ipcRenderer.on("log-message", (_event, data) => callback(data));
  },

  /**
   * Remove all log listeners.
   */
  removeLogListeners: () => {
    ipcRenderer.removeAllListeners("log-message");
  },
});
