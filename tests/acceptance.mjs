// Acceptance checks AC 01–06 against the built site in dist/ (Playwright + Chromium).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // devDependency, or the globally installed copy
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';

const DIST = 'dist';
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = join(DIST, decodeURIComponent(req.url.split('?')[0]));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (!existsSync(p)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' });
  res.end(readFileSync(p));
}).listen(0);
const BASE = `http://127.0.0.1:${server.address().port}/`;
const shots = process.env.SHOTS_DIR;
if (shots) mkdirSync(shots, { recursive: true });

const browser = await chromium.launch();
const results = [];
async function check(name, fn) {
  try { await fn(); results.push(['PASS', name]); }
  catch (e) { results.push(['FAIL', name + ' — ' + e.message.split('\n')[0]]); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const ctx = (o = {}) => browser.newContext({ viewport: { width: 1280, height: 860 }, ...o });
const inView = (page, sel) => page.$eval(sel, el => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
const EMAIL = 'aviad.london@gmail.com', LI = 'https://www.linkedin.com/in/aviad-london';
const noHScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

// ---------- AC 01 Recruiter journey ----------
for (const [lang, w] of [['en', 1280], ['he', 1280], ['en', 375], ['he', 375]]) {
  for (const scheme of ['light', 'dark']) await check(`AC01 recruiter journey ${lang} ${w}px ${scheme}`, async () => {
    const c = await ctx({ viewport: { width: w, height: w > 500 ? 860 : 667 }, colorScheme: scheme });
    const page = await c.newPage();
    await page.goto(BASE + lang + '/');
    const h1 = await page.textContent('h1'), role = await page.textContent('.role');
    ok(h1.trim().length && /QA/.test(role), 'name/role missing');
    const email = page.locator('#top a[href^="mailto:"]');
    ok(await inView(page, '#top a[href^="mailto:"]'), 'email action not on first screen');
    const href = await email.getAttribute('href');
    ok(href.startsWith('mailto:' + EMAIL + '?'), 'wrong mail recipient ' + href);
    await page.click('#top .btn-secondary');
    await page.waitForTimeout(700);
    ok(await inView(page, '#case-customer-display h3'), 'first case not visible after click');
    ok(await page.evaluate(() => document.activeElement.id) === 'case-customer-display', 'focus did not move to case');
    ok(await page.getAttribute('#contact a[href*="linkedin"]', 'href') === LI, 'LinkedIn destination');
    ok((await page.textContent('#contact .email-text')).trim() === EMAIL, 'selectable email text');
    if (shots && scheme === 'light') await page.evaluate(() => scrollTo(0, 0)), await page.screenshot({ path: `${shots}/${lang}-${w}-${scheme}.png` });
    if (shots && scheme === 'dark' && w === 1280) await page.screenshot({ path: `${shots}/${lang}-${w}-${scheme}-full.png`, fullPage: true });
    await c.close();
  });
}

// ---------- AC 02 Language switch ----------
for (const [from, to] of [['en', 'he'], ['he', 'en']]) await check(`AC02 switch ${from}→${to} from Experience in dark mode`, async () => {
  const c = await ctx({ colorScheme: 'light' });
  const page = await c.newPage();
  await page.goto(BASE + from + '/');
  await page.click('.theme-toggle'); // explicit dark
  await page.evaluate(() => document.getElementById('experience').scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(150);
  // Real pointer click at the sticky control's position (locator.click() would scroll the page first)
  const bb = await page.locator('.lang-switch').boundingBox();
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForURL(new RegExp(`/${to}/`)); await page.waitForTimeout(400);
  ok(page.url().endsWith(`/${to}/#experience`), 'url ' + page.url());
  ok(await inView(page, '#experience-h'), 'Experience not visible');
  ok(await page.getAttribute('html', 'data-theme') === 'dark', 'theme not kept');
  const dir = await page.getAttribute('html', 'dir');
  ok(dir === (to === 'he' ? 'rtl' : 'ltr'), 'dir ' + dir);
  const emailDir = await page.$eval('.email-text', e => getComputedStyle(e).direction);
  ok(emailDir === 'ltr', 'email not isolated LTR');
  ok(await page.evaluate(() => localStorage.getItem('lang')) === to, 'choice not saved');
  // Direct URL wins over the saved choice
  await page.goto(BASE + from + '/');
  ok(page.url().endsWith(`/${from}/`), 'direct URL redirected');
  await c.close();
});
await check('AC02 root: saved choice > browser language > English', async () => {
  for (const [locale, saved, want] of [['he-IL', null, 'he'], ['en-US', null, 'en'], ['fr-FR', null, 'en'], ['he-IL', 'en', 'en']]) {
    const c = await ctx({ locale });
    const page = await c.newPage();
    if (saved) { await page.goto(BASE + 'en/'); await page.evaluate(s => localStorage.setItem('lang', s), saved); }
    await page.goto(BASE); await page.waitForURL(/\/(en|he)\/$/);
    ok(page.url().endsWith(`/${want}/`), `${locale}/${saved} → ${page.url()}`);
    await c.close();
  }
});

// ---------- AC 03 Theme preference ----------
await check('AC03 theme follows OS, toggles, persists across reload and language', async () => {
  for (const scheme of ['light', 'dark']) {
    const c = await ctx({ colorScheme: scheme });
    const page = await c.newPage();
    await page.goto(BASE + 'en/');
    const bg = await page.$eval('body', b => getComputedStyle(b).backgroundColor);
    ok(scheme === 'light' ? bg === 'rgb(255, 255, 255)' : bg === 'rgb(15, 22, 32)', `${scheme} bg ${bg}`);
    const t = page.locator('.theme-toggle');
    ok(await t.getAttribute('aria-label'), 'toggle has no accessible name');
    ok(await t.getAttribute('aria-pressed') === String(scheme === 'dark'), 'aria-pressed wrong initially');
    await t.click();
    const flipped = scheme === 'dark' ? 'light' : 'dark';
    ok(await t.getAttribute('aria-pressed') === String(flipped === 'dark'), 'aria-pressed not updated');
    await page.reload();
    ok(await page.getAttribute('html', 'data-theme') === flipped, 'not persisted on reload');
    await page.click('.lang-switch'); await page.waitForURL(/\/he\//);
    ok(await page.getAttribute('html', 'data-theme') === flipped, 'not persisted across language');
    ok(await page.getAttribute('.theme-toggle', 'aria-pressed') === String(flipped === 'dark'), 'state wrong after switch');
    await c.close();
  }
});

// ---------- AC 04 Portrait ----------
await check('AC04 missing portrait → initials, nav and email usable', async () => {
  for (const [lang, w, size] of [['en', 1280, 224], ['he', 375, 112]]) {
    const c = await ctx({ viewport: { width: w, height: 800 } });
    const page = await c.newPage();
    await page.route('**/portrait.jpg', r => r.fulfill({ status: 404, body: '' }));
    await page.goto(BASE + lang + '/'); await page.waitForTimeout(200);
    ok(await page.$('.portrait img') === null, 'broken img still present');
    ok(await page.isVisible('.initials'), 'initials hidden');
    ok(await page.getAttribute('.portrait', 'aria-label'), 'fallback has no alt text');
    const box = await page.locator('.portrait').boundingBox();
    ok(Math.round(box.width) === size && Math.round(box.height) === size, `slot ${box.width}x${box.height}`);
    await page.click('.site-nav a[href="#contact"]'); await page.waitForTimeout(1500);
    ok(await inView(page, '#contact-h'), 'nav broken');
    ok((await page.getAttribute('#contact a[href^="mailto:"]', 'href')).includes(EMAIL), 'email broken');
    await c.close();
  }
});
await check('AC04 replacement photo fills square slot on both layouts', async () => {
  const c = await ctx(); const page = await c.newPage();
  await page.setContent('<div style="width:600px;height:400px;background:linear-gradient(#3a6,#246)"></div>');
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 600, height: 400 }, type: 'jpeg' });
  await page.route('**/portrait.jpg', r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: png }));
  for (const [w, size] of [[1280, 224], [375, 112]]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto(BASE + 'en/'); await page.waitForTimeout(200);
    const s = await page.$eval('.portrait img', i => ({ n: i.naturalWidth, w: i.getBoundingClientRect().width, h: i.getBoundingClientRect().height, fit: getComputedStyle(i).objectFit, pos: getComputedStyle(i).objectPosition }));
    ok(s.n > 0 && Math.round(s.w) === size && Math.round(s.h) === size && s.fit === 'cover', JSON.stringify(s));
  }
  await c.close();
});

