// src/services/leetcodeSubmission.js
// Fetches the latest accepted Java submission for a given problem.
//
// ─── How this works (2025/2026 approach) ─────────────────────────────────
//
// LeetCode's old /submissions/detail/<id>/ HTML page no longer embeds source
// code in a parseable JS variable. The page is now a React SPA that loads
// data asynchronously — HTML scraping is dead.
//
// The correct modern approach uses LeetCode's GraphQL API for BOTH steps:
//
// Step 1: GraphQL submissionList query
//   POST https://leetcode.com/graphql
//   Query: submissionList(questionSlug, offset, limit)
//   → returns list of submission objects with id, statusDisplay, lang
//   → find latest where statusDisplay === "Accepted" && lang === "java"
//
// Step 2: GraphQL submissionDetails query
//   POST https://leetcode.com/graphql
//   Query: submissionDetails(submissionId: Int!)
//   → returns { code, lang { name }, statusCode, ... }
//   → code is the raw source — no HTML parsing needed
//
// Both queries require LEETCODE_SESSION cookie for authentication.
// csrftoken is sent in both Cookie header and x-csrftoken header.
//
// ─── Fallback chain ───────────────────────────────────────────────────────
// If GraphQL submissionList fails → try REST /api/submissions/ endpoint
// If GraphQL submissionDetails fails → try REST detail with HTML extraction
// If all extraction fails → throw with clear message for Mode B fallback
//
// ─── If this breaks again ─────────────────────────────────────────────────
// Enable debug mode by setting LEETCODE_DEBUG=1 in your .env
// It will dump the raw API responses to help diagnose the new structure.

const axios = require("axios");
const { LEETCODE_GRAPHQL_URL, LEETCODE_BASE_URL, MAX_SUBMISSION_SCAN } = require("../config/constants");

// ─── GraphQL Queries ──────────────────────────────────────────────────────

const SUBMISSION_LIST_QUERY = `
  query submissionList($questionSlug: String!, $offset: Int!, $limit: Int!) {
    submissionList(questionSlug: $questionSlug, offset: $offset, limit: $limit) {
      lastKey
      hasNext
      submissions {
        id
        status
        statusDisplay
        lang
        langName
        timestamp
        url
      }
    }
  }
`;

// submissionDetails returns the actual source code directly as a JSON field.
// This replaces the broken HTML scraping approach.
const SUBMISSION_DETAILS_QUERY = `
  query submissionDetails($submissionId: Int!) {
    submissionDetails(submissionId: $submissionId) {
      code
      statusCode
      lang {
        name
        verboseName
      }
      question {
        titleSlug
      }
    }
  }
`;

// ─── Main export ──────────────────────────────────────────────────────────

/**
 * Fetches the latest accepted Java submission code for a problem.
 *
 * @param {string} slug             - Problem slug e.g. "two-sum"
 * @param {string} leetcodeSession  - Value of LEETCODE_SESSION cookie
 * @param {string} [leetcodeCsrf]   - Value of csrftoken cookie
 * @param {string} [lang]           - Preferred language slug (default "java")
 * @returns {Promise<string>}       - Raw Java source code
 * @throws {Error}                  - Descriptive error if fetch fails at any step
 */
