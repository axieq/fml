/*
  РЕЕСТР СТРАНИЦ: из него строятся меню и карточки на главной.
  Новая страница: скопируй папку bear/ → поправь тексты → добавь строку сюда.
  path   — от корня сайта, всегда до index.html, без "/" в начале
  event  — id события из data/schedule.js (если у страницы есть таймер)
  soon   — true = карточка «скоро», без ссылки
  nav    — true = показывать в верхнем меню; short — короткая подпись для меню (если title длинный)
*/
window.PAGES = [
  { id: "home", path: "index.html", nav: true,
    title: { en: "Home", ru: "Главная" } },

  { id: "bear", path: "bear/index.html", nav: true, event: "bear", icon: "🐻",
    title: { en: "Bear Hunt", ru: "Охота на медведя" }, short: { en: "Bear", ru: "Медведь" },
    desc:  { en: "Every 2 days · steps for joiners and rally leaders", ru: "Раз в 2 дня · шаги для участника и лидера ралли" } },

  { id: "start", path: "start/index.html", nav: true, icon: "🌱",
    title: { en: "First steps", ru: "Первые шаги" }, short: { en: "Start", ru: "Новичку" },
    desc:  { en: "New in the alliance? 5 minutes per day", ru: "Новый в альянсе? 5 минут в день" } },

  { id: "calendar", path: "calendar/index.html", nav: true, icon: "📅",
    title: { en: "Calendar", ru: "Календарь" },
    desc:  { en: "All alliance events in your time + phone reminders", ru: "Все события альянса в твоём времени + напоминания" } },

  { id: "joe", soon: true, icon: "🧟",
    title: { en: "Crazy Joe", ru: "Безумный Джо" },
    desc:  { en: "Guide in progress", ru: "Гайд в работе" } },

  { id: "frostfire", soon: true, icon: "⛏️",
    title: { en: "Frostfire Mine", ru: "Рудник Frostfire" },
    desc:  { en: "Guide in progress", ru: "Гайд в работе" } }
];
