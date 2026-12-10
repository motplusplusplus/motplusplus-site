// +1 museum checks (2026-12-10): /museum and a placement page on a 390 px touch phone and a
// 1440 px desktop. Touch input goes through the DevTools protocol (real touch events, two
// fingers for pinch), so PhotoSwipe and Mapbox see what a phone sends.
//   node museum.mjs --base=http://localhost:3456      (or a preview Worker, or live)
// Screenshots: tests/devices/screens/<date>/museum-*.png. Exits 1 if any check fails.
import puppeteer from 'puppeteer';
import fs from 'node:fs';

const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const BASE = (arg('base') ?? 'https://motplusplusplus.com').replace(/\/$/, '');
const OUT = arg('out') ?? new URL(`./screens/${new Date().toISOString().slice(0, 10)}`, import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const log = (k, ok, info = '') => { results.push({ k, ok, info }); console.log(ok ? 'PASS' : 'FAIL', k, info); };

const PHONE = { viewport: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' };
const DESK = { viewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, ua: '' };

/** One- or two-finger touch gesture through CDP. paths: per finger, a list of [x, y]. */
async function gesture(cdp, paths, steps = 12, stepMs = 16) {
  const at = i => paths.map((p, id) => { const t = Math.min(1, i / steps); const [x0, y0] = p[0], [x1, y1] = p[1]; return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, id }; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i) }); await wait(stepMs); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const tap = async (cdp, x, y) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await wait(40);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const center = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
try {
  for (const [dname, dev] of [['phone', PHONE], ['desktop', DESK]]) {
    const page = await browser.newPage();
    if (dev.ua) await page.setUserAgent(dev.ua);
    await page.setViewport(dev.viewport);
    // count layout shifts from the first paint
    await page.evaluateOnNewDocument(() => {
      window.__cls = 0;
      new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    const cdp = await page.createCDPSession();
    await page.goto(`${BASE}/museum/`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.evaluate(() => document.fonts?.ready);
    await wait(800);
    await page.screenshot({ path: `${OUT}/museum-top--${dname}.png` });
    const hs = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    log(`no sideways scroll ${dname}`, hs <= 0, `overflow ${hs}px`);
    const n = await page.evaluate(() => document.querySelectorAll('.mu-item').length);
    log(`placements listed ${dname}`, n === 5, `${n}`);

    // ── the viewer: tap a photo ──────────────────────────────────────────
    const first = await page.evaluate(() => { const b = document.querySelector('.mu-item button.mu-media'); b.scrollIntoView({ block: 'center' }); return b.closest('.mu-item').dataset.slug; });
    await wait(400);
    const photos = await page.evaluate(s => document.querySelector(`#p-${s} button.mu-media`).getAttribute('aria-label'), first);
    const c = await center(page, `#p-${first} button.mu-media`);
    if (dname === 'phone') await tap(cdp, c[0], c[1]); else await page.mouse.click(c[0], c[1]);
    await wait(700);
    const open = await page.evaluate(() => ({ open: !!document.querySelector('.pswp--open'), hash: location.hash, cap: document.querySelector('.gv-cap')?.textContent ?? '', counter: document.querySelector('.pswp__counter')?.textContent ?? '' }));
    log(`photo opens the viewer ${dname}`, open.open && open.hash === '#view-1', `${photos}; ${open.counter}; caption "${open.cap}"`);
    await page.screenshot({ path: `${OUT}/museum-viewer--${dname}.png` });
    const total = +(open.counter.split('/')[1] ?? 1);

    if (dname === 'phone') {
      // swipe left through every photo and past the end: never leaves this placement
      for (let i = 0; i < total + 1; i++) { await gesture(cdp, [[[330, 420], [60, 420]]], 10); await wait(350); }
      const after = await page.evaluate(() => document.querySelector('.pswp__counter')?.textContent ?? '');
      log('swiping stays inside one placement', after.endsWith(`/ ${total}`) && +after.split('/')[0] <= total, `${after} (of ${total})`);
      // pinch out zooms
      const before = await page.evaluate(() => getComputedStyle(document.querySelector('.pswp__item[aria-hidden="false"] .pswp__zoom-wrap') ?? document.body).transform);
      await gesture(cdp, [[[175, 420], [120, 420]], [[215, 420], [270, 420]]], 14);
      await wait(400);
      const zoomed = await page.evaluate(() => getComputedStyle(document.querySelector('.pswp__item[aria-hidden="false"] .pswp__zoom-wrap') ?? document.body).transform);
      log('pinch zooms the photo', zoomed !== before, `${before} -> ${zoomed}`);
      await page.screenshot({ path: `${OUT}/museum-viewer-pinch--phone.png` });
      // double-tap back to fit, then swipe down closes
      await tap(cdp, 195, 420); await wait(80); await tap(cdp, 195, 420); await wait(500);
      await gesture(cdp, [[[195, 300], [195, 760]]], 14);
      await wait(700);
      const closed = await page.evaluate(() => ({ open: !!document.querySelector('.pswp'), url: location.pathname + location.hash }));
      log('swipe down closes the viewer', !closed.open && closed.url === '/museum/', closed.url);
      // reopen; the phone's back button closes it and stays on /museum
      if (dname === 'phone') await tap(cdp, c[0], c[1]);
      await wait(700);
      await page.goBack();
      await wait(600);
      const back = await page.evaluate(() => ({ open: !!document.querySelector('.pswp'), url: location.pathname + location.hash }));
      log('back button closes the viewer', !back.open && back.url === '/museum/', back.url);
    } else {
      await page.keyboard.press('ArrowRight'); await wait(300);
      const k = await page.evaluate(() => document.querySelector('.pswp__counter')?.textContent ?? '');
      await page.keyboard.press('Escape'); await wait(500);
      const esc = await page.evaluate(() => !!document.querySelector('.pswp'));
      log('arrow keys and esc', (total < 2 || k.startsWith('2')) && !esc, `${k}, closed ${!esc}`);
    }

    // ── the map ─────────────────────────────────────────────────────────
    await page.evaluate(() => document.getElementById('map').scrollIntoView({ block: 'center' }));
    await page.waitForSelector('.mu-map-live.is-ready', { timeout: 20000 }).catch(() => null);
    await wait(1800); // the settle
    const pins = await page.evaluate(() => document.querySelectorAll('.mu-pin').length);
    log(`map ready with pins ${dname}`, pins === 5, `${pins} pins`);
    const overlap = await page.evaluate(() => { const r = [...document.querySelectorAll('.mu-pin > span')].map(e => e.getBoundingClientRect()); let o = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (Math.hypot(r[i].x - r[j].x, r[i].y - r[j].y) < 20) o++; return o; });
    log(`no pins on top of each other ${dname}`, overlap === 0, `${overlap} overlapping pairs`);
    const hidden = await page.evaluate(() => {
      const box = document.querySelector('.mu-map-live')?.getBoundingClientRect();
      const ctl = document.querySelector('.mu-ctl')?.getBoundingClientRect();
      const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      return [...document.querySelectorAll('.mu-pin > span')].filter(e => {
        const r = e.getBoundingClientRect();
        const inside = box && r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom;
        return !inside || (ctl && hit(r, ctl));
      }).map(e => e.textContent);
    });
    log(`all pins in view, none under the controls ${dname}`, hidden.length === 0, hidden.length ? `hidden: ${hidden.join(', ')}` : 'all clear');
    await page.screenshot({ path: `${OUT}/museum-map--${dname}.png` });

    if (dname === 'phone') {
      // one finger on the map scrolls the page, it does not move the map
      const cam0 = await page.evaluate(() => document.querySelector('.mu-pin')?.getBoundingClientRect().left);
      const y0 = await page.evaluate(() => scrollY);
      const m = await center(page, '#map');
      await gesture(cdp, [[[m[0], m[1] + 60], [m[0] + 80, m[1] - 120]]], 12);
      await wait(600);
      const cam1 = await page.evaluate(() => document.querySelector('.mu-pin')?.getBoundingClientRect().left);
      const hint = await page.evaluate(() => { const b = document.querySelector('.mapboxgl-touch-pan-blocker'); return b ? getComputedStyle(b).opacity + ' ' + b.textContent : 'none'; });
      const y1 = await page.evaluate(() => scrollY);
      log('one finger does not move the map', Math.abs((cam1 ?? 0) - (cam0 ?? 0)) < 2, `pin x ${cam0} -> ${cam1}; hint: ${hint}; page scrollY ${y0} -> ${y1}`);
    }

    // tap a pin: the card opens and the placement in the list lights up
    const pinSlug = 'tran-minh-duc-flowers';
    await page.evaluate(() => document.getElementById('map').scrollIntoView({ block: 'center' }));
    await wait(300);
    const pc = await center(page, `.mu-pin[data-slug="${pinSlug}"]`);
    if (dname === 'phone') await tap(cdp, pc[0], pc[1]); else await page.mouse.click(pc[0], pc[1]);
    await wait(500);
    const card = await page.evaluate(s => ({ card: document.querySelector('.mu-card')?.innerText.replace(/\s+/g, ' ') ?? '', hot: [...document.querySelectorAll('.mu-item.is-hot')].map(e => e.dataset.slug), pinHot: !!document.querySelector(`.mu-pin.is-hot[data-slug="${s}"]`) }), pinSlug);
    log(`pin tap opens its card and highlights the list ${dname}`, card.card.includes('flowers') && card.hot[0] === pinSlug && card.pinHot, `${card.card.slice(0, 80)}; list: ${card.hot}`);
    await page.screenshot({ path: `${OUT}/museum-pin-card--${dname}.png` });

    if (dname === 'phone') {
      // the card's photo opens the viewer, back closes it, then swipe the sheet down
      const cp = await center(page, '.mu-card-photo');
      await tap(cdp, cp[0], cp[1]); await wait(700);
      const v = await page.evaluate(() => !!document.querySelector('.pswp--open'));
      await page.screenshot({ path: `${OUT}/museum-pin-viewer--phone.png` });
      await page.goBack(); await wait(600);
      log('card photo opens the viewer', v);
      const s = await page.evaluate(() => { const r = document.querySelector('.mu-card').getBoundingClientRect(); return [r.left + r.width * 0.7, r.top + 40]; });
      await gesture(cdp, [[s, [s[0], s[1] + 200]]], 10);
      await wait(500);
      const gone = await page.evaluate(() => !document.querySelector('.mu-card'));
      log('swipe the sheet down to close it', gone);
    } else {
      await page.mouse.click(60, (await center(page, '#map'))[1]);
      await wait(300);
      log('click outside closes the card', await page.evaluate(() => !document.querySelector('.mu-card')));
    }

    // list -> pin: the "map" button scrolls to the map and pulses the pin
    await page.evaluate(() => document.querySelector('#p-dao-tung-it-seems-to-be').scrollIntoView({ block: 'center' }));
    await wait(400);
    const mb = await center(page, '#p-dao-tung-it-seems-to-be .mu-pinbtn');
    if (dname === 'phone') await tap(cdp, mb[0], mb[1]); else await page.mouse.click(mb[0], mb[1]);
    await wait(1100);
    const pulse = await page.evaluate(() => { const r = document.getElementById('map').getBoundingClientRect(); return { inView: r.top < innerHeight && r.bottom > 0, pulse: !!document.querySelector('.mu-pin.is-pulse[data-slug="dao-tung-it-seems-to-be"]') }; });
    log(`"map" button scrolls to the map and pulses the pin ${dname}`, pulse.inView && pulse.pulse);

    const cls = await page.evaluate(() => window.__cls);
    log(`layout shift on /museum ${dname}`, cls < 0.02, `CLS ${cls.toFixed(4)}`);

    // ── a placement page ────────────────────────────────────────────────
    for (const slug of ['thy-truong-x-hoang-nam-viet', 'cian-duggan-entrances', 'afarm-first-iteration']) {
      await page.goto(`${BASE}/museum/${slug}/`, { waitUntil: 'networkidle2', timeout: 60000 });
      await wait(600);
      const info = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent, hero: !!document.querySelector('.c-ev-hero'), grid: document.querySelectorAll('.c-gallery button').length, dl: document.querySelector('.c-ev-dl')?.innerText.replace(/\s+/g, ' '), cls: window.__cls, hs: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      log(`placement page ${slug} ${dname}`, !!info.h1 && info.hs <= 0, `hero ${info.hero}, grid ${info.grid}; ${info.dl?.slice(0, 140)}`);
      await page.screenshot({ path: `${OUT}/museum-page-${slug}--${dname}.png` });
      if (dname === 'phone') await page.screenshot({ path: `${OUT}/museum-page-${slug}--${dname}--full.png`, fullPage: true });
    }
    await page.close();
  }

  // reduced motion: everything visible at once, no fade-in
  const page = await browser.newPage();
  await page.setViewport(PHONE.viewport);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(`${BASE}/museum/`, { waitUntil: 'networkidle2' });
  const rm = await page.evaluate(() => ({ armed: !!document.querySelector('.mu-anim'), hidden: [...document.querySelectorAll('.mu-item')].filter(e => getComputedStyle(e).opacity !== '1').length }));
  log('reduced motion: no fade-in', !rm.armed && rm.hidden === 0, JSON.stringify(rm));
} finally {
  await browser.close();
}
fs.writeFileSync(`${OUT}/museum-results.json`, JSON.stringify(results, null, 2));
const failed = results.filter(r => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed · screenshots in ${OUT}`);
process.exit(failed ? 1 : 0);
