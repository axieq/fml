# [FML] FAMALY · гайды Whiteout Survival

Сайт альянса [FML] FAMALY (штат #4891): таймер охоты на медведя и инструкции. Русский и английский.

## Посмотреть
Открой `index.html` в браузере. Или из этой папки: `python3 -m http.server 8765` → http://127.0.0.1:8765/

## Частые правки
| Что | Где |
|---|---|
| Время охоты, перенос, отмена | `data/schedule.js` (инструкция внутри), затем обнови там `checked` и запусти `node tools/build-ics.js` |
| Штат, тег, дата сверки | `data/config.js` |
| Текст страницы на английском | `bear/index.html` (текст между тегами) |
| Текст на русском | `bear/text.js` |
| Меню и карточки на главной | `data/pages.js` |

После любой правки: `node tools/check.js` → должно быть `OK`. Если он пишет «calendar.ics устарел» — `node tools/build-ics.js`. Потом открой страницу и посмотри глазами.

## Новая страница
1. Скопируй папку `bear/` → например `joe/`.
2. В joe/index.html поменяй `data-page="joe"` и тексты; в joe/text.js — переводы с теми же ключами.
3. Добавь строку в `data/pages.js` (убери `soon: true`, добавь `path: "joe/index.html"`).
4. `node tools/check.js`.

Шрифт Unbounded — SIL Open Font License (`assets/fonts/OFL.txt`). Фанатский сайт, не связан с Century Games.
