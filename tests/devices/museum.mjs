// +1 museum checks (2026-12-10): /museum (the map is the first screen, with a side panel on
// desktop and a bottom sheet on phones, MoT+++ sites and placements) and the placement pages,
// on a 390 px touch phone and a 1440 px desktop. Touch input goes through the DevTools protocol (real touch events, two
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
    await page.waitForSelector('.mu-map-live.is-ready', { timeout: 20000 }).catch(() => null);
    await wait(1800); // the settle
    await page.screenshot({ path: `${OUT}/museum-first-screen--${dname}.png` });
    const loadCls = await page.evaluate(() => window.__cls);
    log(`no layout shift while the page and map load ${dname}`, loadCls < 0.02, `CLS ${loadCls.toFixed(4)}`);
    const hs = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    log(`no sideways scroll ${dname}`, hs <= 0, `overflow ${hs}px`);
    const n = await page.evaluate(() => document.querySelectorAll('.mu-item').length);
    log(`placements listed ${dname}`, n === 5, `${n}`);

    // ── the viewer: tap a photo ──────────────────────────────────────────
    const first = await page.evaluate(() => { const b = document.querySelector('.mu-item button.mu-media'); b.scrollIntoView({ block: 'center' }); return b.closest('.mu-item').dataset.key; });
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

    // ── the map: the first screen ───────────────────────────────────────
    await page.evaluate(() => scrollTo(0, 0));
    await wait(300);
    const counts = await page.evaluate(() => ({ all: document.querySelectorAll('.mu-pin').length, sites: document.querySelectorAll('.mu-pin.is-site').length, ready: !!document.querySelector('.mu-map-live.is-ready') }));
    log(`map ready: 5 placements + 2 MoT+++ sites ${dname}`, counts.ready && counts.all === 7 && counts.sites === 2, JSON.stringify(counts));
    const stageInfo = await page.evaluate(() => { const r = document.getElementById('map').getBoundingClientRect(); return { top: r.top, h: r.height, vh: innerHeight, w: r.width, vw: innerWidth }; });
    log(`map fills the first screen ${dname}`, Math.abs(stageInfo.top + stageInfo.h - stageInfo.vh) <= 2 && stageInfo.w === stageInfo.vw, JSON.stringify(stageInfo));
    const status = await page.evaluate(() => document.querySelector('.mu-pstatus')?.textContent ?? '');
    log(`status counts placements only ${dname}`, status.startsWith('5 placements since 2017'), status);
    const overlap = await page.evaluate(() => { const r = [...document.querySelectorAll('.mu-pin > span')].map(e => e.getBoundingClientRect()); let o = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (Math.hypot(r[i].x - r[j].x, r[i].y - r[j].y) < 20) o++; return o; });
    log(`no pins on top of each other ${dname}`, overlap === 0, `${overlap} overlapping pairs`);
    // framing: every pin inside the map and clear of the title, controls, panel/sheet and cue
    const framing = () => page.evaluate(() => {
      const st = document.getElementById('map').getBoundingClientRect();
      const covers = ['.mu-otitle', '.mu-ctl', '.mu-panel:not(.is-collapsed):not(.is-under)', '.mu-cue', '.mu-card']
        .map(s => [s, document.querySelector(s)?.getBoundingClientRect()]).filter(([, r]) => r && r.width && r.height);
      const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      return [...document.querySelectorAll('.mu-pin > span')].flatMap(e => {
        const r = e.getBoundingClientRect();
        const name = e.textContent;
        if (r.left < st.left || r.right > st.right || r.top < st.top || r.bottom > st.bottom) return [`${name} off the map`];
        return covers.filter(([, c]) => hit(r, c)).map(([s]) => `${name} under ${s}`);
      });
    });
    const f0 = await framing();
    log(`pin framing: all pins in view, none under the panel/sheet/controls ${dname}`, f0.length === 0, f0.length ? f0.join('; ') : 'all clear');

    if (dname === 'phone') {
      // the sheet rests at its peek: the status, the sites and the first placement in view
      const peek = await page.evaluate(() => {
        const p = document.querySelector('.mu-panel').getBoundingClientRect();
        const first = document.querySelector('.mu-panel ol .mu-prow')?.getBoundingClientRect();
        return { h: Math.round(p.height), want: parseFloat(getComputedStyle(document.getElementById('map')).getPropertyValue('--mu-peek')), firstIn: !!first && first.top >= p.top && first.bottom <= p.bottom + 1 };
      });
      log('sheet rests at peek with the first placement in view', Math.abs(peek.h - peek.want) <= 1 && peek.firstIn, JSON.stringify(peek));
      // drag it up
      const hd = await center(page, '.mu-panel-head');
      await gesture(cdp, [[hd, [hd[0], hd[1] - 330]]], 12, 20);
      await wait(500);
      const up = await page.evaluate(() => ({ h: Math.round(document.querySelector('.mu-panel').getBoundingClientRect().height), cls: document.querySelector('.mu-panel').className }));
      log('drag the sheet up', up.h > peek.want + 100 && /is-(half|full)/.test(up.cls), JSON.stringify(up));
      await page.screenshot({ path: `${OUT}/museum-sheet-up--phone.png` });
      // and down again
      const hd2 = await center(page, '.mu-panel-head');
      await gesture(cdp, [[hd2, [hd2[0], hd2[1] + 420]]], 12, 20);
      await wait(500);
      const down = await page.evaluate(() => ({ h: Math.round(document.querySelector('.mu-panel').getBoundingClientRect().height), cls: document.querySelector('.mu-panel').className }));
      log('drag the sheet down to peek', Math.abs(down.h - peek.want) <= 1 && /is-peek/.test(down.cls), JSON.stringify(down));
      // one finger moves the map here (it is the whole screen); the page does not scroll
      const x0 = await page.evaluate(() => document.querySelector('.mu-pin')?.getBoundingClientRect().left);
      const y0 = await page.evaluate(() => scrollY);
      await gesture(cdp, [[[200, 260], [120, 330]]], 12);
      await wait(700);
      const x1 = await page.evaluate(() => document.querySelector('.mu-pin')?.getBoundingClientRect().left);
      const y1 = await page.evaluate(() => scrollY);
      log('one finger moves the map, not the page', Math.abs(x1 - x0) > 30 && y1 === y0, `pin x ${x0?.toFixed(0)} -> ${x1?.toFixed(0)}; scrollY ${y0} -> ${y1}`);
      await page.evaluate(() => document.querySelector('.mu-ctl-text')?.click()); // show all again
      await wait(1200);
    } else {
      // hover a row: its pin lights; collapse and reopen the panel
      const rc = await center(page, '.mu-prow[data-key="cian-duggan-entrances"]');
      await page.mouse.move(rc[0], rc[1]);
      await wait(200);
      const near = await page.evaluate(() => !!document.querySelector('.mu-pin.is-near[data-key="cian-duggan-entrances"]'));
      log('hover a row lights its pin', near);
      await page.mouse.move(900, 450);
      await page.click('.mu-tab'); await wait(450);
      const col = await page.evaluate(() => ({ x: Math.round(document.querySelector('.mu-panel').getBoundingClientRect().right), title: Math.round(document.querySelector('.mu-otitle').getBoundingClientRect().left) }));
      await page.screenshot({ path: `${OUT}/museum-panel-collapsed--desktop.png` });
      await page.click('.mu-tab'); await wait(450);
      const exp = await page.evaluate(() => Math.round(document.querySelector('.mu-panel').getBoundingClientRect().right));
      log('the panel collapses and comes back', col.x <= 1 && col.title < 60 && exp >= 350, `collapsed right ${col.x}, title x ${col.title}; open right ${exp}`);
    }

    // ── select a placement from the list: the map flies (eased), the card opens ──
    const key = 'afarm-first-iteration';
    const pinX = () => page.evaluate(k => { const r = document.querySelector(`.mu-pin[data-key="${k}"] > span`).getBoundingClientRect(); return [r.left, r.top]; }, key);
    if (dname === 'phone') {
      await page.evaluate(() => { const b = document.querySelector('.mu-panel-body'); b.scrollTop = 0; });
      // the matchbox is the last placement: raise the sheet to reach it
      const g = await center(page, '.mu-grab');
      await tap(cdp, g[0], g[1]); await wait(400);
      const g2 = await center(page, '.mu-grab');
      await tap(cdp, g2[0], g2[1]); await wait(450);
      await page.evaluate(k => document.querySelector(`.mu-prow[data-key="${k}"]`).scrollIntoView({ block: 'center' }), key);
      await wait(200);
    }
    const p0 = await pinX();
    const rowC = await center(page, `.mu-prow[data-key="${key}"]`);
    if (dname === 'phone') await tap(cdp, rowC[0], rowC[1]); else await page.mouse.click(rowC[0], rowC[1]);
    await wait(140);
    const pMid = await pinX();
    await wait(1600);
    const pEnd = await pinX();
    const moved = Math.hypot(pEnd[0] - p0[0], pEnd[1] - p0[1]);
    const midway = Math.hypot(pMid[0] - p0[0], pMid[1] - p0[1]);
    log(`row click flies to the placement, eased ${dname}`, moved > 20 && midway > 1 && midway < moved - 1, `moved ${moved.toFixed(0)}px, at 140ms ${midway.toFixed(0)}px`);
    const sel = await page.evaluate(k => ({ card: document.querySelector('.mu-card')?.innerText.replace(/\s+/g, ' ') ?? '', pin: !!document.querySelector(`.mu-pin.is-hot[data-key="${k}"]`), row: !!document.querySelector(`.mu-prow.is-on[data-key="${k}"]`), under: !!document.querySelector('.mu-panel.is-under') }), key);
    log(`the card opens, pin and row marked ${dname}`, sel.card.includes('matchbox') && sel.pin && sel.row && (dname !== 'phone' || sel.under), `${sel.card.slice(0, 60)}; pin ${sel.pin}, row ${sel.row}, sheet under ${sel.under}`);
    const f1 = await framing();
    log(`the selected pin lands in clear view ${dname}`, !f1.some(x => x.startsWith('0 ')), f1.join('; ') || 'all clear');
    await page.screenshot({ path: `${OUT}/museum-selected--${dname}.png` });

    if (dname === 'phone') {
      // swipe the card down: back to the map with the sheet at peek
      const s0 = await page.evaluate(() => { const r = document.querySelector('.mu-card').getBoundingClientRect(); return [r.left + r.width * 0.75, r.top + 30]; });
      await gesture(cdp, [[s0, [s0[0], s0[1] + 220]]], 10);
      await wait(500);
      const back = await page.evaluate(() => ({ card: !!document.querySelector('.mu-card'), sheet: document.querySelector('.mu-panel').className }));
      log('swipe the card down returns to the map', !back.card && /is-peek/.test(back.sheet) && !/is-under/.test(back.sheet), JSON.stringify(back));
    }

    // ── tap a pin: card opens; desktop scrolls and marks its row ──
    const pinKey = 'tran-minh-duc-flowers';
    await page.evaluate(() => document.querySelector('.mu-ctl-text')?.click());
    await wait(1200);
    const pc = await center(page, `.mu-pin[data-key="${pinKey}"]`);
    if (dname === 'phone') await tap(cdp, pc[0], pc[1]); else await page.mouse.click(pc[0], pc[1]);
    await wait(700);
    const card = await page.evaluate(s => ({ card: document.querySelector('.mu-card')?.innerText.replace(/\s+/g, ' ') ?? '', row: !!document.querySelector(`.mu-prow.is-on[data-key="${s}"]`), pinHot: !!document.querySelector(`.mu-pin.is-hot[data-key="${s}"]`) }), pinKey);
    log(`pin tap opens its card and marks its row ${dname}`, card.card.includes('flowers') && card.row && card.pinHot, card.card.slice(0, 80));
    await page.screenshot({ path: `${OUT}/museum-pin-card--${dname}.png` });
    if (dname === 'phone') {
      const cp = await center(page, '.mu-card-photo');
      await tap(cdp, cp[0], cp[1]); await wait(700);
      const v = await page.evaluate(() => !!document.querySelector('.pswp--open'));
      await page.screenshot({ path: `${OUT}/museum-pin-viewer--phone.png` });
      await page.goBack(); await wait(600);
      log('card photo opens the viewer', v);
    } else {
      await page.mouse.click(900, 600);
      await wait(300);
      log('click outside closes the card', await page.evaluate(() => !document.querySelector('.mu-card')));
    }

    // ── MoT+++ sites: /museum#salon opens the salon's card; the amanaki pin opens its card ──
    // a fresh arrival, as from search on another page
    await page.goto('about:blank');
    await page.goto(`${BASE}/museum/#salon`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForSelector('.mu-card', { timeout: 20000 }).catch(() => null);
    await wait(1800);
    const salon = await page.evaluate(() => {
      const c = document.querySelector('.mu-card');
      return { text: c?.innerText.replace(/\s+/g, ' ') ?? '', book: c?.querySelector('.mu-card-book')?.getAttribute('href') ?? '', photo: !!c?.querySelector('.mu-card-photo'), html: document.documentElement.innerHTML };
    });
    const leak = /room 02|2nd floor|02\.08/i.test(salon.html);
    log(`#salon opens the salon card ${dname}`, salon.text.includes('+1 salon') && salon.text.includes('by appointment only') && salon.text.includes('on view and for sale') && salon.book.startsWith('mailto:sales@') && !salon.photo && !leak,
      `${salon.text.slice(0, 120)}; book ${salon.book.slice(0, 40)}; photo ${salon.photo}; room/floor in page ${leak}`);
    await page.screenshot({ path: `${OUT}/museum-hq-card-salon--${dname}.png` });
    await page.evaluate(() => document.querySelector('.mu-card-x')?.click());
    await wait(300);
    await page.evaluate(() => document.querySelector('.mu-ctl-text')?.click());
    await wait(1200);
    const ac = await center(page, '.mu-pin[data-key="amanaki"]');
    if (dname === 'phone') await tap(cdp, ac[0], ac[1]); else await page.mouse.click(ac[0], ac[1]);
    await wait(700);
    const ama = await page.evaluate(() => document.querySelector('.mu-card')?.innerText.replace(/\s+/g, ' ') ?? '');
    log(`amanaki pin opens its card ${dname}`, ama.includes('+1 amanaki') && ama.includes('events, workshops and talks') && ama.includes('book a visit'), ama.slice(0, 100));
    await page.screenshot({ path: `${OUT}/museum-hq-card-amanaki--${dname}.png` });
    await page.evaluate(() => document.querySelector('.mu-card-x')?.click());
    await wait(300);

    // ── the archive cue, and the archive's "map" button back up to the map ──
    const cue = await center(page, '.mu-cue');
    if (dname === 'phone') await tap(cdp, cue[0], cue[1]); else await page.mouse.click(cue[0], cue[1]);
    await wait(900);
    const arch = await page.evaluate(() => { const r = document.getElementById('archive').getBoundingClientRect(); return Math.round(r.top); });
    log(`"scroll for the archive" reaches the archive ${dname}`, arch < 140, `archive top ${arch}px`);
    await page.evaluate(() => document.querySelector('#p-dao-tung-it-seems-to-be').scrollIntoView({ block: 'center' }));
    await wait(400);
    const mb = await center(page, '#p-dao-tung-it-seems-to-be .mu-pinbtn');
    if (dname === 'phone') await tap(cdp, mb[0], mb[1]); else await page.mouse.click(mb[0], mb[1]);
    await wait(2200);
    const up = await page.evaluate(() => ({ top: Math.round(document.getElementById('map').getBoundingClientRect().top), card: document.querySelector('.mu-card')?.innerText ?? '' }));
    log(`archive "map" button returns to the map and opens the card ${dname}`, up.top <= 110 && up.top >= 0 && up.card.includes('it seems to be'), JSON.stringify({ top: up.top, card: up.card.slice(0, 40) }));

    const cls = await page.evaluate(() => window.__cls);
    log(`no layout shift through the whole visit ${dname}`, cls < 0.02, `CLS ${cls.toFixed(4)}`);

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
  await page.waitForSelector('.mu-map-live.is-ready', { timeout: 20000 }).catch(() => null);
  await wait(800);
  const rk = 'afarm-first-iteration';
  const rp = () => page.evaluate(k => document.querySelector(`.mu-pin[data-key="${k}"] > span`).getBoundingClientRect().left, rk);
  await page.evaluate(() => { document.querySelector('.mu-grab').click(); document.querySelector('.mu-grab').click(); });
  await wait(100);
  await page.evaluate(k => document.querySelector(`.mu-prow[data-key="${k}"]`).click(), rk);
  await wait(60);
  const r1 = await rp();
  await wait(900);
  const r2 = await rp();
  log('reduced motion: the map moves at once', Math.abs(r2 - r1) < 1, `x at 60ms ${r1.toFixed(0)}, later ${r2.toFixed(0)}`);
} finally {
  await browser.close();
}
fs.writeFileSync(`${OUT}/museum-results.json`, JSON.stringify(results, null, 2));
const failed = results.filter(r => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed · screenshots in ${OUT}`);
process.exit(failed ? 1 : 0);
