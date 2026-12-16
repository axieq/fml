/*
  site.js — общий движок сайта [FML] FAMALY. Без сборки, работает и с диска (file://), и на GitHub Pages.

  Каждая страница подключает в конце <body>, именно в таком порядке (пути — с префиксом из data-root):
    data/config.js    → window.CONFIG
    data/schedule.js  → window.SCHEDULE
    data/pages.js     → window.PAGES
    i18n/common.js    → window.I18N_COMMON
    assets/schedule-core.js → window.ScheduleCore (расчёт расписания; без него — «уточни в чате»)
    <папка>/text.js   → window.PAGE_TEXT   (только у страниц с текстом; свой у каждой)
    assets/site.js    (этот файл)

  <body data-root="./" | "../"  data-page="<id из PAGES>">
  Английский текст страницы — прямо в HTML (элементы с data-i18n="ключ"); переводы — в PAGE_TEXT[язык][ключ].
  Любой из файлов данных может быть сломан — сайт не падает, а показывает английский / «уточни в чате».
  ?lang=ru — принудительный язык, ?debug — предупреждения о пропущенных переводах в консоль.
*/
(function () {
  "use strict";

  var LANGS = ["en", "ru"];
  var LANG_NAMES = { en: "EN", ru: "RU" };
  var LANG_ALIASES = { kk: "ru", ky: "ru", be: "ru", uz: "ru", tg: "ru" };
  var LOCALES = { en: "en-GB", ru: "ru-RU" };
  var STALE_DAYS = 21;
  var DAY_ISO = /^\d{4}-\d{2}-\d{2}$/;

  var html = document.documentElement;
  var body = document.body;
  var root = body.getAttribute("data-root") || "./";
  var pageId = body.getAttribute("data-page") || "";
  var debug = /[?&]debug\b/.test(location.search);

  function obj(name) {
    var v = window[name];
    return v && typeof v === "object" ? v : null;
  }
  var CONFIG = obj("CONFIG") || {};
  var SCHEDULE = obj("SCHEDULE");
  var PAGES = Array.isArray(window.PAGES) ? window.PAGES : [];
  var COMMON = obj("I18N_COMMON") || {};
  var PAGE_TEXT = obj("PAGE_TEXT") || {};

  function warn(msg) { if (debug && window.console) console.warn("[site] " + msg); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fill(str, vars) {
    return String(str).replace(/\{(\w+)\}/g, function (_, k) { return vars && k in vars ? vars[k] : "{" + k + "}"; });
  }
  function pick(map, lang) {
    if (!map || typeof map !== "object") return "";
    return map[lang] != null ? map[lang] : (map.en != null ? map.en : "");
  }

  /* ---------- язык ---------- */
  var lang = (function () {
    var m = location.search.match(/[?&]lang=([a-z]{2})\b/);
    if (m && LANGS.indexOf(m[1]) >= 0) return m[1];
    try {
      var saved = localStorage.getItem("lang");
      if (LANGS.indexOf(saved) >= 0) return saved;
    } catch (e) { /* file:// в некоторых браузерах */ }
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
    for (var i = 0; i < list.length; i++) {
      var code = String(list[i]).slice(0, 2).toLowerCase();
      if (LANGS.indexOf(code) >= 0) return code;
      if (LANG_ALIASES[code]) return LANG_ALIASES[code];
    }
    return "en";
  })();

  function t(key, vars) {
    var dict = COMMON[lang] || {};
    var s = dict[key];
    if (s == null) {
      if (lang !== "en") warn("нет перевода common[" + lang + "][" + key + "]");
      s = (COMMON.en || {})[key];
    }
    if (s == null) { warn("нет ключа common.en[" + key + "]"); s = key; }
    return fill(s, vars);
  }

  /* ---------- тексты страницы ---------- */
  var enCache = [];
  function applyPageText() {
    var els = document.querySelectorAll("[data-i18n]");
    var dict = PAGE_TEXT[lang] || {};
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.__en == null) { el.__en = el.tagName === "TITLE" ? el.textContent : el.innerHTML; enCache.push(el); }
      var key = el.getAttribute("data-i18n");
      var val = lang === "en" ? null : dict[key];
      if (lang !== "en" && val == null) warn("нет перевода " + lang + "[" + key + "]");
      var out = val != null ? String(val) : el.__en;
      if (el.tagName === "TITLE") el.textContent = out; else el.innerHTML = out;
    }
    html.setAttribute("lang", lang);
  }

  /* ---------- ссылки: всегда несут ?lang ---------- */
  function withLang(href) {
    var clean = href.replace(/([?&])lang=[a-z]{2}&?/, "$1").replace(/[?&]$/, "");
    var hash = "";
    var h = clean.indexOf("#");
    if (h >= 0) { hash = clean.slice(h); clean = clean.slice(0, h); }
    return clean + (clean.indexOf("?") >= 0 ? "&" : "?") + "lang=" + lang + hash;
  }
  function tagLinks() {
    var links = document.querySelectorAll("a[href]");
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      var base = a.getAttribute("data-href");
      if (base == null) { base = a.getAttribute("href"); a.setAttribute("data-href", base); }
      if (/^(#|[a-z]+:|\/\/)/i.test(base) || /\.ics$/i.test(base)) continue;
      a.setAttribute("href", withLang(base));
    }
  }

  /* ---------- шапка, подвал, карточки ---------- */
  function renderHeader() {
    var box = document.getElementById("site-header");
    if (!box) return;
    var nav = "";
    for (var i = 0; i < PAGES.length; i++) {
      var p = PAGES[i];
      if (!p || !p.nav || !p.path) continue;
      nav += '<a href="' + esc(root + p.path) + '"' + (p.id === pageId ? ' aria-current="page"' : "") + ">" + esc(pick(p.short || p.title, lang)) + "</a>";
    }
    var btns = "";
    for (var j = 0; j < LANGS.length; j++) {
      var l = LANGS[j];
      btns += '<button type="button" data-lang="' + l + '" aria-pressed="' + (l === lang) + '">' + LANG_NAMES[l] + "</button>";
    }
    box.innerHTML =
      '<div class="wrap">' +
        '<a class="brand" href="' + esc(root + "index.html") + '">' +
          '<img src="' + esc(root + "assets/img/emblem.svg") + '" alt="" width="40" height="40">' +
          '<span class="brand-name"><span class="brand-tag">[' + esc(CONFIG.tag || "FML") + "]</span> " + esc(CONFIG.name || "FAMALY") +
            (CONFIG.state ? "<small>" + esc(t("brand.state", { state: CONFIG.state })) + "</small>" : "") +
          "</span>" +
        "</a>" +
        (nav ? '<nav class="nav" aria-label="Menu">' + nav + "</nav>" : "") +
        '<div class="lang" role="group" aria-label="Language">' + btns + "</div>" +
      "</div>";
    var buttons = box.querySelectorAll("button[data-lang]");
    for (var k = 0; k < buttons.length; k++) buttons[k].addEventListener("click", onLangClick);
  }

  function onLangClick(e) {
    var l = e.currentTarget.getAttribute("data-lang");
    if (LANGS.indexOf(l) < 0 || l === lang) return;
    lang = l;
    try { localStorage.setItem("lang", l); } catch (err) { /* ничего */ }
    try { history.replaceState(null, "", withLang(location.pathname + location.search + location.hash)); } catch (err) { /* file:// */ }
    renderAll();
  }

  function fmtDay(dayIso) {
    if (!DAY_ISO.test(dayIso || "")) return "";
    try {
      return new Intl.DateTimeFormat(LOCALES[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
        .format(new Date(dayIso + "T00:00:00Z"));
    } catch (e) { return dayIso; }
  }

  function renderFooter() {
    var box = document.getElementById("site-footer");
    if (!box) return;
    var checked = fmtDay(CONFIG.checked);
    box.innerHTML = '<div class="wrap">' +
      (checked ? "<p>" + esc(t("footer.checked", { date: checked })) + "</p>" : "") +
      "<p>" + esc(t("footer.fan")) + "</p></div>";
  }

  function renderGuides() {
    var box = document.getElementById("guides");
    if (!box) return;
    var out = "";
    for (var i = 0; i < PAGES.length; i++) {
      var p = PAGES[i];
      if (!p || p.id === "home") continue;
      var inner =
        '<span class="g-icon" aria-hidden="true">' + esc(p.icon || "❄️") + "</span>" +
        '<span class="g-title">' + esc(pick(p.title, lang)) + "</span>" +
        '<span class="g-desc">' + esc(pick(p.desc, lang)) + "</span>";
      if (p.soon || !p.path) out += '<div class="guide soon">' + inner + '<span class="g-soon">' + esc(t("home.soon")) + "</span></div>";
      else out += '<a class="guide" href="' + esc(root + p.path) + '">' + inner + "</a>";
    }
    box.innerHTML = out;
  }

  /* ---------- расписание (расчёт — в assets/schedule-core.js) ---------- */
  var CORE = obj("ScheduleCore");
  var DAY_MS = 86400000;
  var REMIND_DAYS = 90;   // напоминание в календаре телефона покрывает ~3 месяца

  function nextAny(evId, now) {
    if (!CORE || !SCHEDULE) return null;
    return CORE.next(SCHEDULE, evId, now);
  }
  function evTitle(id) { return t("ev." + id); }
  function pagePath(evId) {
    for (var i = 0; i < PAGES.length; i++) if (PAGES[i] && PAGES[i].event === evId && PAGES[i].path) return PAGES[i].path.replace(/index\.html$/, "");
    return "";
  }

  /* Кнопки «Напомнить мне»: Google-ссылка на каждое правило + общий файл calendar.ics */
  function gDate(ms) { return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
  function renderReminders() {
    var els = document.querySelectorAll("[data-reminder]");
    if (!els.length) return;
    var now = Date.now();
    var url = (CONFIG.url || "").replace(/\/?$/, "/");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var ids = el.getAttribute("data-reminder") === "*" ? Object.keys((SCHEDULE && SCHEDULE.events) || {}) : [el.getAttribute("data-reminder")];
      var g = "";
      for (var j = 0; CORE && SCHEDULE && j < ids.length; j++) {
        var ev = SCHEDULE.events[ids[j]];
        var rules = ev && Array.isArray(ev.rules) ? ev.rules : [];
        for (var k = 0; k < rules.length; k++) {
          var r = CORE.rule(rules[k]);
          if (!r || r.period % DAY_MS) continue;
          var first = CORE.occurrences(ids[j], { rules: [rules[k]] }, now, now + 60 * DAY_MS)[0];
          if (!first) continue;
          var count = Math.max(1, Math.floor(REMIND_DAYS * DAY_MS / r.period));
          var name = evTitle(ids[j]) + (rules.length > 1 && rules[k].trap ? " · " + t("cd.trap", { n: rules[k].trap }) : "");
          var href = "https://calendar.google.com/calendar/render?action=TEMPLATE" +
            "&text=" + encodeURIComponent(name) +
            "&dates=" + gDate(first.start) + "/" + gDate(first.start + first.dur) +
            "&recur=" + encodeURIComponent("RRULE:FREQ=DAILY;INTERVAL=" + (r.period / DAY_MS) + ";COUNT=" + count) +
            "&details=" + encodeURIComponent(url ? url + pagePath(ids[j]) : "");
          g += '<a class="btn" target="_blank" rel="noopener" href="' + esc(href) + '">' +
            esc(t("rem.google")) + (rules.length > 1 && rules[k].trap ? " · " + esc(t("cd.trap", { n: rules[k].trap })) : "") + "</a>";
        }
      }
      if (!g) { el.innerHTML = ""; continue; }
      el.innerHTML =
        '<div class="rem-title">' + esc(t("rem.title")) + "</div>" +
        '<div class="rem-btns">' + g +
          '<a class="btn" href="' + esc(root + "calendar.ics") + '">' + esc(t("rem.ics")) + "</a>" +
        "</div>" +
        '<div class="rem-note">' + esc(t("rem.note")) + "</div>";
    }
  }

  /* Список событий на 14 дней, по дням */
  function renderAgenda() {
    var els = document.querySelectorAll("[data-agenda]");
    if (!els.length) return;
    var now = Date.now();
    var list = [];
    if (CORE && SCHEDULE && SCHEDULE.events) {
      for (var id in SCHEDULE.events) {
        if (Object.prototype.hasOwnProperty.call(SCHEDULE.events, id)) list = list.concat(CORE.occurrences(id, SCHEDULE.events[id], now, now + 14 * DAY_MS));
      }
    }
    list.sort(function (a, b) { return a.start - b.start; });
    var pageOf = {};
    for (var p = 0; p < PAGES.length; p++) if (PAGES[p] && PAGES[p].event && PAGES[p].path) pageOf[PAGES[p].event] = PAGES[p].path;
    var out = "", lastDay = "";
    var dayFmt, timeFmt, utcFmt;
    try {
      dayFmt = new Intl.DateTimeFormat(LOCALES[lang], { weekday: "long", day: "numeric", month: "long" });
      timeFmt = new Intl.DateTimeFormat(LOCALES[lang], { hour: "2-digit", minute: "2-digit" });
      utcFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
    } catch (e) { dayFmt = timeFmt = utcFmt = { format: function (d) { return d.toString(); } }; }
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      var day = dayFmt.format(new Date(o.start));
      if (day !== lastDay) { out += (lastDay ? "</ul>" : "") + '<h3 class="ag-day">' + esc(day) + '</h3><ul class="ag-list">'; lastDay = day; }
      var live = now >= o.start;
      var name = esc(evTitle(o.ev)) + (o.multi && o.trap ? " · " + esc(t("cd.trap", { n: o.trap })) : "");
      if (pageOf[o.ev]) name = '<a href="' + esc(root + pageOf[o.ev]) + '">' + name + "</a>";
      out += '<li class="ag-item' + (live ? " is-live" : "") + '">' +
        '<span class="ag-time">' + esc(timeFmt.format(new Date(o.start))) + "</span>" +
        '<span class="ag-name">' + name + (live ? ' <span class="ag-live">' + esc(t("ag.live")) + "</span>" : "") + "</span>" +
        '<span class="ag-utc">' + esc(utcFmt.format(new Date(o.start))) + " UTC</span></li>";
    }
    out = out ? out + "</ul>" : '<p class="muted">' + esc(t("cd.unknown")) + "</p>";
    for (var e = 0; e < els.length; e++) els[e].innerHTML = out;
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clock(ms) {
    var sec = Math.max(0, Math.floor(ms / 1000));
    var d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    var hms = pad(h) + ":" + pad(m) + ":" + pad(s);
    return d > 0 ? t("cd.days", { d: d, hms: hms }) : hms;
  }
  function fmtWhen(ms) {
    var local = "", utc = "";
    try {
      local = new Intl.DateTimeFormat(LOCALES[lang], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(ms));
      utc = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(ms)) + " UTC";
    } catch (e) { local = new Date(ms).toString(); }
    return { local: local, utc: utc };
  }

  function isStale(now) {
    var c = SCHEDULE && SCHEDULE.checked;
    if (!DAY_ISO.test(c || "")) return true;
    return now - Date.parse(c + "T00:00:00Z") > STALE_DAYS * 86400000;
  }

  var countdowns = [];
  function buildCountdowns() {
    countdowns = [];
    var els = document.querySelectorAll("[data-countdown]");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      el.innerHTML =
        '<div class="cd-label"></div><div class="cd-time" role="timer" aria-live="off"></div>' +
        '<div class="cd-when"></div><div class="cd-note"></div><div class="cd-badge" hidden></div>';
      countdowns.push({
        el: el, ev: el.getAttribute("data-countdown") || "*",
        label: el.querySelector(".cd-label"), time: el.querySelector(".cd-time"),
        when: el.querySelector(".cd-when"), note: el.querySelector(".cd-note"), badge: el.querySelector(".cd-badge")
      });
    }
  }

  function tick() {
    var now = Date.now();
    for (var i = 0; i < countdowns.length; i++) {
      var c = countdowns[i];
      var nx = null;
      try { nx = nextAny(c.ev, now); } catch (e) { nx = null; }
      c.el.classList.remove("is-live", "is-unknown");
      if (!nx) {
        c.el.classList.add("is-unknown");
        c.label.textContent = t("cd.next." + (c.ev === "*" ? "bear" : c.ev));
        c.time.textContent = t("cd.unknown");
        c.when.textContent = ""; c.note.textContent = ""; c.badge.hidden = true;
        continue;
      }
      var trap = nx.multi && nx.trap ? " · " + t("cd.trap", { n: nx.trap }) : "";
      var w = fmtWhen(nx.start);
      if (now >= nx.start) {
        var left = nx.start + nx.dur - now;
        c.el.classList.add("is-live");
        c.label.textContent = t("cd.live." + nx.ev) + trap;
        c.time.textContent = clock(left);
        c.when.textContent = t("cd.left", { m: Math.ceil(left / 60000) });
        c.note.textContent = "";
      } else {
        c.label.textContent = t("cd.next." + nx.ev) + trap;
        c.time.textContent = clock(nx.start - now);
        c.when.textContent = w.local + (w.utc ? " · " + w.utc : "");
        c.note.textContent = t("cd.clock");
      }
      if (isStale(now)) {
        c.badge.hidden = false;
        c.badge.textContent = t("cd.stale", { date: fmtDay(SCHEDULE && SCHEDULE.checked) || "?" });
      } else c.badge.hidden = true;
    }
  }

  /* ---------- снег ---------- */
  function snow() {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var box = document.createElement("div");
    box.className = "snow";
    box.setAttribute("aria-hidden", "true");
    var out = "";
    for (var i = 0; i < 26; i++) {
      var size = (Math.random() * 3 + 1.5).toFixed(1);
      var dur = (Math.random() * 10 + 9).toFixed(1);
      out += '<i style="left:' + (Math.random() * 100).toFixed(1) + "%;width:" + size + "px;height:" + size + "px;" +
        "opacity:" + (Math.random() * 0.5 + 0.25).toFixed(2) + ";animation-duration:" + dur + "s;" +
        "animation-delay:-" + (Math.random() * dur).toFixed(1) + "s;--drift:" + Math.round(Math.random() * 80 - 40) + 'px"></i>';
    }
    box.innerHTML = out;
    body.insertBefore(box, body.firstChild);
  }

  /* ---------- запуск ---------- */
  function renderAll() {
    renderHeader();
    renderGuides();
    renderFooter();
    applyPageText();
    renderReminders();
    renderAgenda();
    tagLinks();
    tick();
  }

  try {
    buildCountdowns();
    renderAll();
    snow();
    setInterval(tick, 1000);
    setInterval(renderAgenda, 60000);
    document.addEventListener("visibilitychange", function () {
      html.classList.toggle("paused", document.hidden);
      if (!document.hidden) { tick(); renderAgenda(); }
    });
  } catch (e) {
    if (window.console) console.error("[site]", e);
  } finally {
    html.classList.remove("i18n-pending");
  }
})();
