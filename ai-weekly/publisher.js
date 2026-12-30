#!/usr/bin/env node
// AI Weekly cloud publisher. Runs in GitHub Actions (Khanchic/dashboards, .github/workflows/ai-weekly-publish.yml)
// as ai-weekly/publisher.js. Source of truth: automation/ai-weekly/cloud-publisher.js (deployed by cloud.js deploy).
//
// Posts a draft when it is due:
//   status "approved" (Sasha pressed Approve on the hub Preview tab): Kyiv date > draft date, or draft date and Kyiv hour
//     >= publish hour (10). Approve after 10:00 -> the approval commit triggers this workflow -> posts right away.
//   status "draft" with autopublish_at (11.12.2026, Sasha: no answer by Fri 10:00 + clean checks -> goes out by itself):
//     within 24 h after autopublish_at. Never when red_flag / rejected / hold, or when a correction is not finished.
//
// Anti double-post: status goes approved -> publishing (committed + pushed BEFORE calling LinkedIn) -> published|failed.
// A draft that has a post_urn in its history is never posted again.
//
// env: LINKEDIN_TOKEN, LINKEDIN_PERSON_URN (repo secrets), optional LINKEDIN_VERSION, AIW_DRY_RUN=1
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = process.cwd();
const DRAFTS = path.join(ROOT, 'ai-weekly', 'drafts');
const PUBLISH_HOUR = 10;
const LI_VERSION = process.env.LINKEDIN_VERSION || '202610';
const DRY = process.env.AIW_DRY_RUN === '1';

const readJSON = (f, fb) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return fb; } };
const writeJSON = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n', 'utf8');
const log = (...a) => console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...a);

function kyiv(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

// null = may go out without an answer now, otherwise the reason why not
function autoBlocked(st, meta, req, nowMs = Date.now()) {
  if (st.status !== 'draft') return `status ${st.status}`;
  const at = Date.parse(st.autopublish_at || '');
  if (isNaN(at)) return 'no autopublish_at';
  if (st.hold) return 'on hold (approval was taken back)';
  if (!(meta.filter && meta.filter.pass === true) || (meta.filter.hard_fails || []).length) return 'checks are not clean';
  if (req && req.state !== 'done') return `correction is ${req.state}`;
  if (nowMs < at) return `waits for ${st.autopublish_at}`;
  if (nowMs - at > 24 * 3600000) return 'autopublish window is over';
  return null;
}

// Sasha's pick of the week (hub Preview tab writes pick.json {pick: "chatgpt|claude|gemini"|null}) -> cover-<id>.png.
// No pick, or anything wrong with that file -> the ordinary cover.png, the post still goes out.
function chooseCover(dir, meta) {
  const plain = { file: path.join(dir, 'cover.png'), pick: null, name: null, why: '' };
  try {
    const mine = readJSON(path.join(dir, 'pick.json'), null) || {}, want = mine.pick;
    if (!want) return plain;
    const o = ((meta.my_pick || {}).options || []).find(x => x.id === want);
    const file = path.join(dir, `cover-${want}.png`);
    if (!o || !o.cover_v || !fs.existsSync(file)) { log(`pick "${want}": no cover for it, using cover.png`); return plain; }
    const v = require('crypto').createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 10);
    if (v !== o.cover_v) { log(`pick "${want}": cover is out of date, using cover.png`); return plain; }
    return { file, pick: o.id, name: o.name, why: typeof mine.why === 'string' ? mine.why.replace(/\s+/g, ' ').trim() : '' };
  } catch (e) { log('pick: ' + e.message + ', using cover.png'); return plain; }
}

