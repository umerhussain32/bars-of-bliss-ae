function __annMixP(S){var en=(S&&S.announcement)||"",ar=(S&&S.announcementAr)||"";var mixed=function(s){return /[A-Za-z]/.test(s)&&/[\u0600-\u06FF]/.test(s)};if(mixed(en)&&mixed(ar))return LANG==="ar"?ar:en;if(en&&ar&&en!==CFG.announcement)return LANG==="ar"?ar+" | "+en:en+" | "+ar;return LANG==="ar"?CFG.announcementAr:CFG.announcement;}
/* Bars of Bliss — multi-page storefront logic (shop/product/about/contact/faq/track/account).
   Theme: "The Warm Counter". Data via store.js (Store + detectMode), demo + live.
   Defensive against the parallel contract:
     Store.getStore() -> {products, settings, categories?}
     Store.validateCoupon(code, subtotal) -> {ok, discount, message}   (may not exist yet)
     Store.trackOrder(orderId, whatsapp) -> {order:{id,status,createdAt,total,timeline[]}}
     Store.placeOrder({... , couponCode})                               (couponCode accepted)
   Fallbacks (settings.coupons / demo localStorage orders) keep every page working
   before/without those methods. EN/AR + RTL follow the saved storefront language. */
(function () {
  "use strict";
  var PRODUCTS = [], SETTINGS = (window.STORE_CONFIG && STORE_CONFIG.settings) || {}, CATEGORIES = [];
  var page = document.body.dataset.page || "";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var CAT_AR = { Cakes: "كيكات", Slices: "شرائح", Cupcakes: "كب كيك", Brownies: "براوني" };
  function catLabel(c) { return (LANG === "ar" && CAT_AR[c]) ? CAT_AR[c] : c; }
  function pName(p) { return (LANG === "ar" && p.nameAr) ? p.nameAr : p.name; }
  function L(en, ar) { return LANG === "ar" ? ar : en; }
  function waNumber() { return String(SETTINGS.whatsapp || CFG.whatsapp || "").replace(/\D/g, ""); }
  function waLink(text) {
    return "https://wa.me/" + waNumber() + (text ? "?text=" + encodeURIComponent(text) : "");
  }
  function phonePretty() {
    var n = waNumber();
    return n.length === 11 && n.indexOf("974") === 0
      ? "+974 " + n.slice(3, 7) + " " + n.slice(7) : "+" + n;
  }
  function deliveryFee(subtotal) {
    var fee = Number(SETTINGS.deliveryFee != null ? SETTINGS.deliveryFee : CFG.deliveryFee);
    var freeAbove = Number(SETTINGS.freeAbove != null ? SETTINGS.freeAbove : CFG.freeAbove);
    return subtotal >= freeAbove ? 0 : fee;
  }
  function activeProducts() { return PRODUCTS.filter(function (p) { return p && p.active !== false; }); }
  function stockLine(p) {
    if (p.stock <= 0) return '<div class="stock low">' + esc(t("outStock")) + "</div>";
    if (p.stock <= 5) return '<div class="stock low">🔥 ' + esc(t("onlyLeft")) + " " + p.stock + " " + esc(t("left")) + "</div>";
    return '<div class="stock">' + p.stock + " " + esc(t("inStock")) + "</div>";
  }
  function cardHTML(p, i) {
    var href = "product.html?id=" + encodeURIComponent(p.id);
    return '<article class="card rv in" style="transition-delay:' + ((i % 4) * 70) + 'ms">' +
      '<div class="ph"><a href="' + href + '" aria-label="' + esc(pName(p)) + '">' +
        '<img loading="lazy" src="' + esc(p.image) + '" alt="' + esc(pName(p)) + '">' +
        (p.category ? '<span class="cat-tag">' + esc(catLabel(p.category)) + "</span>" : "") +
        (p.oldPrice ? '<span class="sale-tag">−' + Math.round((1 - p.price / p.oldPrice) * 100) + "%</span>" : "") +
      "</a></div>" +
      '<div class="bd"><div class="code">' + esc(p.code || "") + "</div>" +
        '<h3><a href="' + href + '">' + esc(pName(p)) + "</a></h3>" +
        (p.description ? '<p class="desc">' + esc(p.description) + "</p>" : "") +
        '<div class="leader"><span class="dots"></span><span class="price">' +
          (p.oldPrice ? "<s>" + money(p.oldPrice) + "</s>" : "") + priceLabel(p) + "</span></div>" +
        stockLine(p) +
        '<div class="row"><a class="btn ghost small" href="' + href + '">' + esc(t("view")) + "</a></div></div></article>";
  }

  /* ---------- shared chrome: language, announcement, contact/social links, pause ---------- */
  function applyLang() {
    document.documentElement.lang = LANG;
    document.documentElement.dir = LANG === "ar" ? "rtl" : "ltr";
    try { localStorage.setItem("lang-" + CFG.slug, LANG); } catch (e) {}
    var lb = $("#langBtn"); if (lb) lb.textContent = LANG === "ar" ? "English" : "العربية";
    var bn = $("#brandName"); if (bn) bn.textContent = LANG === "ar" ? CFG.brandAr : CFG.brand;
    var an = $("#announce");
    if (an) an.textContent = __annMixP(SETTINGS);
    $$("[data-i18n]").forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    $$("[data-en]").forEach(function (el) {
      var v = LANG === "ar" ? el.dataset.ar : el.dataset.en;
      if (v) el.textContent = v;
    });
    $$("[data-ph-en]").forEach(function (el) {
      el.placeholder = LANG === "ar" ? (el.dataset.phAr || el.dataset.phEn) : el.dataset.phEn;
    });
    renderPage();
  }
  function wireChrome() {
    var lb = $("#langBtn");
    if (lb) lb.addEventListener("click", function () { LANG = LANG === "ar" ? "en" : "ar"; applyLang(); });
    $$("[data-wa]").forEach(function (a) { a.href = waLink(a.dataset.waText || ""); });
    $$("[data-phone]").forEach(function (el) { el.textContent = phonePretty(); });
    $$("[data-phone-link]").forEach(function (a) { a.href = "tel:+" + waNumber(); });
    // Socials: real URLs from settings win (socials:{instagram,facebook,tiktok} or flat fields).
    var socials = SETTINGS.socials || {};
    $$("[data-social]").forEach(function (a) {
      var url = socials[a.dataset.social] || SETTINGS[a.dataset.social] || SETTINGS[a.dataset.social + "Url"];
      if (url) a.href = /^https?:\/\//.test(url) ? url : "https://" + url;
    });
    // Extra socials configured in admin but not in the static footer get appended.
    var box = $("#socials");
    if (box) ["facebook", "tiktok", "snapchat", "x"].forEach(function (k) {
      var url = socials[k] || SETTINGS[k] || SETTINGS[k + "Url"];
      if (url && !$('[data-social="' + k + '"]', box)) {
        var a = document.createElement("a");
        a.href = /^https?:\/\//.test(url) ? url : "https://" + url;
        a.target = "_blank"; a.rel = "noopener"; a.dataset.social = k;
        a.textContent = k.charAt(0).toUpperCase() + k.slice(1);
        box.appendChild(a);
      }
    });
  }
  function checkPaused() {
    var paused = SETTINGS.paused === true || SETTINGS.storePaused === true ||
      (typeof subscriptionActive === "function" && !subscriptionActive(SETTINGS));
    if (!paused || $(".paused")) return;
    document.body.insertAdjacentHTML("beforeend",
      '<div class="paused"><div class="box">' +
      '<img src="assets/logo.png" alt="" style="width:92px;height:92px;border-radius:50%;margin:auto">' +
      "<h2>" + esc(t("pausedT")) + "</h2><p>" + esc(t("pausedP")) + "</p>" +
      '<p style="margin-top:18px"><a class="btn" href="' + waLink() + '" target="_blank" rel="noopener">WhatsApp · ' +
      esc(phonePretty()) + "</a></p></div></div>");
  }
  var revealIO = (typeof IntersectionObserver === "function")
    ? new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); } });
      }, { threshold: 0.12 })
    : null;
  function watchReveals() {
    $$(".rv:not(.in)").forEach(function (el) {
      if (revealIO) revealIO.observe(el); else el.classList.add("in");
    });
  }

  /* ================= SHOP ================= */
  var shop = { filter: "All", q: "", sort: "featured" };
  function initShop() {
    var params = new URLSearchParams(location.search);
    if (params.get("cat")) shop.filter = params.get("cat");
    if (params.get("q")) shop.q = params.get("q");
    var search = $("#shopSearch"), sort = $("#shopSort");
    if (search) { search.value = shop.q; search.addEventListener("input", function () { shop.q = search.value.trim(); renderShop(); }); }
    if (sort) sort.addEventListener("change", function () { shop.sort = sort.value; renderShop(); });
  }
  function renderShop() {
    var chips = $("#chips"), grid = $("#grid"), feat = $("#featuredRow"), board = $("#menuBoard"), count = $("#resultCount");
    if (!grid) return;
    var cats = ["All"].concat(CATEGORIES.length ? CATEGORIES.filter(function(c){return activeProducts().some(function(p){return p.category===c;});})
      : Array.from(new Set(activeProducts().map(function (p) { return p.category; }).filter(Boolean))));
    if (cats.indexOf(shop.filter) < 0) shop.filter = "All";
    if (chips) {
      chips.innerHTML = cats.map(function (c) {
        return '<button type="button" class="chip' + (shop.filter === c ? " on" : "") + '" data-cat="' + esc(c) + '">' +
          esc(c === "All" ? t("all") : catLabel(c)) + "</button>";
      }).join("");
      $$(".chip", chips).forEach(function (b) {
        b.addEventListener("click", function () { shop.filter = b.dataset.cat; renderShop(); });
      });
    }
    var list = activeProducts().filter(function (p) {
      if (shop.filter !== "All" && p.category !== shop.filter) return false;
      if (!shop.q) return true;
      var hay = [p.name, p.nameAr, p.category, p.code, p.description].join(" ").toLowerCase();
      return hay.indexOf(shop.q.toLowerCase()) >= 0;
    });
    if (shop.sort === "price-asc") list.sort(function (a, b) { return a.price - b.price; });
    else if (shop.sort === "price-desc") list.sort(function (a, b) { return b.price - a.price; });
    else if (shop.sort === "name") list.sort(function (a, b) { return pName(a).localeCompare(pName(b)); });
    grid.innerHTML = list.length ? list.map(cardHTML).join("")
      : '<div class="empty-note"><span class="hand">' + esc(L("nothing on this shelf…", "لا شيء على هذا الرف…")) + "</span>" +
        esc(L("Try another category or search word — or ask us on WhatsApp, we bake to order.",
              "جرّب قسماً آخر أو كلمة بحث أخرى — أو اسألنا عبر واتساب، فنحن نخبز حسب الطلب.")) + "</div>";
    if (count) count.textContent = L(list.length + (list.length === 1 ? " bake on the counter" : " bakes on the counter"),
                                     list.length + " صنفاً على المنضدة");
    if (feat) {
      var featured = activeProducts().filter(function (p) { return p.featured || p.isFeatured; });
      if (!featured.length) featured = activeProducts().slice(0, 4);
      feat.innerHTML = featured.slice(0, 4).map(cardHTML).join("");
    }
    if (board) {
      board.innerHTML = activeProducts().map(function (p) {
        return '<a class="menu-item" href="product.html?id=' + encodeURIComponent(p.id) + '">' +
          '<img loading="lazy" src="' + esc(p.image) + '" alt="' + esc(p.name) + '">' +
          '<span><span class="mi-name">' + esc(pName(p)) + '</span>' +
          '<span class="mi-sub" style="display:block">' + esc(catLabel(p.category || "")) + " · " + esc(p.code || "") + "</span></span>" +
          '<span class="dots"></span><span class="mi-price">' +
          (p.oldPrice ? "<s>" + money(p.oldPrice) + "</s>" : "") + priceLabel(p) + "</span></a>";
      }).join("");
    }
  }

  /* ================= PRODUCT ================= */
  var pd = { product: null, qty: 1, media: 0, coupon: null }; // coupon: {code, discount}
  function servingNote(p) {
    if (p.serving || p.serves || p.size) return String(p.serving || p.serves || p.size);
    var byCat = {
      Cakes: L("Whole cake — serves 8–10 people. Baked the same day; keep chilled and bring to room temperature before slicing.",
               "كيكة كاملة — تكفي 8–10 أشخاص. تُخبز في نفس اليوم؛ احفظها مبردة وأخرجها قبل التقطيع."),
      Slices: L("One generous slice — just for you (sharing optional). Best eaten the day it arrives.",
                "شريحة كبيرة — لك وحدك (المشاركة اختيارية). الأفضل تناولها يوم وصولها."),
      Cupcakes: L("Box of 6 cupcakes, baked to order. Tell us flavours/designs in the notes or on WhatsApp.",
                  "علبة 6 كب كيك تُخبز حسب الطلب. أخبرنا بالنكهات والتصميم في الملاحظات أو عبر واتساب."),
      Brownies: L("Stack of 4 fudgy brownies. Warm 10 seconds for a molten middle.",
                  "4 قطع براوني غنية. سخّنها 10 ثوانٍ لقلب ذائب.")
    };
    return byCat[p.category] || L("Baked fresh to order in our UAE home bakery.",
                                  "يُخبز طازجاً حسب الطلب في مطبخنا في الدوحة.");
  }
  function pdTotals() {
    var sub = pd.product.price * pd.qty;
    var discount = pd.coupon ? Math.min(pd.coupon.discount, sub) : 0;
    var fee = deliveryFee(sub - discount);
    return { sub: sub, discount: discount, fee: fee, total: sub - discount + fee };
  }
  function renderPdTotals() {
    var el = $("#pdReceipt"); if (!el || !pd.product) return;
    var tt = pdTotals();
    $("#pdQtyVal").textContent = pd.qty;
    el.innerHTML =
      '<div class="total-line"><span>' + esc(t("subtotal")) + "</span><span>" + moneyOrRequest(tt.sub, tt.sub) + "</span></div>" +
      (tt.discount ? '<div class="total-line discount"><span>' + esc(L("Coupon", "كوبون")) + " " +
        esc(pd.coupon.code) + "</span><span>−" + money(tt.discount) + "</span></div>" : "") +
      '<div class="total-line"><span>' + esc(t("delivery")) + "</span><span>" +
        (tt.fee === 0 ? esc(t("free")) : money(tt.fee)) + "</span></div>" +
      '<div class="total-line grand"><span>' + esc(t("total")) + "</span><span>" + moneyOrRequest(tt.total, tt.sub ?? tt.subtotal) + "</span></div>";
  }
  function pdMediaHTML(p, idx) {
    var imgs = productImages(p);
    var vids = (p.videos || []).filter(function (v) { return v && v.url; }).slice(0, MAX_VIDEOS);
    if (idx < imgs.length || !vids.length) return '<img src="' + esc(imgs[idx] || p.image) + '" alt="' + esc(pName(p)) + '">';
    var e = videoEmbed(vids[idx - imgs.length].url);
    return e.type === "video"
      ? '<video src="' + esc(e.src) + '" controls autoplay muted loop playsinline></video>'
      : '<iframe src="' + esc(e.src) + '" title="' + esc(pName(p)) + '" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture"></iframe>';
  }
  function renderProduct() {
    var wrap = $("#pdWrap"); if (!wrap) return;
    var id = new URLSearchParams(location.search).get("id");
    var p = PRODUCTS.filter(function (x) { return String(x.id) === String(id) || String(x.code) === String(id); })[0];
    if (!p) {
      wrap.innerHTML = '<div class="empty-note"><span class="hand">' + esc(L("that bake has left the counter…", "هذا الصنف غادر المنضدة…")) + "</span>" +
        esc(L("We could not find this product. See everything fresh on the menu instead.",
              "لم نجد هذا المنتج. شاهد كل الأصناف الطازجة في القائمة.")) +
        '<p style="margin-top:18px"><a class="btn" href="shop.html">' + esc(L("See the full menu", "شاهد القائمة كاملة")) + "</a></p></div>";
      return;
    }
    pd.product = p;
    document.title = pName(p) + " — " + CFG.brand;
    var crumb = $("#pdCrumb"); if (crumb) crumb.textContent = pName(p);
    var imgs = productImages(p);
    var vids = (p.videos || []).filter(function (v) { return v && v.url; }).slice(0, MAX_VIDEOS);
    var thumbs = imgs.map(function (src, i) {
        return '<button type="button" data-media="' + i + '" class="' + (pd.media === i ? "on" : "") +
          '" aria-label="' + esc(t("photo")) + " " + (i + 1) + '"><img src="' + esc(src) + '" alt="' + esc(p.name) + '"></button>';
      }).join("") +
      vids.map(function (v, i) {
        return '<button type="button" data-media="' + (imgs.length + i) + '" class="' + (pd.media === imgs.length + i ? "on" : "") +
          '" aria-label="' + esc(t("video")) + " " + (i + 1) + '"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '">' +
          '<span class="vid-badge">▶ ' + esc(t("video")) + " " + (i + 1) + "</span></button>";
      }).join("");
    var cust = (typeof Store !== "undefined" && Store.customer) || {};
    wrap.innerHTML =
    '<div class="pd-grid">' +
      '<div class="pd-gallery"><div class="pd-main-media" id="pdMedia">' + pdMediaHTML(p, pd.media) + "</div>" +
        ((imgs.length + vids.length) > 1 ? '<div class="pd-thumbs" id="pdThumbs">' + thumbs + "</div>" : "") +
        '<p class="hand" style="text-align:center;margin-top:16px">' +
          esc(L("baked this morning, boxed still smelling of vanilla", "خُبز هذا الصباح، ويصلك برائحة الفانيليا")) + "</p></div>" +
      '<div class="pd-info">' +
        '<div class="code">' + esc(p.code || "") + (p.category ? " · " + esc(catLabel(p.category)) : "") + "</div>" +
        "<h1>" + esc(pName(p)) + "</h1>" +
        '<div class="pd-price">' + (p.oldPrice ? "<s>" + money(p.oldPrice) + "</s>" : "") + priceLabel(p) + "</div>" +
        stockLine(p) +
        (p.description ? '<p class="pd-desc">' + esc(p.description) + "</p>" : "") +
        '<div class="serving-note"><span aria-hidden="true">🎂</span><span><span class="hand">' +
          esc(L("serving note — ", "ملاحظة التقديم — ")) + "</span>" + esc(servingNote(p)) + "</span></div>" +
        '<form class="order-card" id="pdForm">' +
          "<h2>" + esc(L("Order this bake", "اطلب هذا الصنف")) + "</h2>" +
          '<div class="fld"><label for="pdQtyVal">' + esc(t("qty")) + '</label><div class="qty">' +
            '<button type="button" id="pdQtyMinus" aria-label="One less">−</button><b id="pdQtyVal">' + pd.qty + "</b>" +
            '<button type="button" id="pdQtyPlus" aria-label="One more">+</button></div></div>' +
          '<div class="receipt" id="pdReceipt"></div>' +
          '<div class="fld"><label for="pdCoupon">' + esc(L("Coupon code (optional)", "رمز الكوبون (اختياري)")) + "</label>" +
            '<div class="coupon-row"><input id="pdCoupon" autocomplete="off" placeholder="' +
              esc(L("e.g. SWEET10", "مثال: SWEET10")) + '">' +
            '<button type="button" class="btn ghost small" id="pdCouponBtn">' + esc(L("Apply", "تطبيق")) + "</button></div>" +
            '<div class="coupon-msg" id="pdCouponMsg" role="status"></div></div>' +
          '<div class="fld"><label for="oName">' + esc(t("yourName")) + '</label><input id="oName" required autocomplete="name" value="' + esc(cust.name || "") + '"></div>' +
          '<div class="fld"><label for="oAddress">' + esc(t("address")) + '</label><textarea id="oAddress" rows="2" required autocomplete="street-address">' + esc(cust.address || "") + "</textarea></div>" +
          '<div class="fld-row"><div class="fld"><label for="oWhatsapp">' + esc(t("whatsapp")) + '</label>' +
            '<input id="oWhatsapp" inputmode="tel" required placeholder="+974 ..." autocomplete="tel" value="' + esc(cust.whatsapp || "") + '"></div>' +
          '<div class="fld"><label for="oEmail">' + esc(t("emailOpt")) + '</label><input id="oEmail" type="email" autocomplete="email" value="' + esc(cust.email || "") + '"></div></div>' +
          '<div class="fld-row"><div class="fld"><label for="oDate">' + esc(L("Delivery date", "تاريخ التوصيل")) + '</label>' +
            '<input id="oDate" type="date"></div>' +
          '<div class="fld"><label for="oSlot">' + esc(L("Delivery time slot", "وقت التوصيل")) + '</label><select id="oSlot">' +
            ["", "10:00–12:00", "12:00–14:00", "14:00–16:00", "16:00–18:00", "18:00–21:00"].map(function (s) {
              return '<option value="' + s + '">' + (s || esc(L("As soon as possible", "في أقرب وقت"))) + "</option>";
            }).join("") + "</select></div></div>" +
          '<div class="fld"><label for="oNotes">' + esc(t("notes")) + '</label><input id="oNotes" placeholder="' +
            esc(L("Message on the cake, allergies, landmark…", "رسالة على الكيكة، حساسية، علامة مميزة…")) + '"></div>' +
          '<button class="btn" id="pdOrderBtn" type="submit" style="width:100%"' + (p.stock <= 0 ? " disabled" : "") + ">" +
            esc(p.stock <= 0 ? t("outStock") : t("placeOrder")) + "</button>" +
          '<p class="hand" style="text-align:center;margin-top:14px">' +
            esc(L("we'll confirm on WhatsApp in minutes!", "سنؤكد عبر واتساب خلال دقائق!")) + "</p>" +
          '<div id="pdSuccess" style="margin-top:18px"></div>' +
        "</form>" +
      "</div></div>" +
    '<section class="related"><div class="sec-head"><span class="hand">' +
      esc(L("goes beautifully with —", "يتناسق بشكل رائع مع —")) + "</span><h2>" +
      esc(L("More from the counter", "المزيد من المنضدة")) + '</h2></div><div class="grid" id="pdRelated"></div></section>';

    var dateEl = $("#oDate");
    if (dateEl) dateEl.min = new Date().toISOString().slice(0, 10);
    $$("#pdThumbs button").forEach(function (b) {
      b.addEventListener("click", function () {
        pd.media = Number(b.dataset.media);
        $("#pdMedia").innerHTML = pdMediaHTML(p, pd.media);
        $$("#pdThumbs button").forEach(function (x) { x.classList.toggle("on", x === b); });
      });
    });
    $("#pdQtyMinus").addEventListener("click", function () { pd.qty = Math.max(1, pd.qty - 1); pd.coupon = null; couponMsg(""); renderPdTotals(); });
    $("#pdQtyPlus").addEventListener("click", function () { pd.qty = Math.min(p.stock || 99, pd.qty + 1); pd.coupon = null; couponMsg(""); renderPdTotals(); });
    $("#pdCouponBtn").addEventListener("click", applyCoupon);
    $("#pdForm").addEventListener("submit", submitPdOrder);
    var related = activeProducts().filter(function (x) { return x.id !== p.id; })
      .sort(function (a, b) { return (b.category === p.category) - (a.category === p.category); }).slice(0, 4);
    $("#pdRelated").innerHTML = related.map(cardHTML).join("");
    renderPdTotals();
  }
  function couponMsg(msg, ok) {
    var el = $("#pdCouponMsg"); if (!el) return;
    el.textContent = msg || ""; el.className = "coupon-msg" + (msg ? (ok ? " ok" : " bad") : "");
  }
  function discountFrom(result, subtotal) {
    if (!result) return 0;
    var d = result.discount != null ? result.discount : (result.amount != null ? result.amount : 0);
    if (d && typeof d === "object") {
      if (d.percent != null) return Math.round(subtotal * Number(d.percent) / 100);
      d = d.amount != null ? d.amount : 0;
    }
    if (result.percent != null) return Math.round(subtotal * Number(result.percent) / 100);
    return Math.max(0, Math.min(Number(d) || 0, subtotal));
  }
  async function validateCoupon(code, subtotal) {
    if (typeof Store.validateCoupon === "function") return Store.validateCoupon(code, subtotal);
    // Fallback until the contract method lands: settings.coupons [{code,percent|amount,active,minSubtotal}]
    var list = SETTINGS.coupons || CFG.coupons || [];
    var c = list.filter(function (x) {
      return x && String(x.code).toUpperCase() === code && x.active !== false;
    })[0];
    if (!c) return { ok: false, discount: 0, message: L("That coupon is not valid.", "هذا الكوبون غير صالح.") };
    if (c.minSubtotal && subtotal < Number(c.minSubtotal))
      return { ok: false, discount: 0, message: L("Coupon needs a subtotal of " + money(c.minSubtotal) + ".",
                                                   "يتطلب الكوبون مجموعاً فرعياً قدره " + money(c.minSubtotal) + ".") };
    var discount = c.percent != null ? Math.round(subtotal * Number(c.percent) / 100) : Number(c.amount || 0);
    return { ok: discount > 0, discount: discount,
             message: discount > 0 ? L("Coupon applied — sweet!", "تم تطبيق الكوبون — رائع!")
                                   : L("That coupon gives no discount.", "هذا الكوبون لا يمنح خصماً.") };
  }
  async function applyCoupon() {
    var input = $("#pdCoupon"), code = (input.value || "").trim().toUpperCase();
    if (!code) { pd.coupon = null; couponMsg(L("Type a coupon code first.", "اكتب رمز الكوبون أولاً."), false); renderPdTotals(); return; }
    var btn = $("#pdCouponBtn"); btn.disabled = true;
    try {
      var sub = pd.product.price * pd.qty;
      var r = await validateCoupon(code, sub);
      var discount = r && r.ok ? discountFrom(r, sub) : 0;
      if (r && r.ok && discount > 0) {
        pd.coupon = { code: code, discount: discount };
        couponMsg((r.message || L("Coupon applied — sweet!", "تم تطبيق الكوبون — رائع!")) + " (−" + money(discount) + ")", true);
      } else {
        pd.coupon = null;
        couponMsg((r && r.message) || L("That coupon is not valid.", "هذا الكوبون غير صالح."), false);
      }
    } catch (e) { pd.coupon = null; couponMsg(e.message, false); }
    btn.disabled = false; renderPdTotals();
  }
  async function submitPdOrder(ev) {
    ev.preventDefault();
    var p = pd.product;
    var name = $("#oName").value.trim(), address = $("#oAddress").value.trim(),
        whatsapp = $("#oWhatsapp").value.trim(), email = $("#oEmail").value.trim(),
        notes = $("#oNotes").value.trim(), date = $("#oDate").value, slot = $("#oSlot").value;
    if (!name || !address || !whatsapp) { toast(t("required")); return; }
    var slotNote = date || slot
      ? L("Delivery: ", "التوصيل: ") + [date, slot].filter(Boolean).join(" ") + ". " : "";
    var tt = pdTotals();
    var btn = $("#pdOrderBtn"); btn.disabled = true;
    try {
      var r = await Store.placeOrder({
        productId: p.id, productCode: p.code, productName: p.name, productImage: p.image,
        price: p.price, qty: pd.qty, subtotal: tt.sub, discount: tt.discount,
        couponCode: pd.coupon ? pd.coupon.code : "",
        deliveryFee: tt.fee, total: tt.total, currency: CFG.currency,
        customer: { name: name, address: address, whatsapp: whatsapp, email: email },
        notes: slotNote + notes
      });
      var oid = (r && r.order && r.order.id) || "";
      $("#pdSuccess").innerHTML = '<div class="success-box"><div style="font-size:2rem">🎂</div><h3>' +
        esc(L("Order received!", "تم استلام الطلب!")) + '</h3><p>' +
        esc(L("We will confirm on WhatsApp shortly. Your order number:", "سنؤكد عبر واتساب قريباً. رقم طلبك:")) +
        '</p><p class="oid">' + esc(oid) + '</p><div class="row">' +
        '<a class="btn small" href="track.html?id=' + encodeURIComponent(oid) + "&wa=" + encodeURIComponent(whatsapp) + '">' +
          esc(L("Track my order", "تتبع طلبي")) + "</a>" +
        '<a class="btn ghost small" target="_blank" rel="noopener" href="' +
          waLink(L("Hello Bars of Bliss! I just ordered ", "مرحباً بارز أوف بليس! لقد طلبت ") + p.name +
                 " ×" + pd.qty + (oid ? " (" + oid + ")" : "")) + '">WhatsApp</a></div></div>';
      toast(t("orderDone") + " " + oid);
      $("#pdSuccess").scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (e) { toast(e.message); }
    btn.disabled = false;
  }

  /* ================= CONTACT ================= */
  function initContact() {
    var form = $("#contactForm"); if (!form) return;
    var cust = (typeof Store !== "undefined" && Store.customer) || null;
    if (cust) {
      if ($("#cName") && !$("#cName").value) $("#cName").value = cust.name || "";
      if ($("#cWhatsapp") && !$("#cWhatsapp").value) $("#cWhatsapp").value = cust.whatsapp || "";
      if ($("#cEmail") && !$("#cEmail").value) $("#cEmail").value = cust.email || "";
    }
    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var name = $("#cName").value.trim(), whatsapp = $("#cWhatsapp").value.trim(),
          email = $("#cEmail").value.trim(), text = $("#cText").value.trim();
      if (!name || !text) { toast(t("required")); return; }
      var btn = $("#contactBtn"); btn.disabled = true;
      try {
        await Store.sendMessage({ name: name, whatsapp: whatsapp, email: email, text: text });
        form.reset(); toast(t("msgDone"));
        var done = $("#contactDone");
        if (done) done.innerHTML = '<div class="success-box" style="margin-top:18px"><h3>' +
          esc(L("Message sent 💌", "تم إرسال الرسالة 💌")) + "</h3><p>" + esc(t("msgDone")) + "</p></div>";
      } catch (e) { toast(e.message); }
      btn.disabled = false;
    });
  }

  /* ================= TRACK ================= */
  var STATUS = {
    new:        { en: "Order received",        ar: "تم استلام الطلب",     noteEn: "We have your order and will confirm on WhatsApp.", noteAr: "استلمنا طلبك وسنؤكد عبر واتساب." },
    confirmed:  { en: "Confirmed",             ar: "تم التأكيد",          noteEn: "The kitchen confirmed your order.",                noteAr: "أكد المطبخ طلبك." },
    preparing:  { en: "In the oven",           ar: "في الفرن",            noteEn: "Your bake is being made fresh.",                   noteAr: "يتم تحضير طلبك طازجاً." },
    baking:     { en: "In the oven",           ar: "في الفرن",            noteEn: "Your bake is being made fresh.",                   noteAr: "يتم تحضير طلبك طازجاً." },
    ready:      { en: "Boxed & ready",         ar: "جاهز في العلبة",      noteEn: "Boxed, ribboned and waiting for the driver.",      noteAr: "جاهز في العلبة بانتظار السائق." },
    out_for_delivery: { en: "On its way",      ar: "في الطريق إليك",      noteEn: "The driver has left the kitchen.",                 noteAr: "غادر السائق المطبخ." },
    shipped:    { en: "On its way",            ar: "في الطريق إليك",      noteEn: "The driver has left the kitchen.",                 noteAr: "غادر السائق المطبخ." },
    delivered:  { en: "Delivered",             ar: "تم التوصيل",          noteEn: "Enjoy every bite!",                                noteAr: "استمتع بكل لقمة!" },
    cancelled:  { en: "Cancelled",             ar: "ملغي",                noteEn: "This order was cancelled. Message us on WhatsApp if that is a surprise.", noteAr: "أُلغي هذا الطلب. راسلنا عبر واتساب إن كان ذلك مفاجئاً." }
  };
  var FLOW = ["new", "confirmed", "preparing", "out_for_delivery", "delivered"];
  function statusLabel(s) { var m = STATUS[s]; return m ? L(m.en, m.ar) : String(s || ""); }
  function fmtWhen(iso) {
    if (!iso) return "";
    var d = new Date(iso); if (isNaN(d)) return String(iso);
    return d.toLocaleString(LANG === "ar" ? "ar-QA" : "en-GB",
      { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  }
  function digits(s) { return String(s || "").replace(/\D/g, ""); }
  async function findOrder(id, whatsapp) {
    if (typeof Store.trackOrder === "function") {
      var r = await Store.trackOrder(id, whatsapp);
      return (r && (r.order || r)) || null;
    }
    // Fallbacks before the contract method lands:
    if (typeof Store.myOrders === "function" && Store.customer) {
      try {
        var mine = await Store.myOrders();
        var hit = (mine.orders || []).filter(function (o) { return String(o.id) === String(id); })[0];
        if (hit) return hit;
      } catch (e) { /* fall through */ }
    }
    try { // local mode: orders live in this browser
      var db = JSON.parse(localStorage.getItem("demo-store-" + CFG.slug) || "null");
      if (db && db.orders) {
        return db.orders.filter(function (o) {
          return String(o.id).toLowerCase() === String(id).toLowerCase() &&
            digits(o.customer && o.customer.whatsapp).slice(-8) === digits(whatsapp).slice(-8);
        })[0] || null;
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  function renderTrack(order) {
    var box = $("#trackResult"); if (!box) return;
    if (!order) {
      box.innerHTML = '<div class="empty-note" style="margin-top:24px"><span class="hand">' +
        esc(L("hmm, no box with that number…", "همم، لا توجد علبة بهذا الرقم…")) + "</span>" +
        esc(L("Check the order number and the WhatsApp number you ordered with, then try again — or message us and we will look it up.",
              "تحقق من رقم الطلب ورقم الواتساب الذي طلبت به ثم حاول مجدداً — أو راسلنا وسنبحث عنه.")) +
        '<p style="margin-top:16px"><a class="btn small" target="_blank" rel="noopener" href="' + waLink() + '">WhatsApp · ' +
        esc(phonePretty()) + "</a></p></div>";
      return;
    }
    var items;
    if (Array.isArray(order.timeline) && order.timeline.length) {
      items = order.timeline.map(function (step, i, arr) {
        var key = String(step.status || step.key || step.state || "").toLowerCase();
        var label = step.label || step.title || statusLabel(key) || String(step.status || "");
        if (LANG === "ar" && (step.labelAr || STATUS[key])) label = step.labelAr || STATUS[key].ar;
        var done = step.done != null ? !!step.done : i < arr.length - 1;
        return { label: label, when: step.at || step.time || step.createdAt || "",
                 note: (LANG === "ar" ? (step.noteAr || step.note) : step.note) || "",
                 cls: done ? "done" : (i === arr.length - 1 ? "now" : "") };
      });
    } else if (order.status === "cancelled") {
      items = [
        { label: statusLabel("new"), when: order.createdAt, note: "", cls: "done" },
        { label: statusLabel("cancelled"), when: "", note: L(STATUS.cancelled.noteEn, STATUS.cancelled.noteAr), cls: "now" }
      ];
    } else {
      var at = FLOW.indexOf(order.status); if (at < 0) at = 0;
      items = FLOW.map(function (key, i) {
        return { label: statusLabel(key), when: i === 0 ? order.createdAt : "",
                 note: i === at ? L(STATUS[key].noteEn, STATUS[key].noteAr) : "",
                 cls: i < at ? "done" : (i === at ? "now" : "") };
      });
    }
    box.innerHTML =
      '<div class="track-summary">' +
        "<div><b>" + esc(order.id) + "</b>" + esc(L("Order number", "رقم الطلب")) + "</div>" +
        (order.productName ? "<div><b>" + esc(order.productName) + (order.qty ? " ×" + order.qty : "") + "</b>" +
          esc(L("Your bake", "طلبك")) + "</div>" : "") +
        (order.total != null ? "<div><b>" + money(order.total) + "</b>" + esc(L("Total (pay on delivery)", "الإجمالي (الدفع عند الاستلام)")) + "</div>" : "") +
        "<div><b>" + esc(statusLabel(order.status)) + "</b>" + esc(L("Status", "الحالة")) + "</div>" +
      "</div>" +
      '<ol class="timeline">' + items.map(function (it) {
        return '<li class="' + it.cls + '"><span class="dot">' + (it.cls === "done" ? "✓" : it.cls === "now" ? "●" : "") + "</span>" +
          "<h4>" + esc(it.label) + "</h4>" +
          (it.when ? '<div class="when">' + esc(fmtWhen(it.when)) + "</div>" : "") +
          (it.note ? "<p>" + esc(it.note) + "</p>" : "") + "</li>";
      }).join("") + "</ol>";
  }
  function initTrack() {
    var form = $("#trackForm"); if (!form) return;
    var params = new URLSearchParams(location.search);
    if (params.get("id")) $("#trackId").value = params.get("id");
    if (params.get("wa")) $("#trackWa").value = params.get("wa");
    async function run(ev) {
      if (ev) ev.preventDefault();
      var id = $("#trackId").value.trim(), wa = $("#trackWa").value.trim();
      if (!id || !wa) { toast(L("Type your order number and WhatsApp number.", "اكتب رقم الطلب ورقم الواتساب.")); return; }
      var btn = $("#trackBtn"); btn.disabled = true;
      try { renderTrack(await findOrder(id, wa)); }
      catch (e) {
        $("#trackResult").innerHTML = '<div class="empty-note" style="margin-top:24px">' + esc(e.message) + "</div>";
      }
      btn.disabled = false;
    }
    form.addEventListener("submit", run);
    if (params.get("id") && params.get("wa")) run();
  }

  /* ================= ACCOUNT ================= */
  var acctTab = "login";
  function orderRow(o) {
    return '<div class="order-row">' +
      (o.productImage ? '<img src="' + esc(o.productImage) + '" alt="">' : "") +
      "<div><h4>" + esc(o.productName || t("orderNo")) + (o.qty ? " ×" + o.qty : "") + "</h4>" +
      '<div class="meta">' + esc(o.id) + (o.createdAt ? " · " + esc(fmtWhen(o.createdAt)) : "") + "</div></div>" +
      '<div class="end"><span class="status-pill ' + esc(o.status || "") + '">' + esc(statusLabel(o.status)) + "</span>" +
      (o.total != null ? '<div class="meta" style="margin-top:6px">' + money(o.total) + "</div>" : "") +
      '<div style="margin-top:8px"><a class="btn ghost small" href="track.html?id=' + encodeURIComponent(o.id) +
        "&wa=" + encodeURIComponent((o.customer && o.customer.whatsapp) || "") + '">' +
        esc(L("Track", "تتبع")) + "</a></div></div></div>";
  }
  async function renderAccount() {
    var box = $("#acctWrap"); if (!box) return;
    var cust = (typeof Store !== "undefined" && Store.customer) || null;
    if (!cust) {
      box.innerHTML =
      '<div class="acct-grid"><div class="rv in"><span class="hand">' +
        esc(L("your usual, saved —", "طلبك المعتاد، محفوظ —")) + "</span>" +
        "<h2 style=\"font-size:clamp(1.9rem,4vw,2.7rem)\">" + esc(L("An account makes re-ordering a piece of cake.",
          "الحساب يجعل إعادة الطلب سهلة جداً.")) + "</h2>" +
        '<p style="color:#6B4A33;font-weight:600;margin-top:14px">' + esc(t("guestNote")) + "</p>" +
        '<ul class="tick-list"><li>' + esc(L("Name, address & WhatsApp prefilled at checkout", "الاسم والعنوان والواتساب جاهزة عند الطلب")) + "</li>" +
        "<li>" + esc(L("Every order and its status in one place", "كل طلباتك وحالتها في مكان واحد")) + "</li>" +
        "<li>" + esc(L("Guest checkout always stays open", "الطلب كضيف متاح دائماً")) + "</li></ul></div>" +
      '<div class="acct-card"><div class="acct-tabs">' +
        '<button type="button" id="tabLogin" class="' + (acctTab === "login" ? "on" : "") + '">' + esc(t("login")) + "</button>" +
        '<button type="button" id="tabRegister" class="' + (acctTab === "register" ? "on" : "") + '">' + esc(t("register")) + "</button></div>" +
        (acctTab === "login"
          ? '<form id="loginForm"><div class="fld"><label for="liEmail">' + esc(t("email")) + '</label>' +
            '<input id="liEmail" type="email" required autocomplete="email"></div>' +
            '<div class="fld"><label for="liPassword">' + esc(t("password")) + '</label>' +
            '<input id="liPassword" type="password" required autocomplete="current-password"></div>' +
            '<button class="btn" type="submit" style="width:100%">' + esc(t("login")) + "</button></form>"
          : '<form id="registerForm">' +
            '<div class="fld"><label for="rgName">' + esc(t("yourName")) + '</label><input id="rgName" required autocomplete="name"></div>' +
            '<div class="fld"><label for="rgEmail">' + esc(t("email")) + '</label><input id="rgEmail" type="email" required autocomplete="email"></div>' +
            '<div class="fld"><label for="rgWhatsapp">' + esc(t("whatsapp")) + '</label><input id="rgWhatsapp" required inputmode="tel" placeholder="+974 ..." autocomplete="tel"></div>' +
            '<div class="fld"><label for="rgAddress">' + esc(t("address")) + '</label><textarea id="rgAddress" required rows="2" autocomplete="street-address"></textarea></div>' +
            '<div class="fld"><label for="rgPassword">' + esc(t("password")) + ' (6+)</label><input id="rgPassword" type="password" required minlength="6" autocomplete="new-password"></div>' +
            '<button class="btn" type="submit" style="width:100%">' + esc(t("register")) + "</button></form>") +
      "</div></div>";
      $("#tabLogin").addEventListener("click", function () { acctTab = "login"; renderAccount(); });
      $("#tabRegister").addEventListener("click", function () { acctTab = "register"; renderAccount(); });
      var lf = $("#loginForm"), rf = $("#registerForm");
      if (lf) lf.addEventListener("submit", async function (ev) {
        ev.preventDefault();
        try { await Store.loginCustomer($("#liEmail").value.trim(), $("#liPassword").value); toast(t("welcome") + "!"); renderAccount(); }
        catch (e) { toast(e.message); }
      });
      if (rf) rf.addEventListener("submit", async function (ev) {
        ev.preventDefault();
        try {
          await Store.registerCustomer({ name: $("#rgName").value.trim(), email: $("#rgEmail").value.trim(),
            whatsapp: $("#rgWhatsapp").value.trim(), address: $("#rgAddress").value.trim(),
            password: $("#rgPassword").value });
          toast(t("accountDone")); renderAccount();
        } catch (e) { toast(e.message); }
      });
      return;
    }
    box.innerHTML =
    '<div class="acct-grid"><div class="acct-card"><span class="hand">' +
      esc(L("hello again —", "أهلاً بعودتك —")) + "</span>" +
      "<h2 style=\"font-size:1.9rem;margin-bottom:16px\">" + esc(t("welcome")) + ", " + esc(cust.name) + "</h2>" +
      '<div class="profile-line"><b>' + esc(t("email")) + "</b><span>" + esc(cust.email) + "</span></div>" +
      '<div class="profile-line"><b>WhatsApp</b><span>' + esc(cust.whatsapp || "—") + "</span></div>" +
      '<div class="profile-line"><b>' + esc(t("address")) + "</b><span>" + esc(cust.address || "—") + "</span></div>" +
      '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:22px">' +
        '<a class="btn small" href="shop.html">' + esc(L("Order something sweet", "اطلب شيئاً حلواً")) + "</a>" +
        '<button type="button" class="btn ghost small" id="logoutBtn">' + esc(t("logout")) + "</button></div></div>" +
    '<div><h2 style="font-size:1.7rem;margin-bottom:20px">' + esc(t("myOrders")) + '</h2><div id="myOrders">' +
      esc(L("Loading your orders…", "جارٍ تحميل طلباتك…")) + "</div></div></div>";
    $("#logoutBtn").addEventListener("click", function () { Store.customerLogout(); acctTab = "login"; renderAccount(); });
    try {
      var r = await Store.myOrders();
      var orders = (r && r.orders) || [];
      $("#myOrders").innerHTML = orders.length ? orders.map(orderRow).join("")
        : '<div class="empty-note"><span class="hand">' + esc(L("no crumbs yet…", "لا فتات بعد…")) + "</span>" +
          esc(t("noOrders")) + '<p style="margin-top:16px"><a class="btn small" href="shop.html">' +
          esc(L("See today's counter", "شاهد تشكيلة اليوم")) + "</a></p></div>";
    } catch (e) {
      $("#myOrders").innerHTML = '<div class="empty-note">' + esc(e.message) + "</div>";
    }
  }

  /* ---------- dispatch + boot ---------- */
  function renderPage() {
    if (page === "shop") renderShop();
    else if (page === "product") renderProduct();
    else if (page === "account") renderAccount();
    watchReveals();
  }
  async function init() {
    var data = null;
    try { data = await detectMode(); } catch (e) { /* demo defaults below */ }
    try {
      var fresh = await Store.getStore(); // contract: {products, settings, categories?}
      if (fresh && (fresh.products || fresh.settings)) data = fresh;
    } catch (e) { /* keep detectMode data */ }
    if (data) {
      PRODUCTS = data.products || [];
      SETTINGS = data.settings || SETTINGS;
      CATEGORIES = categoryNames(data.categories || SETTINGS.categories || CFG.categories || []);
    }
    if (!PRODUCTS.length) PRODUCTS = CFG.products || [];
    wireChrome();
    if (page === "shop") initShop();
    if (page === "contact") initContact();
    if (page === "track") initTrack();
    applyLang();       // renders dynamic sections in the saved language
    checkPaused();
    watchReveals();
  }
  document.addEventListener("DOMContentLoaded", init);
})();
