/*
  Build script:
  - reads data/site.json and data/apartments.json
  - generates SEO-friendly static pages into dist/
  - generates sitemap.xml + robots.txt
*/

const fs = require('fs');
const path = require('path');

const root = __dirname;
const dist = path.join(root, 'dist');

function readJSON(p){
  return JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
}

function ensureDir(p){ fs.mkdirSync(p, { recursive: true }); }
function writeFile(p, content){ ensureDir(path.dirname(p)); fs.writeFileSync(p, content); }
function copyDir(src, dst){
  ensureDir(dst);
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}
function loadApartments(){
  const dir = path.join(root, "data", "apartments");
  if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
    const files = fs.readdirSync(dir).filter(f => f.endsWith(".json"));
    const items = files.map(f => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
    return items.sort((a,b) => String(a.id).localeCompare(String(b.id)));
  }
  // fallback legacy single file
  const legacy = path.join(root, "data", "apartments.json");
  if (fs.existsSync(legacy)) return JSON.parse(fs.readFileSync(legacy, "utf8"));
  return [];
}


function slugify(id){
  return String(id).trim().toLowerCase().replace(/[^a-z0-9\-]+/g, '-').replace(/-+/g,'-').replace(/^-|-$/g,'');
}

function esc(s=''){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function fmtPrice(n){
  try {
    return new Intl.NumberFormat('ru-RU').format(Number(n || 0));
  } catch {
    return String(n || 0);
  }
}

function headCommon({title, description, canonical, ogImage, extraHead=''}){
  return `
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${esc(canonical)}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${esc(canonical)}" />
<meta property="og:image" content="${esc(ogImage)}" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" href="/assets/favicon.png" />
<link rel="stylesheet" href="/styles.css" />
${extraHead}
`;
}

function layout({body, site, jsonld, pageData, extraScripts=''}){
  const contacts = site.contacts || {};
  const phone = contacts.phone || '';
  const year = new Date().getFullYear();

  return `<!doctype html>
<html lang="ru">
<head>
${body.head}
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
</head>
<body>
<header class="header">
  <div class="container header__row">
    <a class="brand" href="/">
      <div class="brand__logo">🏠</div>
      <div class="brand__text">
        <div class="brand__title">${esc(site.brand || 'Квартиры посуточно')}</div>
        <div class="brand__sub">${esc(site.city || 'Краснодар')} • Посуточно • 24/7</div>
      </div>
    </a>
    <div class="header__cta">
      <a class="btn btn--ghost" href="${contacts.avito ? esc(contacts.avito) : '#'}" target="_blank" rel="noreferrer">Avito</a>
      <a class="btn btn--ghost" href="${contacts.telegram ? esc(contacts.telegram) : '#'}" target="_blank" rel="noreferrer">Telegram</a>
      <a class="btn" href="tel:${esc(phone)}">Позвонить</a>
    </div>
  </div>
</header>

<main>
${body.main}
</main>

<footer class="footer">
  <div class="container footer__row">
    <div class="muted small">© ${year} ${esc(site.brand || 'Квартиры посуточно')} • ${esc(site.city || 'Краснодар')}</div>
    <div class="muted small">
      <a href="${esc(contacts.telegram || '#')}" target="_blank" rel="noreferrer">Telegram</a> ·
      <a href="${esc(contacts.vk || '#')}" target="_blank" rel="noreferrer">VK</a> ·
      <a href="${esc(contacts.whatsapp || '#')}" target="_blank" rel="noreferrer">WhatsApp</a> ·
      <a href="tel:${esc(phone)}">${esc(phone)}</a>
    </div>
  </div>
</footer>

<script>
window.__DATA = ${JSON.stringify(pageData || {})};
</script>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="/client.js"></script>
${extraScripts}
</body>
</html>`;
}

function buildIndex(site, apartments, baseUrl){
  const title = site.seo?.defaultTitle || `Квартиры посуточно в ${site.city}`;
  const description = site.seo?.defaultDescription || '';
  const canonical = `${baseUrl}/`;
  const ogImage = `${baseUrl}${site.seo?.ogImage || '/assets/og.jpg'}`;

  const extraHead = `
<link rel="preconnect" href="https://unpkg.com">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
`;

  const cardsHtml = apartments.map(a => {
    const href = `/apartments/${slugify(a.id)}/`;
    const img = (a.photos && a.photos[0]) ? a.photos[0] : '/assets/placeholder.jpg';
    const badges = (a.badges || []).slice(0,3).map(b => `<span class="badge">${esc(b)}</span>`).join('');
    return `
<article class="card" id="${esc(a.id)}" data-id="${esc(a.id)}"
  data-title="${esc(a.title || '')}" data-district="${esc(a.district || '')}" data-type="${esc(a.type || '')}"
  data-guests="${esc(a.guests || 0)}" data-price="${esc(a.price || 0)}">
  <a href="${href}"><img class="card__img" src="${esc(img)}" alt="${esc(a.title || 'Квартира')}" loading="lazy"></a>
  <div class="card__body">
    <div class="card__top">
      <div>
        <div style="font-weight:800"><a href="${href}">${esc(a.title || '')}</a></div>
        <div class="card__meta">${esc(a.district || '')}${a.address ? ' • ' + esc(a.address) : ''}</div>
      </div>
      <div class="price">${fmtPrice(a.price)} ₽/сут</div>
    </div>
    <div class="badges">${badges}</div>
    <div class="card__meta">${esc(a.guests || 0)} гостей • ${esc(typeLabel(a.type))}${a.area ? ' • ' + esc(a.area) + ' м²' : ''}</div>
    <div class="card__actions">
      <a class="iconBtn" href="${href}">Подробнее</a>
      <a class="iconBtn" href="#" data-book="${esc(a.id)}">Забронировать</a>
      <button class="iconBtn iconBtn--fav" data-fav="${esc(a.id)}">♡</button>
    </div>
  </div>
</article>`;
  }).join('\n');

  const districts = [...new Set(apartments.map(a => a.district).filter(Boolean))].sort();
  const districtOptions = ['<option value="">Район: любой</option>', ...districts.map(d => `<option value="${esc(d)}">${esc(d)}</option>`)].join('');

  const main = `
<section class="hero">
  <div class="container hero__grid">
    <div>
      <h1>Квартиры посуточно в ${esc(site.city || 'Краснодаре')}</h1>
      <p class="muted">Фото, цены, карта и быстрые кнопки брони. Мы на связи 24/7.</p>
      <div class="quick">
        <a class="btn btn--tg" href="${esc(site.contacts.telegram)}" target="_blank" rel="noreferrer">Telegram</a>
        <a class="btn btn--vk" href="${esc(site.contacts.vk)}" target="_blank" rel="noreferrer">VK</a>
        <a class="btn btn--call" href="tel:${esc(site.contacts.phone)}">Позвонить</a>
      </div>
      <div class="chips">
        <span class="chip">Самозаселение</span>
        <span class="chip">Отчётные документы</span>
        <span class="chip">Чистое бельё</span>
        <span class="chip">Поддержка 24/7</span>
      </div>
    </div>
    <div class="hero__card">
      <div class="hero__cardTop">
        <div class="kpi">
          <div class="kpi__num" id="kpiCount">${apartments.length}</div>
          <div class="kpi__label">квартир в каталоге</div>
        </div>
        <div class="kpi">
          <div class="kpi__num">${esc(site.city || 'KRD')}</div>
          <div class="kpi__label">город</div>
        </div>
      </div>
      <div class="hero__note">Добавляйте квартиры через админку. На сайте автоматически появятся карточки, точки на карте и отдельные страницы для SEO.</div>
    </div>
  </div>
</section>

<section class="container section">
  <h2>Подбор</h2>
  <div class="filters">
    <input id="q" class="input" placeholder="Поиск: улица, район, ЖК…" />
    <select id="district" class="input">${districtOptions}</select>
    <select id="guests" class="input">
      <option value="">Гостей: любые</option>
      <option value="1">1+</option>
      <option value="2">2+</option>
      <option value="3">3+</option>
      <option value="4">4+</option>
      <option value="5">5+</option>
    </select>
    <select id="type" class="input">
      <option value="">Тип: любой</option>
      <option value="studio">Студия</option>
      <option value="1k">1к</option>
      <option value="2k">2к</option>
      <option value="3k">3к</option>
    </select>
    <div class="range">
      <label class="muted">Цена до: <span id="maxPriceLabel">—</span> ₽/сутки</label>
      <input id="maxPrice" type="range" min="1000" max="15000" step="500" value="15000" />
    </div>
    <label class="check"><input id="onlyFav" type="checkbox" /><span>Только избранное</span></label>
  </div>

  <div class="grid" id="cards">${cardsHtml}</div>
  <div class="empty" id="empty" hidden>Ничего не найдено. Попробуй изменить фильтры.</div>
</section>

<section class="container section" id="map">
  <h2>Карта</h2>
  <div class="map" id="mapBox"></div>
  <p class="muted small">Нажми на метку, чтобы открыть квартиру.</p>
</section>

<section class="container section" id="lead">
  <h2>Подобрать квартиру под вас</h2>
  <p class="muted">Оставь заявку — мы пришлём варианты в мессенджер.</p>
  <form class="lead" name="lead" method="POST" data-netlify="true">
    <input type="hidden" name="form-name" value="lead" />
    <input class="input" name="name" placeholder="Имя" required />
    <input class="input" name="phone" placeholder="Телефон" required />
    <input class="input" name="dates" placeholder="Даты (например, 12–15 февраля)" />
    <input class="input" name="guests" placeholder="Сколько гостей" />
    <input class="input" name="budget" placeholder="Бюджет до, ₽/сутки" />
    <textarea class="input" name="comment" rows="3" placeholder="Пожелания (район, парковка, животные…)"></textarea>
    <button class="btn" type="submit">Отправить заявку</button>
  </form>
</section>

<section class="container section">
  <h2>FAQ</h2>
  <div class="faq">
    <details><summary>Во сколько заезд и выезд?</summary><p>Стандартно: заезд с 14:00, выезд до 12:00. Ранний/поздний — по согласованию.</p></details>
    <details><summary>Можно с животными?</summary><p>В некоторых квартирах — да. Укажи это в заявке.</p></details>
    <details><summary>Как забронировать?</summary><p>Нажми «Забронировать» у квартиры и напиши даты и количество гостей.</p></details>
  </div>
</section>
`;

  const pageData = { site, apartments };

  // JSON-LD (Organization / LocalBusiness)
  const jsonld = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "name": `${site.brand} — ${site.city}`,
    "areaServed": site.city,
    "telephone": site.contacts.phone,
    "url": canonical,
    "sameAs": [site.contacts.telegram, site.contacts.vk, site.contacts.avito].filter(Boolean)
  };

  const html = layout({
    body: {
      head: headCommon({ title, description, canonical, ogImage, extraHead }) + `\n<script>window.__PAGE='index';</script>`,
      main
    },
    site,
    jsonld,
    pageData
  });

  writeFile(path.join(dist, 'index.html'), html);
}