async function fetchAcceptedSubmission(slug, leetcodeSession, leetcodeCsrf = "", lang = "java") {
  const debug = process.env.LEETCODE_DEBUG === "1";
  const cookieHeader = buildCookieHeader(leetcodeSession, leetcodeCsrf);
  const headers = buildHeaders(cookieHeader, leetcodeCsrf, slug);

  // ── Step 1: Get submission list ──────────────────────────────────────────
  // Try GraphQL first (more reliable), fall back to REST if it fails.
  let submissionId;
  let submissionLang;

  try {
    ({ submissionId, submissionLang } = await getSubmissionIdViaGraphQL(
      slug, lang, headers, debug
    ));
  } catch (graphqlListErr) {
    // GraphQL list failed — try the old REST endpoint as fallback
    try {
      ({ submissionId, submissionLang } = await getSubmissionIdViaREST(
        slug, lang, headers, debug
      ));
    } catch (restErr) {
      // Both failed — give a combined error message
      throw new Error(
        `Could not fetch submission list for "${slug}".\n` +
        `  GraphQL error: ${graphqlListErr.message}\n` +
        `  REST error: ${restErr.message}\n` +
        `Check that your LEETCODE_SESSION cookie is valid and not expired.`
      );
    }
  }

  // ── Step 2: Get source code via GraphQL submissionDetails ────────────────
  // This is the key fix: use GraphQL instead of HTML scraping.
  let code;

  try {
    code = await getCodeViaGraphQL(submissionId, headers, debug);
  } catch (graphqlDetailErr) {
    // GraphQL detail failed — try HTML scraping as last resort
    try {
      code = await getCodeViaHTMLFallback(submissionId, headers, debug);
    } catch (htmlErr) {
      throw new Error(
        `Found your accepted submission (id=${submissionId}, lang=${submissionLang}) ` +
        `but could not retrieve the source code.\n` +
        `  GraphQL detail error: ${graphqlDetailErr.message}\n` +
        `  HTML fallback error: ${htmlErr.message}\n` +
        `Try refreshing your LeetCode session cookie or use Mode B (local file).`
      );
    }
  }

  if (!code || code.trim() === "") {
    throw new Error(
      `Submission ${submissionId} returned empty code. ` +
      `Try Mode B (browse local .java file) instead.`
    );
  }

  return code;
}

// ─── Step 1A: GraphQL submission list ────────────────────────────────────

/**
 * Fetches the submission list via GraphQL and returns the ID of the latest
 * accepted submission in the requested language.
 */
async function getSubmissionIdViaGraphQL(slug, lang, headers, debug) {
  let response;
  try {
    response = await axios.post(
      LEETCODE_GRAPHQL_URL,
      {
        operationName: "submissionList",
        query: SUBMISSION_LIST_QUERY,
        variables: { questionSlug: slug, offset: 0, limit: MAX_SUBMISSION_SCAN },
      },
      { headers, timeout: 15000 }
    );
  } catch (err) {
    throw new Error(`GraphQL submissionList network error: ${err.message}`);
  }

  if (debug) {
    console.log("[LEETCODE_DEBUG] GraphQL submissionList response:");
    console.log(JSON.stringify(response.data, null, 2).slice(0, 1000));
  }

  // Check for GraphQL-level errors
  if (response.data?.errors) {
    const msg = response.data.errors.map((e) => e.message).join("; ");
    throw new Error(`GraphQL submissionList returned errors: ${msg}`);
  }

  const submissions = response.data?.data?.submissionList?.submissions;

  if (!Array.isArray(submissions)) {
    throw new Error(
      `GraphQL submissionList returned unexpected shape. ` +
      `data.submissionList.submissions is not an array. ` +
      `Possibly an auth issue — check LEETCODE_SESSION cookie.`
    );
  }

  if (submissions.length === 0) {
    throw new Error(
      `No submissions found for "${slug}" via GraphQL. ` +
      `Make sure you have submitted this problem on LeetCode.`
    );
  }

  // Find latest accepted submission in requested language
  // GraphQL uses camelCase: statusDisplay, lang (not status_display)
  const accepted = submissions.find(
    (s) => s.statusDisplay === "Accepted" && s.lang === lang
  );

  if (!accepted) {
    const found = submissions.map((s) => `${s.lang}/${s.statusDisplay}`).join(", ");
    throw new Error(
      `No accepted ${lang} submission found for "${slug}". ` +
      `Submissions found: [${found}]. ` +
      `Make sure you have an accepted Java solution on LeetCode.`
    );
  }

  // GraphQL returns id as a string — convert to integer for submissionDetails
  return {
    submissionId: parseInt(accepted.id, 10),
    submissionLang: accepted.langName || accepted.lang,
  };
}

