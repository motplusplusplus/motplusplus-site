'use client';

/** /museum's client code (2026-12-10). The rows and the archive are server-rendered;
 *  this file wires them to the map island (components/MuseumMap.tsx) through the events
 *  in lib/museumEvents.ts.
 *  - StagePanel: the list over the map. Desktop: a slim side panel, scrollable on its
 *    own, collapsible. Phones: a bottom sheet resting at a peek height (status, the
 *    MoT+++ sites and the first placement), dragged to half or full, down to peek.
 *    Hover a row = its pin lights; click = the map flies there and opens the card.
 *  - The archive below: grid / list toggle, photos open the shared viewer (one
 *    placement's photos only), "map" scrolls up to the map and selects the placement.
 *  Nothing here exports values for server use (CLAUDE.md). */

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { THIN } from '@/components/cat/Pieces';
import { openGallery, preloadGallery, type GalleryItem } from '@/components/media/gallery';
import { prefersReducedMotion } from '@/lib/trashWork';
import { HOT, SELECT, OPEN, PHONE_MQ, emit, on, type HotDetail, type SelectDetail, type OpenDetail } from '@/lib/museumEvents';
import type { MuseumStrings, ViewerStrings } from '@/lib/i18n/museum';

type PanelT = Pick<MuseumStrings['panel'], 'aria' | 'grabMore' | 'grabAll' | 'grabLower' | 'tabShow' | 'tabHide'>;

const VIEW = 'mot:museum:view';
type Snap = 'peek' | 'half' | 'full';
const SNAPS: Snap[] = ['peek', 'half', 'full'];

