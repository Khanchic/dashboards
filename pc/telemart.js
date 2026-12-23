// Telemart: второй источник цены (свой магазин, новые товары). Страница товара → JSON-LD Product.offers.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getHtml(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'uk-UA,uk;q=0.9' }, signal: AbortSignal.timeout(30000) });
      if (r.ok) return await r.text();
      if (r.status === 404) throw Object.assign(new Error('HTTP 404'), { fatal: true });
    } catch (e) { if (e.fatal) throw e; }
    await sleep(5000 * (i + 1));
  }
  throw new Error('telemart: нет ответа');
}

async function product(url) {
  const html = await getHtml(url);
  const lds = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m => { try { return JSON.parse(m[1]); } catch { return null; } }).filter(Boolean);
  const p = lds.find(x => x['@type'] === 'Product') || {};
  let offers = p.offers || {};
  if (Array.isArray(offers)) offers = offers[0] || {};
  const price = Number(offers.price ?? offers.lowPrice);
  return {
    url, name: p.name || '',
    image: (Array.isArray(p.image) ? p.image[0] : p.image) || (html.match(/og:image" content="([^"]+)/) || [])[1] || '',
    price: Number.isFinite(price) && price > 0 ? price : null,
    inStock: /InStock/i.test(offers.availability || ''),
    availability: String(offers.availability || '').replace(/^https?:\/\/schema\.org\//, ''),
  };
}

async function search(q, limit = 6) {
  const html = await getHtml('https://telemart.ua/ua/search/' + encodeURIComponent(q) + '/');
  const seen = new Set(), out = [];
  for (const m of html.matchAll(/href="(https:\/\/telemart\.ua\/ua\/products\/[^"]+\/)"/g)) {
    if (seen.has(m[1])) continue; seen.add(m[1]); out.push(m[1]);
  }
  return out.slice(4, 4 + limit); // первые 4 — баннеры/рекомендации шапки
}

module.exports = { product, search };

if (require.main === module) {
  (async () => {
    const [cmd, ...rest] = process.argv.slice(2);
    if (cmd === 'p') for (const u of rest) console.log(JSON.stringify(await product(u)));
    if (cmd === 's') for (const q of rest) {
      console.log('### ' + q);
      for (const u of await search(q, +process.env.N || 5)) {
        try { const p = await product(u); console.log(`  ${p.price ?? '—'} ${p.availability} ${p.name}  ${u}`); } catch (e) { console.log('  ERR', u, e.message); }
        await sleep(1500);
      }
    }
  })();
}