// ─── Step 1B: REST submission list (fallback) ─────────────────────────────

/**
 * Fetches the submission list via the REST API as a fallback.
 * REST returns snake_case fields: status_display, lang (not statusDisplay).
 */
async function getSubmissionIdViaREST(slug, lang, headers, debug) {
  const url = `${LEETCODE_BASE_URL}/api/submissions/?offset=0&limit=${MAX_SUBMISSION_SCAN}&slug=${slug}`;

  let response;
  try {
    response = await axios.get(url, { headers, timeout: 15000 });
  } catch (err) {
    throw new Error(`REST submissions endpoint network error: ${err.message}`);
  }

  if (debug) {
    console.log("[LEETCODE_DEBUG] REST submissions response:");
    console.log(JSON.stringify(response.data, null, 2).slice(0, 1000));
  }

  const submissions = response.data?.submissions_dump;

  if (!Array.isArray(submissions) || submissions.length === 0) {
    throw new Error(
      `REST submissions endpoint returned no data for "${slug}". ` +
      `Response: ${JSON.stringify(response.data).slice(0, 200)}`
    );
  }

  // REST uses snake_case: status_display, lang
  const accepted = submissions.find(
    (s) => s.status_display === "Accepted" && s.lang === lang
  );

  if (!accepted) {
    const found = submissions.map((s) => `${s.lang}/${s.status_display}`).join(", ");
    throw new Error(
      `No accepted ${lang} submission found for "${slug}" via REST. ` +
      `Submissions: [${found}]`
    );
  }

  return {
    submissionId: parseInt(accepted.id, 10),
    submissionLang: accepted.lang_name || accepted.lang,
  };
}

// ─── Step 2A: GraphQL submission details (primary code fetch) ─────────────

/**
 * Fetches the actual source code for a submission via GraphQL submissionDetails.
 * This is the primary replacement for the broken HTML scraping approach.
 * Returns code directly as a string field — no parsing required.
 */
async function getCodeViaGraphQL(submissionId, headers, debug) {
  if (isNaN(submissionId)) {
    throw new Error(`submissionId "${submissionId}" is not a valid integer`);
  }

  let response;
  try {
    response = await axios.post(
      LEETCODE_GRAPHQL_URL,
      {
        operationName: "submissionDetails",
        query: SUBMISSION_DETAILS_QUERY,
        variables: { submissionId: submissionId },
      },
      { headers, timeout: 15000 }
    );
  } catch (err) {
    throw new Error(`GraphQL submissionDetails network error: ${err.message}`);
  }

  if (debug) {
    console.log("[LEETCODE_DEBUG] GraphQL submissionDetails response:");
    // Don't log full code — just the structure
    const d = response.data?.data?.submissionDetails;
    console.log(JSON.stringify({
      statusCode: d?.statusCode,
      lang: d?.lang,
      codeLength: d?.code?.length,
      codePreview: d?.code?.slice(0, 100),
    }, null, 2));
  }

  if (response.data?.errors) {
    const msg = response.data.errors.map((e) => e.message).join("; ");
    throw new Error(`GraphQL submissionDetails returned errors: ${msg}`);
  }

  const details = response.data?.data?.submissionDetails;

  if (!details) {
    throw new Error(
      `GraphQL submissionDetails returned null for id=${submissionId}. ` +
      `This can happen if the submission belongs to a different account ` +
      `or if your session cookie is expired.`
    );
  }

  const code = details.code;

  if (!code || typeof code !== "string") {
    throw new Error(
      `submissionDetails.code is missing or not a string for id=${submissionId}. ` +
      `Got: ${JSON.stringify(code)}`
    );
  }

  return code;
}

// ─── Step 2B: HTML scraping fallback (last resort) ───────────────────────

