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

// Visitor-facing product name: the stock-list name without brackets, trademark marks or category labels.
// Every spec in the name is kept. The stored title is never changed, and search still matches it.
export function displayName(title) {
  const raw = String(title || "");
  // Only the catalogue-style names ("Brand ®/Category/Model") use "/" as a separator; in others it is part of the specs (8G/512G).
  const structured = /[®™©]|Model No/i.test(raw);
  const parts = (structured ? raw.replace(/[®™©]/g, " ").split("/") : [raw.replace(/[™©]/g, "")])
    .map((part) => part.trim().replace(/^(?:LAP|PC|VGA|MOTHERBOARD)\s+/i, "")).filter(Boolean);
  const labels = /^(?:LED Monitors?|SSD Storage|HS-ESSD Storage|Processor)$/i;
  let model = "";
  const rest = [];
  for (const part of parts) {
    if (labels.test(part)) continue;
    if (/^Model No\.?\s+/i.test(part)) { model = part.replace(/^Model No\.?\s+/i, ""); continue; }
    rest.push(part);
  }
  // Monitors: brand, then model, then size and panel.
  const list = model && rest.length > 1 ? [rest[0], model, ...rest.slice(1)] : model ? [...rest, model] : rest;
  return list.join(" ").replace(/[()[\]]/g, " ").replace(/\*/g, "").replace(/\s+-\s+/g, " - ").replace(/\s+/g, " ").trim();
}

export function prepare(p) {
  const type = p.type === "hdd" ? "storage" : p.type;
  const name = displayName(p.title);
  const brand = text(p.company?.name).replace(/^hp$/i, "HP");
  const part = text(p.partNumber);
  const fields = specifications({ ...p, type });
  const summary = [...new Set(fields.filter(([label]) => !/^(model|warranty)$/i.test(label))
    .map(brief).filter(Boolean))].slice(0, 4).join(" · ");
  const search = [name, brand, part, type, p.title, p.description, ...fields.flat()].join(" ").toLowerCase();
  const group = groupOf(type, p.title);
  return { ...p, type, name, brand, part, group, fields, summary, search };
}

export { matches } from "./search.mjs";
