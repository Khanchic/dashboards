// Парсер hotline.ua без браузера: страница товара → название, картинка, предложения магазинов (только «новый»).
// Данные берутся из SSR-стейта window.__NUXT__ — переменные подставляются из аргументов IIFE через JSON.parse,
// чужой JS не исполняется.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const GAP = +process.env.HOTLINE_GAP_MS || 6000;   // пауза между запросами: после ~60 подряд hotline включает антибот
let lastAt = 0;

async function getHtml(url, tries = 2) {
  let last;
  for (let i = 0; i < tries; i++) {
    const wait = lastAt + GAP - Date.now();
    if (wait > 0) await sleep(wait);
    lastAt = Date.now();
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'uk-UA,uk;q=0.9' }, signal: AbortSignal.timeout(30000) });
      const t = await r.text();
      if (r.ok && !/проти небажаних ботів|against unwanted bots/.test(t)) return t;
      last = new Error(r.ok ? 'BOT_CHECK' : `HTTP ${r.status}`);
      if (r.status === 403 || r.status === 451) break; // гео/датацентр-блок — ретрай не поможет
    } catch (e) { last = e; }
    if (i < tries - 1) await sleep(8000);
  }
  throw last;
}

// аргументы IIFE: JS-литералы → JSON
function nuxtVars(html) {
  const head = html.match(/window\.__NUXT__=\(function\(([^)]*)\)\{/);
  if (!head) return {};
  const params = head[1].split(',');
  const end = html.indexOf('</script>', head.index);
  const script = html.slice(head.index, end);
  const callStart = script.lastIndexOf('}(');
  let args = script.slice(callStart + 2).replace(/\)\);?\s*$/, '');
  args = args.replace(/\bvoid 0\b/g, 'null').replace(/\bArray\((\d+)\)/g, '[]').replace(/(^|,)\s*(?=,)/g, '$1null');
  let vals;
  try { vals = JSON.parse('[' + args + ']'); } catch (e) { vals = []; }
  const map = {};
  params.forEach((p, i) => { map[p] = vals[i]; });
  return map;
}

function lit(tok, vars) {
  if (tok == null) return null;
  tok = tok.trim();
  if (tok[0] === '"') { try { return JSON.parse(tok); } catch { return tok.slice(1, -1); } }
  if (/^-?\d+(\.\d+)?$/.test(tok)) return +tok;
  if (tok in vars) return vars[tok];
  return null;
}
const field = (chunk, name) => {
  const m = chunk.match(new RegExp('[{,]' + name + ':("(?:[^"\\\\]|\\\\.)*"|[^,}\\]]+)'));
  return m ? m[1] : null;
};

function parseProduct(html, url) {
  const lds = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m => { try { return JSON.parse(m[1]); } catch { return null; } }).filter(Boolean);
  const ld = lds.find(x => x['@type'] === 'Product') || {};
  const vars = nuxtVars(html);
  const offers = [];
  const parts = html.split('{node:{_id:"').slice(1);
  for (const raw of parts) {
    const chunk = raw.split('__typename:"OfferEdge"')[0].split('{node:{_id:"')[0];
    const id = chunk.slice(0, chunk.indexOf('"'));
    const condition = lit(field(chunk, 'condition'), vars);
    const shop = lit(field(chunk, 'firmTitle'), vars);
    const price = lit(field(chunk, 'price'), vars);
    const visible = lit(field(chunk, 'visible'), vars);
    if (!shop || typeof price !== 'number') continue;
    offers.push({ id, shop, price, condition: condition || '', visible: visible !== false, go: 'https://hotline.ua/go/price/' + id + '/' });
  }
  const isNew = o => /нов|new/i.test(o.condition) || o.condition === '';
  const fresh = offers.filter(o => isNew(o)).sort((a, b) => a.price - b.price);
  const agg = ld.offers || {};
  return {
    url,
    name: ld.name || (html.match(/<title>([^<]+)/) || [])[1] || '',
    image: (Array.isArray(ld.image) ? ld.image[0] : ld.image) || (html.match(/og:image" content="([^"]+)/) || [])[1] || '',
    ldLow: agg.lowPrice ?? null, ldHigh: agg.highPrice ?? null, ldCount: agg.offerCount ?? null,
    inStock: /InStock/.test(agg.availability || ''),
    min: fresh.length ? fresh[0].price : null,
    max: fresh.length ? fresh[fresh.length - 1].price : null,
    count: fresh.length,
    usedSkipped: offers.length - fresh.length,
    top: fresh.slice(0, 5).map(o => ({ shop: o.shop, price: o.price, go: o.go })),
  };
}

async function product(url) { return parseProduct(await getHtml(url), url); }

async function search(q, limit = 8) {
  const html = await getHtml('https://hotline.ua/ua/sr/?q=' + encodeURIComponent(q));
  const out = []; const seen = new Set();
  for (const m of html.matchAll(/<a href="(\/ua\/[^"]+\/)" class="list-item__img"[^>]*><img[^>]*alt="([^"]*)"/g)) {
    if (seen.has(m[1])) continue; seen.add(m[1]);
    out.push({ name: m[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&'), url: 'https://hotline.ua' + m[1] });
    if (out.length >= limit) break;
  }
  return out;
}

module.exports = { product, search, getHtml, parseProduct };

if (require.main === module) {
  (async () => {
    const [cmd, ...rest] = process.argv.slice(2);
    if (cmd === 'p') for (const u of rest) { try { console.log(JSON.stringify(await product(u))); } catch (e) { console.log('ERR', u, e.message); } }
    if (cmd === 's') for (const q of rest) {
      console.log('### ' + q);
      for (const it of await search(q, +process.env.N || 6)) {
        try { const p = await product(it.url); console.log(`  ${p.min ?? '—'} (${p.count} нов.) ${it.name}  ${it.url}`); }
        catch (e) { console.log('  ERR', it.url, e.message); }
      }
    }
  })();
}
