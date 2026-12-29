// Nile Coloring Books — site v1.9.2 (Christmas offer links + Creem live checkout with discount).
// The catalog is intentionally data-driven. Add new books to catalog.json.
const catalogNode = document.querySelector("#catalog");
const dialog = document.querySelector("#book-dialog");
const dialogContent = document.querySelector("#dialog-content");
let products = [];
let activeFilter = "all";

const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const cardColor = value => /^#[0-9a-fA-F]{6}$/.test(value || "") ? value : "#edf1e7";


// Christmas — December 2026 (Dec 1–25). Sale prices are computed from
// catalog.json, never stored: original prices stay untouched.
const XM_CODE = "NEWYEAR50";
// v1.9.42: Creem codes are product-list-locked; new books carry their own
// code (CHRISTMAS70, YULEVERRA70, COZY70, FLIGHT50) in creemUrl. The dialog
// reads the code from the link and prices Creem checkout from its discount
// (70% codes -> $1.20 on a $3.99 book, verified live). Gumroad always uses
// CHRISTMAS50, so the note still names the Creem code, as before.
const XM_70_CODES = ["CHRISTMAS70", "YULEVERRA70", "YULEVERRA70B", "COZY70", "YULEVERRA70C", "JEWELS70", "CHRISTMAS70B", "CHRISTMAS70C", "CHRISTMAS70D", "JEWELS70B"];
const creemCode = book => {
  try {
    const u = new URL(book.creemUrl || "");
    return u.searchParams.get("discount_code") || XM_CODE;
  } catch { return XM_CODE; }
};
const dialogCode = book => creemCode(book);
const creemPct = book => 50; // NEWYEAR50/B/C all 50% until Dec 31; former 70% codes expired Dec 26/27 and are no longer displayed
const XM_END = new Date("2027-01-10T23:59:59+02:00");
const salePrice = price => price == null ? null : (Math.round(Number(price) * 50) / 100).toFixed(2);
// Prices unified 16 Dec: Gumroad base raised so 50% CHRISTMAS50 checkout
// equals Creem exactly ($4.00->$2.00, $2.26->$1.13, $3.76->$1.88,
// $4.50->$2.25, $3.00->$1.50, $5.00->$2.50, $7.00->$3.50).
// Cute Cow is Creem-only ($0.75); it has no Gumroad link in catalog.json.
// Mony correction 25 Dec 13:36: button = checkout. Gumroad display is
// computed from each book's real Gumroad base price (catalog gumroadBase):
// the 24 former-70 books have Gumroad base $2.40 (16 Dec record), so the
// NEWYEAR50 50% checkout is $1.20 and the button shows $1.20. All other
// books: gumroadBase = catalog price. No fixed ratio, no forced price.
const gumroadPrice = book => {
  if (book == null) return null;
  const base = book.gumroadBase != null ? book.gumroadBase : book.price;
  return base == null ? null : (Math.floor(Number(base) * 50) / 100).toFixed(2);
};

// Christmas on Creem — verified checkout totals with CHRISTMAS50.
// Mony 27 Dec: Creem rounds a $3.99 kids book to $2.00, while Gumroad
// charges $1.99. The card therefore shows $2.00: nobody pays more than
// the card says, and Gumroad buyers simply pay one cent less.
const XM_CREEM_TOTALS = {"3.99": "2.00", "1.49": "0.75", "2.26": "1.13", "3.00": "1.50", "3.76": "1.88", "4.00": "2.00", "4.50": "2.25", "5.00": "2.50", "7.00": "3.50"};
const creemPrice = book => {
  const price = book == null ? null : book.price;
  if (price == null) return null;
  // Explicit-price Creem products (creemNoCode, e.g. Toy Museum B1-B4 and
  // Cloudway, 29 Dec): the Creem price itself is the buyer price ($1.99),
  // no code exists and none may be appended to the link.
  if (book.creemNoCode) return Number(book.creemPrice != null ? book.creemPrice : price).toFixed(2);
  // A Creem link with no discount_code charges the full base price
  // (Rumble B06, 28 Dec): the button must say that, not the sale price.
  if (book.creemUrl && !book.creemUrl.includes("discount_code")) return Number(price).toFixed(2);
  return XM_CREEM_TOTALS[Number(price).toFixed(2)] || salePrice(price);
};
// The price shown on a card/dialog must never be below either checkout.
// For $3.99 kids books that is Creem's $2.00, not Gumroad's $1.99.
const shownSalePrice = book => book.category === "kids" && Number(book.price).toFixed(2) === "3.99" && (!book.creemUrl || book.creemUrl.includes("discount_code"))
  ? "2.00"
  : Math.min(...[book.purchaseUrl ? gumroadPrice(book) : null, book.creemUrl ? creemPrice(book) : null].filter(v => v != null).map(Number)).toFixed(2);
