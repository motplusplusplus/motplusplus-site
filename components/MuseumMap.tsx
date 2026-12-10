'use client';

/** The +1 museum map island (2026-12-10). It only draws: the placements, their
 *  captions and pages are server-rendered HTML, and this file adds the live map on
 *  top of the static picture already in the page (app/museum/page.tsx).
 *
 *  - Style: Mapbox light-v11, quieted at load (POIs, transit and most labels hidden),
 *    grayscale + a slight warm tint applied to .mapboxgl-canvas ONLY. Never put a CSS
 *    filter on .mapboxgl-canvas-container or any ancestor: it blanks the WebGL canvas.
 *  - Hollow numbered pins in ink; hover grows, the active one fills in.
 *  - Tap a pin: a card (bottom sheet on phones, floating on desktop) with the photo,
 *    which opens the same viewer as /trash (components/media/gallery.ts).
 *  - Pins and the list stay in sync both ways (mot:museum:hot events, .is-hot).
 *  - Phones: one finger scrolls the page, two move the map (cooperativeGestures).
 *
 *  Cloudflare Workers Assets bug (ISSUE-011): if the mapbox-gl chunk 404s after a
 *  deploy, make a trivial change to this file (or HCMC_CENTER in lib/mapConstants),
 *  commit, push and re-run npm run deploy. */

