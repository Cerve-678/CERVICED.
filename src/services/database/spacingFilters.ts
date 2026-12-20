// Every letter costs about 26 characters of web address per column. Four long
// treatments typed together went past 16 KB on the live API (2026-12-20) and
// the whole search failed, so the letters are shared between the terms.
const MAX_LETTERS = 60;
const MAX_TERM_LETTERS = 30;

// Match the same letters in order with only separators between them.
// Keep regex syntax entirely app-owned and bound the size of the URL.
export function spacingFilters(terms: string[], columns: string[]): string[] {
  const patterns = new Set<string>();
  let left = MAX_LETTERS;
  for (const term of terms) {
    if (!/^[a-z0-9 ._’'-]+$/i.test(term)) continue;
    const letters = term.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (letters.length < 2 || letters.length > MAX_TERM_LETTERS || letters.length > left) continue;
    const pattern = letters.split("").join("[ ._’'-]*");
    if (patterns.has(pattern)) continue;
    patterns.add(pattern);
    left -= letters.length;
  }
  return [...patterns].flatMap(pattern => columns.map(column => `${column}.imatch."${pattern}"`));
}
