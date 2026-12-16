function __annMix(){var en=SETTINGS.announcement||"",ar=SETTINGS.announcementAr||"";var mixed=function(s){return /[A-Za-z]/.test(s)&&/[\u0600-\u06FF]/.test(s)};if(mixed(en)&&mixed(ar))return LANG==="ar"?ar:en;if(en&&ar&&en!==CFG.announcement)return LANG==="ar"?ar+" | "+en:en+" | "+ar;return LANG==="ar"?CFG.announcementAr:CFG.announcement;}
/* Bars of Bliss storefront — "The Warm Counter".
   Same data API + hooks as before (store.js: Store.placeOrder / sendMessage,
   detectMode, subscriptionActive; ids: chips/grid/menuBoard/modal/...). */
let PRODUCTS = [], SETTINGS = CFG.settings, FILTER = "All", CURRENT = null, QTY = 1;
const $ = s => document.querySelector(s);

const CAT_AR = { Cakes: "كيكات", Slices: "شرائح", Cupcakes: "كب كيك", Brownies: "براوني" };
const catLabel = c => (LANG === "ar" && CAT_AR[c]) ? CAT_AR[c] : c;
const HEADLINE = {
  en: 'Baked at dawn.<br><span class="swash">Gone by dinner.</span>',
  ar: 'يُخبز عند الفجر.<br><span class="swash">ويختفي قبل العشاء.</span>',
};