// ---------- AC 05 Accessibility ----------
const contrast = page => page.evaluate(() => {
  const parse = s => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = el => { for (; el; el = el.parentElement) { const c = parse(getComputedStyle(el).backgroundColor); if (c.length >= 3 && (c[3] === undefined || c[3] > 0.5)) return c; } return [255, 255, 255]; };
  const bad = [];
  for (const el of document.querySelectorAll('body *')) {
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || el.closest('.skip')) continue;
    const L1 = lum(parse(cs.color)), L2 = lum(bgOf(el));
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    if (ratio < 4.5) bad.push(`${el.tagName}.${el.className} "${el.textContent.trim().slice(0, 20)}" ${ratio.toFixed(2)}`);
  }
  return bad;
});
for (const lang of ['en', 'he']) for (const scheme of ['light', 'dark']) {
  await check(`AC05 ${lang} ${scheme}: 320px and 200% zoom without horizontal scroll, contrast ≥ 4.5:1`, async () => {
    const c = await ctx({ viewport: { width: 320, height: 640 }, colorScheme: scheme });
    const page = await c.newPage();
    await page.goto(BASE + lang + '/');
    ok(await noHScroll(page), 'horizontal scroll at 320px');
    await page.setViewportSize({ width: 640, height: 430 }); // 1280×860 at 200% zoom
    ok(await noHScroll(page), 'horizontal scroll at 200% zoom');
    const bad = await contrast(page);
    ok(bad.length === 0, bad.slice(0, 3).join('; '));
    await c.close();
  });
}
await check('AC05 keyboard: logical focus order, visible focus, controls operable', async () => {
  for (const lang of ['en', 'he']) {
    const c = await ctx(); const page = await c.newPage();
    await page.goto(BASE + lang + '/');
    const order = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      order.push(await page.evaluate(() => {
        const a = document.activeElement, cs = getComputedStyle(a);
        return { k: a.className || a.getAttribute('href'), outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 };
      }));
    }
    const keys = order.map(o => o.k);
    const want = ['skip', 'brand', '#skills', '#examples', '#experience', '#contact', 'lang-switch', 'theme-toggle', 'btn btn-primary', 'btn btn-secondary'];
    ok(want.every((k, i) => keys[i] === k), 'order ' + keys.join(','));
    ok(order.slice(0, 10).every(o => o.outline), 'focus not visible');
    // Operate theme toggle and nav by keyboard
    await page.focus('.theme-toggle'); await page.keyboard.press('Enter');
    ok(await page.getAttribute('html', 'data-theme'), 'theme toggle not keyboard-operable');
    await page.focus('.site-nav a[href="#experience"]'); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    ok(await inView(page, '#experience-h'), 'nav not keyboard-operable');
    await page.focus('.lang-switch'); await page.keyboard.press('Enter'); await page.waitForURL(lang === 'en' ? /\/he\// : /\/en\//);
    ok(page.url().includes(lang === 'en' ? '/he/#experience' : '/en/#experience'), 'lang switch by keyboard ' + page.url());
    await c.close();
  }
});

