// src/tools/sanitizeFileName.js
// Removes characters that are unsafe in file/folder names across Windows, macOS, Linux.

/**
 * Sanitizes a string for use as a file or folder name.
 * - Removes: / \ : * ? " < > |
 * - Trims leading/trailing whitespace and dots
 * - Collapses multiple spaces/dashes
 *
 * @param {string} name
 * @returns {string}
 */
function sanitizeFileName(name) {
  if (!name) return "unknown";

  return name
    .replace(/[/\\:*?"<>|]/g, "")   // Remove Windows-unsafe chars
    .replace(/\s+/g, "-")            // Spaces → dashes
    .replace(/-{2,}/g, "-")          // Collapse multiple dashes
    .replace(/^[.\s-]+|[.\s-]+$/g, "") // Trim leading/trailing dots, spaces, dashes
    .toLowerCase()
    || "unknown";
}

module.exports = { sanitizeFileName };