function applyLang() {
  document.documentElement.lang = LANG;
  document.documentElement.dir = LANG === "ar" ? "rtl" : "ltr";
  localStorage.setItem("lang-" + CFG.slug, LANG);
  $("#langBtn").textContent = LANG === "ar" ? "English" : "العربية";
  $("#brandName").textContent = LANG === "ar" ? CFG.brandAr : CFG.brand;
  $("#announce").textContent = __annMix();
  $("#heroTitle").innerHTML = HEADLINE[LANG] || HEADLINE.en;
  $("#heroTag").textContent = LANG === "ar" ? CFG.taglineAr : CFG.tagline;
  document.querySelectorAll("[data-i18n]").forEach(el => el.textContent = t(el.dataset.i18n));
  document.querySelectorAll("[data-en]").forEach(el => {
    const v = LANG === "ar" ? el.dataset.ar : el.dataset.en;
    if (v) el.textContent = v;
  });
  renderMarquee(); renderChips(); renderGrid(); renderMenuBoard();
}
function deliveryFee(subtotal) {
  const fee = Number(SETTINGS.deliveryFee ?? CFG.deliveryFee);
  const freeAbove = Number(SETTINGS.freeAbove ?? CFG.freeAbove);
  return subtotal >= freeAbove ? 0 : fee;
}
function renderMarquee() {
  const items = LANG === "ar"
    ? ["تورتة تمبتيشن", "بيستاكيا", "كيك حسب الطلب", "كب كيك", "حلويات جديدة كل شهر", "فخامة صغيرة كل يوم"]
    : ["Temptation Torte", "Pistakia", "Customized cakes", "Cupcakes", "New desserts monthly", "A little luxury, every day"];
  const seq = items.map(i => `<span>${esc(i)} <i>✦</i></span>`).join("");
  $("#marqueeTrack").innerHTML = seq + seq; // duplicated for a seamless loop
}
function renderChips() {
  const cats = ["All", ...new Set(PRODUCTS.map(p => p.category).filter(Boolean))];
  $("#chips").innerHTML = cats.map(c =>
    `<button class="chip ${FILTER === c ? "on" : ""}" onclick="setFilter('${esc(c)}')">${c === "All" ? t("all") : esc(catLabel(c))}</button>`).join("");
}
function setFilter(c) { FILTER = c; renderChips(); renderGrid(); }
function productName(p) { return LANG === "ar" && p.nameAr ? p.nameAr : p.name; }
function stockLine(p) {
  if (p.stock <= 0) return `<div class="stock low">${t("outStock")}</div>`;
  if (p.stock <= 5) return `<div class="stock low">🔥 ${t("onlyLeft")} ${p.stock} ${t("left")}</div>`;
  return `<div class="stock">${p.stock} ${t("inStock")}</div>`;
}
function renderGrid() {
  const list = PRODUCTS.filter(p => p.active !== false && (FILTER === "All" || p.category === FILTER));
  $("#grid").innerHTML = list.map((p, i) => `
    <article class="card rv" style="transition-delay:${(i % 4) * 70}ms">
      <div class="ph" onclick="openProduct('${p.id}')">
        <img loading="lazy" src="${esc(p.image)}" alt="${esc(productName(p))}">
        ${p.category ? `<span class="cat-tag">${esc(catLabel(p.category))}</span>` : ""}
        ${p.oldPrice ? `<span class="sale-tag">−${Math.round((1 - p.price / p.oldPrice) * 100)}%</span>` : ""}
      </div>
      <div class="bd">
        <div class="code">${esc(p.code)}</div>
        <h3 onclick="openProduct('${p.id}')">${esc(productName(p))}</h3>
        ${p.description ? `<p class="desc">${esc(p.description)}</p>` : ""}
        <div class="leader"><span class="dots"></span>
          <span class="price">${p.oldPrice ? `<s>${money(p.oldPrice)}</s>` : ""}${priceLabel(p)}</span></div>
        ${stockLine(p)}
        <div class="row">
          <button class="btn ghost small" onclick="openProduct('${p.id}')">${t("view")}</button>
        </div>
      </div>
    </article>`).join("") || "<p>No products yet.</p>";
  watchReveals();
}
function renderMenuBoard() {
  const el = $("#menuBoard"); if (!el) return;
  const list = PRODUCTS.filter(p => p.active !== false);
  el.innerHTML = list.map(p => `
    <button class="menu-item rv" onclick="openProduct('${p.id}')">
      <img loading="lazy" src="${esc(p.image)}" alt="${esc(p.name)}">
      <span><span class="mi-name">${esc(productName(p))}</span>
        <span class="mi-sub" style="display:block">${esc(catLabel(p.category || ""))} · ${esc(p.code)}</span></span>
      <span class="dots"></span>
      <span class="mi-price">${p.oldPrice ? `<s>${money(p.oldPrice)}</s>` : ""}${priceLabel(p)}</span>
    </button>`).join("");
  watchReveals();
}
function mediaHTML(p, idx) {
  const imgs = productImages(p);
  const vids = (p.videos || []).filter(v => v.url).slice(0, MAX_VIDEOS);
  if (idx < imgs.length || !vids.length)
    return `<img src="${esc(imgs[idx] || p.image)}" alt="${esc(productName(p))}">`;
  const e = videoEmbed(vids[idx - imgs.length].url);
  return e.type === "video"
    ? `<video src="${esc(e.src)}" controls autoplay muted loop playsinline></video>`
    : `<iframe src="${esc(e.src)}" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture"></iframe>`;
}
function openProduct(id) {
  CURRENT = PRODUCTS.find(p => p.id === id); QTY = 1;
  if (!CURRENT) return;
  const p = CURRENT, vids = (p.videos || []).filter(v => v.url).slice(0, MAX_VIDEOS);
  $("#modalMedia").innerHTML = mediaHTML(p, 0);
  const imgs = productImages(p);
  $("#vtabs").innerHTML = (imgs.length + vids.length) > 1
    ? imgs.map((src, i) => `<button class="${i === 0 ? "on" : ""}" onclick="showMedia(${i},this)">${t("photo")}${imgs.length > 1 ? " " + (i + 1) : ""}</button>`).join("") +
      vids.map((v, i) => `<button onclick="showMedia(${imgs.length + i},this)">${t("video")} ${i + 1}</button>`).join("")
    : "";
  $("#vtabs").style.display = (imgs.length + vids.length) > 1 ? "flex" : "none";
  $("#mCode").textContent = p.code + (p.category ? " · " + catLabel(p.category) : "");
  $("#mName").textContent = productName(p);
  $("#mDesc").textContent = p.description || "";
  $("#mPrice").innerHTML = (p.oldPrice ? `<s>${money(p.oldPrice)}</s>` : "") + priceLabel(p);
  updateTotals();
  $("#modal").classList.add("open");
  document.body.style.overflow = "hidden";
}
function showMedia(idx, btn) {
  $("#modalMedia").innerHTML = mediaHTML(CURRENT, idx);
  document.querySelectorAll("#vtabs button").forEach(b => b.classList.remove("on"));
  btn.classList.add("on");
}
function closeModal() { $("#modal").classList.remove("open"); document.body.style.overflow = ""; $("#modalMedia").innerHTML = ""; }
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
function changeQty(d) { QTY = Math.max(1, Math.min(CURRENT.stock || 99, QTY + d)); updateTotals(); }
function updateTotals() {
  if (!CURRENT) return;
  const sub = CURRENT.price * QTY, fee = deliveryFee(sub);
  $("#qtyVal").textContent = QTY;
  $("#mSub").textContent = moneyOrRequest(sub, sub);
  $("#mDel").textContent = fee === 0 ? t("free") : money(fee);
  $("#mTotal").textContent = moneyOrRequest(sub + fee, sub);
}
async function submitOrder(ev) {
  ev.preventDefault();
  const name = $("#oName").value.trim(), address = $("#oAddress").value.trim(),
        whatsapp = $("#oWhatsapp").value.trim(), email = $("#oEmail").value.trim(), notes = $("#oNotes").value.trim();
  if (!name || !address || !whatsapp) { toast(t("required")); return; }
  const sub = CURRENT.price * QTY, fee = deliveryFee(sub);
  const btn = $("#orderBtn"); btn.disabled = true;
  try {
    const r = await Store.placeOrder({
      productId: CURRENT.id, productCode: CURRENT.code, productName: CURRENT.name,
      productImage: CURRENT.image, price: CURRENT.price, qty: QTY,
      subtotal: sub, deliveryFee: fee, total: sub + fee, currency: CFG.currency,
      customer: { name, address, whatsapp, email }, notes,
    });
    closeModal(); ev.target.reset();
    toast(t("orderDone") + " " + r.order.id);
  } catch (e) { toast(e.message); }
  btn.disabled = false;
}
async function submitMessage(ev) {
  ev.preventDefault();
  const name = $("#cName").value.trim(), whatsapp = $("#cWhatsapp").value.trim(),
        email = $("#cEmail").value.trim(), text = $("#cText").value.trim();
  if (!name || !text) { toast(t("required")); return; }
  try {
    await Store.sendMessage({ name, whatsapp, email, text });
    ev.target.reset(); toast(t("msgDone"));
  } catch (e) { toast(e.message); }
}
/* scroll reveal */
const revealIO = (typeof IntersectionObserver === "function")
  ? new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); }
    }), { threshold: 0.12 })
  : null;
