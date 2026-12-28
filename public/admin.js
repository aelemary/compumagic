const API_BASE = "/api";

const state = {
  companies: [],
  products: [],
  users: [],
  userSearch: "",
};
let bootstrapped = false;
let editingProductId = null;
let originalListing = "";

function listingWithoutPartNumber(form) {
  const values = new FormData(form);
  values.delete("partNumber");
  return JSON.stringify([...values]);
}
const statusTimers = new Map();
const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;
const CATEGORY_LABELS = {
  laptop: "Laptop",
  gpu: "Graphics",
  cpu: "Processor",
  hdd: "Storage",
  storage: "Storage",
  motherboard: "Motherboard",
  ram: "Memory",
  monitor: "Monitor",
  printer: "Printer",
  desktop: "Desktop",
  power: "Power",
  accessory: "Accessory",
  other: "Other",
};

function redirectToLogin() {
  const target = `/login.html?next=${encodeURIComponent("/admin.html")}`;
  window.location.replace(target);
}

function handleAuthChange(user) {
  if (!user) {
    showStatus("company-status", "Please sign in as an admin to access the console.", "error");
    showStatus("users-status", "Authentication required.", "error");
    redirectToLogin();
    return;
  }
  if (user.role !== "admin") {
    showStatus("company-status", "Admin access only.", "error");
    showStatus("users-status", "Admin access only.", "error");
    window.setTimeout(() => {
      window.location.replace("/");
    }, 1200);
    return;
  }
  if (!bootstrapped) {
    bootstrapped = true;
    bootstrap();
  } else {
    refreshUsers({ quiet: true });
  }
}

async function fetchJSON(url, options = {}) {
  const response = await fetch(url, { credentials: "include", ...options });
  if (!response.ok) {
    const text = await response.text();
    let message = text;
    try {
      const data = JSON.parse(text);
      if (data && data.error) message = data.error;
    } catch (error) {
      // ignore parse errors
    }
    const err = new Error(message || `Request failed with status ${response.status}`);
    err.status = response.status;
    throw err;
  }
  return response.json();
}

function setYear() {
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }
}

function showStatus(containerId, message, type = "success") {
  const container = document.getElementById(containerId);
  if (!container) return;
  if (statusTimers.has(containerId)) {
    clearTimeout(statusTimers.get(containerId));
  }
  container.innerHTML = `<div class="toast ${type === "error" ? "error" : ""}">${message}</div>`;
  const timer = setTimeout(() => {
    container.innerHTML = "";
    statusTimers.delete(containerId);
  }, 4000);
  statusTimers.set(containerId, timer);
}

