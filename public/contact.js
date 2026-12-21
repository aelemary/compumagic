function setYear() {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

function safeText(value) {
  return String(value || "").trim();
}

function usable(value) {
  const text = safeText(value);
  return text && !/coming soon|\.example|\(000\)|add your/i.test(text);
}

async function loadContactDetails() {
  const root = document.getElementById("contact-details");
  if (!root) return;
  try {
    const response = await fetch("/api/contact");
    if (!response.ok) return;
    const contact = await response.json();
    const rows = [];
    if (usable(contact.salesHotline)) rows.push(["Sales", contact.salesHotline, `tel:${contact.salesHotline.replace(/[^+\d]/g, "")}`]);
    if (usable(contact.whatsapp)) rows.push(["WhatsApp", contact.whatsapp, `https://wa.me/${contact.whatsapp.replace(/\D/g, "")}`]);
    if (usable(contact.supportEmail)) rows.push(["Email", contact.supportEmail, `mailto:${contact.supportEmail}`]);
    if (usable(contact.address)) rows.push(["Office", contact.address, ""]);
    if (!rows.length) return;
    const dl = document.createElement("dl");
    for (const [label, value, href] of rows) {
      const item = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      if (href) {
        const link = document.createElement("a");
        link.href = href;
        link.textContent = value;
        dd.append(link);
      } else dd.textContent = value;
      item.append(dt, dd);
      dl.append(item);
    }
    root.append(dl);
  } catch {
    // The catalogue and enquiry guidance remain useful if contact data is unavailable.
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setYear();
  loadContactDetails();
});
