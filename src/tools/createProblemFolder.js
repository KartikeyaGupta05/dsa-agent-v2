// src/tools/createProblemFolder.js
// Creates the directory for a new DSA problem inside the placement_journey repo.

const fs = require("fs");
const path = require("path");
const { DSA_SUBFOLDER } = require("../config/constants");
const { buildFolderName } = require("../utils/slugify");

/**
 * Creates (or ensures existence of) the problem folder.
 *
 * Structure created:
 *   <repoPath>/dsa/<folderName>/
 *
 * @param {string} repoPath  - Absolute path to placement_journey repo
 * @param {string|number} id - Problem number
 * @param {string} slug      - Problem slug
 * @returns {string}         - Absolute path to the created problem folder
 */
function createProblemFolder(repoPath, id, slug) {
  const folderName = buildFolderName(id, slug);
  const dsaPath = path.join(repoPath, DSA_SUBFOLDER);
  const problemPath = path.join(dsaPath, folderName);

  // Create dsa/ if it doesn't exist
  if (!fs.existsSync(dsaPath)) {
    fs.mkdirSync(dsaPath, { recursive: true });
  }

  // Create problem folder
  if (!fs.existsSync(problemPath)) {
    fs.mkdirSync(problemPath, { recursive: true });
  }

  return problemPath;
}

module.exports = { createProblemFolder };
