'use client';

/** /museum's client code. Works on the server-rendered sequence (#mu-list):
 *  - grid / list toggle (a class on #mu-list, kept for the session, chosen pre-paint)
 *  - each photo opens the shared viewer (components/media/gallery.ts) with that
 *    placement's photos only: swiping never crosses into another placement
 *  - list <-> pin highlight, both ways (mot:museum:hot); the "map" button scrolls to
 *    the map and pulses the pin
 *  - the viewer's code is preloaded on idle
 *  Nothing here exports values for server use (CLAUDE.md). */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { THIN } from '@/components/cat/Pieces';
import { openGallery, preloadGallery, type GalleryItem } from '@/components/media/gallery';
import { prefersReducedMotion } from '@/lib/trashWork';

const VIEW = 'mot:museum:view';
const HOT = 'mot:museum:hot';
type HotDetail = { slug: string | null; from: 'map' | 'list'; pulse?: boolean };
const emit = (d: HotDetail) => window.dispatchEvent(new CustomEvent<HotDetail>(HOT, { detail: d }));

export function PhotoButton({ items, index = 0, title, ratio, children }: { items: GalleryItem[]; index?: number; title: string; ratio: string; children: ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button ref={ref} type="button" className="mu-media" style={{ aspectRatio: ratio }} onPointerEnter={preloadGallery}
      aria-label={`view ${items.length} photo${items.length === 1 ? '' : 's'} of ${title}`}
      onClick={() => openGallery({ items, index, title, thumbFor: k => (k === index ? ref.current : null) })}>
      {children}
    </button>
  );
}

export function PinButton({ slug, no }: { slug: string; no: number }) {
  return (
    <button type="button" className="mu-pinbtn c-mono" aria-label={`show no. ${no} on the map`}
      onClick={() => {
        const map = document.getElementById('map');
        map?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
        // pulse once the map is in view
        setTimeout(() => emit({ slug, from: 'list', pulse: true }), prefersReducedMotion() ? 0 : 450);
      }}>
      <span className="mu-dot" aria-hidden="true">{no}</span>map
    </button>
  );
}

export function MuseumControls() {
  const [view, setView] = useState<'grid' | 'list'>('grid');
  useEffect(() => {
    const list = document.getElementById('mu-list');
    queueMicrotask(() => setView(list?.classList.contains('is-list') ? 'list' : 'grid'));
    const idle = (window as Window & { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback;
    if (idle) idle(preloadGallery); else setTimeout(preloadGallery, 1500);
    if (!list) return;

    // list -> pin: hover or focus a placement and its pin lights up
    const itemOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('.mu-item') : null);
    const over = (e: Event) => { const it = itemOf(e.target); if (it) emit({ slug: it.dataset.slug ?? null, from: 'list' }); };
    const out = (e: PointerEvent) => { const it = itemOf(e.target); if (it && !it.contains(e.relatedTarget as Node)) emit({ slug: null, from: 'list' }); };
    list.addEventListener('pointerover', over);
    list.addEventListener('focusin', over);
    list.addEventListener('pointerout', out);
    // pin -> list
    const onHot = (e: Event) => {
      const d = (e as CustomEvent<HotDetail>).detail;
      for (const it of Array.from(list.querySelectorAll<HTMLElement>('.mu-item'))) it.classList.toggle('is-hot', it.dataset.slug === d.slug);
    };
    window.addEventListener(HOT, onHot);
    return () => {
      list.removeEventListener('pointerover', over);
      list.removeEventListener('focusin', over);
      list.removeEventListener('pointerout', out);
      window.removeEventListener(HOT, onHot);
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
      aria-label={view === 'grid' ? 'show as a list' : 'show as a grid'} data-label={view === 'grid' ? 'list view' : 'grid view'}>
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
      <img src={src} alt="" width={600} height={300} loading="lazy" decoding="async" onError={() => setOk(false)}
        ref={el => { if (el && el.complete && !el.naturalWidth) setOk(false); }} />
    </a>
  );
}
