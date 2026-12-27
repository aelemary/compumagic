// Arabic version of the site. Arabic pages live under /ar/ so each language has its own address
// (separate usage numbers in the analytics, and separate results in Google). The pages are the same
// ones as English; this module translates the interface text and keeps links inside /ar/.
export const lang = location.pathname === "/ar" || location.pathname.startsWith("/ar/") ? "ar" : "en";

const localised = /^\/(?:$|\?|#|category\.html|contact\.html|p\/|product\.html)/;

export function arPath(path) {
  if (lang !== "ar" || !localised.test(path)) return path;
  return path === "/" ? "/ar/" : "/ar" + path;
}

export function otherLanguageUrl() {
  const rest = lang === "ar" ? location.pathname.replace(/^\/ar/, "") || "/" : location.pathname;
  const path = lang === "ar" ? rest : (rest === "/" ? "/ar/" : "/ar" + rest);
  return path + location.search + location.hash;
}

const ar = {
  // Header, footer and shared
  "Catalog": "الكتالوج", "Brands": "الماركات", "Compare": "مقارنة", "Saved": "المحفوظات", "Search": "بحث",
  "Search by product, brand, or part number": "منتج، ماركة أو رقم قطعة",
  "Product, brand or part no.": "منتج أو ماركة أو رقم قطعة",
  "Loading brands…": "جارٍ تحميل الماركات…", "Loading products…": "جارٍ تحميل المنتجات…", "Loading product…": "جارٍ تحميل المنتج…",
  "Contact": "اتصل بنا", "Login": "تسجيل الدخول", "Logout": "تسجيل الخروج", "My account": "حسابي", "Signed in:": "مسجّل الدخول:", "Admin": "الإدارة", "Team login": "دخول الفريق", "All products": "كل المنتجات",
  "Spreadsheet view": "عرض جدول البيانات", "View as spreadsheet": "عرض كجدول بيانات", "Browse by category": "تصفح حسب القسم",
  "Browse catalog": "تصفح الكتالوج", "Browse business catalogue": "تصفح كتالوج الشركات", "No brands listed": "لا توجد ماركات",
  "Product categories, scroll sideways for more": "أقسام المنتجات، مرر جانبيًا للمزيد",
  "Browse": "تصفح", "Product lists": "قوائم المنتجات", "Breadcrumb": "مسار التنقل", "Home": "الرئيسية",
  "Couldn’t load the catalog": "تعذر تحميل الكتالوج", "Check your connection and try again.": "تحقق من اتصالك وحاول مرة أخرى.", "Retry": "إعادة المحاولة",
  "Part number copied": "تم نسخ رقم القطعة", "Compare up to four products. Remove one to add another.": "يمكنك مقارنة أربعة منتجات كحد أقصى. احذف واحدًا لإضافة آخر.",
  "Browser storage is unavailable. This selection will only last on this page.": "مساحة تخزين المتصفح غير متاحة. سيبقى اختيارك في هذه الصفحة فقط.",
  // Categories
  "Laptops": "لابتوبات", "Graphics Cards": "كروت الشاشة", "Processors": "معالجات", "Storage": "وحدات التخزين", "Motherboards": "اللوحات الأم",
  "Memory": "الذاكرة (رامات)", "Monitors": "شاشات", "Desktops": "كمبيوترات مكتبية", "Power": "مصادر الطاقة", "Accessories": "إكسسوارات",
  "Other Products": "منتجات أخرى", "Printers": "طابعات", "Intel Processors": "معالجات إنتل", "AMD Processors": "معالجات إيه إم دي",
  "Other Processors": "معالجات أخرى", "Laptop": "لابتوب", "Graphics": "كارت شاشة", "Processor": "معالج", "Motherboard": "لوحة أم",
  "Monitor": "شاشة", "Desktop": "كمبيوتر مكتبي", "Accessory": "إكسسوار", "Product": "منتج", "Printer": "طابعة",
  // Catalog page
  "Sort by": "ترتيب حسب", "Name A–Z": "الاسم أ–ي", "Name Z–A": "الاسم ي–أ", "Part number": "رقم القطعة", "Brand": "الماركة",
  "Search results": "نتائج البحث", "Saved products": "المنتجات المحفوظة", "Compare products": "مقارنة المنتجات",
  "Filters": "التصفية", "Apply filters": "تطبيق التصفية", "Category": "القسم", "All categories": "كل الأقسام", "All brands": "كل الماركات",
  "All": "الكل", "Type": "النوع", "Product": "المنتج", "Key specifications": "أهم المواصفات", "Actions": "إجراءات",
  "Previous": "السابق", "Next": "التالي", "Pages": "الصفحات", "Not listed": "غير مدرج", "Service tag": "رمز الخدمة",
  "No products found": "لم يتم العثور على منتجات", "Try a different model or part number, or remove a filter.": "جرّب موديلًا أو رقم قطعة آخر، أو أزل أحد الفلاتر.",
  "No saved products yet": "لا توجد منتجات محفوظة بعد", "Use the bookmark on a product to save it on this device.": "استخدم أيقونة الحفظ على المنتج لحفظه على هذا الجهاز.",
  "No products selected": "لم يتم اختيار منتجات", "Select the compare icon on up to four products to review them side by side.": "اختر أيقونة المقارنة على أربعة منتجات كحد أقصى لمراجعتها جنبًا إلى جنب.",
  "Print": "طباعة", "Remove": "إزالة", "Save product": "حفظ المنتج", "Comparing": "قيد المقارنة",
  "Portable hard drives": "هارد ديسك خارجي", "Internal hard drives": "هارد ديسك داخلي", "Portable SSDs": "SSD خارجي", "NVMe SSDs": "SSD نوع NVMe", "SATA SSDs": "SSD نوع SATA",
  // Product page
  "Product not found": "المنتج غير موجود", "This product may have moved or is no longer listed.": "ربما تم نقل هذا المنتج أو لم يعد مدرجًا.",
  "Technical specifications": "المواصفات الفنية", "Manufacturer": "الشركة المصنعة", "Full product description": "الوصف الكامل للمنتج",
  "Similar products": "منتجات مشابهة", "Print specifications": "طباعة المواصفات", "Model number": "رقم الموديل", "Model": "الموديل",
  "Operating system": "نظام التشغيل", "Display": "الشاشة", "Resolution": "الدقة", "Refresh rate": "معدل التحديث", "Panel type": "نوع اللوحة",
  "Capacity": "السعة", "Interface": "الواجهة", "Form factor": "الشكل", "Read speed": "سرعة القراءة", "Video memory": "ذاكرة الكرت",
  "Memory type": "نوع الذاكرة", "Socket": "السوكيت", "Chipset": "الشيبسيت", "Cores": "الأنوية", "Threads": "المسارات", "Packaging": "التغليف",
  "Speed": "السرعة", "Memory layout": "تقسيم الذاكرة", "Warranty": "الضمان", "Weight": "الوزن", "Battery": "البطارية", "Color": "اللون",
  "Operating System": "نظام التشغيل", "Graphics Processor": "معالج الرسوميات", "Memory Type": "نوع الذاكرة", "Memory Bus": "ناقل الذاكرة",
  // Contact
  "Business purchasing enquiries": "استفسارات المشتريات للشركات",
  "Speak to Compu Magic about product sourcing, bulk requirements and hardware specifications for your organisation. Save or compare catalogue items before sharing your requirements with the sales team.":
    "تواصل مع كمبيو ماجيك بخصوص توفير المنتجات والكميات الكبيرة ومواصفات الأجهزة لمؤسستك. احفظ منتجات الكتالوج أو قارن بينها قبل مشاركة احتياجاتك مع فريق المبيعات.",
  "Sales": "المبيعات", "WhatsApp": "واتساب", "Email": "البريد الإلكتروني", "Office": "المكتب",
  "Compu Magic home": "كمبيو ماجيك - الرئيسية", "Search by product, brand, or part number ": "ابحث باسم المنتج أو الماركة أو رقم القطعة"
};

const rules = [
  [/^\((\d+) products?\)$/, (_, n) => `(${n} ${n === "1" ? "منتج" : "منتجات"})`],
  [/^Page (\d+) of (\d+)$/, (_, a, b) => `صفحة ${a} من ${b}`],
  [/^Remove (.+)$/, (_, x) => `إزالة ${translate(x)}`],
  [/^(Save product|Saved|Compare|Comparing) (.+)$/, (_, a, x) => `${ar[a]} ${x}`],
  [/^Copy (part number|service tag)( .+)?$/i, (_, k, x) => `نسخ ${/part/i.test(k) ? "رقم القطعة" : "رمز الخدمة"}${x || ""}`],
  [/^(Part number|Service tag)\s+$/, (_, k) => ar[k] === undefined ? k : ar[k] + " "],
  [/^View image (\d+)$/, (_, n) => `عرض الصورة ${n}`],
  [/^(\d+) (years?)$/, (_, n, y) => `${n} ${n === "1" ? "سنة" : "سنوات"}`],
  [/^(.+) Processors$/, (_, x) => `معالجات ${x}`],
  [/^(Remove|Sort by)$/, (m) => ar[m]]
];

export function translate(text) {
  if (lang !== "ar") return text;
  const trimmed = text.trim();
  if (!trimmed) return text;
  let out = ar[trimmed];
  if (out === undefined) {
    const title = !/[\u0600-\u06FF]/.test(trimmed) && trimmed.match(/^(.*) \| Compu Magic$/);
    if (title) out = `${translate(title[1])} | كمبيو ماجيك`;
  }
  if (out === undefined) for (const [pattern, fn] of rules) {
    const m = trimmed.match(pattern);
    if (m) { out = fn(...m); break; }
  }
  if (out === undefined) return text;
  return text.replace(trimmed, () => out);
}

const attributes = ["placeholder", "aria-label", "title", "alt"];

function translateNode(root) {
  if (root.nodeType === 3) {
    const next = translate(root.nodeValue);
    if (next !== root.nodeValue) root.nodeValue = next;
    return;
  }
  if (root.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(root.tagName)) return;
  for (const name of attributes) {
    const value = root.getAttribute(name);
    if (value) {
      const next = translate(value);
      if (next !== value) root.setAttribute(name, next);
    }
  }
  if (root.tagName === "A") {
    const href = root.getAttribute("href");
    if (href && href.startsWith("/") && !href.startsWith("/ar/") && localised.test(href)) root.setAttribute("href", arPath(href));
  }
  if (root.tagName === "FORM") {
    const action = root.getAttribute("action");
    if (action && localised.test(action)) root.setAttribute("action", arPath(action));
  }
  for (const child of root.childNodes) translateNode(child);
}

function toggle() {
  const link = document.createElement("a");
  link.className = "lang-toggle";
  link.href = otherLanguageUrl();
  link.hreflang = lang === "ar" ? "en" : "ar";
  link.lang = link.hreflang;
  link.textContent = lang === "ar" ? "English" : "العربية";
  link.setAttribute("aria-label", lang === "ar" ? "Switch to English" : "التبديل إلى العربية");
  // Shows up in Google Analytics, next to the page views of each language.
  link.addEventListener("click", () => window.gtag?.("event", "language_switch", { from: lang, to: link.hreflang }));
  return link;
}

let started = false;
export function startI18n() {
  if (started) return;
  started = true;
  const bar = document.querySelector("header .bar");
  if (bar && !bar.querySelector(".lang-toggle")) bar.append(toggle());
  if (lang !== "ar") return;
  translateNode(document.body);
  document.title = translate(document.title);
  const observer = new MutationObserver(records => {
    observer.disconnect();
    for (const record of records) {
      if (record.type === "characterData") translateNode(record.target);
      else for (const node of record.addedNodes) translateNode(node);
      if (record.type === "attributes") translateNode(record.target);
    }
    document.title = translate(document.title);
    watch();
  });
  const watch = () => {
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    observer.observe(document.querySelector("title"), { childList: true, characterData: true, subtree: true });
  };
  watch();
}
