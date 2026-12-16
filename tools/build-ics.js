#!/usr/bin/env node
/*
  Собирает calendar.ics (напоминания для телефона) из data/schedule.js:
    node tools/build-ics.js
  Порядок после правки расписания:
    1) поменяй data/schedule.js и ОБЯЗАТЕЛЬНО обнови в нём checked (сегодняшняя дата);
    2) node tools/build-ics.js;
    3) node tools/check.js → OK.
  Результат зависит только от данных (не от текущей даты) — check.js сверяет файл с данными.
  Серия покрывает 90 дней от checked. SEQUENCE растёт с checked — телефоны заменяют старое событие.
*/
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "calendar.ics");
const DAY = 86400000;
const SPAN_DAYS = 90;
const ALARM_MIN = 10;

function loadWindow(files) {
  const box = { window: {} };
  vm.createContext(box);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), box, { filename: f });
  return box.window;
}

/* RFC 5545: экранирование текста и перенос строк длиннее 75 октетов */
function escText(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
function fold(line) {
  const out = [];
  let cur = "", bytes = 0, limit = 75;
  for (const ch of line) {
    const b = Buffer.byteLength(ch, "utf8");
    if (bytes + b > limit) { out.push(cur); cur = " "; bytes = 1; limit = 75; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join("\r\n");
}
function stamp(ms) { return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }

function build() {
  const w = loadWindow(["data/config.js", "data/schedule.js", "data/pages.js", "i18n/common.js", "assets/schedule-core.js"]);
  const { CONFIG, SCHEDULE, I18N_COMMON, ScheduleCore: CORE } = w;
  const checked = CORE.parseDay(SCHEDULE && SCHEDULE.checked);
  if (isNaN(checked)) throw new Error("data/schedule.js: checked не в формате ГГГГ-ММ-ДД");
  const url = (CONFIG.url || "").replace(/\/?$/, "/");
  const host = url.replace(/^https?:\/\//, "").split("/")[0] || "fml.local";
  const seq = Math.max(0, Math.round((checked - Date.parse("2026-01-01T00:00:00Z")) / DAY));
  const end = checked + SPAN_DAYS * DAY;
  const hash = crypto.createHash("sha1").update(JSON.stringify(SCHEDULE.events)).digest("hex").slice(0, 12);
  const title = (id) => ["en", "ru"].map((l) => (I18N_COMMON[l] || {})["ev." + id]).filter(Boolean).join(" / ") || id;

  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//FML FAMALY//fml site//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:" + escText("[" + (CONFIG.tag || "FML") + "] " + (CONFIG.name || "FAMALY")), "X-FML-HASH:" + hash];
  const warnings = [];

  function vevent(uid, start, dur, summary, link, extra) {
    L.push("BEGIN:VEVENT", "UID:" + uid, "DTSTAMP:" + stamp(checked), "LAST-MODIFIED:" + stamp(checked), "SEQUENCE:" + seq,
      "DTSTART:" + stamp(start), "DTEND:" + stamp(start + dur), ...extra,
      "SUMMARY:" + escText(summary), "DESCRIPTION:" + escText(link), "URL:" + link,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + escText(summary), "TRIGGER:-PT" + ALARM_MIN + "M", "END:VALARM", "END:VEVENT");
  }

  const pagePath = {};
  for (const p of w.PAGES || []) if (p.event && p.path) pagePath[p.event] = p.path.replace(/index\.html$/, "");

  for (const [id, ev] of Object.entries(SCHEDULE.events || {})) {
    const rules = Array.isArray(ev.rules) ? ev.rules : [];
    const link = url + (pagePath[id] || "");
    rules.forEach((raw, i) => {
      const r = CORE.rule(raw);
      if (!r) throw new Error(`${id}.rules[${i}] неверное правило`);
      if (r.period % DAY) throw new Error(`${id}.rules[${i}]: everyHours должно делиться на 24`);
      const k = Math.max(0, Math.ceil((checked - r.anchor) / r.period));
      const first = r.anchor + k * r.period;
      const count = Math.max(1, Math.ceil((end - first) / r.period));
      const last = first + (count - 1) * r.period;
      const ex = [];
      for (const c of ev.cancelled || []) {
        const t = CORE.parseIso(c);
        if (isNaN(t)) continue;
        const onRule = (t - r.anchor) % r.period === 0;
        if (onRule && t >= first && t <= last) ex.push("EXDATE:" + stamp(t));
        else if (onRule) warnings.push(`${id}: отмена ${c} вне окна календаря — можно удалить из cancelled`);
      }
      const name = title(id) + (rules.length > 1 && raw.trap ? " · Trap " + raw.trap : "");
      vevent(`${id}-trap${raw.trap || i + 1}@${host}`, first, r.dur, name, link,
        ["RRULE:FREQ=DAILY;INTERVAL=" + r.period / DAY + ";COUNT=" + count, ...ex]);
    });
    for (const x of ev.extra || []) {
      const s = CORE.parseIso(x.start);
      if (isNaN(s) || s < checked || s >= end || (ev.cancelled || []).includes(x.start)) continue;
      vevent(`${id}-extra-${stamp(s)}@${host}`, s, (Number(x.durationMin) > 0 ? Number(x.durationMin) : 30) * 60000, title(id), link, []);
    }
  }
  L.push("END:VCALENDAR");
  return { text: L.map(fold).join("\r\n") + "\r\n", hash, checked, end, warnings };
}

module.exports = { build, OUT };

if (require.main === module) {
  const res = build();
  if (fs.existsSync(OUT)) {
    const old = fs.readFileSync(OUT, "utf8");
    const oldHash = (old.match(/^X-FML-HASH:(\w+)/m) || [])[1];
    const oldStamp = (old.match(/^DTSTAMP:(\d{8})/m) || [])[1];
    const newStamp = new Date(res.checked).toISOString().slice(0, 10).replace(/-/g, "");
    if (oldHash && oldHash !== res.hash && oldStamp === newStamp) {
      console.log("СТОП: расписание изменилось, а checked в data/schedule.js — нет.\nПоставь checked = сегодняшняя дата и запусти снова (иначе телефоны не обновят старое событие).");
      process.exit(1);
    }
  }
  fs.writeFileSync(OUT, res.text);
  res.warnings.forEach((m) => console.log("ВНИМАНИЕ  " + m));
  console.log("calendar.ics собран: до " + new Date(res.end).toISOString().slice(0, 10));
}
