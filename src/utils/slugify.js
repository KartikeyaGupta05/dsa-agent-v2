// src/utils/slugify.js
// Utilities for turning problem titles / slugs into safe folder/file names.

/**
 * Converts a problem number + slug into a zero-padded folder name.
 * e.g. (1, "two-sum") → "0001-two-sum"
 * e.g. (23, "merge-k-sorted-lists") → "0023-merge-k-sorted-lists"
 */
function buildFolderName(id, slug) {
  const paddedId = String(id).padStart(4, "0");
  return `${paddedId}-${slug}`;
}

/**
 * Converts a slug into a PascalCase Java class name.
 * e.g. "two-sum" → "TwoSum"
 * e.g. "merge-k-sorted-lists" → "MergeKSortedLists"
 */
function slugToClassName(slug) {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
}

/**
 * Builds the Java filename from a slug.
 * e.g. "two-sum" → "TwoSum.java"
 */
function buildJavaFileName(slug) {
  return `${slugToClassName(slug)}.java`;
}

module.exports = { buildFolderName, slugToClassName, buildJavaFileName };
