// Shared catalog search (desktop and mobile pages, and the /api search). Kept as an
// .mjs file with no imports so the browser and the CommonJS server can both load it.
// Products need `search` (lower-case searchable text) and `part` (part number).
const keyOf = value => String(value).toLowerCase().replace(/[^a-z0-9]/g, "");

// Search tolerates synonyms, plurals, spacing and small typos. Every word of the query
// must still be found, so extra words keep narrowing the results.
const synonyms = {
  notebook: ["laptop"], notebooks: ["laptop"], computer: ["pc", "desktop", "laptop"], computers: ["pc", "desktop", "laptop"],
  screen: ["monitor"], screens: ["monitor"], vga: ["gpu", "graphics"], hdd: ["hard drive", "hard disk"],
  harddrive: ["hard drive", "hard disk"], harddisk: ["hard drive", "hard disk"], mainboard: ["motherboard"], mobo: ["motherboard"]
};

function editDistanceAtMost(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return false;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], previous[j - 2] + 1);
    }
    previous = row;
  }
  return previous[b.length] <= limit;
}

function wordsOf(product) {
  return product.searchWords ||= new Set(product.search.split(/[^a-z0-9]+/).filter(Boolean));
}

function tokenMatches(product, word) {
  const stem = word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
  const forms = [word, stem, ...(synonyms[word] || []), ...(synonyms[stem] || [])];
  if (forms.some(form => product.search.includes(form))) return true;
  const compact = keyOf(word);
  if (compact.length > 3 && (product.searchKey ||= keyOf(product.search)).includes(compact)) return true;
  // Typos: only for plain words long enough that a slip cannot reach an unrelated one;
  // model numbers (rtx 4060 vs 3060) must match exactly.
  if (compact.length < 4 || /\d/.test(compact)) return false;
  const limit = compact.length >= 8 ? 2 : 1;
  for (const candidate of wordsOf(product)) {
    if (candidate.length >= 4 && editDistanceAtMost(compact, candidate, limit)) return true;
  }
  return false;
}

export function matches(product, query) {
  if (!query) return true;
  const normalized = keyOf(query);
  if (normalized && keyOf(product.part || "").includes(normalized)) return true;
  // Spacing differences such as "rtx 3060" / "rtx3060" or "hard disk" / "harddisk".
  if (normalized.length > 3 && (product.searchKey ||= keyOf(product.search)).includes(normalized)) return true;
  return query.toLowerCase().split(/\s+/).filter(Boolean).every(word => tokenMatches(product, word));
}
