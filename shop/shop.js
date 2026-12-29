/* Shop client. Original code. Reads shop/catalog.json and shop/paid.json only.
   Delivery: a paid Stripe Checkout return carries ?session_id=... . The client hashes it,
   finds matching entries in /shop/paid.json, unwraps each item key with a key derived by
   HKDF-SHA-256 from the raw session id, then decrypts the item's AES-256-GCM file. */
(function () {
  "use strict";
  var LEDGER = "/shop/paid.json";
  var CATALOG = "/shop/catalog.json";
  var WRAP_SALT = "sy-shop-v1";
  var POLL_MS = 5000, POLL_LIMIT = 36;
  var $ = function (id) { return document.getElementById(id); };
  var enc = new TextEncoder();

  function b64uToBytes(s) {
    s = String(s).replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  function sha256Hex(text) {
    return crypto.subtle.digest("SHA-256", enc.encode(text)).then(hex);
  }
  // Schema sy-shop/paid/v1 (SHOP_LEDGER_SCHEMA): entries keyed by sha256(session_id) hex.
  // Wrap key = HKDF-SHA-256(ikm = UTF-8 session_id, salt = UTF-8 "sy-shop-v1", info = UTF-8 item id), 256 bits.
  // wrapped_key = base64(AES-256-GCM ciphertext || 16-byte tag), iv in entry.iv, additionalData = UTF-8 item id.
  function unwrapKey(sessionId, itemId, w) {
    return crypto.subtle.importKey("raw", enc.encode(sessionId), "HKDF", false, ["deriveKey"]).then(function (base) {
      return crypto.subtle.deriveKey(
        { name: "HKDF", hash: "SHA-256", salt: enc.encode(WRAP_SALT), info: enc.encode(itemId) },
        base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    }).then(function (wrapKey) {
      return crypto.subtle.decrypt(
        { name: "AES-GCM", iv: b64uToBytes(w.iv), additionalData: enc.encode(itemId) }, wrapKey, b64uToBytes(w.wrapped_key));
    }).then(function (raw) {
      return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
    });
  }
  // File ciphertext = AES-256-GCM(file key, iv = item.file_iv, plaintext, additionalData = UTF-8 item id).
  function decryptFile(item, key) {
    return fetch("/" + String(item.file).replace(/^\//, ""), { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("file missing");
      return r.arrayBuffer();
    }).then(function (buf) {
      return crypto.subtle.decrypt(
        { name: "AES-GCM", iv: b64uToBytes(item.file_iv), additionalData: enc.encode(item.id) }, key, buf);
    });
  }
  function safeStripe(url) {
    try { var u = new URL(url); return u.protocol === "https:" && u.hostname === "buy.stripe.com"; } catch (e) { return false; }
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function say(text, kind) {
    var s = $("status");
    if (!s) return;
    s.textContent = text || "";
    s.className = "status" + (kind ? " " + kind : "");
  }

  var state = { catalog: null, unlocked: {} };

  function buyControl(item) {
    if (item.price_link && safeStripe(item.price_link)) {
      var a = el("a", "btn primary", "Buy");
      a.href = item.price_link;
      a.rel = "noopener";
      return a;
    }
    var b = el("button", "btn", "Coming soon");
    b.type = "button";
    b.disabled = true;
    b.title = "Not on sale yet";
    return b;
  }

  function downloadControl(item) {
    var got = state.unlocked[item.id];
    if (!got) return null;
    var a = el("a", "btn dl", "Download");
    a.href = got.url;
    a.download = got.name;
    return a;
  }

  function renderActions(host, item) {
    host.textContent = "";
    var d = downloadControl(item);
    if (d) host.appendChild(d);
    else if (!item.preview_only) { var l = el("button", "btn", "Locked"); l.type = "button"; l.disabled = true; host.appendChild(l); }
    host.appendChild(buyControl(item));
    var v = el("a", "btn", "View");
    v.href = item.og;
    host.appendChild(v);
  }

  function refreshActions() {
    document.querySelectorAll("[data-actions-for]").forEach(function (host) {
      var item = state.catalog.items.find(function (it) { return it.id === host.getAttribute("data-actions-for"); });
      if (item) renderActions(host, item);
    });
  }

  function card(item) {
    var c = el("article", "card");
    c.setAttribute("data-group", item.group);
    c.setAttribute("data-item", item.id);
    var pic = el("a", "pic");
    pic.href = item.og;
    pic.setAttribute("aria-label", "View " + item.title);
    var img = el("img");
    img.src = item.preview; img.alt = item.title; img.loading = "lazy"; img.decoding = "async";
    pic.appendChild(img);
    var body = el("div", "body");
    body.appendChild(el("span", "kind", item.group + (item.preview_only ? " · preview only" : "")));
    body.appendChild(el("h3", null, item.title));
    body.appendChild(el("p", null, item.description || ""));
    if (item.note) body.appendChild(el("p", null, item.note));
    var actions = el("div", "actions");
    actions.setAttribute("data-actions-for", item.id);
    renderActions(actions, item);
    body.appendChild(actions);
    c.appendChild(pic); c.appendChild(body);
    return c;
  }

  function renderGrid() {
    var grid = $("grid");
    if (!grid) return;
    grid.textContent = "";
    state.catalog.items.forEach(function (it) { grid.appendChild(card(it)); });
  }

  function renderDetail() {
    var host = $("detail");
    if (!host) return;
    var id = host.getAttribute("data-item");
    var item = state.catalog.items.find(function (it) { return it.id === id; });
    if (!item) { say("This item is not in the shop catalog.", "warn"); return; }
    document.title = item.title + " · Shop · Sequestered Yeti";
    $("d-title").textContent = item.title;
    $("d-kind").textContent = item.group + (item.preview_only ? " · preview only" : "");
    $("d-desc").textContent = item.description || "";
    $("d-note").textContent = item.note || "";
    $("d-img").src = item.preview;
    $("d-img").alt = item.title;
    var actions = $("d-actions");
    actions.setAttribute("data-actions-for", item.id);
    renderActions(actions, item);
    var v = actions.querySelector('a.btn[href="' + item.og + '"]');
    if (v) { v.textContent = "Back to the shop"; v.href = "/shop/"; }
  }

  function renderCoins() {
    var host = $("coins");
    if (!host) return;
    host.textContent = "";
    (state.catalog.coin_packs || []).forEach(function (p) {
      var c = el("div", "coin");
      c.appendChild(el("b", null, p.title));
      c.appendChild(el("small", null, Number(p.coins).toLocaleString("en-US") + " Spades coins · $" + p.price_usd));
      if (safeStripe(p.link)) {
        var a = el("a", "btn primary", "Buy " + p.title);
        a.href = p.link; a.rel = "noopener";
        c.appendChild(a);
      }
      host.appendChild(c);
    });
  }

  function setupFilters() {
    var bar = $("filters");
    if (!bar) return;
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-filter]");
      if (!b) return;
      var f = b.getAttribute("data-filter");
      bar.querySelectorAll("button[data-filter]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      document.querySelectorAll("#grid .card").forEach(function (c) {
        c.hidden = !(f === "all" || c.getAttribute("data-group") === f);
      });
    });
  }

  function loadLedger() {
    return fetch(LEDGER + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("ledger unavailable");
      return r.json();
    });
  }

  function tryUnlock(sessionId) {
    return Promise.all([sha256Hex(sessionId), loadLedger()]).then(function (res) {
      var h = res[0], ledger = res[1];
      // ledger.entries is an object keyed by sha256(session_id) hex.
      var entries = ledger.entries || {}, e = Object.prototype.hasOwnProperty.call(entries, h) ? entries[h] : null;
      var grants = [];
      if (e && typeof e === "object") {
        if (typeof e.item === "string" && typeof e.wrapped_key === "string" && typeof e.iv === "string")
          grants.push({ item: e.item, wrapped_key: e.wrapped_key, iv: e.iv });
        (Array.isArray(e.unlocks) ? e.unlocks : []).forEach(function (u) {
          if (u && typeof u.item === "string" && typeof u.wrapped_key === "string" && typeof u.iv === "string") grants.push(u);
        });
      }
      if (!grants.length) return { found: 0, opened: 0 };
      var opened = 0;
      return grants.reduce(function (chain, g) {
        return chain.then(function () {
          var item = state.catalog.items.find(function (it) { return it.id === g.item; });
          if (!item || !item.file || !item.file_iv) return;
          if (state.unlocked[item.id]) { opened++; return; }
          return unwrapKey(sessionId, g.item, g).then(function (key) { return decryptFile(item, key); }).then(function (plain) {
            var blob = new Blob([plain], { type: item.mime || "application/octet-stream" });
            state.unlocked[item.id] = { url: URL.createObjectURL(blob), name: item.name || (item.id + ".bin") };
            opened++;
          }).catch(function () { /* stays locked */ });
        });
      }, Promise.resolve()).then(function () { return { found: grants.length, opened: opened }; });
    });
  }

  function handleReturn() {
    var qs = new URLSearchParams(location.search);
    var sid = qs.get("session_id");
    if (!sid) {
      try { sid = sessionStorage.getItem("shop.session") || ""; } catch (e) { sid = ""; }
      if (!sid) return Promise.resolve();
    } else {
      try { sessionStorage.setItem("shop.session", sid); } catch (e) {}
      qs.delete("session_id");
      var rest = qs.toString();
      history.replaceState(null, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    }
    if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(sid)) {
      say("That order reference is not valid. Nothing was unlocked.", "warn");
      return Promise.resolve();
    }
    var tries = 0;
    say("Checking your order…");
    function attempt() {
      tries++;
      return tryUnlock(sid).then(function (r) {
        if (r.opened > 0) {
          refreshActions();
          say("Thank you. Your download is ready on its item.", "ok");
          return;
        }
        if (r.found > 0) {
          say("Your order was found, but the file would not open. Nothing was unlocked.", "warn");
          return;
        }
        if (tries < POLL_LIMIT) {
          say("Payment confirming… this page checks again by itself for a few minutes.");
          return new Promise(function (ok) { setTimeout(ok, POLL_MS); }).then(attempt);
        }
        say("No paid order matches this return yet. If you just paid, reload this page in a few minutes. Nothing was unlocked.", "warn");
      }).catch(function () {
        say("The order record could not be read. Nothing was unlocked.", "warn");
      });
    }
    return attempt();
  }

  fetch(CATALOG, { cache: "no-cache" }).then(function (r) {
    if (!r.ok) throw new Error("catalog unavailable");
    return r.json();
  }).then(function (cat) {
    state.catalog = cat;
    renderGrid(); renderDetail(); renderCoins(); setupFilters();
    return handleReturn();
  }).catch(function () {
    say("The shop catalog could not be loaded. Please reload.", "warn");
  });
})();
