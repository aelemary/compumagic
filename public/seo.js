import { lang, arPath, translate } from "./i18n.js";

const SITE_NAME = "Compu Magic";
const DEFAULT_DESCRIPTION =
  "Business IT hardware catalogue for procurement teams, resellers and organisations in Egypt. Compare specifications, part numbers and manufacturers.";

function upsertMeta(selector, attributes) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("meta");
    document.head.append(element);
  }
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
}

function setCanonical(path) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.append(link);
  }
  link.href = new URL(arPath(path), location.origin).href;
}

function setJsonLd(value) {
  let script = document.head.querySelector("#seo-json-ld");
  if (!script) {
    script = document.createElement("script");
    script.id = "seo-json-ld";
    script.type = "application/ld+json";
    document.head.append(script);
  }
  script.textContent = JSON.stringify(value);
}

let arabicDescription = "";
let arabicTitle = "";

function apply({ title, description, canonical, image, robots = "index, follow", schema }) {
  document.title = lang === "ar" && arabicTitle ? arabicTitle : translate(title);
  upsertMeta('meta[name="description"]', { name: "description", content: lang === "ar" && arabicDescription ? arabicDescription : description });
  upsertMeta('meta[name="robots"]', { name: "robots", content: robots });
  upsertMeta('meta[property="og:type"]', { property: "og:type", content: schema?.["@type"] === "Product" ? "product" : "website" });
  upsertMeta('meta[property="og:site_name"]', { property: "og:site_name", content: SITE_NAME });
  upsertMeta('meta[property="og:title"]', { property: "og:title", content: lang === "ar" && arabicTitle ? arabicTitle : translate(title) });
  upsertMeta('meta[property="og:description"]', { property: "og:description", content: description });
  upsertMeta('meta[property="og:url"]', { property: "og:url", content: new URL(arPath(canonical), location.origin).href });
  upsertMeta('meta[name="twitter:card"]', { name: "twitter:card", content: image ? "summary_large_image" : "summary" });
  if (image) {
    const absoluteImage = new URL(image, location.origin).href;
    upsertMeta('meta[property="og:image"]', { property: "og:image", content: absoluteImage });
    upsertMeta('meta[name="twitter:image"]', { name: "twitter:image", content: absoluteImage });
  }
  setCanonical(canonical);
  if (schema) setJsonLd(schema);
}

function trimmed(value, limit = 160) {
  const clean = String(value || "").replace(/\s+/g, " ").trim();
  return clean.length > limit ? `${clean.slice(0, limit - 1).trim()}…` : clean;
}

const ARABIC_TITLES = {
  home: "كمبيو ماجيك | لابتوبات وكمبيوتر وهاردوير للشركات في مصر | Compu Magic",
  category: "المنتجات | كمبيو ماجيك | Compu Magic",
  contact: "طلبات الشركات والكميات | كمبيو ماجيك مصر | Compu Magic",
};
const ARABIC_DESCRIPTIONS = {
  home: "لابتوبات وأجهزة كمبيوتر وشاشات وقطع هاردوير للشركات والموزعين في مصر. قارن المواصفات والـ Part Number والبراندات لدى كمبيو ماجيك.",
  category: "تصفح اللابتوبات وأجهزة الكمبيوتر وقطع الهاردوير حسب القسم والبراند و Part Number في مصر. تواصل مع كمبيو ماجيك بخصوص احتياجاتك.",
  contact: "تواصل مع كمبيو ماجيك بخصوص توريد أجهزة الكمبيوتر والهاردوير للشركات والكميات الكبيرة وتوافر المنتجات في مصر.",
};

export function updateSeo(page, products, params, categories) {
  const origin = location.origin;
  arabicDescription = ARABIC_DESCRIPTIONS[page] || "";
  arabicTitle = ARABIC_TITLES[page] || "";
  if (page === "home") {
    apply({
      title: "Business IT Hardware & Computer Components Egypt | Compu Magic",
      description: DEFAULT_DESCRIPTION,
      canonical: "/",
      image: "/catalog/logo-mark.png",
      schema: [
        {
          "@context": "https://schema.org",
          "@type": "Organization",
          name: SITE_NAME,
          alternateName: ["كمبيو ماجيك", "Compumagic"],
          url: `${origin}${arPath("/")}`,
          logo: `${origin}/catalog/logo-mark.png`,
          description: DEFAULT_DESCRIPTION,
          areaServed: { "@type": "Country", name: "Egypt" },
        },
        {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE_NAME,
          alternateName: ["كمبيو ماجيك", "Compumagic"],
          inLanguage: lang,
          url: `${origin}${arPath("/")}`,
          potentialAction: {
            "@type": "SearchAction",
            target: `${origin}${arPath("/category.html")}?search={search_term_string}`,
            "query-input": "required name=search_term_string",
          },
        },
      ],
    });
    return;
  }

  if (page === "product") {
    // Product pages under /p/ are fully rendered by the server, including title, description and structured data.
    if (location.pathname.startsWith("/p/")) return;
    const product = products.find((item) => item.id === params.get("id"));
    if (!product) {
      apply({
        title: `Product not found | ${SITE_NAME}`,
        description: DEFAULT_DESCRIPTION,
        canonical: "/product.html",
        robots: "noindex, follow",
      });
      return;
    }
    const category = window.getCatalogCategory(product.type);
    const description = trimmed(
      product.description || product.summary ||
        `${product.name} by ${product.brand}. Review technical specifications and manufacturer details for business purchasing.`,
      165
    );
    const canonical = `/product.html?id=${encodeURIComponent(product.id)}`;
    const schema = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description,
      category: category.label,
      url: new URL(canonical, origin).href,
    };
    if (product.brand) schema.brand = { "@type": "Brand", name: product.brand };
    if (product.part) schema.mpn = product.part;
    if (product.images?.length) schema.image = product.images.slice(0, 5);
    apply({
      title: `${product.part ? `${product.part} – ` : ""}${product.name} | ${SITE_NAME}`,
      description,
      canonical,
      image: product.images?.[0],
      schema,
    });
    return;
  }

  if (page === "category") {
    const type = params.get("type") === "hdd" ? "storage" : params.get("type");
    const category = categories.find((item) => item.type === type);
    const brand = (params.get("brand") || "").trim();
    const label = category?.label || (brand ? `${brand} products` : "IT hardware catalogue");
    const indexableKeys = new Set(["type", "brand", "page"]);
    const isIndexable = [...params.keys()].every((key) => indexableKeys.has(key));
    const canonicalParams = new URLSearchParams();
    if (type) canonicalParams.set("type", type);
    if (brand) canonicalParams.set("brand", brand);
    if (params.get("page") && Number(params.get("page")) > 1) canonicalParams.set("page", params.get("page"));
    const canonical = `/category.html${canonicalParams.size ? `?${canonicalParams}` : ""}`;
    const qualifier = brand ? `${brand} ` : "";
    apply({
      title: `${qualifier}${category?.label || "Business IT Hardware"} for Business in Egypt | ${SITE_NAME}`,
      description: `Browse ${label.toLowerCase()} for business procurement in Egypt. Compare manufacturer part numbers and technical specifications, then contact Compu Magic about your requirements.`,
      canonical,
      robots: isIndexable ? "index, follow" : "noindex, follow",
    });
    return;
  }

  if (page === "contact") {
    apply({
      title: `Business IT Procurement Enquiries | ${SITE_NAME} Egypt`,
      description: "Contact Compu Magic about business IT hardware sourcing, bulk requirements and product availability in Egypt.",
      canonical: "/contact.html",
    });
  }
}

