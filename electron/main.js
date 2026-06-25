// electron/main.js
// Electron main process: creates the BrowserWindow, registers IPC handlers,
// and invokes the agent when the renderer requests it.

const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");

// ─── Path resolution (works both in dev and packaged builds) ──────────────
// __dirname is always the directory of THIS file (electron/).
// The project root is always one level up from electron/.
const PROJECT_ROOT = path.join(__dirname, "..");

// ─── Require src modules ──────────────────────────────────────────────────
const {
  runDsaAgent,
  getStoredSettings,
  saveSettings,
  hasRequiredSettings,
  logger,
} = require(path.join(PROJECT_ROOT, "src", "index"));

// ─── BrowserWindow creation ───────────────────────────────────────────────

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 780,
    minWidth: 700,
    minHeight: 600,
    title: "DSA Agent",
    icon: path.join(__dirname, "../assets/icon.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
    show: false, // Show after ready-to-show
  });

  mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));

  // Forward logs to renderer
  logger.setWindow(mainWindow);

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
    if (!app.isPackaged) mainWindow.webContents.openDevTools({ mode: "detach" });
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// ─── App lifecycle ────────────────────────────────────────────────────────

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

// ─── IPC Handlers ─────────────────────────────────────────────────────────

/**
 * run-agent
 * Invoked by renderer to start the full DSA Agent workflow.
 */
ipcMain.handle("run-agent", async (_event, input) => {
  try {
    const result = await runDsaAgent(input);
    return result;
  } catch (err) {
    logger.error(`Unexpected agent error: ${err.message}`);
    return { success: false, message: `Unexpected error: ${err.message}` };
  }
});

/**
 * get-settings
 * Returns currently stored settings for display in the settings form.
 */
ipcMain.handle("get-settings", async () => {
  return getStoredSettings();
});

/**
 * save-settings
 * Persists settings from the renderer settings form.
 */
ipcMain.handle("save-settings", async (_event, settings) => {
  try {
    saveSettings(settings);
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message };
  }
});

/**
 * has-required-settings
 * Returns true if all required settings are configured.
 */
ipcMain.handle("has-required-settings", async () => {
  return hasRequiredSettings();
});

/**
 * browse-java-file
 * Opens a native OS file picker filtered to .java files.
 */
ipcMain.handle("browse-java-file", async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: "Select your Java solution file",
    filters: [{ name: "Java Files", extensions: ["java"] }],
    properties: ["openFile"],
  });

  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});
