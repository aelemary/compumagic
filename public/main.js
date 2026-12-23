import { prepare } from "./catalog/data.js";
import { action, brandLogo, categoryUrl, escape, icon, lists, notify, readList } from "./catalog/ui.js";
import { renderCatalog, renderComparison } from "./category.js";
import { renderProduct } from "./product.js";
import { updateSeo } from "./seo.js";

const page = document.body.dataset.page;
const params = new URLSearchParams(location.search);
const results = document.querySelector("#results");
const view = params.get("list");
const brand = '<a class="brand" href="/" aria-label="Compu Magic home"><img class="logo-img" src="/catalog/logo-dark.png" width="185" height="54" alt="Compu Magic"></a>';
const order = ["laptop", "desktop", "monitor", "storage", "ram", "gpu", "cpu", "motherboard", "power", "other", "printer"];
const categories = order.map(type => window.getCatalogCategory(type));
let products = [];

function shell() {
  document.querySelector("header").innerHTML = `
    <div class="wrap bar">
      ${brand}
      <nav class="menus" aria-label="Browse">
        <details><summary>Catalog ${icon("down")}</summary><div class="menu" id="catalog-menu"></div></details>
        <details><summary>Brands ${icon("down")}</summary><div class="menu" id="brands-menu">Loading brands…</div></details>
      </nav>
      <div id="search" class="header-search"></div>
      <nav class="cat-pills" id="cat-pills" aria-label="Categories" hidden></nav>
      <nav class="collections" aria-label="Product lists">
        <a href="/category.html?list=compare">${icon("compare")}<span>Compare</span><b id="compare-count"></b></a>
        <a href="/category.html?list=saved">${icon("saved")}<span>Saved</span><b id="saved-count"></b></a>
      </nav>
    </div>`;
  document.querySelector("#search").innerHTML = `
    <form action="/category.html" role="search">
      ${icon("search")}
      <input aria-label="Search by product, brand, or part number" type="search" name="search"
        placeholder="Search by product, brand, or part number" value="${escape(params.get("search") || "")}">
      <button class="primary">Search</button>
    </form>`;
  const input = document.querySelector("#search input");
  const narrow = matchMedia("(max-width: 560px)");
  const setHint = () => {
    input.placeholder = narrow.matches ? "Product, brand or part no." : input.getAttribute("aria-label");
  };
  narrow.addEventListener("change", setHint);
  setHint();
  document.querySelector("footer").innerHTML = `<div class="wrap">${brand}
    <a href="/contact.html">Contact</a><a href="/admin.html" data-requires-role="admin" style="display:none">Admin</a>
    <a href="/login.html?next=/admin.html" id="nav-auth">Team login</a></div>`;
  document.body.insertAdjacentHTML("beforeend", '<div role="status" id="notice"></div>');
  const menus = document.querySelectorAll(".menus details");
  document.addEventListener("click", event => {
    for (const menu of menus) if (!menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") for (const menu of menus) if (menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
  document.addEventListener("error", event => {
    if (event.target.matches?.('#results img')) event.target.outerHTML = icon("image");
  }, true);
  updateCounts();
  renderCategories(categories);
}

function updateCounts() {
  document.querySelector("#saved-count").textContent = lists.saved.length;
  document.querySelector("#compare-count").textContent = lists.compare.length || "";
}

// One entry per tile and menu link. Processors are split by maker so Intel and AMD each get their own.
const processors = [["Intel", "Intel Processors", "cpu-intel"], ["AMD", "AMD Processors", "cpu-amd"]];

function destinations(active) {
  return active.flatMap(c => {
    if (c.type !== "cpu") return [{ href: categoryUrl(c.type), image: c.type === "storage" ? "storage-hdd" : c.type, label: c.label }];
    const cpus = products.filter(p => p.type === "cpu");
    const split = processors.filter(([maker]) => !cpus.length || cpus.some(p => p.brand === maker))
      .map(([maker, label, image]) => ({ href: categoryUrl("cpu") + "&brand=" + maker, image, label }));
    const others = cpus.filter(p => !processors.some(([maker]) => maker === p.brand));
    return others.length ? [...split, { href: categoryUrl("cpu"), image: "cpu", label: split.length ? "Other Processors" : c.label }] : split;
  });
}

function renderCategories(active) {
  const items = destinations(active);
  document.querySelector("#catalog-menu").innerHTML = '<a href="/category.html">All products</a><a href="/sheet.html">Spreadsheet view</a>' +
    items.map(c => `<a href="${c.href}">${c.label}</a>`).join("");
  const pills = document.querySelector("#cat-pills");
  if (page !== "home") {
    const type = params.get("type") === "hdd" ? "storage" : params.get("type");
    const current = href => {
      const u = new URL(href, location.origin);
      return !params.get("list") && !params.get("search") && u.searchParams.get("type") === type &&
        (u.searchParams.get("brand") || "") === (type === "cpu" ? params.get("brand") || "" : "");
    };
    pills.innerHTML = items.map(c => `<a class="pill${current(c.href) ? " active" : ""}" href="${c.href}"${current(c.href) ? ' aria-current="page"' : ""}>${c.label}</a>`).join("");
    pills.hidden = false;
    pills.querySelector(".active")?.scrollIntoView({ block: "nearest", inline: "center" });
    return;
  }
  document.querySelector("#tiles").innerHTML = items.map(c =>
    `<a class="tile ${c.image}" href="${c.href}">
      <img src="/catalog/${c.image}.webp" alt="" width="180" height="180">${c.label}</a>`).join("");
}

function display() {
  if (page === "product") renderProduct(results, products, params.get("id") || (location.pathname.match(/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i) || [])[1]);
  else if (view === "compare") renderComparison(results, products);
  else if (results) renderCatalog(results, products, categories, page === "home");
}

async function load() {
  try {
    const response = await fetch("/api/products");
    if (!response.ok) throw new Error("Catalog unavailable");
    products = (await response.json()).map(prepare);
  } catch {
    document.querySelector("#brands-menu").innerHTML = '<a href="/category.html">Browse catalog</a>';
    if (results) {
      results.removeAttribute("aria-busy");
      results.innerHTML = '<div class="message"><h2>Couldn’t load the catalog</h2><p>Check your connection and try again.</p><button class="primary">Retry</button></div>';
      results.querySelector("button").onclick = () => location.reload();
    }
    return;
  }
  const total = name => products.filter(p => p.brand === name).length;
  const brands = [...new Set(products.map(p => p.brand).filter(Boolean))].sort((a, b) => total(b) - total(a) || a.localeCompare(b));
  document.querySelector("#brands-menu").innerHTML = brands.map(name =>
    `<a href="/category.html?brand=${encodeURIComponent(name)}" aria-label="${escape(name)}">${brandLogo(name)}</a>`).join("") || "No brands listed";
  const active = categories.filter(c => products.some(p => p.type === c.type));
  renderCategories(active);
  if (page === "home" && !active.length) document.querySelector("#categories").hidden = true;
  for (const key of Object.keys(lists)) lists[key] = lists[key].filter(id => products.some(p => p.id === id));
  updateCounts();
  results?.removeAttribute("aria-busy");
  display();
  updateSeo(page, products, params, categories);
}

document.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;
  const { copy, toggle, id } = button.dataset;
  if (copy) {
    try {
      await navigator.clipboard.writeText(copy);
      notify("Part number copied");
    } catch {
      window.prompt("Copy the part number", copy);
    }
  }
  if (!toggle) return;
  const selected = lists[toggle].includes(id);
  if (!selected && toggle === "compare" && lists.compare.length >= 4) {
    notify("Compare up to four products. Remove one to add another.");
    return;
  }
  lists[toggle] = selected ? lists[toggle].filter(item => item !== id) : [...lists[toggle], id];
  try {
    localStorage.setItem("cm-" + toggle, JSON.stringify(lists[toggle]));
  } catch {
    notify("Browser storage is unavailable. This selection will only last on this page.");
  }
  updateCounts();
  if (toggle === view) return display();
  const product = products.find(p => p.id === id);
  const replacement = document.createElement("template");
  replacement.innerHTML = action(product, toggle, !button.classList.contains("tool"));
  const next = replacement.content.firstElementChild;
  button.replaceWith(next);
  next.focus({ preventScroll: true });
});

window.addEventListener("pageshow", event => {
  if (event.persisted) {
    for (const key of Object.keys(lists)) lists[key] = readList(key);
    updateCounts();
    display();
  }
});
shell();
load();
