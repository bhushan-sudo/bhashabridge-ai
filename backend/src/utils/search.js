/**
 * Makes a user-typed search term safe for a PostgREST filter string.
 * Commas, parentheses, asterisks and percent signs are filter syntax.
 */
export function sanitizeSearchTerm(value) {
  return String(value ?? '')
    .replace(/[,()*%\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}
