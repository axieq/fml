/*
  Общие строки, которые собирает скрипт (таймер, шапка, подвал).
  Здесь нужны ВСЕ языки, включая en. Тексты самих страниц живут в HTML (английский)
  и в <папка>/text.js (остальные языки).
  {d} {m} {hms} {n} {date} — подставляет скрипт.
*/
window.I18N_COMMON = {
  en: {
    "brand.state": "State #{state}",
    "cd.next.bear": "Next Bear Hunt",
    "cd.live.bear": "The Bear Hunt has started",
    "cd.left": "{m} min left. Send your marches now.",
    "cd.days": "{d} d {hms}",
    "cd.trap": "Trap {n}",
    "cd.clock": "by your phone clock",
    "cd.unknown": "Check the time in alliance chat",
    "cd.stale": "Schedule last checked on {date}. Check the time in alliance chat.",
    "footer.checked": "Checked against the game: {date}",
    "footer.fan": "Fan-made guide by [FML] FAMALY. Not affiliated with Century Games.",
    "home.soon": "Soon"
  },
  ru: {
    "brand.state": "Штат #{state}",
    "cd.next.bear": "Следующая охота на медведя",
    "cd.live.bear": "Охота на медведя началась",
    "cd.left": "Осталось {m} мин. Отправляй отряды сейчас.",
    "cd.days": "{d} д {hms}",
    "cd.trap": "Ловушка {n}",
    "cd.clock": "по часам твоего телефона",
    "cd.unknown": "Время уточняй в чате альянса",
    "cd.stale": "Расписание проверяли {date}. Уточни время в чате альянса.",
    "footer.checked": "Сверено с игрой: {date}",
    "footer.fan": "Фанатский гайд альянса [FML] FAMALY. Не связан с Century Games.",
    "home.soon": "Скоро"
  }
};
