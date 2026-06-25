// renderer/app.js
// All UI logic for the DSA Agent renderer.
// Communicates with the main process ONLY via window.dsaAgent (contextBridge).

(async function () {
  "use strict";

  // ─── Element refs ────────────────────────────────────────────────────────
  const $lcUrl            = document.getElementById("lc-url");
  const $javaPath         = document.getElementById("java-path");
  const $btnBrowse        = document.getElementById("btn-browse");
  const $btnClearJava     = document.getElementById("btn-clear-java");
  const $btnGenerate      = document.getElementById("btn-generate");
  const $btnGenerateText  = document.getElementById("btn-generate-text");
  const $btnSpinner       = document.getElementById("btn-spinner");

  const $btnToggleSettings = document.getElementById("btn-toggle-settings");
  const $settingsPanel     = document.getElementById("settings-panel");
  const $btnSaveSettings   = document.getElementById("btn-save-settings");
  const $settingsStatus    = document.getElementById("settings-status");

  const $sGeminiKey  = document.getElementById("s-gemini-key");
  const $sRepoPath   = document.getElementById("s-repo-path");
  const $sLcSession  = document.getElementById("s-lc-session");
  const $sLcCsrf     = document.getElementById("s-lc-csrf");

  const $logOutput   = document.getElementById("log-output");
  const $btnClearLog = document.getElementById("btn-clear-log");

  // ─── Init ────────────────────────────────────────────────────────────────

  await initApp();

  async function initApp() {
    // Load existing settings into form
    const settings = await window.dsaAgent.getSettings();
    populateSettingsForm(settings);

    // If any required settings are missing, open settings panel automatically
    const hasSttings = await window.dsaAgent.hasRequiredSettings();
    if (!hasSttings) {
      openSettings();
      appendLog("warn", "⚠ Required settings are missing. Please fill in the Settings section above.");
    }

    // Register log listener
    window.dsaAgent.onLog((data) => {
      appendLog(data.level, data.message, data.timestamp);
    });
  }

  // ─── Settings panel ──────────────────────────────────────────────────────

  $btnToggleSettings.addEventListener("click", () => {
    if ($settingsPanel.style.display === "none") {
      openSettings();
    } else {
      closeSettings();
    }
  });

  function openSettings() {
    $settingsPanel.style.display = "block";
    $btnToggleSettings.textContent = "✕ Close Settings";
  }

  function closeSettings() {
    $settingsPanel.style.display = "none";
    $btnToggleSettings.textContent = "⚙ Settings";
  }

  $btnSaveSettings.addEventListener("click", async () => {
    const settings = {
      geminiKey: $sGeminiKey.value.trim(),
      placementRepoPath: $sRepoPath.value.trim(),
      leetcodeSession: $sLcSession.value.trim(),
      leetcodeCsrf: $sLcCsrf.value.trim(),
    };

    const result = await window.dsaAgent.saveSettings(settings);

    if (result.success) {
      showSettingsStatus("✓ Settings saved!", false);
      setTimeout(() => closeSettings(), 1200);
    } else {
      showSettingsStatus(`✗ ${result.message}`, true);
    }
  });

  function showSettingsStatus(msg, isError) {
    $settingsStatus.textContent = msg;
    $settingsStatus.className = "settings-status visible" + (isError ? " error" : "");
    setTimeout(() => {
      $settingsStatus.className = "settings-status";
    }, 4000);
  }

  function populateSettingsForm(settings) {
    $sGeminiKey.value  = settings.geminiKey || "";
    $sRepoPath.value   = settings.placementRepoPath || "";
    $sLcSession.value  = settings.leetcodeSession || "";
    $sLcCsrf.value     = settings.leetcodeCsrf || "";
  }

  // ─── Browse .java file ───────────────────────────────────────────────────

  $btnBrowse.addEventListener("click", async () => {
    const filePath = await window.dsaAgent.browseJavaFile();
    if (filePath) {
      $javaPath.value = filePath;
    }
  });

  $btnClearJava.addEventListener("click", () => {
    $javaPath.value = "";
  });

  // ─── Generate & Push ─────────────────────────────────────────────────────

  $btnGenerate.addEventListener("click", async () => {
    const leetcodeUrl   = $lcUrl.value.trim();
    const localJavaPath = $javaPath.value.trim();

    // Basic validation
    if (!leetcodeUrl) {
      appendLog("error", "✗ Please enter a LeetCode URL.");
      $lcUrl.focus();
      return;
    }

    if (!leetcodeUrl.includes("leetcode.com/problems/")) {
      appendLog("error", "✗ URL doesn't look like a LeetCode problem URL. Expected: https://leetcode.com/problems/<slug>/");
      $lcUrl.focus();
      return;
    }

    setRunning(true);
    clearResultBanner();
    appendLog("step", "▶ Starting DSA Agent...");

    const result = await window.dsaAgent.runAgent({
      leetcodeUrl,
      localJavaPath: localJavaPath || "",
    });

    setRunning(false);
    showResultBanner(result);

    // If auto-fetch failed with a canFallback hint, prompt user
    if (!result.success && result.canFallback) {
      appendLog("warn", "→ Auto-fetch failed. Please browse and select your local .java file, then run again.");
      $btnBrowse.focus();
    }
  });

  // ─── Helpers ─────────────────────────────────────────────────────────────

  function setRunning(isRunning) {
    $btnGenerate.disabled = isRunning;
    $btnGenerateText.style.display = isRunning ? "none" : "inline";
    $btnSpinner.style.display = isRunning ? "inline-block" : "none";
  }

  function showResultBanner(result) {
    // Remove existing banner if any
    clearResultBanner();

    const banner = document.createElement("div");
    banner.id = "result-banner";
    banner.className = `result-banner ${result.success ? "success" : "error"}`;
    banner.innerHTML = result.success
      ? `✅ ${escapeHtml(result.message)}`
      : `❌ ${escapeHtml(result.message)}`;

    // Insert banner before log output
    $logOutput.parentElement.insertBefore(banner, $logOutput);

    // Auto-scroll to top of log
    $logOutput.scrollTop = 0;
  }

  function clearResultBanner() {
    const existing = document.getElementById("result-banner");
    if (existing) existing.remove();
  }

  function appendLog(level, message, timestamp) {
    // Remove placeholder if present
    const placeholder = $logOutput.querySelector(".log-placeholder");
    if (placeholder) placeholder.remove();

    const entry = document.createElement("div");
    entry.className = `log-entry log-${level}`;

    const time = document.createElement("span");
    time.className = "log-time";
    time.textContent = timestamp || new Date().toLocaleTimeString();

    const msg = document.createElement("span");
    msg.className = "log-msg";
    msg.textContent = message;

    entry.appendChild(time);
    entry.appendChild(msg);
    $logOutput.appendChild(entry);

    // Auto-scroll to bottom
    $logOutput.scrollTop = $logOutput.scrollHeight;
  }

  $btnClearLog.addEventListener("click", () => {
    $logOutput.innerHTML = '<p class="log-placeholder">Logs will appear here when you run the agent.</p>';
    clearResultBanner();
  });

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
})();
