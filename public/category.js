import { groups, matches } from "./catalog/data.js";
import { arPath } from "./i18n.js";
import { action, brandLogo, breadcrumbs, empty, escape, icon, lists, partNumber, photo, productUrl } from "./catalog/ui.js";

const params = new URLSearchParams(location.search);
const get = key => (params.get(key) || "").trim();
const pageSize = 20;
const sortOptions = [["", "Sort by"], ["name", "Name A–Z"], ["reverse", "Name Z–A"], ["part", "Part number"], ["brand", "Brand"]];

function options(items, selected) {
  return items.map(([key, label]) => `<option value="${escape(key)}" ${key === selected ? "selected" : ""}>${escape(label)}</option>`).join("");
}

function filters(products, categories, type) {
  const brands = [...new Set(products.map(p => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const types = categories.filter(c => products.some(p => p.type === c.type));
  return `<form id="filters" action="/category.html" hidden>
    ${get("list") === "saved" ? '<input type="hidden" name="list" value="saved">' : ""}
    <input type="hidden" name="search" value="${escape(get("search"))}">
    <input type="hidden" name="sort" value="${escape(get("sort"))}">
    <input type="hidden" name="group" value="${escape(get("group"))}">
    <label>Category<select name="type"><option value="">All categories</option>${options(types.map(c => [c.type, c.label]), type)}</select></label>
    <label>Brand<select name="brand"><option value="">All brands</option>${options(brands.map(b => [b, b]), get("brand"))}</select></label>
    ${[["cpu", "Processor"], ["gpu", "Graphics"], ["ram", "Memory"], ["storage", "Storage"]].map(([key, label]) =>
      `<label>${label}<input type="search" name="${key}" value="${escape(get(key))}"></label>`).join("")}
    <button class="primary">Apply filters</button>
  </form>`;
}

// Clickable sub-group and brand buttons for one category.
function shelves(products, type) {
  const inType = type ? products.filter(p => p.type === type) : products;
  const button = (label, count, changes, active, content = escape(label)) => `<a class="shelf${active ? " active" : ""}" href="${urlWith(changes)}"
    ${active ? 'aria-current="true"' : ""} aria-label="${escape(label)} (${count})">${content}<span>${count}</span></a>`;
  const row = (label, items) => `<nav class="shelves" aria-label="${label}"><b>${label}</b>${items.join("")}</nav>`;
  const rows = [];
  if (type && groups[type]) {
    const present = groups[type].filter(([key]) => inType.some(p => p.group === key));
    rows.push(row("Type", [button("All", inType.length, { group: "" }, !get("group")),
      ...present.map(([key, label]) => button(label, inType.filter(p => p.group === key).length, { group: key }, get("group") === key))]));
  }
  const pool = inType.filter(p => !get("group") || p.group === get("group"));
  const count = name => pool.filter(p => p.brand === name).length;
  const brands = [...new Set(pool.map(p => p.brand).filter(Boolean))].sort((a, b) => count(b) - count(a) || a.localeCompare(b));
  if (brands.length > 1 || get("brand")) rows.push(row("Brand", [button("All", pool.length, { brand: "" }, !get("brand")),
    ...brands.map(b => button(b, pool.filter(p => p.brand === b).length, { brand: b }, get("brand") === b, brandLogo(b)))]));
  return rows.length ? `<div class="shelf-rows">${rows.join("")}</div>` : "";
}

export function productRow(p) {
  return `<tr>
    <td><a class="item" href="${productUrl(p)}"><span class="thumb">${photo(p)}</span>
      <span><strong>${escape(p.name)}</strong><small>${escape(window.getCatalogCategory(p.type).singular)}</small></span></a></td>
    <td><span class="mobile-label">Part number </span>${partNumber(p)}</td>
    <td class="summary">${escape(p.summary || (p.name !== p.title ? p.title : "—"))}</td>
    <td><div class="actions">${action(p, "compare")}${action(p, "saved")}</div></td>
  </tr>`;
}

export function productTable(products) {
  return `<table class="products"><thead><tr><th>Product</th><th>Part number</th><th>Key specifications</th>
    <th aria-label="Actions"></th></tr></thead><tbody>${products.map(productRow).join("")}</tbody></table>`;
}

function urlWith(changes) {
  const query = new URLSearchParams(params);
  query.delete("page");
  for (const [key, value] of Object.entries(changes)) {
    if (value) query.set(key, value);
    else query.delete(key);
  }
  return "/category.html?" + query;
}

function pagination(page, total) {
  const last = Math.ceil(total / pageSize);
  if (last <= 1) return "";
  return `<nav class="pages" aria-label="Pages">
    ${page > 1 ? `<a class="button" href="${urlWith({ page: page - 1 })}">Previous</a>` : ""}
    Page ${page} of ${last}
    ${page < last ? `<a class="button" href="${urlWith({ page: page + 1 })}">Next ${icon("arrow")}</a>` : ""}
  </nav>`;
}

const fieldNames = { cpu: "Processor", gpu: "Graphics", ram: "Memory", storage: "Storage" };
function specMatch(product, key) {
  const field = product.fields.find(([name]) => name.toLowerCase() === fieldNames[key].toLowerCase());
  const value = field?.[1] || product[key] || product.search;
  return String(value).toLowerCase().replace(/\s/g, "").includes(get(key).toLowerCase().replace(/\s/g, ""));
}

export function renderCatalog(root, products, categories, home) {
  const saved = get("list") === "saved";
  const type = get("type") === "hdd" ? "storage" : get("type");
  const category = categories.find(c => c.type === type);
  const sort = get("sort");
  const query = get("search");
  const heading = saved ? "Saved products" : query ? "Search results" : (type === "cpu" && get("brand") ? get("brand") + " Processors" : category?.label) || get("brand") || "All products";
  const fields = Object.keys(fieldNames).filter(key => get(key));
  const groupList = groups[type] || [];
  const group = groupList.find(([key]) => key === get("group"));
  const filtered = products.filter(p => (!saved || lists.saved.includes(p.id)) && (!type || p.type === type) &&
    (!group || p.group === group[0]) &&
    (!get("brand") || p.brand === get("brand")) && matches(p, query) && fields.every(key => specMatch(p, key)));
  const byName = (a, b) => a.name.localeCompare(b.name, "en", { numeric: true });
  if (sort === "name") filtered.sort(byName);
  else if (sort === "reverse") filtered.sort((a, b) => byName(b, a));
  else if (sort === "brand") filtered.sort((a, b) => a.brand.localeCompare(b.brand) || byName(a, b));
  else if (sort === "part") filtered.sort((a, b) => Number(!a.part) - Number(!b.part) || a.part.localeCompare(b.part));
  else {
    const order = categories.map(c => c.type);
    const rank = p => groupList.findIndex(([key]) => key === p.group);
    filtered.sort((a, b) => rank(a) - rank(b) || Number(!a.part) - Number(!b.part) || order.indexOf(a.type) - order.indexOf(b.type));
  }
  const page = Math.max(1, Math.min(parseInt(get("page"), 10) || 1, Math.ceil(filtered.length / pageSize)));
  const slice = filtered.slice((page - 1) * pageSize, page * pageSize);
  const chips = [["search", query], ["type", category?.label], ["group", group?.[1]], ["brand", get("brand")],
    ...fields.map(key => [key, fieldNames[key] + " " + get(key)])].filter(([, value]) => value);
  const h = home ? "h2" : "h1";
  if (!home) document.title = heading + " | Compu Magic";
  root.innerHTML = `
    ${home ? "" : breadcrumbs(heading)}
    <div class="heading products-heading">
      <div class="title"><${h}>${escape(heading)}</${h}><span class="count">(${filtered.length} product${filtered.length === 1 ? "" : "s"})</span></div>
      <div class="controls">
        <button class="button" id="filter-toggle" aria-expanded="false" aria-controls="filters">${icon("filter")} Filters</button>
        <label class="sort"><select aria-label="Sort by">${options(sortOptions, sort)}</select>${icon("down")}</label>
      </div>
    </div>
    ${chips.length ? `<div class="chips">${chips.map(([key, label]) => `<a href="${urlWith({ [key]: "" })}"
      aria-label="Remove ${escape(label)}">${escape(label)}${icon("close")}</a>`).join("")}</div>` : ""}
    ${!saved && !query ? shelves(products, category ? type : "") : ""}
    ${filters(products, categories, type)}
    ${slice.length ? productTable(slice) + pagination(page, filtered.length) :
      saved && !lists.saved.length ? empty("No saved products yet", "Use the bookmark on a product to save it on this device.") :
      empty("No products found", "Try a different model or part number, or remove a filter.")}`;
  const panel = root.querySelector("#filters");
  const toggle = root.querySelector("#filter-toggle");
  toggle.onclick = () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
  };
  panel.onformdata = event => {
    for (const [key, value] of [...event.formData]) if (!value.trim()) event.formData.delete(key);
  };
  root.querySelector(".sort select").onchange = event => location.assign(arPath(urlWith({ sort: event.target.value })));
}

export function renderComparison(root, products) {
  document.title = "Compare products | Compu Magic";
  const items = lists.compare.map(id => products.find(p => p.id === id)).filter(Boolean);
  const specs = new Map();
  for (const p of items) for (const [name, value] of p.fields) {
    const key = name.toLowerCase();
    if (!specs.has(key)) specs.set(key, { name, values: new Map() });
    specs.get(key).values.set(p.id, value);
  }
  root.innerHTML = `${breadcrumbs("Compare products")}
    <div class="heading"><h1>Compare products</h1>${items.length ? `<button class="button" onclick="window.print()">${icon("print")} Print</button>` : ""}</div>
    ${!items.length ? empty("No products selected", "Select the compare icon on up to four products to review them side by side.") :
      `<div class="comparison" tabindex="0"><table><thead><tr><th><a href="/category.html">Browse catalog</a></th>
        ${items.map(p => `<th><a href="${productUrl(p)}"><div class="thumb">${photo(p)}</div>${escape(p.name)}</a>
        <button class="remove" data-toggle="compare" data-id="${escape(p.id)}">Remove</button></th>`).join("")}</tr></thead>
        <tbody><tr><th>Part number</th>${items.map(p => `<td>${partNumber(p)}</td>`).join("")}</tr>
        ${Array.from(specs.values(), ({ name, values }) => `<tr><th>${escape(name)}</th>${items.map(p =>
          `<td>${escape(values.get(p.id) || "—")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`}`;
}
