const test = require("node:test");
const assert = require("node:assert/strict");

// Mapping and inference run offline, without a configured project.
process.env.SUPABASE_URL = "http://fixture.invalid";
process.env.SUPABASE_SERVICE_KEY = "fixture";
const { mapProduct, inferTitleSpecs } = require("../server.js");

test("part numbers preserve leading zeros, separators and case", () => {
  const p = mapProduct({ title: "Business laptop", part_number: "00X-a/07#AB" }, "laptop");
  assert.equal(p.partNumber, "00X-a/07#AB");
});

test("missing part numbers never fall back to a title, model or internal ID", () => {
  for (const part_number of [null, undefined, ""]) {
    const p = mapProduct({
      title: "Test laptop X900", id: "internal-id", short_name: "X900", part_number,
      specs_raw: { manual: { Model: "X900" } },
    }, "laptop");
    assert.equal(p.partNumber, "");
  }
});

test("storage and system memory stay distinct from graphics memory", () => {
  const specs = inferTitleSpecs("Notebook RTX 3050 6GB - 8GB DDR4 3200MHz - 512GB SSD", "laptop");
  assert.equal(specs.ram, "8GB");
  assert.equal(specs.storage, "512GB");
  assert.equal(inferTitleSpecs("Notebook RTX 3050 6GB", "laptop").storage, undefined);
  for (const title of ["Laptop 32G/1T", "Laptop 32G-1T", "Laptop 1T-32G-RTX5070 8G"]) {
    const compact = inferTitleSpecs(title, "laptop");
    assert.equal(compact.ram, "32GB");
    assert.equal(compact.storage, "1TB");
  }
});

test("individual listing and manual values take precedence over model-wide options", () => {
  const product = mapProduct({
    title: "Laptop 16G/1T",
    specs_raw: { manual: { Memory: "16GB DDR5" }, web: { specs: { Memory: "8GB or 16GB", Storage: "512GB or 1TB" } } },
  }, "laptop");
  assert.equal(product.specs.Memory, "16GB DDR5");
  assert.equal(product.specs.Storage, "1TB");
});

test("search tolerates synonyms, plurals, spacing and typos", async () => {
  const { matches } = await import("../public/catalog/search.mjs");
  const laptop = { search: "lenovo thinkpad laptop core i7 rtx 3060 16gb lenovo 21k3", part: "21K3" };
  for (const q of ["notebook", "laptops", "lenvo", "thinkpd lenovo", "corei7", "rtx3060", "21k3", "lenovo 16gb"]) assert.ok(matches(laptop, q), q);
  for (const q of ["rtx 4060", "printer", "lenovo printer"]) assert.ok(!matches(laptop, q), q);
});

test("api search uses the same tolerant matching", async () => {
  const products = [
    mapProduct({ title: "Lenovo ThinkPad Laptop Core i7", part_number: "21K3" }, "laptop"),
    mapProduct({ title: "Samsung 1TB NVMe SSD", part_number: "MZ-V9" }, "storage"),
  ];
  const find = async search => (await require("../server.js").filterProducts(products, { search })).map(p => p.partNumber);
  assert.deepEqual(await find("notebooks"), ["21K3"]);
  assert.deepEqual(await find("samsng ssds"), ["MZ-V9"]);
  assert.deepEqual(await find("mz v9"), ["MZ-V9"]);
  assert.deepEqual(await find("printer"), []);
  assert.equal((await find("")).length, 2);
});
