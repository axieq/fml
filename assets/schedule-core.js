/*
  schedule-core.js — расчёт времени событий по data/schedule.js. Без DOM: тот же код
  используют страницы (таймер, календарь, кнопки напоминания) и tools/build-ics.js.
  → window.ScheduleCore
*/
(function (root) {
  "use strict";
  var ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
  var DAY = /^\d{4}-\d{2}-\d{2}$/;
  var H = 3600000, MIN = 60000;

  function parseIso(s) { return typeof s === "string" && ISO.test(s) ? Date.parse(s) : NaN; }
  function parseDay(s) { return typeof s === "string" && DAY.test(s) ? Date.parse(s + "T00:00:00Z") : NaN; }

  /* Правило годно? → { anchor, period, dur } или null */
  function rule(r) {
    r = r || {};
    var a = parseIso(r.anchor), p = Number(r.everyHours) * H, d = Number(r.durationMin) * MIN;
    if (isNaN(a) || !(p > 0) || !(d > 0) || d >= p) return null;
    return { anchor: a, period: p, dur: d };
  }

  function cancelledSet(ev) {
    var set = {};
    var list = ev && Array.isArray(ev.cancelled) ? ev.cancelled : [];
    for (var i = 0; i < list.length; i++) { var t = parseIso(list[i]); if (!isNaN(t)) set[t] = true; }
    return set;
  }

  /*
    Все старты события, которые ЗАКАНЧИВАЮТСЯ после fromMs и НАЧИНАЮТСЯ до toMs.
    → [{ ev, start, dur, trap, rule: индекс правила | -1 для extra, multi }], по времени.
  */
  function occurrences(evId, ev, fromMs, toMs) {
    var out = [];
    if (!ev || typeof ev !== "object") return out;
    var cancelled = cancelledSet(ev);
    var rules = Array.isArray(ev.rules) ? ev.rules : [];
    var extras = Array.isArray(ev.extra) ? ev.extra : [];
    var multi = rules.length + extras.length > 1;
    for (var i = 0; i < rules.length; i++) {
      var r = rule(rules[i]);
      if (!r) continue;
      var k = Math.floor((fromMs - r.anchor - r.dur) / r.period) + 1;
      if (k < 0) k = 0;
      for (var n = 0; n < 1000; n++, k++) {
        var s = r.anchor + k * r.period;
        if (s >= toMs) break;
        if (!cancelled[s]) out.push({ ev: evId, start: s, dur: r.dur, trap: rules[i].trap, rule: i, multi: multi });
      }
    }
    for (var j = 0; j < extras.length; j++) {
      var x = extras[j] || {};
      var xs = parseIso(x.start);
      var xd = (Number(x.durationMin) > 0 ? Number(x.durationMin) : 30) * MIN;
      if (isNaN(xs) || cancelled[xs] || xs + xd <= fromMs || xs >= toMs) continue;
      out.push({ ev: evId, start: xs, dur: xd, trap: x.trap, rule: -1, multi: multi });
    }
    out.sort(function (a, b) { return a.start - b.start; });
    return out;
  }

  /* Ближайшее (или идущее) событие; evId "*" — любое. Ищем на 60 дней вперёд. */
  function next(schedule, evId, now) {
    var evs = (schedule && schedule.events) || {};
    var ids = evId === "*" ? Object.keys(evs) : [evId];
    var best = null;
    for (var i = 0; i < ids.length; i++) {
      var o = occurrences(ids[i], evs[ids[i]], now, now + 60 * 24 * H)[0];
      if (o && (!best || o.start < best.start)) best = o;
    }
    return best;
  }

  root.ScheduleCore = { parseIso: parseIso, parseDay: parseDay, rule: rule, occurrences: occurrences, next: next, ISO: ISO, DAY: DAY };
})(typeof window !== "undefined" ? window : this);
