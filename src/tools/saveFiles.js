// src/tools/saveFiles.js
// Writes README.md and the Java solution file into the problem folder.

const fs = require("fs");
const path = require("path");
const { buildJavaFileName } = require("../utils/slugify");

/**
 * Saves README.md and the Java solution file into the problem folder.
 *
 * @param {string} folderPath  - Absolute path to the problem folder
 * @param {string} slug        - Problem slug (used to derive Java filename)
 * @param {string} readmeContent - Generated README.md text
 * @param {string} javaCode    - Java solution source code
 * @returns {{ readmePath: string, javaPath: string }}
 */
function saveFiles(folderPath, slug, readmeContent, javaCode) {
  const readmePath = path.join(folderPath, "README.md");
  const javaFileName = buildJavaFileName(slug);
  const javaPath = path.join(folderPath, javaFileName);

  fs.writeFileSync(readmePath, readmeContent, "utf8");
  fs.writeFileSync(javaPath, javaCode, "utf8");

  return { readmePath, javaPath };
}

module.exports = { saveFiles };
