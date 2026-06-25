// src/config/constants.js
// Static constants used across the app.

const LEETCODE_GRAPHQL_URL = "https://leetcode.com/graphql";
const LEETCODE_BASE_URL = "https://leetcode.com";

// The subfolder inside placement_journey where DSA solutions live
const DSA_SUBFOLDER = "dsa";

// Default preferred language for submissions
const DEFAULT_LANGUAGE = "java";

// Max submissions to scan when looking for an accepted Java solution
const MAX_SUBMISSION_SCAN = 20;

module.exports = {
  LEETCODE_GRAPHQL_URL,
  LEETCODE_BASE_URL,
  DSA_SUBFOLDER,
  DEFAULT_LANGUAGE,
  MAX_SUBMISSION_SCAN,
};