function parseImageList(value) {
  if (!value) return [];
  return value
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseManualSpecs(value = "") {
  const specs = {};
  String(value || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .forEach((line) => {
      const separatorIndex = line.search(/[:=]/);
      if (separatorIndex <= 0) return;
      const key = line.slice(0, separatorIndex).trim();
      const specValue = line.slice(separatorIndex + 1).trim();
      if (key && specValue) specs[key] = specValue;
    });
  return specs;
}

function formatManualSpecs(specs = {}) {
  if (!specs || typeof specs !== "object") return "";
  return Object.entries(specs)
    .filter(([key]) => key !== "sourceTitle")
    .filter(([, value]) => String(value || "").trim())
    .map(([key, value]) => `${key}: ${String(value).trim()}`)
    .join("\n");
}

function productManualSpecs(product = {}) {
  const raw = product.specsRaw && typeof product.specsRaw === "object" ? product.specsRaw : {};
  return raw.manual && typeof raw.manual === "object" ? raw.manual : {};
}

function productIcecatId(product = {}) {
  return product.icecatId || product.specsRaw?.icecat?.id || "";
}

function renderImagePreview(urls) {
  const preview = document.getElementById("image-preview");
  if (!preview) return;
  preview.innerHTML = "";
  if (!urls.length) {
    const hint = document.createElement("span");
    hint.className = "field-hint";
    hint.textContent = "No images attached yet.";
    preview.appendChild(hint);
    return;
  }
  const fragment = document.createDocumentFragment();
  urls.forEach((url) => {
    const wrapper = document.createElement("div");
    wrapper.className = "image-chip";
    const img = document.createElement("img");
    img.src = url;
    img.alt = "Product image";
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.removeImage = url;
    button.setAttribute("aria-label", "Remove image");
    button.textContent = "✕";
    wrapper.appendChild(img);
    wrapper.appendChild(button);
    fragment.appendChild(wrapper);
  });
  preview.appendChild(fragment);
}

function appendImageUrl(url) {
  const textarea = document.querySelector('#product-form textarea[name="images"]');
  if (!textarea) return;
  const existing = parseImageList(textarea.value);
  if (!existing.includes(url)) {
    existing.push(url);
    textarea.value = existing.join("\n");
  }
  renderImagePreview(existing);
}

function syncImagePreview() {
  const textarea = document.querySelector('#product-form textarea[name="images"]');
  if (!textarea) return;
  renderImagePreview(parseImageList(textarea.value));
}

function toggleCategoryFields(categoryValue) {
  const category = String(categoryValue || "").toLowerCase();
  document.querySelectorAll(".laptop-only").forEach((field) => {
    field.hidden = category !== "laptop";
  });
}

function resetProductForm() {
  const form = document.getElementById("product-form");
  if (!form) return;
  form.reset();
  const idInput = form.querySelector('input[name="id"]');
  if (idInput) {
    idInput.value = "";
  }
  editingProductId = null;
  originalListing = "";
  const submitButton = form.querySelector("button[type='submit']");
  if (submitButton) {
    submitButton.textContent = "Publish Listing";
  }
  const cancelButton = document.getElementById("product-cancel");
  if (cancelButton) {
    cancelButton.hidden = true;
  }
  renderImagePreview([]);
  const categorySelect = form.querySelector('select[name="category"]');
  if (categorySelect) {
    categorySelect.disabled = false;
    toggleCategoryFields(categorySelect.value);
  } else {
    toggleCategoryFields("");
  }
}

function startEditingProduct(productId) {
  const product = state.products.find((item) => item.id === productId);
  if (!product) return;
  const form = document.getElementById("product-form");
  if (!form) return;
  editingProductId = productId;
  const idInput = form.querySelector('input[name="id"]');
  if (idInput) idInput.value = product.id;
  const categorySelect = form.querySelector('select[name="category"]');
  if (categorySelect) {
    categorySelect.value = product.type || "";
    categorySelect.disabled = true;
  }
  const companySelect = form.querySelector('select[name="companyId"]');
  if (companySelect) companySelect.value = product.companyId || "";
  form.querySelector('input[name="title"]').value = product.title || "";
  const shortNameInput = form.querySelector('input[name="shortName"]');
  if (shortNameInput) shortNameInput.value = product.shortName || "";
  form.elements.partNumber.value = product.partNumber || "";
  form.querySelector('input[name="gpu"]').value = product.gpu || "";
  form.querySelector('input[name="cpu"]').value = product.cpu || "";
  form.querySelector('input[name="ram"]').value = product.ram || "";
  form.querySelector('input[name="storage"]').value = product.storage || "";
  form.querySelector('input[name="display"]').value = product.display || "";
  const warrantyInput = form.querySelector('input[name="warranty"]');
  if (warrantyInput) warrantyInput.value = product.warranty ?? "";
  const priceInput = form.querySelector('input[name="price"]');
  if (priceInput) priceInput.value = product.price || "";
  const manualSpecsInput = form.querySelector('textarea[name="manualSpecs"]');
  if (manualSpecsInput) manualSpecsInput.value = formatManualSpecs(productManualSpecs(product));
  const icecatInput = form.querySelector('input[name="icecatId"]');
  if (icecatInput) icecatInput.value = productIcecatId(product);
  form.querySelector('textarea[name="description"]').value = product.description || "";
  const imagesTextarea = form.querySelector('textarea[name="images"]');
  imagesTextarea.value = (product.images || []).join("\n");
  renderImagePreview(product.images || []);
  const submitButton = form.querySelector("button[type='submit']");
  if (submitButton) submitButton.textContent = "Update Listing";
  const cancelButton = document.getElementById("product-cancel");
  if (cancelButton) cancelButton.hidden = false;
  showStatus("product-status", `Editing ${product.title}`);
  toggleCategoryFields(product.type || "");
  originalListing = listingWithoutPartNumber(form);
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function populateCompanySelect(elementId) {
  const select = document.getElementById(elementId);
  if (!select) return;
  const current = select.value;
  select.innerHTML = '<option value="">Select Brand</option>';
  state.companies
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((company) => {
      const option = document.createElement("option");
      option.value = company.id;
      option.textContent = company.name;
      select.appendChild(option);
    });
  if (current && state.companies.find((company) => company.id === current)) {
    select.value = current;
  }
}

function updateStats() {
  const categories = new Set(state.products.map((item) => item.type).filter(Boolean));
  document.getElementById("stat-admin-brands").textContent = state.companies.length;
  document.getElementById("stat-admin-products").textContent = state.products.length;
  document.getElementById("stat-admin-categories").textContent = categories.size;
  document.getElementById("stat-admin-users").textContent = state.users.length;
}

function renderCompanyList() {
  const list = document.getElementById("company-list");
  if (!list) return;
  list.innerHTML = "";
  if (!state.companies.length) {
    const empty = document.createElement("li");
    empty.textContent = "No brands yet.";
    empty.style.opacity = "0.7";
    list.appendChild(empty);
    return;
  }
  state.companies
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((company) => {
      const item = document.createElement("li");
      item.innerHTML = `<span>${company.name}</span>`;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.deleteCompany = company.id;
      button.textContent = "Remove";
      item.appendChild(button);
      list.appendChild(item);
    });
}

function renderCatalog() {
  const tbody = document.getElementById("catalog-body");
  if (!tbody) return;
  const search = document.getElementById("catalog-search").value.trim().toLowerCase();
  const missing = document.getElementById("missing-part").checked;
  const matches = state.products.filter(product =>
    (!missing || !product.partNumber) &&
    [product.title, product.shortName, product.partNumber].some(value => (value || "").toLowerCase().includes(search))
  );
  tbody.innerHTML = "";
  if (!matches.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 3;
    cell.style.textAlign = "center";
    cell.style.color = "var(--muted)";
    cell.textContent = state.products.length ? "No matching listings." : "No listings published yet.";
    row.appendChild(cell);
    tbody.appendChild(row);
    return;
  }
  const fragment = document.createDocumentFragment();
  matches
    .sort((a, b) => a.title.localeCompare(b.title))
    .forEach((product) => {
      const company = state.companies.find((item) => item.id === product.companyId);
      const warrantyLabel = product.warranty
        ? `${product.warranty} yr${product.warranty > 1 ? "s" : ""} warranty`
        : "";
      const priceLabel = product.price ? `Price: ${Number(product.price).toLocaleString()}` : "";
      const typeLabel = CATEGORY_LABELS[product.type] || "Product";
      const row = document.createElement("tr");
      row.innerHTML = `
      <td>
        <strong>${product.title}</strong>
        <div class="field-hint">${company ? company.name : "—"}</div>
        ${warrantyLabel ? `<div class="field-hint">${warrantyLabel}</div>` : ""}
        ${priceLabel ? `<div class="field-hint">${priceLabel}</div>` : ""}
      </td>
      <td>${typeLabel}</td>
      <td>
        <button class="link-button" data-edit-product="${product.id}">Edit</button>
        <button class="link-button" data-toggle-stock="${product.id}" data-in-stock="${product.inStock === false ? "0" : "1"}">${product.inStock === false ? "Back in stock" : "Mark out of stock"}</button>
        <button class="link-button" data-delete-product="${product.id}">Remove</button>
      </td>
    `;
      if (product.partNumber) {
        const part = document.createElement("div");
        part.className = "field-hint";
        part.textContent = "Part number: " + product.partNumber;
        row.cells[0].append(part);
      }
      if (product.inStock === false) {
        const flag = document.createElement("div");
        flag.className = "field-hint";
        flag.textContent = "Out of stock (hidden from the site)";
        row.cells[0].append(flag);
      }
      fragment.appendChild(row);
    });
  tbody.appendChild(fragment);
}

function renderUsersList(search = state.userSearch || "") {
  const tbody = document.getElementById("users-body");
  if (!tbody) return;
  const normalized = search.trim().toLowerCase();
  state.userSearch = search;
  const filtered = state.users.filter((user) => {
    if (!normalized) return true;
    const haystack = `${user.username} ${user.fullName || ""}`.toLowerCase();
    return haystack.includes(normalized);
  });
  tbody.innerHTML = "";
  if (!filtered.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.style.textAlign = "center";
    cell.style.color = "var(--muted)";
    cell.textContent = search ? "No users match your search." : "No users found.";
    row.appendChild(cell);
    tbody.appendChild(row);
    return;
  }
  const fragment = document.createDocumentFragment();
  filtered
    .slice()
    .sort((a, b) => a.username.localeCompare(b.username))
    .forEach((user) => {
      const currentUsername = window.appUser ? window.appUser.username : "";
      const isCurrent = window.appUser && user.username === currentUsername;
      const isAdmin = user.role === "admin";
      const row = document.createElement("tr");
      row.innerHTML = `
        <td><strong>${user.username}</strong></td>
        <td>${user.fullName || "—"}</td>
        <td>${user.role}</td>
        <td></td>
      `;
      const actionsCell = row.lastElementChild;
      if (actionsCell) {
        if (isAdmin) {
          actionsCell.innerHTML = '<span class="field-hint">Admin accounts are protected</span>';
        } else {
          const button = document.createElement("button");
          button.className = "link-button";
          button.type = "button";
          button.dataset.deleteUser = user.id;
          button.textContent = isCurrent ? "Deactivate (logout first)" : "Remove";
          button.disabled = isCurrent;
          actionsCell.appendChild(button);
        }
      }
      fragment.appendChild(row);
    });
  tbody.appendChild(fragment);
}

async function deleteCompany(companyId) {
  if (!companyId) return;
  const company = state.companies.find((item) => item.id === companyId);
  const confirmed = window.confirm(
    `Delete brand "${company ? company.name : companyId}"? Listings under it will be removed.`
  );
  if (!confirmed) return;
  try {
    await fetchJSON(`${API_BASE}/companies/${encodeURIComponent(companyId)}`, {
      method: "DELETE",
    });
    state.companies = state.companies.filter((item) => item.id !== companyId);
    state.products = state.products.filter((item) => item.companyId !== companyId);
    populateCompanySelect("product-brand");
    renderCompanyList();
    renderCatalog();
    updateStats();
    showStatus("company-status", "Brand removed successfully.");
  } catch (error) {
    console.error(error);
    showStatus("company-status", "Could not delete brand. Please try again.", "error");
  }
}

async function toggleStock(productId) {
  const product = state.products.find((item) => item.id === productId);
  if (!product) return;
  const inStock = product.inStock === false;
  try {
    await fetchJSON(`${API_BASE}/products/${encodeURIComponent(productId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inStock }),
    });
    product.inStock = inStock;
    renderCatalog();
    showStatus("product-status", inStock ? "Back in stock; visible on the site." : "Marked out of stock; hidden from the site.");
  } catch (error) {
    console.error(error);
    showStatus("product-status", "Could not update stock.", "error");
  }
}

async function deleteProduct(productId) {
  if (!productId) return;
  const product = state.products.find((item) => item.id === productId);
  const confirmed = window.confirm(`Delete listing "${product ? product.title : productId}"?`);
  if (!confirmed) return;
  try {
    await fetchJSON(`${API_BASE}/products/${encodeURIComponent(productId)}`, {
      method: "DELETE",
    });
    state.products = state.products.filter((item) => item.id !== productId);
    renderCatalog();
    if (editingProductId === productId) {
      resetProductForm();
    }
    updateStats();
    showStatus("product-status", "Listing removed.");
  } catch (error) {
    console.error(error);
    showStatus("product-status", "Could not delete listing.", "error");
  }
}

async function deleteUser(userId) {
  if (!userId) return;
  const user = state.users.find((item) => item.id === userId);
  const label = user ? `${user.username}${user.fullName ? ` (${user.fullName})` : ""}` : userId;
  const confirmed = window.confirm(`Remove user "${label}"?`);
  if (!confirmed) return;
  try {
    await fetchJSON(`${API_BASE}/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
    state.users = state.users.filter((item) => item.id !== userId);
    renderUsersList(state.userSearch);
    updateStats();
    showStatus("users-status", "User removed.");
    refreshUsers({ quiet: true });
  } catch (error) {
    console.error(error);
    if (error.status === 400) {
      showStatus("users-status", error.message || "Cannot remove that user.", "error");
    } else if (error.status === 401) {
      showStatus("users-status", "Please sign in as an admin first.", "error");
    } else if (error.status === 403) {
      showStatus("users-status", "Admin privileges required to manage users.", "error");
    } else {
      showStatus("users-status", "Could not remove user.", "error");
    }
  }
}

async function refreshUsers({ quiet = false } = {}) {
  try {
    const users = await fetchJSON(`${API_BASE}/users`);
    state.users = users.map((user) => ({
      id: user.id,
      username: user.username,
      fullName: user.fullName || "",
      role: user.role,
    }));
    renderUsersList(state.userSearch);
    if (!quiet) {
      showStatus("users-status", "");
    }
    updateStats();
  } catch (error) {
    console.error(error);
    if (!quiet) {
      if (error.status === 401) {
        showStatus("users-status", "Please sign in as an admin to manage users.", "error");
      } else if (error.status === 403) {
        showStatus("users-status", "You don't have permission to manage users.", "error");
      } else {
        showStatus("users-status", "Failed to refresh users.", "error");
      }
    }
  }
}

async function bootstrap() {
  try {
    const [companies, products, users] = await Promise.all([
      fetchJSON(`${API_BASE}/companies`),
      fetchJSON(`${API_BASE}/products`),
      fetchJSON(`${API_BASE}/users`),
    ]);
    state.companies = companies;
    state.products = products;
    state.users = users.map((user) => ({
      id: user.id,
      username: user.username,
      fullName: user.fullName || "",
      role: user.role,
    }));
    state.userSearch = "";
    populateCompanySelect("product-brand");
    renderCompanyList();
    renderCatalog();
    renderUsersList();
    showStatus("company-status", "");
    showStatus("users-status", "");
    updateStats();
  } catch (error) {
    console.error(error);
    if (error.status === 401) {
      showStatus("company-status", "Please sign in as an admin to access the console.", "error");
      showStatus("users-status", "Please sign in as an admin to manage users.", "error");
    } else if (error.status === 403) {
      showStatus("company-status", "You don't have permission to view this console.", "error");
      showStatus("users-status", "You don't have permission to manage users.", "error");
    } else {
      showStatus("company-status", "Failed to load initial data.", "error");
      showStatus("users-status", "Failed to load users.", "error");
    }
  }
}

async function handleCompanySubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());
  try {
    showStatus("company-status", "Creating brand…");
    const company = await fetchJSON(`${API_BASE}/companies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    state.companies.push(company);
    populateCompanySelect("product-brand");
    renderCompanyList();
    updateStats();
    showStatus("company-status", `Brand ${company.name} added.`);
    form.reset();
  } catch (error) {
    console.error(error);
    if (error.status === 401 || error.status === 403) {
      showStatus("company-status", "Admin access required to add brands.", "error");
    } else {
      showStatus("company-status", "Couldn't create brand.", "error");
    }
  }
}

async function handleImageUpload(file) {
  if (!file) return;
  if (file.size > MAX_UPLOAD_SIZE) {
    showStatus("product-status", "Image exceeds 5MB limit.", "error");
    return;
  }
  try {
    showStatus("product-status", "Uploading image…");
    const dataUrl = await readFileAsDataURL(file);
    const result = await fetchJSON(`${API_BASE}/uploads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: file.name,
        data: dataUrl,
      }),
    });
    appendImageUrl(result.url);
    showStatus("product-status", "Image uploaded and attached.");
  } catch (error) {
    console.error(error);
    if (error.status === 401 || error.status === 403) {
      showStatus("product-status", "Admin access required to upload images.", "error");
    } else {
      showStatus("product-status", "Couldn't upload image.", "error");
    }
  }
}