/**
 * Last-resort fallback: tries to extract code from the submission detail HTML page.
 * LeetCode changed their page structure so this may not work, but we try
 * multiple patterns for maximum resilience.
 */
async function getCodeViaHTMLFallback(submissionId, headers, debug) {
  const detailUrl = `${LEETCODE_BASE_URL}/submissions/detail/${submissionId}/`;

  let response;
  try {
    response = await axios.get(detailUrl, { headers, timeout: 15000 });
  } catch (err) {
    throw new Error(`HTML fallback network error for id=${submissionId}: ${err.message}`);
  }

  const html = response.data;

  if (debug) {
    console.log("[LEETCODE_DEBUG] HTML fallback response length:", html?.length);
    console.log("[LEETCODE_DEBUG] HTML snippet (first 500 chars):", html?.slice(0, 500));
  }

  if (typeof html !== "string") {
    throw new Error(`HTML fallback: response was not a string (got ${typeof html})`);
  }

  return extractCodeFromHTML(html, submissionId);
}

/**
 * Tries multiple regex patterns to extract source code from LeetCode HTML.
 * LeetCode has changed this structure multiple times — we try all known patterns.
 */
function extractCodeFromHTML(html, submissionId) {
  // Pattern 1: submissionCode: 'escaped code',  (original structure)
  const p1 = html.match(/submissionCode\s*:\s*'([\s\S]*?)(?<!\\)',/);
  if (p1) return decodeEscaped(p1[1]);

  // Pattern 2: "submissionCode":"escaped code"  (JSON inside script tag)
  const p2 = html.match(/"submissionCode"\s*:\s*"([\s\S]*?)(?<!\\)"/);
  if (p2) {
    try { return JSON.parse(`"${p2[1]}"`); } catch { /* fall through */ }
  }

  // Pattern 3: pageData.submissionCode = '...'
  const p3 = html.match(/pageData\.submissionCode\s*=\s*'([\s\S]*?)(?<!\\)';/);
  if (p3) return decodeEscaped(p3[1]);

  // Pattern 4: code":"..." in any JSON blob (broad search)
  const p4 = html.match(/"code"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (p4) {
    try { return JSON.parse(`"${p4[1]}"`); } catch { /* fall through */ }
  }

  // Pattern 5: window.__REDUX_STATE__ or similar state objects
  const p5 = html.match(/submissionCode['"]\s*:\s*['"]([\s\S]{10,50000}?)['"]\s*[,}]/);
  if (p5) return decodeEscaped(p5[1]);

  throw new Error(
    `HTML extraction failed for submission ${submissionId}: ` +
    `None of the ${5} known patterns matched. ` +
    `LeetCode has changed their page structure again. ` +
    `Enable LEETCODE_DEBUG=1 in .env to see the raw HTML.`
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────

/**
 * Builds the Cookie header value.
 */
function buildCookieHeader(session, csrf) {
  const parts = [];
  if (session) parts.push(`LEETCODE_SESSION=${session}`);
  if (csrf) parts.push(`csrftoken=${csrf}`);
  return parts.join("; ");
}

/**
 * Builds HTTP headers for all LeetCode requests.
 * csrftoken goes in BOTH the Cookie header and the x-csrftoken header
 * (LeetCode checks both for GraphQL mutation-style requests).
 */
function buildHeaders(cookieHeader, csrf, slug) {
  return {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "Origin": "https://leetcode.com",
    "Referer": `https://leetcode.com/problems/${slug}/submissions/`,
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
      "KHTML, like Gecko Chrome/124.0.0.0 Safari/537.36",
    "x-csrftoken": csrf || "",
    ...(cookieHeader ? { "Cookie": cookieHeader } : {}),
  };
}

/**
 * Decodes JS-style escape sequences used by LeetCode in HTML-embedded strings.
 */
function decodeEscaped(str) {
  return str
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\r/g, "\r")
    .replace(/\\\\/g, "\\")
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"');
}

module.exports = { fetchAcceptedSubmission };