function watchReveals() {
  document.querySelectorAll(".rv:not(.in)").forEach(el => {
    if (revealIO) revealIO.observe(el); else el.classList.add("in");
  });
}
function checkPaused() {
  if (!subscriptionActive(SETTINGS)) {
    const wa = SETTINGS.whatsapp || CFG.whatsapp;
    document.body.insertAdjacentHTML("beforeend", `
      <div class="paused"><div class="box">
        <img src="assets/logo.png" alt="" style="width:92px;height:92px;border-radius:50%;margin:auto">
        <h2>${t("pausedT")}</h2><p>${t("pausedP")}</p>
        <p style="margin-top:18px"><a class="btn" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a></p>
      </div></div>`);
  }
}
async function init() {
  const data = await detectMode();
  PRODUCTS = data.products || []; SETTINGS = data.settings || CFG.settings;
  const wa = "https://wa.me/" + (SETTINGS.whatsapp || CFG.whatsapp);
  $("#waFloat").href = wa;
  const heroWa = $("#heroWa"); if (heroWa) heroWa.href = wa;
  $("#footWa").textContent = "+" + (SETTINGS.whatsapp || CFG.whatsapp);
  applyLang(); checkPaused(); watchReveals();
}
document.addEventListener("DOMContentLoaded", init);
