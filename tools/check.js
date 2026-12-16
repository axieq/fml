#!/usr/bin/env node
/*
  Проверка сайта после правок:  node tools/check.js
  Ищет: сломанные .js-файлы данных, неверные даты в расписании,
  непереведённые и лишние ключи, битые ссылки на страницы из реестра.
  Успех — последняя строка «OK».
*/
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const LANGS = ["ru"];               // языки помимо английского (en живёт в HTML)
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
let errors = 0;
const err = (m) => { errors++; console.log("ОШИБКА  " + m); };
const warn = (m) => console.log("ВНИМАНИЕ " + m);

function load(rel) {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) { err(rel + ": файла нет"); return {}; }
  const box = { window: {} };
  try { vm.runInNewContext(fs.readFileSync(file, "utf8"), box, { filename: rel }); }
  catch (e) { err(rel + ": синтаксис — " + e.message); }
  return box.window;
}

/* данные */
const { CONFIG } = load("data/config.js");
const { SCHEDULE } = load("data/schedule.js");
const { PAGES } = load("data/pages.js");
const { I18N_COMMON } = load("i18n/common.js");

if (CONFIG && !DAY.test(CONFIG.checked || "")) err("data/config.js: checked не в формате ГГГГ-ММ-ДД");
if (SCHEDULE) {
  if (!DAY.test(SCHEDULE.checked || "")) err("data/schedule.js: checked не в формате ГГГГ-ММ-ДД");
  for (const [id, ev] of Object.entries(SCHEDULE.events || {})) {
    (ev.rules || []).forEach((r, i) => {
      if (!ISO.test(r.anchor || "")) err(`schedule ${id}.rules[${i}].anchor «${r.anchor}» — нужно 2026-12-16T20:00:00Z`);
      if (!(r.everyHours > 0)) err(`schedule ${id}.rules[${i}].everyHours должно быть > 0`);
      if (!(r.durationMin > 0) || r.durationMin * 60 >= r.everyHours * 3600) err(`schedule ${id}.rules[${i}].durationMin странное`);
    });
    (ev.extra || []).forEach((x, i) => { if (!ISO.test(x.start || "")) err(`schedule ${id}.extra[${i}].start «${x.start}» — неверный формат`); });
    (ev.cancelled || []).forEach((c, i) => { if (!ISO.test(c || "")) err(`schedule ${id}.cancelled[${i}] «${c}» — неверный формат`); });
    (ev.rules || []).forEach((r, i) => { if (r.everyHours % 24) err(`schedule ${id}.rules[${i}].everyHours должно делиться на 24`); });
    for (const k of ["cd.next.", "cd.live.", "ev."]) {
      if (!I18N_COMMON || !I18N_COMMON.en || !I18N_COMMON.en[k + id]) err(`i18n/common.js: нет en["${k}${id}"] для события ${id}`);
    }
  }
}

/* общий словарь: ключи всех языков совпадают с en */
if (I18N_COMMON && I18N_COMMON.en) {
  for (const l of LANGS) {
    const d = I18N_COMMON[l] || {};
    for (const k of Object.keys(I18N_COMMON.en)) if (!(k in d)) err(`i18n/common.js: нет ${l}["${k}"]`);
    for (const k of Object.keys(d)) if (!(k in I18N_COMMON.en)) err(`i18n/common.js: лишний ${l}["${k}"]`);
  }
}

/* страницы: реестр → файл есть; HTML → тексты переведены */
function checkPage(htmlRel, textRel) {
  const file = path.join(ROOT, htmlRel);
  if (!fs.existsSync(file)) { err(htmlRel + ": файла нет"); return; }
  const html = fs.readFileSync(file, "utf8");
  const keys = [...html.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]);
  const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
  if (dupes.length) err(`${htmlRel}: повторяются ключи ${[...new Set(dupes)].join(", ")}`);
  const text = (load(textRel).PAGE_TEXT) || {};
  for (const l of LANGS) {
    const d = text[l] || {};
    for (const k of keys) if (!(k in d)) err(`${textRel}: нет перевода ${l}["${k}"]`);
    for (const k of Object.keys(d)) if (!keys.includes(k)) err(`${textRel}: ключ ${l}["${k}"] не используется в ${htmlRel}`);
  }
  const core = html.indexOf("assets/schedule-core.js"), site = html.indexOf("assets/site.js");
  if (site >= 0 && (core < 0 || core > site)) err(`${htmlRel}: assets/schedule-core.js должен подключаться ДО assets/site.js`);
  const root = (html.match(/data-root="([^"]*)"/) || [])[1];
  if (root == null) err(`${htmlRel}: нет data-root на <body>`);
  for (const m of html.matchAll(/(?:src|href)="([^"#?]+)"/g)) {
    const ref = m[1];
    if (/^[a-z]+:|^\/\//i.test(ref)) continue;
    if (!fs.existsSync(path.join(path.dirname(file), ref))) err(`${htmlRel}: битая ссылка ${ref}`);
  }
}

checkPage("index.html", "i18n/home.js");
for (const p of PAGES || []) {
  if (!p.path || p.id === "home") continue;
  checkPage(p.path, path.join(path.dirname(p.path), "text.js"));
}

/* календарь: файл совпадает с данными */
try {
  const { build, OUT } = require("./build-ics.js");
  const res = build();
  if (!fs.existsSync(OUT)) err("calendar.ics нет — запусти node tools/build-ics.js");
  else if (fs.readFileSync(OUT, "utf8") !== res.text) err("calendar.ics устарел — запусти node tools/build-ics.js");
  res.warnings.forEach(warn);
  if (res.end < Date.now() + 21 * 86400000) warn("напоминания в calendar.ics кончаются " + new Date(res.end).toISOString().slice(0, 10) + " — сверь расписание, обнови checked и пересобери");
} catch (e) { err("calendar.ics: " + e.message); }

console.log(errors ? `\nНайдено ошибок: ${errors}` : "OK");
process.exit(errors ? 1 : 0);
