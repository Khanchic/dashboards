#!/usr/bin/env node
// Монитор цен сборки ПК: hotline.ua (минимум по новым предложениям всех магазинов) + Telemart (цена магазина).
// Читает build.json, пишет prices.json и картинки в img/. Работает и в GitHub Actions (репо dashboards/pc/),
// и локально:  node monitor.js [--dir <папка с build.json>] [--force] [--only id1,id2]
// В Actions cron стоит на 4 часа UTC (летнее/зимнее время), реальный запуск только в 10 и 20 по Киеву,
// один раз на слот (слот хранится в prices.json).
const fs = require('fs');
const path = require('path');
const hotline = require('./hotline');
const telemart = require('./telemart');

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const DIR = path.resolve(arg('--dir') || __dirname);
const FORCE = process.argv.includes('--force');
const ONLY = (arg('--only') || '').split(',').filter(Boolean);
const BUILD = path.join(DIR, 'build.json');
const PRICES = path.join(DIR, 'prices.json');
const IMG = path.join(DIR, 'img');
const SLOT_HOURS = [10, 20];
const KEEP = 1500; // точек истории на опцию (~2 года по 2 в день)

function kyiv(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false })
    .formatToParts(d).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour % 24 };
}

async function saveImage(id, url) {
  if (!url) return null;
  fs.mkdirSync(IMG, { recursive: true });
  const ext = (url.match(/\.(jpe?g|png|webp)(\?|$)/i) || [, 'jpg'])[1].toLowerCase().replace('jpeg', 'jpg');
  const file = `${id}.${ext}`;
  if (fs.existsSync(path.join(IMG, file))) return 'img/' + file;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', Referer: new URL(url).origin + '/' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 2000) return null;
    fs.writeFileSync(path.join(IMG, file), buf);
    return 'img/' + file;
  } catch { return null; }
}

(async () => {
  const build = JSON.parse(fs.readFileSync(BUILD, 'utf8'));
  const prices = fs.existsSync(PRICES) ? JSON.parse(fs.readFileSync(PRICES, 'utf8')) : { opts: {}, slots: [] };
  prices.opts = prices.opts || {}; prices.slots = prices.slots || [];

  const k = kyiv();
  const slot = `${k.date} ${String(k.hour).padStart(2, '0')}:00`;
  if (!FORCE) {
    if (!SLOT_HOURS.includes(k.hour)) { console.log(`Киев ${k.hour}:xx — не слот ${SLOT_HOURS.join('/')}, пропуск`); return; }
    if (prices.slots.includes(slot)) { console.log(`Слот ${slot} уже снят, пропуск`); return; }
  }

  const opts = build.items.flatMap(it => it.options.map(o => ({ ...o, item: it.id })))
    .filter(o => !ONLY.length || ONLY.includes(o.id) || ONLY.includes(o.item));
  const t = new Date().toISOString();
  const notes = [];
  let ok = 0, hlBlocked = process.argv.includes('--no-hotline'), hlFails = 0;

  for (const o of opts) {
    const rec = prices.opts[o.id] = prices.opts[o.id] || { h: [] };
    rec.name = o.name;
    let hl = null, tm = null;

    // hotline: ссылка из build.json, иначе найденная раньше, иначе поиск по запросу
    let hlUrl = o.hotline || rec.hotlineUrl || null;
    if (!hlBlocked) {
      try {
        if (!hlUrl && o.hotlineQuery) {
          const found = (await hotline.search(o.hotlineQuery, 10)).find(x => !o.hotlineMatch || x.name.toUpperCase().includes(o.hotlineMatch.toUpperCase()));
          if (found) { hlUrl = found.url; notes.push(`${o.id}: hotline найден → ${found.name}`); }
          else notes.push(`${o.id}: hotline по запросу «${o.hotlineQuery}» не нашёл`);
        }
        if (hlUrl) {
          hl = await hotline.product(hlUrl);
          rec.hotlineUrl = hlUrl;
        }
        hlFails = 0;
      } catch (e) {
        notes.push(`${o.id}: hotline ${e.message}`);
        // антибот или 2 провала подряд (с серверов GitHub hotline не отвечает) — дальше не долбим
        if (e.message === 'BOT_CHECK' || ++hlFails >= 2) hlBlocked = true;
      }
    }
    if (o.telemart) {
      try { tm = await telemart.product(o.telemart); } catch (e) { notes.push(`${o.id}: telemart ${e.message}`); }
    }

    const tmPrice = tm && tm.inStock && !/відновлен|уцінен|б\/в/i.test(tm.name) ? tm.price : null;
    if (hl) rec.hl = { t, min: hl.min, max: hl.max, count: hl.count, top: hl.top, url: hlUrl };
    if (tm) rec.tm = { t, price: tm.price, inStock: tm.inStock, url: o.telemart };
    // hotline из этого же слота (облако без hotline + ноут с hotline) — не старше 26 ч для «лучшей цены»
    const hlFresh = hl || (rec.hl && Date.now() - Date.parse(rec.hl.t) < 26 * 3600e3 ? rec.hl : null);
    const best = [hlFresh && hlFresh.min, tmPrice].filter(x => typeof x === 'number' && x > 0);
    if (hl || tm) {
      const last = rec.h[rec.h.length - 1];
      if (last && Date.now() - Date.parse(last[0] + ':00Z') < 90 * 60e3) {
        // тот же слот: дополняем точку, а не плодим вторую
        rec.h[rec.h.length - 1] = [last[0], hl ? hl.min : last[1], hl ? hl.count : last[2], tmPrice ?? last[3]];
      } else rec.h.push([t.slice(0, 16), hl ? hl.min : null, hl ? hl.count : null, tmPrice]);
      if (rec.h.length > KEEP) rec.h = rec.h.slice(-KEEP);
      rec.best = best.length ? Math.min(...best) : null;
      rec.bestAt = t;
      ok++;
    }
    if (!rec.img) rec.img = await saveImage(o.id, (hl && hl.image) || (tm && tm.image));
    console.log(`${o.id.padEnd(24)} hl ${hl ? (hl.min ?? '—') + ' (' + hl.count + ')' : 'x'}  tm ${tm ? (tmPrice ?? tm.availability) : '-'}  → ${rec.best ?? '—'}`);
  }

  prices.updatedAt = t;
  prices.lastRun = { t, slot, ok, total: opts.length, hotlineBlocked: hlBlocked, notes: notes.slice(0, 30) };
  if (ok && !ONLY.length) { prices.slots.push(slot); prices.slots = prices.slots.slice(-60); }
  fs.writeFileSync(PRICES, JSON.stringify(prices, null, 1) + '\n');
  console.log(`Готово: ${ok}/${opts.length}${hlBlocked ? ' · hotline недоступен (антибот/блок IP) — только Telemart' : ''}`);
  notes.forEach(n => console.log('  · ' + n));
  if (!ok) process.exit(2);
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
