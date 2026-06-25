// src/services/githubGit.js
// Handles git add / commit / push using child_process.execSync.
// Operates on the local placement_journey repo.

const { execSync } = require("child_process");
const path = require("path");
const fs = require("fs");

/**
 * Runs a git command in the given repo directory.
 * @param {string} command - Git command (e.g. "git add .")
 * @param {string} cwd     - Working directory (repo root)
 * @returns {string}       - stdout
 */
function runGit(command, cwd) {
  try {
    const output = execSync(command, {
      cwd,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return output || "";
  } catch (err) {
    const stderr = err.stderr?.toString() || "";
    const stdout = err.stdout?.toString() || "";
    throw new Error(
      `Git command failed: \`${command}\`\n` +
      `stdout: ${stdout}\n` +
      `stderr: ${stderr}`
    );
  }
}

/**
 * Stages, commits, and pushes changes for the newly added problem folder.
 *
 * @param {string} repoPath    - Absolute path to the placement_journey repo
 * @param {string} folderPath  - Absolute path to the new problem folder (for staging)
 * @param {string} problemTitle - Human-readable problem title for commit message
 * @returns {Promise<void>}
 */
async function commitAndPush(repoPath, folderPath, problemTitle) {
  // Validate repo path exists
  if (!fs.existsSync(repoPath)) {
    throw new Error(`Placement repo not found at: ${repoPath}`);
  }

  // Validate it looks like a git repo
  const gitDir = path.join(repoPath, ".git");
  if (!fs.existsSync(gitDir)) {
    throw new Error(`No .git directory found at: ${repoPath}. Is this a git repository?`);
  }

  // Stage the new folder (relative path from repo root)
  const relativeFolderPath = path.relative(repoPath, folderPath).replace(/\\/g, "/");

  runGit(`git add "${relativeFolderPath}"`, repoPath);

  // Check if there's anything to commit
  const status = runGit("git status --porcelain", repoPath);
  if (!status || status.trim() === "") {
    throw new Error("Nothing to commit — files may already be tracked or unchanged.");
  }

  // Commit
  const commitMessage = `feat(dsa): add ${problemTitle} solution`;
  runGit(`git commit -m "${commitMessage}"`, repoPath);

  // Push
  runGit("git push", repoPath);
}

module.exports = { commitAndPush, runGit };
