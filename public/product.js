import { action, brandLogo, breadcrumbs, empty, escape, icon, identifierLabel, partNumber, photo } from "./catalog/ui.js";
import { productTable } from "./category.js";

export function renderProduct(root, products, id) {
  const p = products.find(item => item.id === id);
  if (!p) {
    root.innerHTML = empty("Product not found", "This product may have moved or is no longer listed.");
    return;
  }
  if (!location.pathname.startsWith("/p/")) document.title = p.name + " | Compu Magic";
  const category = window.getCatalogCategory(p.type);
  const related = products.filter(item => item.type === p.type && item.id !== p.id).slice(0, 3);
  const description = p.description?.trim();
  // Identifiers the shop keeps for each item sit with the part number, not deep in the specs table.
  const headerLabels = { "Dell part number (DP/N)": "Part number", "Model number": "Model number" };
  const stockName = p.fields.find(([key]) => key === "Stock list name");
  const headerFields = Object.keys(headerLabels).map(key => p.fields.find(([label]) => label === key)).filter(Boolean);
  const specFields = p.fields.filter(([key]) => !(key in headerLabels) && key !== "Stock list name");
  root.innerHTML = `
    ${breadcrumbs(p.name, category)}
    <article class="detail">
      <div class="gallery">
        <div class="preview" role="img" aria-label="${escape(p.name)}">${photo(p, 0, false)}</div>
        ${p.images?.length > 1 ? `<div class="thumbnails">${p.images.map((_, i) =>
          `<button aria-label="View image ${i + 1}" aria-pressed="${!i}">${photo(p, i)}</button>`).join("")}</div>` : ""}
      </div>
      <div class="info">
        <a class="brand-link" href="/category.html?brand=${encodeURIComponent(p.brand)}">${brandLogo(p.brand)}</a>
        <h1>${escape(p.name)}</h1>
        <div class="identifier">${identifierLabel(p)} &nbsp;${partNumber(p)}</div>
        ${headerFields.map(([key, value]) => `<div class="identifier">${escape(headerLabels[key])} &nbsp;<span class="part">${escape(value)}</span></div>`).join("")}
        <p>${escape(p.summary || (p.name === p.title ? "" : p.title))}</p>
        <div class="controls">${action(p, "saved", true)}${action(p, "compare", true)}
          <button class="button" id="print" aria-label="Print specifications" title="Print specifications">${icon("print")}</button>
        </div>
      </div>
    </article>
    <section class="specs"><h2>Technical specifications</h2>
      <dl>${[["Category", category.label], ["Manufacturer", p.brand], ...(stockName ? [stockName] : []), ...specFields].filter(([, value]) => value)
        .map(([key, value]) => `<div><dt>${escape(key)}</dt><dd>${escape(value)}</dd></div>`).join("")}</dl>
      ${p.name !== p.title || (description && description !== p.title) ? `<details>
        <summary>Full product description ${icon("down")}</summary>
        ${p.name !== p.title ? `<p>${escape(p.title)}</p>` : ""}
        ${description && description !== p.title ? `<p>${escape(description)}</p>` : ""}</details>` : ""}
    </section>
    ${related.length ? `<section class="related"><h2>Similar products</h2>${productTable(related)}</section>` : ""}`;
  root.querySelector("#print").onclick = () => window.print();
  const buttons = root.querySelectorAll(".thumbnails button");
  buttons.forEach((button, i) => {
    button.onclick = () => {
      root.querySelector(".preview").innerHTML = photo(p, i, false);
      buttons.forEach(b => b.setAttribute("aria-pressed", String(b === button)));
    };
    button.onkeydown = event => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      const next = buttons[i + (event.key === "ArrowLeft" ? -1 : 1)];
      if (next) {
        next.focus();
        next.click();
      }
    };
  });
}
