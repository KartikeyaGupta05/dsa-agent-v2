// src/utils/formatJavaCode.js
// Light cleanup for Java code returned by LeetCode or read from local files.
// Does NOT reformat logic — only normalizes whitespace, removes duplicate blank lines, etc.

/**
 * Normalizes Java code:
 * - Trims leading/trailing whitespace
 * - Collapses more than 2 consecutive blank lines into 1
 * - Ensures file ends with a single newline
 *
 * @param {string} code
 * @returns {string}
 */
function formatJavaCode(code) {
  if (!code || typeof code !== "string") return "";

  let result = code.trim();

  // Collapse 3+ consecutive blank lines → 1 blank line
  result = result.replace(/\n{3,}/g, "\n\n");

  // Ensure ends with exactly one newline
  result = result + "\n";

  return result;
}

module.exports = { formatJavaCode };