export function StagePanel({ status, legend, children, t }: { status: string; legend: ReactNode; children: ReactNode; t: PanelT }) {
  const ref = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const [phone, setPhone] = useState(false);
  const [snap, setSnap] = useState<Snap>('peek');
  const [dragH, setDragH] = useState<number | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [under, setUnder] = useState(false);
  const [dims, setDims] = useState<{ peek: number; room: number } | null>(null);
  const drag = useRef<{ y: number; h: number; t: number; id: number; moved: boolean } | null>(null);
  const suppress = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia(PHONE_MQ);
    const measure = () => {
      setPhone(mq.matches);
      const st = ref.current?.closest<HTMLElement>('.mu-stage');
      if (!st) return;
      const peek = parseFloat(getComputedStyle(st).getPropertyValue('--mu-peek')) || 260;
      const cue = st.querySelector<HTMLElement>('.mu-cue')?.offsetHeight ?? 0;
      setDims({ peek, room: st.clientHeight - cue });
    };
    measure();
    mq.addEventListener('change', measure);
    window.addEventListener('resize', measure);
    return () => { mq.removeEventListener('change', measure); window.removeEventListener('resize', measure); };
  }, []);

  /** phones: the sheet's height at each rest */
  const heightOf = useCallback((s: Snap) => {
    if (!dims) return 0;
    const { peek, room } = dims;
    return s === 'peek' ? peek : s === 'half' ? Math.max(peek, Math.round(room * 0.55)) : room - 8;
  }, [dims]);

  // rows <-> map
  useEffect(() => {
    const b = body.current;
    if (!b) return;
    const rowOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('[data-key]') : null);
    // hover is a mouse thing: a touch never sends the matching pointerout, and would leave a pin lit
    const over = (e: Event) => {
      if (e instanceof PointerEvent && e.pointerType !== 'mouse') return;
      const r = rowOf(e.target); if (r) emit<HotDetail>(HOT, { key: r.dataset.key ?? null, from: 'list' });
    };
    const out = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; const r = rowOf(e.target); if (r && !r.contains(e.relatedTarget as Node)) emit<HotDetail>(HOT, { key: null, from: 'list' }); };
    const click = (e: MouseEvent) => {
      if (suppress.current) { suppress.current = false; e.preventDefault(); e.stopPropagation(); return; }
      const r = rowOf(e.target);
      if (!r?.dataset.key) return;
      if (window.matchMedia(PHONE_MQ).matches) setSnap('peek');
      emit<SelectDetail>(SELECT, { key: r.dataset.key, from: 'list' });
    };
    b.addEventListener('pointerover', over);
    b.addEventListener('focusin', over);
    b.addEventListener('pointerout', out);
    b.addEventListener('click', click, true);
    const rows = () => Array.from(b.querySelectorAll<HTMLElement>('[data-key]'));
    const offHot = on<HotDetail>(HOT, d => { if (d.from === 'map') for (const r of rows()) r.classList.toggle('is-hot', r.dataset.key === d.key); });
    const offOpen = on<OpenDetail>(OPEN, d => {
      let hit: HTMLElement | null = null;
      for (const r of rows()) { const onIt = r.dataset.key === d.key; r.classList.toggle('is-on', onIt); r.setAttribute('aria-current', onIt ? 'true' : 'false'); if (onIt) hit = r; }
      if (window.matchMedia(PHONE_MQ).matches) { setUnder(!!d.key); return; }
      // desktop: bring the row into the panel's view, without moving the page
      if (hit) {
        const top = hit.offsetTop - b.clientHeight / 2 + hit.offsetHeight / 2;
        b.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      }
    });
    return () => {
      b.removeEventListener('pointerover', over);
      b.removeEventListener('focusin', over);
      b.removeEventListener('pointerout', out);
      b.removeEventListener('click', click, true);
      offHot(); offOpen();
    };
  }, []);

  // phones: drag the sheet (anywhere on it below full height, by its head at full)
  const onDown = (e: React.PointerEvent) => {
    if (!phone || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (snap === 'full' && !head.current?.contains(e.target as Node)) return;
    drag.current = { y: e.clientY, h: heightOf(snap), t: performance.now(), id: e.pointerId, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.abs(dy) < 6) return;
      d.moved = true;
      ref.current?.setPointerCapture(d.id);
    }
    setDragH(Math.min(heightOf('full'), Math.max(heightOf('peek') - 40, d.h - dy)));
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    suppress.current = true;
    setTimeout(() => { suppress.current = false; }, 0);
    const dy = e.clientY - d.y;
    const v = dy / Math.max(1, performance.now() - d.t); // px per ms, + = down
    const h = d.h - dy;
    let next: Snap;
    if (v < -0.45) next = SNAPS[Math.min(2, SNAPS.indexOf(snap) + 1)];
    else if (v > 0.45) next = SNAPS[Math.max(0, SNAPS.indexOf(snap) - 1)];
    else next = SNAPS.reduce((a, s) => (Math.abs(heightOf(s) - h) < Math.abs(heightOf(a) - h) ? s : a), 'peek' as Snap);
    setDragH(null);
    setSnap(next);
    if (next !== 'full') body.current?.scrollTo({ top: 0 });
  };

  const toggleCollapsed = () => {
    const c = !collapsed;
    setCollapsed(c);
    ref.current?.closest('.mu-stage')?.classList.toggle('is-collapsed', c);
  };
  const cycle = () => setSnap(s => SNAPS[(SNAPS.indexOf(s) + 1) % 3]);

  // before the first measure the CSS height (--mu-peek) applies: the same number
  const style = phone && dims ? { height: `${dragH ?? heightOf(snap)}px` } : undefined;
  return (
    <aside ref={ref} id="mu-panel" aria-label={t.aria}
      className={`mu-panel is-${snap}${dragH != null ? ' is-dragging' : ''}${collapsed ? ' is-collapsed' : ''}${under ? ' is-under' : ''}`}
      style={style} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <div ref={head} className="mu-panel-head">
        <button type="button" className="mu-grab" onClick={cycle} aria-controls="mu-panel-body"
          aria-label={snap === 'peek' ? t.grabMore : snap === 'half' ? t.grabAll : t.grabLower}>
          <span aria-hidden="true" />
        </button>
        <p className="mu-pstatus c-mono">{status}</p>
        <p className="mu-plegend c-mono">{legend}</p>
      </div>
      <div ref={body} id="mu-panel-body" className="mu-panel-body">{children}</div>
      <button type="button" className="mu-tab c-mono" onClick={toggleCollapsed} aria-expanded={!collapsed} aria-controls="mu-panel-body"
        aria-label={collapsed ? t.tabShow : t.tabHide}>
        <span aria-hidden="true">{collapsed ? '›' : '‹'}</span>
      </button>
    </aside>
  );
}

