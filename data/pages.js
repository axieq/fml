/*
  РЕЕСТР СТРАНИЦ: из него строятся меню и карточки на главной.
  Новая страница: скопируй папку bear/ → поправь тексты → добавь строку сюда.
  path   — от корня сайта, всегда до index.html, без "/" в начале
  event  — id события из data/schedule.js (если у страницы есть таймер)
  soon   — true = карточка «скоро», без ссылки
  nav    — true = показывать в верхнем меню
*/
window.PAGES = [
  { id: "home", path: "index.html", nav: true,
    title: { en: "Home", ru: "Главная" } },

  { id: "bear", path: "bear/index.html", nav: true, event: "bear", icon: "🐻",
    title: { en: "Bear Hunt", ru: "Охота на медведя" },
    desc:  { en: "Every 2 days · steps for joiners and rally leaders", ru: "Раз в 2 дня · шаги для участника и лидера ралли" } },

  { id: "joe", soon: true, icon: "🧟",
    title: { en: "Crazy Joe", ru: "Безумный Джо" },
    desc:  { en: "Guide in progress", ru: "Гайд в работе" } },

  { id: "frostfire", soon: true, icon: "⛏️",
    title: { en: "Frostfire Mine", ru: "Рудник Frostfire" },
    desc:  { en: "Guide in progress", ru: "Гайд в работе" } }
];