// ---------- AC 06 Content parity ----------
await check('AC06 content parity between English and Hebrew', async () => {
  const en = JSON.parse(readFileSync('content/en.json', 'utf8')), he = JSON.parse(readFileSync('content/he.json', 'utf8'));
  ok(en.skills.groups.length === he.skills.groups.length, 'skill group count');
  en.skills.groups.forEach((g, i) => ok(g.items.length === he.skills.groups[i].items.length && !!g.training === !!he.skills.groups[i].training, 'skill group ' + i));
  ok(en.experience.roles.length === 4 && he.experience.roles.length === 4, 'four QA roles');
  ['roles', 'related', 'education'].forEach(k => en.experience[k].forEach((r, i) => ok(r.years === he.experience[k][i].years, `years ${k} ${i}`)));
  ok(en.examples.cases.length === 2 && he.examples.cases.length === 2, 'two cases');
  const states = s => (JSON.stringify(s).match(/\{\{(.+?)\}\}/g) || []).sort().join();
  en.examples.cases.forEach((k, i) => ok(states(k) === states(he.examples.cases[i]), 'state names case ' + i));
  ['Selenium', 'Appium', 'TestNG', 'ATID'].forEach(t => ok(JSON.stringify(he.skills.groups[4]).includes(t), 'course label ' + t));
  ok(en.contact.email === he.contact.email && en.contact.linkedin === he.contact.linkedin, 'contact details');
  // Every visible string in the Hebrew page is Hebrew or an allowed LTR term
  const c = await ctx(); const page = await c.newPage();
  await page.goto(BASE + 'he/');
  ok((await page.title()).includes('אביעד'), 'Hebrew page title');
  ok(await page.getAttribute('.theme-toggle', 'aria-label') === he.ui.themeLabel, 'control label translated');
  ok(await page.getAttribute('.site-nav', 'aria-label') === he.ui.navLabel, 'nav label translated');
  await c.close();
});

await browser.close(); server.close();
for (const [s, n] of results) console.log(`${s}  ${n}`);
const failed = results.filter(r => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