const money = value => "$" + Number(value).toFixed(2);

function coverMarkup(book) {
  if (book.image) {
    return `<img src="${escapeHTML(book.image)}" alt="${escapeHTML(book.title)} cover" width="${book.width || 400}" height="${book.height || 566}" loading="lazy" decoding="async">`;
  }
  return `<div class="missing-cover"><span>✳</span><b>${escapeHTML(book.title)}</b><small>Cover artwork pending</small></div>`;
}

const SHELVES = [
  {id: "ages-4-7", title: "Ages 4–7 — first coloring adventures"},
  {id: "animals", title: "Animals — meet the creatures"},
  {id: "school", title: "School days"},
  {id: "quiet", title: "A quiet moment — for grown-ups"},
];

function cardHTML(book) {
  return `<article class="book-card">
    <button class="book-image-button" type="button" data-book="${escapeHTML(book.slug)}" aria-label="View ${escapeHTML(book.title)}">
      <div class="book-cover" style="--card-bg:${cardColor(book.cardColor)}">
        ${coverMarkup(book)}<span class="book-badge">${escapeHTML(book.label || (book.category === "kids" ? "For kids" : "For adults"))}</span>
      </div></button>
    <div class="book-meta"><span class="book-category">${escapeHTML(book.kind || "Coloring book")}</span>
      <h3>${escapeHTML(book.title)}</h3>
      <p class="book-pages">${book.pages ? `${book.pages} pages · ${escapeHTML(book.sizes || "A4")}` : ""}</p>
      <div class="book-bottom"><span class="book-price">${book.price == null ? "Price pending" : `<span class="sale-price">${money(shownSalePrice(book))}</span> <s class="was-price">${money(book.price)}</s>`}</span>
      <button type="button" data-book="${escapeHTML(book.slug)}">View book →</button></div>
    </div></article>`;
}

function renderCatalog() {
  const visible = products.filter(book => activeFilter === "all" || book.category === activeFilter);
  if (!visible.length) { catalogNode.innerHTML = "<p>No books in this collection yet.</p>"; return; }
  const groups = SHELVES.map(shelf => ({...shelf, books: visible.filter(b => b.shelf === shelf.id)}))
    .filter(g => g.books.length);
  const ungrouped = visible.filter(b => !SHELVES.some(shelf => shelf.id === b.shelf));
  if (ungrouped.length) groups.push({id: "more", title: "More books", books: ungrouped});
  catalogNode.innerHTML = groups.map(g => `<section class="shelf" aria-label="${escapeHTML(g.title)}"><h3 class="shelf-title">${escapeHTML(g.title)}</h3><div class="catalog-grid">${g.books.map(cardHTML).join("")}</div></section>`).join("");
}

