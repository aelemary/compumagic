// Only explicit manufacturer identifiers belong in the part-number column.
// Never substitute a model name, internal ID or an inferred title fragment.
const keyOf = value => String(value).toLowerCase().replace(/[^a-z0-9]/g, "");
const partKeys = new Set(["partnumber", "partno", "manufacturerpartnumber", "mpn", "pn"]);
const text = value => typeof value === "string" || typeof value === "number" ? String(value).trim() : "";

const aliases = {
  cpu: "Processor", ram: "Memory", gpu: "Graphics", os: "Operating system",
  internalmemory: "Memory", videomemory: "Video memory", screensize: "Display",
  displaydiagonal: "Display", displayresolution: "Resolution", maximumrefreshrate: "Refresh rate",
  processorsocket: "Socket", motherboardchipset: "Chipset", ssdformfactor: "Form factor",
  memorytype: "Memory type", graphicsprocessor: "Graphics"
};

const priorities = {
  laptop: ["Processor", "Memory", "Storage", "Graphics", "Display", "Operating system"],
  desktop: ["Processor", "Memory", "Storage", "Graphics", "Form factor"],
  monitor: ["Display", "Resolution", "Panel type", "Refresh rate"],
  storage: ["Capacity", "Interface", "Form factor", "Read speed"],
  gpu: ["Graphics", "Video memory", "Memory type", "Interface"],
  motherboard: ["Chipset", "Socket", "Form factor", "Memory"],
  cpu: ["Cores", "Threads", "Socket", "Packaging"],
  ram: ["Capacity", "Memory type", "Speed", "Memory layout"]
};

function specifications(p) {
  const fields = new Map();
  function add(label, value) {
    const key = keyOf(label);
    if (!text(value) || !key || partKeys.has(key) || ["sourcetitle", "officialsource", "price"].includes(key)) return;
    if (/^https?:/i.test(text(value)) || /^(?:Features? \/|Feature Group \/|ID$|Sort No$|Xbox Game Pass|Microsoft Office|Included in the Box)/i.test(label)) return;
    let name = aliases[key] || label.replaceAll("_", " ").trim();
    if (p.type === "storage" && name === "Storage") name = "Capacity";
    const normalized = keyOf(name);
    if (!fields.has(normalized)) fields.set(normalized, [name, text(value)]);
  }
  const raw = p.specsRaw || {};
  // Direct and manually maintained data outrank the API's title-derived guesses.
  for (const source of [raw.manual, raw.icecat?.specs]) {
    Object.entries(source || {}).forEach(([label, value]) => add(label, value));
  }
  for (const key of ["cpu", "ram", "storage", "gpu", "display", "model", "os"]) {
    const value = text(raw[key]).replace(/^(Processor|Graphics Card|Screen Size|Memory|Storage)\s{2,}/i, "");
    if (!value || value === p.title) continue;
    if (/^\d+G$/i.test(value) && key === "ram") {
      add("Memory", value.toUpperCase() + "B");
      continue;
    }
    const parts = value.split(/\s{2,}/);
    // Some imported fields contain multiple label/value pairs separated by double spaces.
    const pairs = parts.length % 2 === 1 && parts.slice(1).every((part, i) =>
      i % 2 || /^(?:Memory Slots|Storage Slot|Graphics Card TGP|Resolution|Panel|Colour gamut|Refresh Rate|Brightness)$/i.test(part));
    add(key[0].toUpperCase() + key.slice(1), pairs ? parts[0] : value);
    if (pairs) for (let i = 1; i < parts.length; i += 2) add(parts[i], parts[i + 1]);
  }
  for (const [label, value] of Object.entries(p.specs || {})) {
    if (raw.web?.specs?.[label] === value && text(value).length > 320) continue;
    add(label, value);
  }
  if (p.warranty > 0) add("Warranty", p.warranty + (p.warranty === 1 ? " year" : " years"));
  const order = priorities[p.type] || [];
  const sorted = order.map(label => fields.get(keyOf(label))).filter(Boolean);
  return [...sorted, ...Array.from(fields.values()).filter(entry => !sorted.includes(entry))];
}

function brief([label, value]) {
  const short = value.split(/\s+\(|;|\s{2,}|, /)[0].trim();
  if (!short || short.length > 58 || /^(yes|no)$/i.test(short)) return "";
  if (/^(cores|threads)$/i.test(label)) return short + " " + label.toLowerCase();
  return short;
}

// Sub-groups follow the grey separator rows in the stock sheet (cm.xlsx). Where a
// separator only splits brands (laptops, monitors, processors) the brand buttons cover it.
export const groups = {
  storage: [
    ["portable-hdd", "Portable hard drives", t => /hard (disk )?drive|hdd/.test(t) && /portable|usb/.test(t)],
    ["internal-hdd", "Internal hard drives", t => /hard (disk )?drive|hdd/.test(t)],
    ["portable-ssd", "Portable SSDs", t => /portable|external|essd/.test(t)],
    ["nvme-ssd", "NVMe SSDs", t => /nvme|m\.?2/.test(t)],
    ["sata-ssd", "SATA SSDs", t => /sata|2\.5/.test(t)]
  ],
  ram: [
    ["ddr4", "DDR4", t => /ddr4/.test(t)],
    ["ddr5", "DDR5", t => /ddr5/.test(t)]
  ]
};

export function groupOf(type, title) {
  const t = String(title).toLowerCase();
  return groups[type]?.find(([, , test]) => test(t))?.[0] || "";
}

export function prepare(p) {
  const type = p.type === "hdd" ? "storage" : p.type;
  const short = text(p.shortName);
  const title = short && !(short.length === 80 && p.title.startsWith(short)) ? short : p.title;
  const name = title.replace(/^(?:LAP|PC|VGA|MOTHERBOARD)\s+/i, "").replace(/\s+/g, " ");
  const brand = text(p.company?.name).replace(/^hp$/i, "HP");
  const part = text(p.partNumber);
  const fields = specifications({ ...p, type });
  const summary = [...new Set(fields.filter(([label]) => !/^(model|warranty)$/i.test(label))
    .map(brief).filter(Boolean))].slice(0, 4).join(" · ");
  const search = [name, brand, part, type, p.title, p.description, ...fields.flat()].join(" ").toLowerCase();
  const group = groupOf(type, p.title);
  return { ...p, type, name, brand, part, group, fields, summary, search };
}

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
  if (normalized && keyOf(product.part).includes(normalized)) return true;
  // Spacing differences such as "rtx 3060" / "rtx3060" or "hard disk" / "harddisk".
  if (normalized.length > 3 && (product.searchKey ||= keyOf(product.search)).includes(normalized)) return true;
  return query.toLowerCase().split(/\s+/).filter(Boolean).every(word => tokenMatches(product, word));
}
