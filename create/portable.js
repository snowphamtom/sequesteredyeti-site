// Portable character file + share card link for /create/.
// Added by Create. Works on index.html (editor) and card.html (read-only card).
// Everything runs in the browser; nothing is sent to a server.
(function () {
  "use strict";
  var SCHEMA = "sequesteredyeti.create.character";
  var VERSION = 1;
  var PAGE = document.documentElement.getAttribute("data-create-page") || "editor";

  function fields() { return Object.keys(blankFig()); }

  function whenReady(fn) {
    if (document.documentElement.dataset.ready === "1") { fn(); return; }
    var t = setInterval(function () {
      if (document.documentElement.dataset.ready === "1") { clearInterval(t); fn(); }
      else if (/^ERR/.test(document.title)) { clearInterval(t); }
    }, 50);
  }

  function cleanFig(src) {
    var base = blankFig();
    var out = {};
    if (!src || typeof src !== "object") src = {};
    fields().forEach(function (k) {
      var v = src[k];
      if (k === "preset") {
        out[k] = (v === null || v === undefined) ? null : ((typeof v === "number" && v % 1 === 0 && v >= 0 && v < presets.length) ? v : base[k]);
      } else if (Object.prototype.hasOwnProperty.call(src, k) && typeof v === typeof base[k] && !(typeof v === "number" && !isFinite(v))) {
        out[k] = v;
      } else {
        out[k] = base[k];
      }
    });
    return out;
  }

  function cleanName(n) {
    n = typeof n === "string" ? n.replace(/\s+/g, " ").trim() : "";
    return n.slice(0, 60);
  }

  // The portable record: schema version, every choice (both mannequins + which one is selected), name, timestamp.
  function snapshot(name) {
    readForm();
    return {
      schema: SCHEMA,
      schemaVersion: VERSION,
      name: cleanName(name),
      savedAt: new Date().toISOString(),
      choices: {
        active: active === 1 ? 1 : 0,
        figures: [0, 1].map(function (i) {
          var o = {};
          fields().forEach(function (k) { o[k] = figs[i][k]; });
          return o;
        })
      }
    };
  }

  function validate(rec) {
    if (!rec || typeof rec !== "object") return "That file is not a character file.";
    if (rec.schema !== SCHEMA) return "That file is not a /create/ character file.";
    if (rec.schemaVersion !== VERSION) return "That character file uses a version this page does not read (" + String(rec.schemaVersion) + ").";
    if (!rec.choices || !Array.isArray(rec.choices.figures) || rec.choices.figures.length < 2) return "That character file is missing its choices.";
    return "";
  }

  function apply(rec) {
    var a = rec.choices.active === 1 ? 1 : 0;
    for (var i = 0; i < 2; i++) {
      var c = cleanFig(rec.choices.figures[i]);
      fields().forEach(function (k) { figs[i][k] = c[k]; });
    }
    active = a;
    writeForm();
    resetCycleAttempt();
    updateSpec();
    draw();
  }

  // Choices only (no name/time), for comparing round trips.
  function choicesOnly() {
    var s = snapshot("");
    return JSON.stringify(s.choices);
  }

  function b64urlEncode(str) {
    var bytes = new TextEncoder().encode(str), bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlDecode(s) {
    s = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function cardUrl(rec) {
    var slim = { schema: rec.schema, schemaVersion: rec.schemaVersion, name: rec.name, savedAt: rec.savedAt, choices: rec.choices };
    return new URL("card.html#" + b64urlEncode(JSON.stringify(slim)), location.href).href;
  }

  function readHash() {
    var h = location.hash.replace(/^#/, "");
    if (!h) return { empty: true };
    if (h.indexOf("c=") === 0) h = h.slice(2);
    try { return { rec: JSON.parse(b64urlDecode(h)) }; }
    catch (e) { return { error: "This card link could not be read." }; }
  }

  function slug(n) {
    n = cleanName(n).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return n || "character";
  }

  function download(filename, text, type) {
    var b = new Blob([text], { type: type });
    var u = URL.createObjectURL(b);
    var a = document.createElement("a");
    a.href = u; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    trackUrl(u);
  }

  function copyTextSafe(t) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return copyFallback(t); });
    }
    return Promise.resolve(copyFallback(t));
  }

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  // ---------- labels for the card stats ----------
  function optLabel(id, v) {
    var sel = document.getElementById(id);
    if (sel) for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === v) return sel.options[i].textContent;
    return String(v);
  }
  var FINISH_NAMES = { white: "White", chrome: "Chrome", titanium: "Gunmetal", ceramic: "Ceramic", black: "Black" };

  function figureStats(f) {
    var rows = [
      ["Look", f.preset == null ? "Blank figure" : (presets[f.preset] ? presets[f.preset].name : "Blank figure")],
      ["Helmet", optLabel("helmet", f.helmet)],
      ["Chest", optLabel("chest", f.chest)],
      ["Finish", "Finish " + (FINISH_NAMES[f.finish] || f.finish)],
      ["Accent", f.color],
      ["Weapon", optLabel("weapon", f.weapon)],
      ["Wear", String(f.wear)],
      ["Cracks", String(f.crack)],
      ["Armor glow", String(f.glow)],
      ["Weapon length", String(f.wLen)],
      ["Battle damage", String(f.wWear)],
      ["Weapon glow", String(f.wGlow)],
      ["Muscle", String(f.mus)],
      ["Height", String(f.height)],
      ["Words", (f.desc || "").trim() || "none"]
    ];
    return rows;
  }

  // ---------- editor UI ----------
  function buildEditor() {
    var host = document.querySelector(".bottom .panel:last-of-type") || document.querySelector(".bottom");
    var box = el("div", { "class": "control portable", id: "portableBox" });
    box.appendChild(el("div", { "class": "label" }, "Character file and share card"));
    var nameRow = el("label", { "class": "portable-name", "for": "charName" }, "Character name");
    var name = el("input", { type: "text", id: "charName", maxlength: "60", placeholder: "Name this character", autocomplete: "off" });
    box.appendChild(nameRow); box.appendChild(name);
    var row1 = el("div", { "class": "portable-row" });
    var save = el("button", { type: "button", "class": "btn", id: "saveCharFile" }, "Save character file");
    var load = el("button", { type: "button", "class": "btn btn-ghost", id: "loadCharFile" }, "Load character file");
    var file = el("input", { type: "file", id: "charFileInput", accept: "application/json,.json", hidden: "" });
    row1.appendChild(save); row1.appendChild(load); row1.appendChild(file);
    var row2 = el("div", { "class": "portable-row" });
    var share = el("button", { type: "button", "class": "btn", id: "shareCardLink" }, "Share card link");
    row2.appendChild(share);
    var link = el("input", { type: "text", id: "shareLinkOut", readonly: "", "aria-label": "Share card link", hidden: "" });
    var note = el("div", { "class": "note", id: "portableNote", "aria-live": "polite" });
    box.appendChild(row1); box.appendChild(row2); box.appendChild(link); box.appendChild(note);
    host.appendChild(box);

    save.addEventListener("click", function () {
      var rec = snapshot(name.value);
      download(slug(rec.name) + ".character.json", JSON.stringify(rec, null, 2) + "\n", "application/json");
      note.textContent = "Saved the character file.";
    });
    load.addEventListener("click", function () { file.value = ""; file.click(); });
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      if (!f) return;
      f.text().then(function (t) {
        var rec;
        try { rec = JSON.parse(t); } catch (e) { note.textContent = "That file is not readable JSON."; return; }
        var err = validate(rec);
        if (err) { note.textContent = err; return; }
        whenReady(function () {
          apply(rec);
          name.value = cleanName(rec.name);
          note.textContent = "Loaded " + (cleanName(rec.name) || "the character") + " from the file.";
        });
      }, function () { note.textContent = "That file could not be read."; });
    });
    share.addEventListener("click", function () {
      var rec = snapshot(name.value);
      var url = cardUrl(rec);
      link.hidden = false; link.value = url;
      copyTextSafe(url).then(function (ok) {
        note.textContent = ok ? "Card link copied. Anyone who opens it sees this character." : "Card link ready below. Copy it from the box.";
        if (!ok) { link.focus(); link.select(); }
      });
    });

    // A card link can also be opened in the editor: index.html#<data> or index.html?c=<data>
    function fromUrl() {
      var q = new URLSearchParams(location.search).get("c");
      var h = location.hash.replace(/^#/, "");
      var data = q || (h && h.indexOf("c=") === 0 ? h.slice(2) : h);
      if (!data) return;
      var rec;
      try { rec = JSON.parse(b64urlDecode(data)); } catch (e) { note.textContent = "This character link could not be read."; return; }
      var err = validate(rec);
      if (err) { note.textContent = err; return; }
      whenReady(function () { apply(rec); name.value = cleanName(rec.name); note.textContent = "Loaded " + (cleanName(rec.name) || "the character") + " from the link."; });
    }
    fromUrl();
    window.addEventListener("hashchange", fromUrl);
  }

  // ---------- card UI ----------
  function buildCard() {
    var status = document.getElementById("cardStatus");
    var stats = document.getElementById("cardStats");
    var title = document.getElementById("cardName");
    var meta = document.getElementById("cardMeta");
    var copyBtn = document.getElementById("copyCardLink");
    var openBtn = document.getElementById("openInEditor");
    var current = null;

    function showMessage(msg) {
      status.textContent = msg;
      status.hidden = false;
      stats.innerHTML = "";
    }

    function render() {
      var r = readHash();
      if (r.empty) { showMessage("No character in this link. Make one on the Create page and use Share card link."); return; }
      if (r.error) { showMessage(r.error); return; }
      var err = validate(r.rec);
      if (err) { showMessage(err); return; }
      whenReady(function () {
        apply(r.rec);
        current = r.rec;
        status.hidden = true;
        var nm = cleanName(r.rec.name);
        title.textContent = nm || "Untitled character";
        document.title = (nm || "Character") + " — Create card";
        var d = new Date(r.rec.savedAt);
        meta.textContent = isNaN(d.getTime()) ? "" : "Saved " + d.toLocaleString();
        stats.innerHTML = "";
        [0, 1].forEach(function (i) {
          var col = el("section", { "class": "card-fig" + (r.rec.choices.active === i ? " selected" : "") });
          col.appendChild(el("h2", {}, (i ? "Right · pointing" : "Left · hand on hip") + (r.rec.choices.active === i ? " · selected" : "")));
          var dl = el("dl", {});
          figureStats(figs[i]).forEach(function (row) {
            dl.appendChild(el("dt", {}, row[0]));
            var dd = el("dd", {}, row[1]);
            if (row[0] === "Accent") {
              var sw = el("span", { "class": "swatch", "aria-hidden": "true" });
              if (/^#[0-9a-f]{3,8}$/i.test(row[1])) sw.style.background = row[1];
              dd.insertBefore(sw, dd.firstChild);
            }
            dl.appendChild(dd);
          });
          col.appendChild(dl);
          stats.appendChild(col);
        });
        if (openBtn) openBtn.href = "index.html#" + location.hash.replace(/^#/, "");
        document.documentElement.dataset.cardReady = "1";
      });
    }

    copyBtn.addEventListener("click", function () {
      copyTextSafe(location.href).then(function (ok) {
        status.hidden = false;
        status.textContent = ok ? "Link copied." : "Copy failed. Copy the address from the address bar.";
        if (current && ok) setTimeout(function () { status.hidden = true; }, 2500);
      });
    });
    window.addEventListener("hashchange", render);
    render();
  }

  window.CreatePortable = { snapshot: snapshot, apply: apply, validate: validate, choicesOnly: choicesOnly, cardUrl: cardUrl, b64urlEncode: b64urlEncode, b64urlDecode: b64urlDecode };

  if (PAGE === "card") buildCard(); else buildEditor();
})();