async function handleProductSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());
  const editId = payload.id ? payload.id.trim() : "";
  const partOnly = editId && listingWithoutPartNumber(form) === originalListing;
  delete payload.id;
  payload.shortName = payload.shortName ? payload.shortName.trim() : "";
  payload.category = payload.category ? payload.category.trim().toLowerCase() : "";
  if (payload.warranty !== undefined && payload.warranty !== "") {
    payload.warranty = Number(payload.warranty);
  } else {
    payload.warranty = 0;
  }
  if (payload.price !== undefined && payload.price !== "") {
    payload.price = Number(payload.price);
  } else {
    payload.price = 0;
  }
  payload.images = parseImageList(payload.images);
  payload.specs = parseManualSpecs(payload.manualSpecs);
  payload.replaceManualSpecs = true;
  delete payload.manualSpecs;
  payload.icecatId = payload.icecatId ? String(payload.icecatId).trim() : "";
  if (payload.category !== "laptop") {
    delete payload.gpu;
    delete payload.cpu;
    delete payload.ram;
    delete payload.storage;
    delete payload.display;
  }
  try {
    showStatus("product-status", editId ? "Updating listing…" : "Publishing listing…");
    const endpoint = editId ? `${API_BASE}/products/${encodeURIComponent(editId)}` : `${API_BASE}/products`;
    const method = editId ? "PATCH" : "POST";
    let product = await fetchJSON(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(partOnly ? { partNumber: payload.partNumber } : payload),
    });
    let icecatImported = false;
    let icecatError = null;
    if (!partOnly && payload.icecatId) {
      showStatus("product-status", "Listing saved. Pulling Icecat specs…");
      try {
        product = await fetchJSON(`${API_BASE}/products/${encodeURIComponent(product.id)}/icecat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ icecatId: payload.icecatId }),
        });
        icecatImported = true;
      } catch (error) {
        console.error(error);
        icecatError = error;
      }
    }
    const index = state.products.findIndex((item) => item.id === product.id);
    if (index === -1) {
      state.products.push(product);
    } else {
      state.products[index] = product;
    }
    renderCatalog();
    updateStats();
    if (icecatError) {
      showStatus(
        "product-status",
        `Listing saved, but Icecat import failed: ${icecatError.message || "check the product ID"}.`,
        "error"
      );
      startEditingProduct(product.id);
      return;
    }
    showStatus(
      "product-status",
      icecatImported
        ? `Listing ${product.title} updated with Icecat specs.`
        : editId
          ? `Listing ${product.title} updated.`
          : `Listing ${product.title} is live.`
    );
    resetProductForm();
  } catch (error) {
    console.error(error);
    if (error.status === 401 || error.status === 403) {
      showStatus("product-status", "Admin access required to publish listings.", "error");
    } else {
      showStatus("product-status", "Couldn't publish listing.", "error");
    }
  }
}

async function handleIcecatFetch() {
  const form = document.getElementById("product-form");
  if (!form) return;
  const idInput = form.querySelector('input[name="id"]');
  const icecatInput = form.querySelector('input[name="icecatId"]');
  const productId = idInput ? idInput.value.trim() : "";
  const icecatId = icecatInput ? icecatInput.value.trim() : "";
  if (!productId) {
    showStatus("product-status", "Save or edit an existing listing before pulling Icecat specs.", "error");
    return;
  }
  if (!icecatId) {
    showStatus("product-status", "Enter an Icecat product ID first.", "error");
    return;
  }
  try {
    showStatus("product-status", "Pulling Icecat specs…");
    const product = await fetchJSON(`${API_BASE}/products/${encodeURIComponent(productId)}/icecat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ icecatId }),
    });
    const index = state.products.findIndex((item) => item.id === product.id);
    if (index === -1) state.products.push(product);
    else state.products[index] = product;
    renderCatalog();
    startEditingProduct(product.id);
    showStatus("product-status", `Icecat specs imported for ${product.title}.`);
  } catch (error) {
    console.error(error);
    showStatus("product-status", error.message || "Could not pull Icecat specs.", "error");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setYear();

  const companyForm = document.getElementById("company-form");
  const productForm = document.getElementById("product-form");
  const uploadButton = document.getElementById("image-upload-button");
  const imageFileInput = document.getElementById("image-file-input");
  const imagesTextarea = document.querySelector('#product-form textarea[name="images"]');
  const imagePreview = document.getElementById("image-preview");
  const companyList = document.getElementById("company-list");
  const catalogBody = document.getElementById("catalog-body");
  document.getElementById("catalog-search").addEventListener("input", renderCatalog);
  document.getElementById("missing-part").addEventListener("change", renderCatalog);
  const userSearchInput = document.getElementById("user-search");
  const usersBody = document.getElementById("users-body");
  const cancelEditButton = document.getElementById("product-cancel");
  const categorySelect = document.getElementById("product-category");
  const icecatButton = document.getElementById("icecat-fetch-button");

  if (companyForm) companyForm.addEventListener("submit", handleCompanySubmit);
  if (productForm) productForm.addEventListener("submit", handleProductSubmit);
  if (icecatButton) icecatButton.addEventListener("click", handleIcecatFetch);
  if (cancelEditButton) {
    cancelEditButton.addEventListener("click", () => resetProductForm());
  }
  if (categorySelect) {
    categorySelect.addEventListener("change", (event) => toggleCategoryFields(event.target.value));
  }
  if (uploadButton && imageFileInput) {
    uploadButton.addEventListener("click", () => imageFileInput.click());
    imageFileInput.addEventListener("change", async (event) => {
      const [file] = event.target.files || [];
      if (file) {
        await handleImageUpload(file);
      }
      event.target.value = "";
    });
  }
  if (imagesTextarea) {
    imagesTextarea.addEventListener("input", () => syncImagePreview());
    syncImagePreview();
  }
  if (imagePreview) {
    imagePreview.addEventListener("click", (event) => {
      const target = event.target.closest
        ? event.target.closest("button[data-remove-image]")
        : null;
      if (!target) return;
      const url = target.dataset.removeImage;
      if (!url || !imagesTextarea) return;
      const filtered = parseImageList(imagesTextarea.value).filter((item) => item !== url);
      imagesTextarea.value = filtered.join("\n");
      renderImagePreview(filtered);
    });
  }

  resetProductForm();
  if (companyList) {
    companyList.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-delete-company]");
      if (!button) return;
      deleteCompany(button.dataset.deleteCompany);
    });
  }
  if (catalogBody) {
    catalogBody.addEventListener("click", (event) => {
      const editButton = event.target.closest("button[data-edit-product]");
      if (editButton) {
        startEditingProduct(editButton.dataset.editProduct);
        return;
      }
      const stockButton = event.target.closest("button[data-toggle-stock]");
      if (stockButton) {
        toggleStock(stockButton.dataset.toggleStock);
        return;
      }
      const deleteButton = event.target.closest("button[data-delete-product]");
      if (deleteButton) {
        deleteProduct(deleteButton.dataset.deleteProduct);
      }
    });
  }
  if (userSearchInput) {
    userSearchInput.addEventListener("input", (event) => {
      renderUsersList(event.target.value);
    });
  }
  if (usersBody) {
    usersBody.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-delete-user]");
      if (!button) return;
      deleteUser(button.dataset.deleteUser);
    });
  }

  if (window.appUser) {
    handleAuthChange(window.appUser);
  } else {
    showStatus("company-status", "Verifying admin session…");
    showStatus("users-status", "Verifying admin session…");
  }

  document.addEventListener("app:user", (event) => {
    handleAuthChange(event.detail);
  });
});
