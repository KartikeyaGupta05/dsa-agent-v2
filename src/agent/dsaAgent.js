// src/agent/dsaAgent.js
// The central orchestration function for the DSA Agent workflow.
//
// Execution steps:
//   1. Resolve settings
//   2. Parse LeetCode URL → slug
//   3. Fetch problem details from LeetCode
//   4. Fetch accepted Java submission (Mode A) or read local file (Mode B)
//   5. Generate README via Gemini
//   6. Create problem folder + save files
//   7. Git add / commit / push

const { resolveAllSettings } = require("../services/settingsResolver");
const { parseLeetCodeUrl } = require("../utils/parseLeetCodeUrl");
const { fetchProblemDetails } = require("../services/leetcodeProblem");
const { fetchAcceptedSubmission } = require("../services/leetcodeSubmission");
const { generateReadme } = require("../services/gemini");
const { commitAndPush } = require("../services/githubGit");
const { createProblemFolder } = require("../tools/createProblemFolder");
const { saveFiles } = require("../tools/saveFiles");
const { readJavaFile } = require("../tools/readJavaFile");
const { formatJavaCode } = require("../utils/formatJavaCode");
const logger = require("../utils/logger");

const TOTAL_STEPS = 7;

/**
 * Runs the full DSA Agent workflow.
 *
 * @param {object} input
 * @param {string}  input.leetcodeUrl      - LeetCode problem URL (required)
 * @param {string}  [input.localJavaPath]  - Optional: path to a local .java file (Mode B)
 *
 * @param {object}  [overrideSettings]     - Optional: override resolved settings (for testing)
 *
 * @returns {Promise<{
 *   success: boolean,
 *   message: string,
 *   folderPath?: string,
 *   readmePath?: string,
 *   javaPath?: string,
 *   usedMode?: 'A' | 'B'
 * }>}
 */
async function runDsaAgent(input, overrideSettings = null) {
  const { leetcodeUrl, localJavaPath } = input || {};

  // ──────────────────────────────────────────────────────────────────────────
  // Step 1: Resolve settings
  // ──────────────────────────────────────────────────────────────────────────
  logger.step(1, TOTAL_STEPS, "Resolving settings...");

  let settings;
  try {
    settings = overrideSettings || resolveAllSettings();
  } catch (err) {
    return fail(`Settings error: ${err.message}`);
  }

  const { geminiKey, placementRepoPath, leetcodeSession, leetcodeCsrf, preferredLanguage } = settings;

  // ──────────────────────────────────────────────────────────────────────────
  // Step 2: Parse LeetCode URL
  // ──────────────────────────────────────────────────────────────────────────
  logger.step(2, TOTAL_STEPS, "Parsing LeetCode URL...");

  let slug;
  try {
    slug = parseLeetCodeUrl(leetcodeUrl);
    logger.info(`  → Slug: ${slug}`);
  } catch (err) {
    return fail(`URL parse error: ${err.message}`);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Step 3: Fetch problem details
  // ──────────────────────────────────────────────────────────────────────────
  logger.step(3, TOTAL_STEPS, `Fetching problem details for "${slug}"...`);

  let problem;
  try {
    problem = await fetchProblemDetails(slug);
    logger.info(`  → #${problem.id}: ${problem.title} [${problem.difficulty}]`);
  } catch (err) {
    return fail(`Failed to fetch problem: ${err.message}`);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Step 4: Get Java solution (Mode A or Mode B)
  // ──────────────────────────────────────────────────────────────────────────
  logger.step(4, TOTAL_STEPS, "Getting Java solution...");

  let javaCode;
  let usedMode;

  if (localJavaPath && localJavaPath.trim() !== "") {
    // ── Mode B: user explicitly provided a local Java file ────────────────
    logger.info("  → Mode B: using provided local Java file.");
    try {
      javaCode = readJavaFile(localJavaPath);
      usedMode = "B";
      logger.success("  ✓ Local Java file read successfully.");
    } catch (err) {
      return fail(`Could not read local Java file: ${err.message}`);
    }
  } else {
    // ── Mode A: auto-fetch accepted submission from LeetCode ───────────────
    logger.info("  → Mode A: fetching accepted Java submission from LeetCode...");
    try {
      javaCode = await fetchAcceptedSubmission(slug, leetcodeSession, leetcodeCsrf, preferredLanguage);
      usedMode = "A";
      logger.success("  ✓ Accepted submission fetched.");
    } catch (err) {
      // Fail with a clear message directing user to use Mode B
      return fail(
        `Auto-fetch failed: ${err.message}\n\n` +
        `→ Fallback: Please select your local .java file and try again.`,
        { canFallback: true }
      );
    }
  }

  // Normalize Java code
  javaCode = formatJavaCode(javaCode);

  // ──────────────────────────────────────────────────────────────────────────
  // Step 5: Generate README via Gemini
  // ──────────────────────────────────────────────────────────────────────────
  logger.step(5, TOTAL_STEPS, "Generating README with Gemini...");

  let readmeContent;
  try {
    readmeContent = await generateReadme(geminiKey, problem, javaCode);
    logger.success("  ✓ README generated.");
  } catch (err) {
    return fail(`README generation failed: ${err.message}`);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Step 6: Create folder & save files
  // ──────────────────────────────────────────────────────────────────────────
  logger.step(6, TOTAL_STEPS, "Saving files to repo...");

  let folderPath, readmePath, javaPath;
  try {
    folderPath = createProblemFolder(placementRepoPath, problem.id, problem.slug);
    ({ readmePath, javaPath } = saveFiles(folderPath, problem.slug, readmeContent, javaCode));
    logger.success(`  ✓ Files saved → ${folderPath}`);
  } catch (err) {
    return fail(`Failed to save files: ${err.message}`);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Step 7: Git add / commit / push
  // ──────────────────────────────────────────────────────────────────────────
  logger.step(7, TOTAL_STEPS, "Running git add / commit / push...");

  try {
    await commitAndPush(placementRepoPath, folderPath, problem.title);
    logger.success("  ✓ Pushed to GitHub!");
  } catch (err) {
    return fail(`Git push failed: ${err.message}`);
  }

  // ── Done ──────────────────────────────────────────────────────────────────
  const successMsg = `✅ Done! "${problem.title}" pushed to GitHub (Mode ${usedMode}).`;
  logger.success(successMsg);

  return {
    success: true,
    message: successMsg,
    folderPath,
    readmePath,
    javaPath,
    usedMode,
  };
}

// ─── Helper ──────────────────────────────────────────────────────────────────

function fail(message, extra = {}) {
  logger.error(message);
  return { success: false, message, ...extra };
}

module.exports = { runDsaAgent };