// his one line "why this one" goes into the post before "So what". Same function on the Preview tab (hub-page.html pvWithPick):
// what he sees there is what is posted.
function withPick(text, name, why) {
  const line = `My pick of the week: ${name}. ${why}`, rows = text.split('\n');
  let i = rows.findIndex(r => /^So what:/i.test(r));
  if (i < 0) i = rows.findIndex(r => /^#[A-Za-z]/.test(r));
  if (i < 0) i = rows.findIndex(r => /^Sources:/i.test(r));
  if (i < 0) return text + '\n\n' + line;
  rows.splice(i, 0, line, '');
  return rows.join('\n');
}
function finalText(text, cv) {
  if (!cv.pick || !cv.why) return text;
  if (/[\u0400-\u04FF]/.test(cv.why)) { log('pick line is not in English, posting without it'); return text; }
  const full = withPick(text, cv.name, cv.why);
  if (full.length > 3000) { log(`pick line does not fit (${full.length} chars), posting without it`); return text; }
  return full;
}

function git(cmd) { return execSync(`git ${cmd}`, { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim(); }
function commit(files, msg) {
  if (DRY) { log('DRY: would commit', files.join(', '), '-', msg); return; }
  git('config user.name "ai-weekly-bot"');
  git('config user.email "ai-weekly-bot@users.noreply.github.com"');
  git(`add ${files.map(f => JSON.stringify(path.relative(ROOT, f))).join(' ')}`);
  git(`commit -m ${JSON.stringify(msg)}`);
  git('pull --rebase origin main');
  git('push origin main');
}

// LinkedIn "little" text: escape reserved chars, keep #hashtags as hashtag templates (same as automation/ai-weekly/linkedin.js)
function escapeLittle(text) {
  const tags = [];
  let t = text.replace(/(^|\s)#([A-Za-z][A-Za-z0-9_]*)/g, (m, pre, tag) => { tags.push(tag); return `${pre}\u0000${tags.length - 1}\u0000`; });
  t = t.replace(/[\\|{}@\[\]()<>#*_~]/g, c => '\\' + c);
  return t.replace(/\u0000(\d+)\u0000/g, (m, i) => `{hashtag|\\#|${tags[Number(i)]}}`);
}

async function li(token, method, url, body, raw) {
  const headers = { Authorization: `Bearer ${token}` };
  if (!raw) Object.assign(headers, { 'Linkedin-Version': LI_VERSION, 'X-Restli-Protocol-Version': '2.0.0', 'Content-Type': 'application/json' });
  const r = await fetch(url, { method, headers, body: raw || (body ? JSON.stringify(body) : undefined) });
  const text = await r.text();
  if (!r.ok) {
    const hint = r.status === 401 ? ' (LinkedIn token expired/invalid: run li-auth.js login on the laptop, it updates the GitHub secret)' : '';
    throw new Error(`${method} ${url.replace(/\?.*/, '')} -> HTTP ${r.status}${hint}: ${text.slice(0, 400)}`);
  }
  let json = null; try { json = text ? JSON.parse(text) : null; } catch (e) {}
  return { headers: r.headers, json };
}

async function postToLinkedIn({ token, author, commentary, imagePath, title, altText }) {
  const api = 'https://api.linkedin.com';
  let uploadUrl, image;
  for (let i = 1; ; i++) {                                // image upload is safe to repeat; the post itself never is
    try {
      const init = await li(token, 'POST', `${api}/rest/images?action=initializeUpload`, { initializeUploadRequest: { owner: author } });
      ({ uploadUrl, image } = init.json.value);
      await li(token, 'PUT', uploadUrl, null, fs.readFileSync(imagePath));
      break;
    } catch (e) {
      if (i >= 3 || /HTTP 40[13]/.test(e.message)) throw e;
      log(`image upload try ${i} failed, again in 20 s: ${e.message}`);
      await new Promise(r => setTimeout(r, 20000));
    }
  }
  for (let i = 0; i < 10; i++) {
    try { const st = await li(token, 'GET', `${api}/rest/images/${encodeURIComponent(image)}`); if (st.json && st.json.status === 'AVAILABLE') break; } catch (e) {}
    await new Promise(r => setTimeout(r, 2000));
  }
  const res = await li(token, 'POST', `${api}/rest/posts`, {
    author, commentary, visibility: 'PUBLIC',
    distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
    content: { media: { title, id: image, altText } },
    lifecycleState: 'PUBLISHED', isReshareDisabledByAuthor: false,
  });
  const urn = res.headers.get('x-restli-id');
  return { post_urn: urn, image_urn: image, post_url: urn ? `https://www.linkedin.com/feed/update/${urn}/` : null };
}

async function main() {
  if (!fs.existsSync(DRAFTS)) { log('no drafts dir'); return; }
  const now = kyiv();
  const dates = fs.readdirSync(DRAFTS).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const due = [];
  for (const date of dates) {
    const st = readJSON(path.join(DRAFTS, date, 'status.json'), null);
    if (!st) continue;
    if (st.status === 'publishing') { log(`${date}: status "publishing" left over (crashed run?) - NOT retrying automatically; check LinkedIn, then set approved/published on the page`); continue; }
    if (st.status !== 'approved' && st.status !== 'draft') continue;
    if ((st.history || []).some(h => h.post_urn)) { log(`${date}: already has a post_urn, skip`); continue; }
    if (st.status === 'draft') {
      const why = autoBlocked(st, readJSON(path.join(DRAFTS, date, 'meta.json'), {}), readJSON(path.join(DRAFTS, date, 'edit-request.json'), null));
      log(`${date}: not approved, ${why ? 'stays: ' + why : 'no answer and clean -> DUE'}`);
      if (!why) due.push(date);
      continue;
    }
    const isDue = now.date > date || (now.date === date && now.hour >= PUBLISH_HOUR);
    log(`${date}: approved, ${isDue ? 'DUE' : `waits for ${date} ${PUBLISH_HOUR}:00 Kyiv (now ${now.date} ${now.hour}h)`}`);
    if (isDue) due.push(date);
  }
  if (!due.length) return;
  if (due.length > 1) log(`more than one approved draft is due (${due.join(', ')}): posting only the latest, older ones stay approved`);
  const date = due[due.length - 1];

  const dir = path.join(DRAFTS, date);
  const stFile = path.join(dir, 'status.json');
  const meta = readJSON(path.join(dir, 'meta.json'), {});
  const mdFile = path.join(dir, 'post.md'), cover = path.join(dir, 'cover.png');
  const st = readJSON(stFile, {});
  const fail = msg => {
    st.status = 'failed'; st.error = msg; (st.history ||= []).push({ at: new Date().toISOString(), action: 'publish_failed', by: 'cloud', reason: msg });
    writeJSON(stFile, st); commit([stFile], `ai-weekly: publish ${date} FAILED`); console.error('FAILED: ' + msg); process.exitCode = 1;
  };
  if (!fs.existsSync(mdFile) || !fs.existsSync(cover)) return fail('draft incomplete (post.md / cover.png missing)');
  const token = process.env.LINKEDIN_TOKEN, author = process.env.LINKEDIN_PERSON_URN;
  if (!token || !author) return fail('LINKEDIN_TOKEN / LINKEDIN_PERSON_URN secrets are not set in the repo');
  const text = fs.readFileSync(mdFile, 'utf8').trim();
  if (text.length > 3000) return fail(`post is ${text.length} chars, LinkedIn limit is 3000 - shorten it on the Preview tab`);

  // lock: commit "publishing" first. If the push fails (someone changed the draft), we stop without posting.
  if (st.status === 'draft') { st.auto_published = true; (st.history ||= []).push({ at: new Date().toISOString(), action: 'auto_approved', by: 'cloud', reason: 'no answer by the slot' }); }
  st.status = 'publishing'; (st.history ||= []).push({ at: new Date().toISOString(), action: 'publishing', by: 'cloud' });
  writeJSON(stFile, st);
  commit([stFile], `ai-weekly: publishing ${date}`);

  const issue = meta.issue || st.issue || '?';
  const headlines = meta.headlines || [];
  const cv = chooseCover(dir, meta);
  const altText = cv.name ? `AI Weekly #${issue} cover. My pick of the week: ${cv.name}. Headlines: ${headlines.join('; ')}` : `AI Weekly #${issue} cover: ${headlines.join('; ')}`;
  const full = finalText(text, cv);
  log(`cover: ${path.basename(cv.file)}, pick line: ${full === text ? 'no' : 'yes'}`);
  if (DRY) { log('DRY: would post', full.length, 'chars, issue', issue, '| alt:', altText); if (process.env.AIW_DRY_OUT) fs.writeFileSync(process.env.AIW_DRY_OUT, full, 'utf8'); return; }
  let res;
  try {
    res = await postToLinkedIn({ token, author, commentary: escapeLittle(full),imagePath: cv.file, title: `AI Weekly #${issue}`, altText });
  } catch (e) { return fail(e.message); }
  const at = new Date().toISOString();
  Object.assign(st, { status: 'published', published_at: at, post_urn: res.post_urn, post_url: res.post_url, error: undefined });
  if (cv.pick) st.my_pick = cv.pick;
  st.history.push({ at, action: 'published', by: 'cloud', post_urn: res.post_urn, image_urn: res.image_urn });
  writeJSON(stFile, st);
  const changed = [stFile];
  if (full !== text) { fs.writeFileSync(mdFile, full + '\n', 'utf8'); changed.push(mdFile); }     // post.md = what was really posted
  commit(changed, `ai-weekly: published #${issue} (${date})`);
  log(`published ${res.post_url}`);
}

module.exports = { autoBlocked, chooseCover, withPick, finalText };
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
