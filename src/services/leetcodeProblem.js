// src/services/leetcodeProblem.js
// Fetches problem details (title, difficulty, tags, description, examples, constraints)
// from LeetCode using their public GraphQL API.
//
// No authentication required for problem metadata.

const axios = require("axios");
const { LEETCODE_GRAPHQL_URL } = require("../config/constants");

// GraphQL query — fetches everything we need for the README and folder naming
const PROBLEM_QUERY = `
  query getProblemDetails($titleSlug: String!) {
    question(titleSlug: $titleSlug) {
      questionId
      questionFrontendId
      title
      titleSlug
      difficulty
      topicTags {
        name
        slug
      }
      content
      exampleTestcases
      constraints: metaData
      hints
      stats
    }
  }
`;

/**
 * Fetches full problem details for a given slug.
 *
 * @param {string} slug - e.g. "two-sum"
 * @returns {Promise<{
 *   id: string,
 *   title: string,
 *   slug: string,
 *   difficulty: string,
 *   tags: string[],
 *   description: string,
 *   examples: string,
 *   constraints: string,
 *   link: string
 * }>}
 */
async function fetchProblemDetails(slug) {
  let response;

  try {
    response = await axios.post(
      LEETCODE_GRAPHQL_URL,
      {
        operationName: "getProblemDetails",
        query: PROBLEM_QUERY,
        variables: { titleSlug: slug },
      },
      {
        headers: {
          "Content-Type": "application/json",
          Referer: `https://leetcode.com/problems/${slug}/`,
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
        },
        timeout: 15000,
      }
    );
  } catch (err) {
    throw new Error(`Network error fetching problem "${slug}": ${err.message}`);
  }

  const q = response.data?.data?.question;

  if (!q) {
    throw new Error(
      `Problem "${slug}" not found on LeetCode. Check the URL and try again.`
    );
  }

  // Strip HTML tags from the content for a clean text description
  const description = stripHtml(q.content || "");

  // Extract examples from the exampleTestcases field
  const examples = q.exampleTestcases
    ? q.exampleTestcases.trim()
    : "See problem page for examples.";

  // topicTags → array of tag names
  const tags = (q.topicTags || []).map((t) => t.name);

  // constraints come from the HTML content — we try to extract them
  const constraints = extractConstraints(q.content || "");

  return {
    id: q.questionFrontendId || q.questionId || "0",
    title: q.title,
    slug: q.titleSlug,
    difficulty: q.difficulty,
    tags,
    description,
    examples,
    constraints,
    link: `https://leetcode.com/problems/${slug}/`,
  };
}

// ─── Helpers ───────────────────────────────────────────────────────────────

/**
 * Strips HTML tags and decodes common HTML entities.
 * @param {string} html
 * @returns {string}
 */
function stripHtml(html) {
  return html
    .replace(/<pre>[\s\S]*?<\/pre>/gi, (match) => {
      // Preserve code blocks as plain text
      return "\n" + stripTags(match) + "\n";
    })
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stripTags(html) {
  return html.replace(/<[^>]+>/g, "");
}

/**
 * Tries to extract the Constraints section from the problem HTML.
 * LeetCode usually wraps them in a <ul> after a "Constraints:" heading.
 * @param {string} html
 * @returns {string}
 */
function extractConstraints(html) {
  const lowerHtml = html.toLowerCase();
  const constraintsIndex = lowerHtml.indexOf("constraints");
  if (constraintsIndex === -1) return "";

  const snippet = html.slice(constraintsIndex, constraintsIndex + 2000);
  return stripHtml(snippet).trim();
}

module.exports = { fetchProblemDetails };
