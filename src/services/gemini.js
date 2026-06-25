// src/services/gemini.js
// Wraps @google/generative-ai for README generation.

const { GoogleGenerativeAI } = require("@google/generative-ai");

/**
 * Generates a high-quality README.md for a LeetCode problem.
 *
 * @param {string} geminiKey - Gemini API key
 * @param {object} problem   - Normalized problem object from leetcodeProblem.js
 * @param {string} javaCode  - Accepted Java solution code
 * @returns {Promise<string>} - Full README.md content
 */
async function generateReadme(geminiKey, problem, javaCode) {
  const genAI = new GoogleGenerativeAI(geminiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = buildPrompt(problem, javaCode);

  let result;
  try {
    result = await model.generateContent(prompt);
  } catch (err) {
    throw new Error(`Gemini API error: ${err.message}`);
  }

  const text = result.response.text();

  if (!text || text.trim() === "") {
    throw new Error("Gemini returned an empty response. Check your API key and quota.");
  }

  return text.trim();
}

// ─── Prompt builder ────────────────────────────────────────────────────────

function buildPrompt(problem, javaCode) {
  return `
You are a senior software engineer writing a GitHub README for a LeetCode solution.

Generate a clean, well-structured README.md for the following problem.

---

## Problem Details
- **Name**: ${problem.title}
- **Link**: ${problem.link}
- **Difficulty**: ${problem.difficulty}
- **Topics**: ${problem.tags.join(", ") || "N/A"}

## Problem Description
${problem.description}

## Examples
\`\`\`
${problem.examples}
\`\`\`

---

## Instructions for the README

Generate a README.md with the following sections in this exact order:

1. **Problem Name** (as H1 heading with a link to LeetCode)
2. **Difficulty badge** (text like 🟢 Easy / 🟡 Medium / 🔴 Hard)
3. **Topics** (as a comma-separated list or badges)
4. **Problem Summary** (a 2-3 sentence plain-English summary of what the problem asks)
5. **Approach** (explain the intuition and strategy used in the Java solution — be specific, not generic)
6. **Algorithm Walkthrough** (a clear dry-run example using one of the provided examples, step by step)
7. **Complexity Analysis**
   - Time Complexity
   - Space Complexity

Rules:
- Be concise but thorough
- Do not add unnecessary filler text
- The approach and walkthrough should reflect the actual code logic
- Output only the README.md content — no preamble, no "Here is the README:" prefix
`.trim();
}

module.exports = { generateReadme };