function buildApartment(site, a, baseUrl){
  const urlPath = `/apartments/${slugify(a.id)}/`;
  const canonical = `${baseUrl}${urlPath}`;
  const title = `${a.title} — ${fmtPrice(a.price)} ₽/сутки • ${site.city}`;
  const description = `${a.title}. ${a.district || ''}${a.address ? ', ' + a.address : ''}. Цена ${fmtPrice(a.price)} ₽/сутки. Бронирование: Telegram/VK/WhatsApp или звонок.`.replace(/\s+/g,' ').trim();
  const ogImage = `${baseUrl}${(a.photos && a.photos[0]) ? a.photos[0] : (site.seo?.ogImage || '/assets/og.jpg')}`;

  const extraHead = `
<link rel="preconnect" href="https://unpkg.com">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
`;

  const photos = (a.photos || []).slice(0,6);
  const gallery = photos.length
    ? `<div class="gallery">${photos.map(p => `<img src="${esc(p)}" alt="${esc(a.title)}" loading="lazy">`).join('')}</div>`
    : `<img class="card__img" src="/assets/placeholder.jpg" alt="${esc(a.title)}" loading="lazy">`;

  const amenities = (a.amenities || []).map(x => `<li>${esc(x)}</li>`).join('') || '<li>Уточняйте</li>';
  const rules = (a.rules || []).map(x => `<li>${esc(x)}</li>`).join('') || '<li>Уточняйте</li>';

  const msg = encodeURIComponent(`Здравствуйте! Хочу забронировать: ${a.title}. Даты: __ / __. Гостей: __. Ссылка: ${canonical}`);
  const bookTG = site.contacts.telegram ? `${site.contacts.telegram}?text=${msg}` : '#';

  const main = `
<section class="container section">
  <div class="breadcrumbs"><a href="/">Главная</a> → <span>${esc(a.title)}</span></div>
  <h1 style="margin-top:10px">${esc(a.title)}</h1>
  <p class="muted">${esc(a.district || '')}${a.address ? ' • ' + esc(a.address) : ''}</p>

  <div class="apartment__grid">
    <div>
      ${gallery}
      <div class="panel" style="margin-top:12px">
        <h2 style="margin-top:0">Описание</h2>
        <p class="muted" style="white-space:pre-wrap">${esc(a.description || '')}</p>
      </div>

      <div class="kv">
        <div class="panel">
          <div style="font-weight:800">Удобства</div>
          <ul class="list">${amenities}</ul>
        </div>
        <div class="panel">
          <div style="font-weight:800">Правила</div>
          <ul class="list">${rules}</ul>
        </div>
      </div>

      <div class="panel" style="margin-top:12px">
        <div style="font-weight:800">Расположение</div>
        <div class="map" id="aptMap" style="margin-top:10px;height:320px"></div>
        <div class="muted small" style="margin-top:8px">Карта OpenStreetMap. Нажми «Маршрут», чтобы открыть навигацию.</div>
      </div>
    </div>

    <aside>
      <div class="panel">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:start">
          <div>
            <div class="muted small">Цена</div>
            <div style="font-size:28px;font-weight:900">${fmtPrice(a.price)} ₽</div>
            <div class="muted small">за сутки</div>
          </div>
          <button class="iconBtn iconBtn--fav" data-fav="${esc(a.id)}">♡</button>
        </div>

        <div style="margin-top:12px" class="muted">
          <div><b>Гостей:</b> ${esc(a.guests || 0)}</div>
          ${a.beds ? `<div><b>Спальные места:</b> ${esc(a.beds)}</div>` : ''}
          ${a.area ? `<div><b>Площадь:</b> ${esc(a.area)} м²</div>` : ''}
          ${a.checkin ? `<div><b>Заезд:</b> ${esc(a.checkin)}</div>` : ''}
          ${a.checkout ? `<div><b>Выезд:</b> ${esc(a.checkout)}</div>` : ''}
          ${a.deposit ? `<div><b>Залог:</b> ${esc(a.deposit)}</div>` : ''}
        </div>

        <div style="margin-top:14px;display:flex;flex-direction:column;gap:8px">
          <a class="btn btn--tg" href="${esc(bookTG)}" target="_blank" rel="noreferrer">Забронировать в Telegram</a>
          <a class="btn btn--vk" href="${esc(site.contacts.vk)}" target="_blank" rel="noreferrer">Написать в VK</a>
          <a class="btn btn--call" href="${`tel:${esc(site.contacts.phone)}`}" target="_self">Позвонить</a>
          <a class="btn btn--ghost" href="${esc(site.contacts.whatsapp)}" target="_blank" rel="noreferrer">WhatsApp</a>
          <a class="btn btn--ghost" href="${routeLink(a.lat, a.lng)}" target="_blank" rel="noreferrer">Маршрут</a>
        </div>
      </div>

      <div class="panel" style="margin-top:12px">
        <div style="font-weight:800">Нужен другой вариант?</div>
        <p class="muted">Напиши бюджет и район — подберём похожие квартиры.</p>
        <a class="btn" href="/#lead">Оставить заявку</a>
      </div>
    </aside>
  </div>
</section>
`;

  const jsonld = {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    "name": a.title,
    "url": canonical,
    "telephone": site.contacts.phone,
    "address": {
      "@type": "PostalAddress",
      "addressLocality": site.city,
      "streetAddress": a.address || a.district || ''
    },
    ...(typeof a.lat === 'number' && typeof a.lng === 'number' ? {
      "geo": { "@type": "GeoCoordinates", "latitude": a.lat, "longitude": a.lng }
    } : {}),
    "makesOffer": {
      "@type": "Offer",
      "price": String(a.price || ''),
      "priceCurrency": "RUB",
      "url": canonical,
      "availability": "https://schema.org/InStock"
    }
  };

  const pageData = { site, apartment: a };

  const html = layout({
    body: {
      head: headCommon({ title, description, canonical, ogImage, extraHead }) + `\n<script>window.__PAGE='apartment';</script>`,
      main
    },
    site,
    jsonld,
    pageData
  });

  writeFile(path.join(dist, urlPath, 'index.html'), html);
}

