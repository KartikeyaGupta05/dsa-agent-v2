// src/utils/parseLeetCodeUrl.js
// Extracts the problem slug from a LeetCode URL.
//
// Supported URL formats:
//   https://leetcode.com/problems/two-sum/
//   https://leetcode.com/problems/two-sum/description/
//   https://leetcode.com/problems/two-sum/discuss/...

/**
 * Parses a LeetCode URL and returns the problem slug.
 * @param {string} url
 * @returns {string} slug  e.g. "two-sum"
 * @throws {Error} if URL is not a valid LeetCode problem URL
 */
function parseLeetCodeUrl(url) {
  if (!url || typeof url !== "string") {
    throw new Error("No URL provided.");
  }

  const trimmed = url.trim();

  // Match /problems/<slug>/ anywhere in the URL
  const match = trimmed.match(/leetcode\.com\/problems\/([a-z0-9-]+)/i);

  if (!match || !match[1]) {
    throw new Error(
      `Invalid LeetCode URL: "${trimmed}". Expected format: https://leetcode.com/problems/<slug>/`
    );
  }

  return match[1].toLowerCase();
}

module.exports = { parseLeetCodeUrl };
