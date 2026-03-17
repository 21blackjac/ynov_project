/**
 * Escape a string for safe use in SQL LIKE patterns.
 * Prevents LIKE injection (e.g. % and _ wildcards).
 * Use with: WHERE col LIKE ? ESCAPE '\\'
 */
function escapeLike(s) {
  if (typeof s !== 'string') return '';
  return s
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_');
}

module.exports = { escapeLike };