export function PhotoButton({ items, index = 0, title, ratio, children, aria, ui }: { items: GalleryItem[]; index?: number; title: string; ratio: string; children: ReactNode; aria: string; ui?: ViewerStrings }) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button ref={ref} type="button" className="mu-media" style={{ aspectRatio: ratio }} onPointerEnter={preloadGallery}
      aria-label={aria}
      onClick={() => openGallery({ items, index, title, ui, thumbFor: k => (k === index ? ref.current : null) })}>
      {children}
    </button>
  );
}

/** the archive's "map" button: back up to the map, which flies to the placement */
export function PinButton({ slug, no, label, text }: { slug: string; no: number; label: string; text: string }) {
  return (
    <button type="button" className="mu-pinbtn c-mono" aria-label={label}
      onClick={() => {
        const reduced = prefersReducedMotion();
        document.getElementById('map')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        setTimeout(() => emit<SelectDetail>(SELECT, { key: slug, from: 'archive' }), reduced ? 0 : 500);
      }}>
      <span className="mu-dot" aria-hidden="true">{no}</span>{text}
    </button>
  );
}

export function MuseumControls({ t }: { t: Pick<MuseumStrings['archive'], 'asList' | 'asGrid' | 'listView' | 'gridView'> }) {
  const [view, setView] = useState<'grid' | 'list'>('grid');
  useEffect(() => {
    const list = document.getElementById('mu-list');
    queueMicrotask(() => setView(list?.classList.contains('is-list') ? 'list' : 'grid'));
    const idle = (window as Window & { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback;
    if (idle) idle(preloadGallery); else setTimeout(preloadGallery, 1500);
    if (!list) return;
    const itemOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('.mu-item') : null);
    const over = (e: Event) => { const it = itemOf(e.target); if (it) emit<HotDetail>(HOT, { key: it.dataset.key ?? null, from: 'list' }); };
    const out = (e: PointerEvent) => { const it = itemOf(e.target); if (it && !it.contains(e.relatedTarget as Node)) emit<HotDetail>(HOT, { key: null, from: 'list' }); };
    list.addEventListener('pointerover', over);
    list.addEventListener('focusin', over);
    list.addEventListener('pointerout', out);
    const offHot = on<HotDetail>(HOT, d => {
      if (d.from !== 'map') return;
      for (const it of Array.from(list.querySelectorAll<HTMLElement>('.mu-item'))) it.classList.toggle('is-hot', it.dataset.key === d.key);
    });
    return () => {
      list.removeEventListener('pointerover', over);
      list.removeEventListener('focusin', over);
      list.removeEventListener('pointerout', out);
      offHot();
    };
  }, []);
  const toggle = () => {
    const n = view === 'grid' ? 'list' : 'grid';
    const list = document.getElementById('mu-list');
    list?.classList.remove('is-grid', 'is-list');
    list?.classList.add(`is-${n}`);
    try { sessionStorage.setItem(VIEW, n); } catch { /* ignore */ }
    setView(n);
  };
  return (
    <button type="button" className="mot-icon-btn" onClick={toggle} aria-pressed={view === 'list'}
      aria-label={view === 'grid' ? t.asList : t.asGrid} data-label={view === 'grid' ? t.listView : t.gridView}>
      {view === 'grid' ? THIN.list : THIN.grid}
    </button>
  );
}

/** The placement page's small map. Mapbox refuses the static picture off the token's
 *  allowed URLs (previews, localhost): then the link is hidden rather than a broken image. */
export function StaticMap({ src, href, label }: { src: string; href: string; label: string }) {
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  return (
    <a className="mu-static-map" href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={label} width={600} height={300} loading="lazy" decoding="async" onError={() => setOk(false)}
        ref={el => { if (el && el.complete && !el.naturalWidth) setOk(false); }} />
    </a>
  );
}
