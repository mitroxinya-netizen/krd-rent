KRASнодар — сайт аренды квартир (SEO + админка)

Что внутри:
- SEO статические страницы: / (каталог) и /apartment/<id>/ (каждая квартира отдельной страницей)
- Карта OpenStreetMap (Leaflet) с метками квартир
- Фильтры, поиск, избранное
- Кнопки бронирования: Telegram / VK / WhatsApp / звонок
- Админка: /admin (Decap CMS) — добавление квартир и загрузка фото
- Sitemap.xml, robots.txt, микроразметка Schema.org

Развертывание на Netlify (бесплатно):
1) Создай репозиторий GitHub и закинь туда все файлы этого проекта.
2) Netlify -> Add new site -> Import from Git -> выбери репо.
3) Build command: npm run build
   Publish directory: dist
4) Netlify -> Site settings -> Identity -> Enable.
5) Identity -> Git Gateway -> Enable.
6) Зайди на https://ТВОЙ-САЙТ.netlify.app/admin
   Создай пользователя (Invite) или зарегистрируйся (в зависимости от настроек).

Добавление квартиры:
/admin -> "Квартиры" -> New -> заполни поля -> загрузи фото -> Save.
После сохранения Netlify автоматически пересоберет сайт.

Где менять контакты:
/admin -> "Настройки сайта".

Домен:
В data/site.json поле domain укажи полный домен с https:// (например https://example.ru)
Тогда canonical и sitemap будут правильными.
