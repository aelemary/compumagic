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

// Arabic search words (and common Arabic spellings of brands) mapped to the English words used in product data.
const arabic = {
  لابتوب: ["laptop"], لاب: ["laptop"], لابتوبات: ["laptop"], كمبيوتر: ["desktop", "pc"], كمبيوترات: ["desktop", "pc"], حاسوب: ["desktop", "pc"],
  شاشة: ["monitor"], شاشات: ["monitor"], كارت: ["gpu", "graphics"], كروت: ["gpu", "graphics"],
  معالج: ["processor", "cpu"], معالجات: ["processor", "cpu"], بروسيسور: ["processor", "cpu"], بروسيسورات: ["processor", "cpu"], بروسسور: ["processor", "cpu"], رام: ["ram", "memory"], رامات: ["ram", "memory"], ذاكرة: ["ram", "memory"],
  هارد: ["hard drive", "hdd", "ssd"], هاردات: ["hard drive", "hdd", "ssd"], تخزين: ["storage", "ssd"], سيرفر: ["server"], طابعة: ["printer"], طابعات: ["printer"],
  ماذربورد: ["motherboard"], مذربورد: ["motherboard"], مازربورد: ["motherboard"], مزربورد: ["motherboard"], بوردة: ["motherboard"], باور: ["power"],
  ديل: ["dell"], اتش: ["hp"], إتش: ["hp"], لينوفو: ["lenovo"], ايسر: ["acer"], أيسر: ["acer"], اسوس: ["asus"], أسوس: ["asus"], ايسوس: ["asus"],
  سامسونج: ["samsung"], سامسونغ: ["samsung"], كينجستون: ["kingston"], كينغستون: ["kingston"], انتل: ["intel"], إنتل: ["intel"],
  امد: ["amd"], سانديسك: ["sandisk"], ويسترن: ["western digital"]
};

// Arabic spellings vary (ة/ه, أ/ا, ى/ي) and the article "ال" is often attached; reduce a word to a comparable form.
function arabicForm(word) {
  return word.replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/^ال(?=..)/, "");
}
// Names written as two or more words, rewritten to the single word above before the query is split.
const arabicPhrases = [
  ["كارت شاشة", "كارت"], ["كروت شاشة", "كارت"], ["ماذر بورد", "ماذربورد"], ["مازر بورد", "ماذربورد"], ["لوحة أم", "ماذربورد"],
  ["باور سبلاي", "باور"], ["مزود طاقة", "باور"], ["مصدر طاقة", "باور"], ["هارد ديسك", "هارد"]
].map(phrase => phrase.map(words => words.split(" ").map(arabicForm).join(" ")));

function arabicQuery(query) {
  let text = ` ${query.split(/\s+/).filter(Boolean).map(word => hasArabic(word) ? arabicForm(word) : word).join(" ")} `;
  for (const [phrase, word] of arabicPhrases) text = text.replaceAll(` ${phrase} `, ` ${word} `);
  return text.trim();
}

const arabicLookup = new Map(Object.entries(arabic).map(([key, value]) => [arabicForm(key), value]));
const hasArabic = word => /[\u0600-\u06FF]/.test(word);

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
  if (hasArabic(word)) {
    // Arabic words are looked up in the table, and also matched directly in case product data holds Arabic.
    const english = arabicLookup.get(arabicForm(word));
    if (product.search.includes(word)) return true;
    return Boolean(english) && english.some(form => product.search.includes(form));
  }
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
  if (hasArabic(query)) query = arabicQuery(query);
  const normalized = keyOf(query);
  if (normalized && keyOf(product.part || "").includes(normalized)) return true;
  // Spacing differences such as "rtx 3060" / "rtx3060" or "hard disk" / "harddisk".
  if (normalized.length > 3 && (product.searchKey ||= keyOf(product.search)).includes(normalized)) return true;
  return query.toLowerCase().split(/\s+/).filter(Boolean).every(word => tokenMatches(product, word));
}