import { useEffect, useRef, useState, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { HCMC_CENTER, MAP_DEFAULT_ZOOM } from '@/lib/mapConstants';
import { openGallery, preloadGallery, type GalleryItem } from '@/components/media/gallery';
import { prefersReducedMotion } from '@/lib/trashWork';

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';

export type MapPin = {
  slug: string;
  no: number;
  title: string;
  artistLine: string;
  dates: string;
  lat: number;
  lng: number;
  /** card photo: a Sanity URL (sized here) or null for the typographic card */
  thumb: { url: string; w?: number; h?: number } | null;
  /** the placement's photos, for the viewer; empty = the photo is not openable */
  items: GalleryItem[];
};

const HOT = 'mot:museum:hot';
type HotDetail = { slug: string | null; from: 'map' | 'list'; pulse?: boolean };
const emitHot = (d: HotDetail) => window.dispatchEvent(new CustomEvent<HotDetail>(HOT, { detail: d }));

const thumbSrc = (t: NonNullable<MapPin['thumb']>, w: number) =>
  t.url.startsWith('https://cdn.sanity.io/') ? `${t.url}?w=${t.w ? Math.min(w, t.w) : w}&q=75&fit=max&auto=format` : t.url;

function quietStyle(map: mapboxgl.Map) {
  const layers = map.getStyle()?.layers ?? [];
  for (const l of layers) {
    const id = l.id;
    if (/poi|transit|airport|ferry|road-number|road-exit|aerialway|natural-point|water-point|building-number/.test(id)) {
      map.setLayoutProperty(id, 'visibility', 'none');
      continue;
    }
    if (l.type === 'symbol') {
      try {
        map.setPaintProperty(id, 'text-color', '#7a746c');
        map.setPaintProperty(id, 'text-halo-color', '#f6f3ee');
        map.setPaintProperty(id, 'text-opacity', /settlement|place-|country|state/.test(id) ? 0.9 : 0.75);
      } catch { /* layer without text */ }
    }
  }
}

export default function MuseumMap({ pins }: { pins: MapPin[] }) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markers = useRef(new Map<string, HTMLButtonElement>());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<MapPin | null>(null);
  const [full, setFull] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLButtonElement>(null);

  const bounds = useCallback(() => {
    const b = new mapboxgl.LngLatBounds();
    for (const p of pins) b.extend([p.lng, p.lat]);
    return b;
  }, [pins]);
  const padding = () => {
    const w = box.current?.clientWidth ?? 800;
    const p = w < 600 ? 44 : 80;
    // The controls column sits over the map's right edge (12px inset + a 44px column on
    // phones, 40px on desktop). Keep the pins, ring included, clear of it.
    const ctl = 12 + (w < 760 ? 44 : 40) + 2 + 13 + 12;
    return { top: p, bottom: p, left: p, right: Math.max(p, ctl) };
  };
  const showAll = useCallback((animate = true) => {
    const map = mapRef.current;
    if (!map || !pins.length) return;
    map.fitBounds(bounds(), { padding: padding(), maxZoom: 14, duration: animate && !prefersReducedMotion() ? 700 : 0 });
  }, [bounds, pins.length]);

  // highlight: pin <-> list
  useEffect(() => {
    const onHot = (e: Event) => {
      const d = (e as CustomEvent<HotDetail>).detail;
      for (const [slug, el] of markers.current) {
        el.classList.toggle('is-hot', slug === d.slug);
        if (slug === d.slug && d.pulse && !prefersReducedMotion()) {
          el.classList.remove('is-pulse'); void el.offsetWidth; el.classList.add('is-pulse');
          const p = pins.find(x => x.slug === slug);
          const map = mapRef.current;
          if (p && map && !map.getBounds()?.contains([p.lng, p.lat])) map.easeTo({ center: [p.lng, p.lat], duration: 500 });
        }
      }
    };
    window.addEventListener(HOT, onHot);
    return () => window.removeEventListener(HOT, onHot);
  }, [pins]);

  // the map
  useEffect(() => {
    if (!box.current || mapRef.current) return;
    const mbx = mapboxgl as typeof mapboxgl & { supported?: () => boolean };
    if (!MAPBOX_TOKEN || mbx.supported?.() === false) { queueMicrotask(() => setFailed(true)); return; }
    mapboxgl.accessToken = MAPBOX_TOKEN;
    const reduced = prefersReducedMotion();
    const b = bounds();
    const map = new mapboxgl.Map({
      container: box.current,
      style: 'mapbox://styles/mapbox/light-v11',
      center: pins.length ? b.getCenter() : HCMC_CENTER,
      zoom: MAP_DEFAULT_ZOOM,
      attributionControl: false,
      cooperativeGestures: true,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      locale: {
        'ScrollZoomBlocker.CtrlMessage': 'use ctrl + scroll to zoom the map',
        'ScrollZoomBlocker.CmdMessage': 'use ⌘ + scroll to zoom the map',
        'TouchPanBlocker.Message': 'use two fingers to move the map',
      },
    });
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');
    if (pins.length) {
      // start a touch wide, then settle onto the placements
      const cam = map.cameraForBounds(b, { padding: padding(), maxZoom: 14 });
      if (cam) map.jumpTo({ center: cam.center, zoom: (cam.zoom ?? MAP_DEFAULT_ZOOM) - (reduced ? 0 : 0.6) });
    }
    let loaded = false;
    map.on('style.load', () => quietStyle(map));
    map.on('load', () => {
      loaded = true;
      setReady(true);
      if (pins.length && !reduced) {
        const cam = map.cameraForBounds(b, { padding: padding(), maxZoom: 14 });
        if (cam) map.easeTo({ center: cam.center, zoom: cam.zoom, duration: 1100, easing: t => 1 - Math.pow(1 - t, 3) });
      }
    });
    // The basemap failing (a 403 off the token's allowed URLs, a tile outage) must not
    // take the pins with it: fall back once to a plain warm ground, pins still live.
    let plain = false;
    map.on('error', () => {
      if (loaded || plain) return;
      plain = true;
      map.setStyle({ version: 8, sources: {}, layers: [{ id: 'ground', type: 'background', paint: { 'background-color': '#ece7df' } }] });
      map.once('style.load', () => { if (!loaded) { loaded = true; setReady(true); } });
    });
    map.on('click', () => { setOpen(null); emitHot({ slug: null, from: 'map' }); });

    const mks: { p: MapPin; m: mapboxgl.Marker }[] = [];
    for (const p of pins) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'mu-pin';
      el.setAttribute('aria-label', `no. ${p.no}, ${p.title}, ${p.artistLine}`);
      el.dataset.slug = p.slug;
      const dot = document.createElement('span');
      dot.textContent = String(p.no);
      el.appendChild(dot);
      el.addEventListener('click', e => {
        e.stopPropagation();
        setOpen(p);
        emitHot({ slug: p.slug, from: 'map' });
      });
      el.addEventListener('pointerenter', () => emitHot({ slug: p.slug, from: 'map' }));
      el.addEventListener('pointerleave', () => { if (!sheet.current) emitHot({ slug: null, from: 'map' }); });
      markers.current.set(p.slug, el);
      mks.push({ p, m: new mapboxgl.Marker({ element: el, anchor: 'center' }).setLngLat([p.lng, p.lat]).addTo(map) });
    }
    // Pins closer than a pin's width on screen (nos. 1 and 4 share a building; zoomed out,
    // no. 3 joins them) are set side by side around their centre, never stacked.
    // Recomputed as the zoom changes, so they close up again when there is room.
    const spread = () => {
      const pts = mks.map(({ p }) => ({ p, pt: map.project([p.lng, p.lat]) }));
      const parent = pts.map((_, i) => i);
      const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++)
        if (Math.hypot(pts[i].pt.x - pts[j].pt.x, pts[i].pt.y - pts[j].pt.y) < 30) parent[find(i)] = find(j);
      const groups = new Map<number, number[]>();
      pts.forEach((_, i) => { const r = find(i); groups.set(r, [...(groups.get(r) ?? []), i]); });
      for (const g of groups.values()) {
        g.sort((i, j) => pts[i].pt.x - pts[j].pt.x || pts[i].p.no - pts[j].p.no);
        const cx = g.reduce((t, i) => t + pts[i].pt.x, 0) / g.length, cy = g.reduce((t, i) => t + pts[i].pt.y, 0) / g.length;
        g.forEach((i, k) => mks[i].m.setOffset(g.length === 1 ? [0, 0] : [cx + (k - (g.length - 1) / 2) * 30 - pts[i].pt.x, cy - pts[i].pt.y]));
      }
    };
    map.on('zoom', spread);
    map.on('load', spread);
    spread();
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(box.current);
    const markerMap = markers.current;
    return () => { ro.disconnect(); map.remove(); mapRef.current = null; markerMap.clear(); };
  }, [pins, bounds]);

  // fullscreen: the real API where there is one, a fixed overlay where there is not (iPhone)
  const band = () => box.current?.closest<HTMLElement>('.mu-map') ?? null;
  const toggleFull = () => {
    const el = band();
    if (!el) return;
    const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
    const fsEl = document.fullscreenElement ?? doc.webkitFullscreenElement;
    if (fsEl) { (document.exitFullscreen ?? doc.webkitExitFullscreen)?.call(document); return; }
    if (full) { el.classList.remove('is-full'); setFull(false); setTimeout(() => mapRef.current?.resize(), 30); return; }
    const req = el.requestFullscreen ?? (el as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }).webkitRequestFullscreen;
    if (req) req.call(el).catch(() => { el.classList.add('is-full'); setFull(true); });
    else { el.classList.add('is-full'); setFull(true); setTimeout(() => mapRef.current?.resize(), 30); }
  };
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement || !!band()?.classList.contains('is-full'));
    document.addEventListener('fullscreenchange', on);
    document.addEventListener('webkitfullscreenchange', on);
    return () => { document.removeEventListener('fullscreenchange', on); document.removeEventListener('webkitfullscreenchange', on); };
  }, []);
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && band()?.classList.contains('is-full')) toggleFull(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  // the card: Esc or a press anywhere else closes it; swipe the sheet down to close (phones)
  useEffect(() => {
    if (!open) return;
    preloadGallery();
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t?.closest('.mu-card, .mu-pin, .mu-ctl, .pswp')) return;
      setOpen(null); emitHot({ slug: null, from: 'map' });
    };
    document.addEventListener('pointerdown', away);
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(null); emitHot({ slug: null, from: 'map' }); } };
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); document.removeEventListener('pointerdown', away); };
  }, [open]);
  const drag = useRef<{ y: number; id: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' || (e.target as HTMLElement).closest('button, a')) return;
    drag.current = { y: e.clientY, id: e.pointerId };
    sheet.current?.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return;
    const dy = Math.max(0, e.clientY - drag.current.y);
    sheet.current.style.transform = `translateY(${dy}px)`;
  };
  const onUp = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return;
    const dy = e.clientY - drag.current.y;
    drag.current = null;
    sheet.current.style.transform = '';
    if (dy > 70) { setOpen(null); emitHot({ slug: null, from: 'map' }); }
  };

  const zoom = (d: number) => mapRef.current?.easeTo({ zoom: (mapRef.current.getZoom() ?? 12) + d, duration: prefersReducedMotion() ? 0 : 250 });

  if (failed) return <p className="mu-map-note c-mono">the map could not load. the placements are listed above.</p>;

  return (
    <>
      <div ref={box} className={`mu-map-live${ready ? ' is-ready' : ''}`} aria-label="map of the placements" role="region" />
      <div className="mu-ctl" role="group" aria-label="map controls" hidden={!ready}>
        <button type="button" onClick={() => zoom(1)} aria-label="zoom in"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg></button>
        <button type="button" onClick={() => zoom(-1)} aria-label="zoom out"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4 10h12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg></button>
        <button type="button" onClick={() => showAll()} aria-label="show all placements" className="mu-ctl-text">all</button>
        <button type="button" onClick={toggleFull} aria-label={full ? 'leave full screen' : 'full screen'} aria-pressed={full}>
          {full
            ? <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M8 3v5H3M12 3v5h5M8 17v-5H3M12 17v-5h5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
            : <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M3 8V3h5M17 8V3h-5M3 12v5h5M17 12v5h-5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>}
        </button>
      </div>
      {open && (
        <div ref={sheet} className="mu-card" role="dialog" aria-label={`no. ${open.no}, ${open.title}`}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <span className="mu-card-grab" aria-hidden="true" />
          {open.thumb
            ? (open.items.length
              ? <button ref={photoRef} type="button" className="mu-card-photo" aria-label={`view the photos of ${open.title}`}
                  onClick={() => openGallery({ items: open.items, index: 0, title: open.title, thumbFor: k => (k === 0 ? photoRef.current : null) })}
                  style={{ aspectRatio: open.thumb.w && open.thumb.h ? `${open.thumb.w} / ${open.thumb.h}` : '3 / 2' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbSrc(open.thumb, 640)} alt="" width={open.thumb.w} height={open.thumb.h} />
                </button>
              : <span className="mu-card-photo is-static" style={{ aspectRatio: open.thumb.w && open.thumb.h ? `${open.thumb.w} / ${open.thumb.h}` : '3 / 2' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbSrc(open.thumb, 640)} alt="" width={open.thumb.w} height={open.thumb.h} />
                </span>)
            : <span className="mu-card-photo c-type" style={{ aspectRatio: '3 / 2' }}><span className="c-type-name">{open.title}</span></span>}
          <p className="c-mono mu-card-no">no. {open.no}</p>
          <p className="mu-card-title">{open.title}</p>
          <p className="c-mono mu-card-facts">{[open.artistLine, open.dates].filter(Boolean).join(' · ')}</p>
          <a className="c-mono mu-card-go" href={`/museum/${open.slug}/`}>view placement →</a>
          <button type="button" className="mu-card-x" aria-label="close" onClick={() => { setOpen(null); emitHot({ slug: null, from: 'map' }); }}>
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
          </button>
        </div>
      )}
    </>
  );
}
