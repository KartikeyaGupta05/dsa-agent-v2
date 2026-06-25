// src/utils/logger.js
// A simple logger that both console.logs and emits to the Electron main process
// so logs can be streamed to the renderer status panel.
//
// In the main process, call logger.setWindow(win) after creating the BrowserWindow.
// The renderer receives 'log-message' events via IPC.

let _win = null;

function setWindow(win) {
  _win = win;
}

function emit(level, message) {
  const timestamp = new Date().toLocaleTimeString();
  const formatted = `[${timestamp}] ${message}`;

  // Always log to Node.js console
  if (level === "error") {
    console.error(formatted);
  } else {
    console.log(formatted);
  }

  // Forward to renderer if window is ready
  if (_win && !_win.isDestroyed()) {
    try {
      _win.webContents.send("log-message", { level, message, timestamp });
    } catch {
      // Window might be closing — ignore
    }
  }
}

const logger = {
  setWindow,
  info: (msg) => emit("info", msg),
  success: (msg) => emit("success", msg),
  warn: (msg) => emit("warn", msg),
  error: (msg) => emit("error", msg),
  step: (n, total, msg) => emit("step", `[${n}/${total}] ${msg}`),
};

module.exports = logger;