function buildSitemap(site, apartments, baseUrl){
  const urls = [
    { loc: `${baseUrl}/`, changefreq: 'daily', priority: '1.0' },
    ...apartments.map(a => ({
      loc: `${baseUrl}/apartments/${slugify(a.id)}/`,
      changefreq: 'weekly',
      priority: '0.7'
    }))
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(u =>
      `  <url>\n` +
      `    <loc>${esc(u.loc)}</loc>\n` +
      `    <changefreq>${u.changefreq}</changefreq>\n` +
      `    <priority>${u.priority}</priority>\n` +
      `  </url>`
    ).join('\n') +
    `\n</urlset>\n`;

  writeFile(path.join(dist, 'sitemap.xml'), xml);
}

function buildRobots(site, baseUrl){
  const content = `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
  writeFile(path.join(dist, 'robots.txt'), content);
}

function routeLink(lat, lng){
  if (typeof lat !== 'number' || typeof lng !== 'number') return 'https://www.openstreetmap.org';
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

function typeLabel(t){
  return ({studio:'Студия','1k':'1к','2k':'2к','3k':'3к'}[t] || 'Квартира');
}

function cleanDist(){
  if (fs.existsSync(dist)) fs.rmSync(dist, { recursive: true, force: true });
  ensureDir(dist);
}

function main(){
  const site = readJSON('data/site.json');
  const apartments = loadApartments();

  // Base URL for canonical + sitemap.
  // Put your real domain into data/site.json "domain" later.
  const baseUrl = (site.domain && site.domain.startsWith('http'))
    ? site.domain.replace(/\/$/,'')
    : 'https://example.com';

  cleanDist();

  // Copy static assets
  copyDir(path.join(root, 'assets'), path.join(dist, 'assets'));
  copyDir(path.join(root, 'admin'), path.join(dist, 'admin'));

  // Copy runtime files
  fs.copyFileSync(path.join(root, 'src', 'styles.css'), path.join(dist, 'styles.css'));
  fs.copyFileSync(path.join(root, 'src', 'client.js'), path.join(dist, 'client.js'));

  // Build pages
  buildIndex(site, apartments, baseUrl);
  apartments.forEach(a => buildApartment(site, a, baseUrl));

  // SEO helpers
  buildSitemap(site, apartments, baseUrl);
  buildRobots(site, baseUrl);

  // Small favicon placeholder
  const fav = path.join(dist, 'assets', 'favicon.png');
  if (!fs.existsSync(fav)) {
    // 1x1 transparent png
    writeFile(fav, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/axnG0kAAAAASUVORK5CYII=', 'base64'));
  }

  console.log(`Built ${apartments.length} apartments into ${dist}`);
  console.log(`NOTE: Set your real domain in data/site.json -> domain, then redeploy to refresh canonical + sitemap.`);
}

main();
