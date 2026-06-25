// src/tools/readJavaFile.js
// Reads a local .java file from disk for Mode B (manual fallback).

const fs = require("fs");
const path = require("path");

/**
 * Reads a local Java file and returns its content as a string.
 *
 * @param {string} filePath - Absolute path to the .java file
 * @returns {string}        - File content
 * @throws {Error}          - If path is invalid or file cannot be read
 */
function readJavaFile(filePath) {
  if (!filePath || typeof filePath !== "string") {
    throw new Error("No Java file path provided.");
  }

  const resolved = path.resolve(filePath.trim());

  if (!fs.existsSync(resolved)) {
    throw new Error(`Java file not found: ${resolved}`);
  }

  if (!resolved.toLowerCase().endsWith(".java")) {
    throw new Error(`File is not a .java file: ${resolved}`);
  }

  const content = fs.readFileSync(resolved, "utf8");

  if (!content || content.trim() === "") {
    throw new Error(`Java file is empty: ${resolved}`);
  }

  return content;
}

module.exports = { readJavaFile };