function setFilter(filter) {
  activeFilter = filter;
  document.querySelectorAll(".filter").forEach(button => {
    const selected = button.dataset.filter === filter;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  renderCatalog();
}

function openBook(slug) {
  const book = products.find(item => item.slug === slug);
  if (!book) return;
  // Mony 27 Dec: a button takes its name from its own link. Gumroad link
  // = "Buy on Gumroad", Creem link = "Buy with Creem" — whichever catalog
  // field the link sits in. Identical links render once, never twice.
  const seen = new Set();
  const storeButtons = [book.purchaseUrl, book.creemUrl]
    .map(url => safeCheckoutURL(url, book))
    .filter(url => url && !seen.has(url.href) && seen.add(url.href))
    .map((url, i) => {
      const host = url.hostname.toLowerCase();
      const isGumroad = host === "gumroad.com" || host.endsWith(".gumroad.com");
      const label = isGumroad ? "Buy on Gumroad" : "Buy with Creem";
      const price = book.price == null ? "See price" : money(isGumroad ? gumroadPrice(book) : creemPrice(book));
      const note = i === 0
        ? (isGumroad
          ? `<p class="xm-dialog-note">✦ New Year: 50% off applies automatically at checkout · Code <code class="xm-code">NEWYEAR50</code> on Gumroad — ends 10 January 2027.</p>`
          : `<p class="xm-dialog-note">✦ New Year: 50% off until 10 January 2027.</p>`)
        : "";
      const where = i === 0 ? `Checkout opens on ${escapeHTML(url.hostname)}.` : `Also on ${isGumroad ? "Gumroad" : "Creem"} — checkout opens on ${escapeHTML(url.hostname)}.`;
      return `<a class="button ${i === 0 ? "button-primary" : "button-secondary"}" href="${escapeHTML(url.href)}" target="_blank" rel="noopener noreferrer">${label} · ${price} →</a>${note}<p class="book-actual-note">${where}</p>`;
    });
  const checkout = storeButtons.length
    ? storeButtons.join("")
    : '<p class="pending-link">Purchase link pending. This preview does not take payments.</p>';
  const previews = Array.isArray(book.previews) ? book.previews : [];
  const previewHTML = previews.length
    ? `<div class="dialog-previews"><h3>Inside the book — real pages</h3><div class="dialog-preview-grid">${previews.map(p => `<a class="dialog-preview" href="/books/${encodeURIComponent(book.slug)}/#previews"><img src="${escapeHTML(p.src)}" alt="${escapeHTML(p.label)}" loading="lazy"><span>${escapeHTML(p.label)}</span></a>`).join("")}</div></div>`
    : "";
  const awaiting = previews.length ? "" : `<p class="book-actual-note">Interior previews are awaiting the actual book files.</p>`;
  dialogContent.innerHTML = `<div class="dialog-grid"><div class="dialog-cover">${coverMarkup(book)}</div>
    <div class="dialog-copy"><span class="mini-label">${escapeHTML(book.kind || "Coloring book")}</span>
      <h2 id="dialog-title">${escapeHTML(book.title)}</h2><p>${escapeHTML(book.description || "A printable coloring book to make your own.")}</p>
      <p class="dialog-price">${book.price == null ? "Price to confirm" : `<span class="sale-price">${money(shownSalePrice(book))}</span> <s class="was-price">${money(book.price)}</s>`}</p>
      ${checkout}${previewHTML}<p><a href="/books/${encodeURIComponent(book.slug)}/">View full book page →</a></p>${awaiting}
    </div></div>`;
  dialog.showModal();
}

function safeCheckoutURL(value, book) {
  if (!value) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (!(url.protocol === "https:" && (host === "gumroad.com" || host.endsWith(".gumroad.com") || host === "creem.io" || host.endsWith(".creem.io")))) return null;
    // v1.2.5: Gumroad checkout shows no discount-code field, so the offer
    // link must carry the code — set() is idempotent if catalog.json
    // already has it. Same for Creem: the discount is redeemed via the link.
    // Christmas: most products use CHRISTMAS50, but 70 products are on
    // CHRISTMAS50B (Creem's 100-product cap) — catalog.json carries the
    // per-item code, so only set the default when the link has none.
    if (host === "gumroad.com" || host.endsWith(".gumroad.com")) url.searchParams.set("offer_code", XM_CODE);
    if (host === "creem.io" || host.endsWith(".creem.io")) {
      // creemNoCode books are explicit-price on Creem: never append a code.
      if (book && book.creemNoCode) url.searchParams.delete("discount_code");
      else if (!url.searchParams.has("discount_code")) url.searchParams.set("discount_code", XM_CODE);
    }
    return url;
  } catch { return null; }
}

async function loadCatalog() {
  try {
    const response = await fetch("catalog.json");
    if (!response.ok) throw Error("Catalog unavailable");
    const data = await response.json();
    if (!Array.isArray(data) || !data.every(x => typeof x.slug === "string" && typeof x.title === "string")) throw Error("Invalid catalog");
    products = data.filter(x => x.published !== false);
    renderCatalog();
    const count = document.querySelector(".catalog-count");
    const books = products.filter(x => x.kind !== "Bundle").length;
    const bundles = products.length - books;
    count.textContent = `${books} books · ${bundles} bundles`;
  } catch (error) {
    catalogNode.innerHTML = '<p role="alert">The bookshelf could not load. Please refresh the page.</p>';
  }
}

document.querySelector(".filter-row").addEventListener("click", event => {
  const button = event.target.closest(".filter");
  if (button) setFilter(button.dataset.filter);
});
document.querySelectorAll('a[data-filter-link]').forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();
    setFilter(link.dataset.filterLink);
    document.querySelector("#books").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
    history.replaceState(null, "", "#books");
  });
});
catalogNode.addEventListener("click", event => {
  const button = event.target.closest("[data-book]");
  if (button) openBook(button.dataset.book);
});
dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
document.querySelector("#year").textContent = new Date().getFullYear();
loadCatalog();

