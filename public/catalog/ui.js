export const escape = (value = "") => String(value).replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const paths = {
  search: '<circle cx="10.5" cy="10.5" r="8"/><path d="m17 17 5 5"/>',
  compare: '<path d="M2 10h4v11H2zM10 3h4v18h-4zM18 8h4v13h-4z"/>',
  saved: '<path d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18l-7-5-7 5Z"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  arrow: '<path d="M3 12h18m-7-7 7 7-7 7"/>',
  filter: '<path d="M2 7h11m5 0h4M2 17h4m5 0h11"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>',
  copy: '<rect x="3" y="6" width="14" height="16" rx="2"/><path d="M7 6V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-2"/>',
  print: '<path d="M6 8V2h12v6M6 18H2V8h20v10h-4M6 14h12v8H6zM17 11h1"/>',
  image: '<rect x="2" y="3" width="20" height="18" rx="3"/><circle cx="8" cy="9" r="2"/><path d="m3 19 6-5 3 2 5-5 5 5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>'
};

export function icon(name) {
  return `<svg class="icon ${name}" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

// Brands with a logo file in /brands. Anything else falls back to the plain name.
const logos = { twinmos: "webp", hiksemi: "png" };
// Brands where only a square icon is available: the icon is shown beside the name.
const icons = new Set(["addlink", "crucial"]);
for (const slug of ["acer", "adata", "alienware", "amd", "apacer", "asus", "dell", "hp", "intel", "kingston", "lenovo", "lexar",
  "msi", "samsung", "sandisk", "transcend", "westerndigital"]) logos[slug] = "svg";

export function brandLogo(name) {
  const slug = String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (icons.has(slug)) return `<span class="brand-iconname"><img src="/brands/${slug}.png" alt="">${escape(name)}</span>`;
  return logos[slug] ? `<img class="brand-logo" src="/brands/${slug}.${logos[slug]}" alt="${escape(name)}">` : escape(name);
}

export function categoryUrl(type) {
  return "/category.html?type=" + encodeURIComponent(type);
}

export function productUrl(p) {
  const slug = [p.partNumber, p.shortName || p.title]
    .filter(Boolean).join(" ").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
  return "/p/" + (slug ? slug + "-" : "") + encodeURIComponent(p.id);
}

export function photo(p, index = 0, lazy = true) {
  const src = p.images?.[index];
  if (!src || /placehold\.co/i.test(src)) return icon("image");
  const url = window.catalogImageUrl(src);
  const thumb = lazy ? thumbnailUrl(url) : url;
  // If the resized rendition fails to load, fall back to the original image.
  const fallback = thumb !== url ? ` onerror="this.onerror=null;this.src='${escape(url.replace(/['"\\<>&]/g, encodeURIComponent))}'"` : "";
  return `<img src="${escape(thumb)}" alt="" ${lazy ? 'loading="lazy" decoding="async"' : ""} referrerpolicy="no-referrer"${fallback}>`;
}

// Hosts the server-side /api/img resizer accepts (keep in sync with IMAGE_PROXY_HOSTS in server.js).
const PROXY_HOSTS = ["asus.com", "static.pub", "msi.com", "lexar.com", "adorama.com", "wixstatic.com", "kingston.com",
  "sandisk.com", "westerndigital.com", "micron.com", "widen.net", "supabase.co", "crucial.com", "samsung.com",
  "lenovo.com", "acer.com", "hiksemi.com", "transcend-info.com"];

// Thumbnails are shown at ~100px; some vendor CDNs serve 1.2MB originals by default, so ask for a smaller rendition.
function thumbnailUrl(url) {
  try {
    const u = new URL(url);
    if (u.hostname === "i.dell.com" && u.searchParams.has("wid")) {
      u.searchParams.set("wid", "320");
      u.searchParams.set("hei", "240");
    } else if (u.hostname === "hp.widen.net" && u.searchParams.has("w")) {
      u.searchParams.set("w", "320");
      u.searchParams.set("h", "320");
    } else if (u.hostname === "f.nooncdn.com" && u.searchParams.has("width")) {
      u.searchParams.set("width", "320");
    } else if (PROXY_HOSTS.some(h => u.hostname === h || u.hostname.endsWith("." + h))) {
      return `/api/img?w=320&u=${encodeURIComponent(url)}`;
    } else return url;
    return u.toString();
  } catch { return url; }
}

export function identifierLabel(p) {
  return /\b(?:dell|alienware)\b/i.test(`${p?.brand || ""} ${p?.name || ""} ${p?.title || ""}`)
    ? "Service tag"
    : "Part number";
}

export function partNumber(p) {
  const label = identifierLabel(p).toLowerCase();
  return p.part ? `<span class="part">${escape(p.part)}<button class="tool" data-copy="${escape(p.part)}"
    title="Copy ${label}" aria-label="Copy ${label} ${escape(p.part)}">${icon("copy")}</button></span>`
    : '<span class="muted">Not listed</span>';
}

export function readList(key) {
  try {
    const ids = JSON.parse(localStorage.getItem("cm-" + key));
    if (Array.isArray(ids)) return ids.filter(id => typeof id === "string");
  } catch { /* The page can still be used with storage disabled. */ }
  return [];
}

export const lists = { saved: readList("saved"), compare: readList("compare") };

export function action(p, key, full = false) {
  const selected = lists[key].includes(p.id);
  const label = key === "saved" ? (selected ? "Saved" : "Save product") : (selected ? "Comparing" : "Compare");
  return `<button class="${full ? (key === "saved" ? "primary" : "button") : "tool"}" data-toggle="${key}"
    data-id="${escape(p.id)}" aria-pressed="${selected}" title="${label}" aria-label="${label} ${escape(p.name)}">
    ${icon(key)}${full ? label : ""}</button>`;
}

let timer;
export function notify(message) {
  const box = document.querySelector("#notice");
  box.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => box.textContent = "", 3000);
}

export function breadcrumbs(label, category) {
  return `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Catalog</a>${icon("next")}
    ${category ? `<a href="${categoryUrl(category.type)}">${escape(category.label)}</a>${icon("next")}` : ""}
    <span>${escape(label)}</span></nav>`;
}

export function empty(title, message) {
  return `<div class="message"><h2>${escape(title)}</h2><p>${escape(message)}</p>
    <a class="primary" href="/">Browse catalog</a></div>`;
}