// Christmas countdown: days left until Dec 25, 2026 (Cairo time).
(function () {
  var el = document.getElementById("xm-days");
  if (!el) return;
  var now = new Date();
  var diff = XM_END - now;
  var days = Math.ceil(diff / 86400000);
  el.textContent = diff <= 0 ? "· Sale ended Jan 10" : days > 1 ? "· " + days + " days left" : days === 1 ? "· Last day!" : "· Ends tonight!";
})();

// Visitor counter (CountAPI alternative, no signup). First visit from a browser
// hits /hit/ (counts), later visits use /get/ (read-only) so reloads don't inflate
// the number. Any failure leaves a quiet "—" and the site works normally.
(function () {
  var el = document.getElementById("visitor-count");
  if (!el) return;
  var KEY = "nilecoloringbooks-com-visits";
  var seen = null;
  try { seen = localStorage.getItem("nbc-counted"); } catch (e) {}
  var url = seen
    ? "https://countapi.mileshilliard.com/api/v1/get/" + KEY
    : "https://countapi.mileshilliard.com/api/v1/hit/" + KEY;
  var done = false;
  var timer = setTimeout(function () { if (!done) el.textContent = "—"; }, 6000);
  fetch(url)
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d || !isFinite(Number(d.value))) throw new Error("bad counter value");
      done = true; clearTimeout(timer);
      el.textContent = Number(d.value).toLocaleString("en-US");
      try { localStorage.setItem("nbc-counted", "1"); } catch (e) {}
    })
    .catch(function () { done = true; clearTimeout(timer); el.textContent = "—"; });
})();

// v1.2.8: the beach studio on the homepage starts as a small preview; the full
// studio loads only when the visitor asks for it.
(function () {
  const btn = document.querySelector("#beach-expand");
  const preview = document.querySelector("#beach-preview");
  const studio = document.querySelector("#ncb-studio");
  if (!btn || !preview || !studio) return;
  btn.addEventListener("click", () => {
    preview.hidden = true;
    studio.hidden = false;
    studio.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start"});
  });
})();

// v1.2.8: "See it after coloring" — swap the soccer studio for its colored example.
(function () {
  const btn = document.querySelector("#soc-colored-toggle");
  const studio = document.querySelector("#soc-studio");
  const colored = document.querySelector("#soc-colored");
  if (!btn || !studio || !colored) return;
  btn.addEventListener("click", () => {
    const showing = colored.hidden;
    colored.hidden = !showing;
    studio.hidden = showing;
    btn.setAttribute("aria-pressed", String(showing));
    btn.textContent = showing ? "↩ Back to coloring" : "👀 See it after coloring";
  });
})();
