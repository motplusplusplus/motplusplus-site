'use client';

/** The +1 museum map island (2026-12-10): the map is /museum's first screen.
 *  It only draws: the panel rows, the archive and the pages are server-rendered HTML,
 *  and this file adds the live map over the static picture already in the page.
 *
 *  - Style: Mapbox light-v11, quieted at load (POIs, transit, numbers hidden), grayscale
 *    + a slight warm tint on .mapboxgl-canvas ONLY. Never put a CSS filter on
 *    .mapboxgl-canvas-container or any ancestor: it blanks the WebGL canvas.
 *  - Pins: placements hollow and numbered (the open one fills); MoT+++ sites solid with
 *    "+1". Pins closer than a pin's width are set side by side (nos. 1 and 4 share
 *    14 Tôn Thất Đạm), recomputed as the zoom changes.
 *  - Every camera move passes the padding of what covers the map (title, controls,
 *    side panel or bottom sheet, the archive cue), so no pin starts or lands under them.
 *  - A pin or row opens the card (floating on desktop, a sheet on phones); its photo
 *    opens the same viewer as /trash. /museum#<key> opens that card on arrival.
 *  - Phones: the map is the whole screen, so one finger moves it; the page scrolls by
 *    the sheet and the cue. Desktop: ctrl/⌘ + wheel zooms, the wheel scrolls the page.
 *
 *  Cloudflare Workers Assets bug (ISSUE-011): if the mapbox-gl chunk 404s after a
 *  deploy, make a trivial change to this file, commit, push and re-run npm run deploy. */

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { HCMC_CENTER, MAP_DEFAULT_ZOOM } from '@/lib/mapConstants';
import { openGallery, preloadGallery, type GalleryItem } from '@/components/media/gallery';
import { prefersReducedMotion } from '@/lib/trashWork';
import { HOT, SELECT, OPEN, PHONE_MQ, emit, on, type HotDetail, type SelectDetail, type OpenDetail } from '@/lib/museumEvents';

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';

type Thumb = { url: string; w?: number; h?: number } | null;

export type MapPin = {
  kind: 'placement';
  key: string;
  no: number;
  title: string;
  artistLine: string;
  dates: string;
  lat: number;
  lng: number;
  /** card photo: a Sanity URL (sized here) or null for the typographic card */
  thumb: Thumb;
  /** the placement's photos, for the viewer; empty = the photo is not openable */
  items: GalleryItem[];
};

export type MapSite = {
  kind: 'site';
  key: string;
  name: string;
  neighbourhood: string;
  byAppointment: boolean;
  line: string;
  lat: number;
  lng: number;
  /** null: the card has no photo at all (no grey box) */
  thumb: Thumb;
  items: GalleryItem[];
  visitHref: string;
};

type Spot = MapPin | MapSite;
const labelOf = (s: Spot) => (s.kind === 'site' ? `${s.name}, MoT+++ site, ${s.neighbourhood}, by appointment` : `no. ${s.no}, ${s.title}, ${s.artistLine}`);
const nameOf = (s: Spot) => (s.kind === 'site' ? s.name : s.title);

const thumbSrc = (t: NonNullable<Thumb>, w: number) =>
  t.url.startsWith('https://cdn.sanity.io/') ? `${t.url}?w=${t.w ? Math.min(w, t.w) : w}&q=75&fit=max&auto=format` : t.url;

const PIN_R = 15; // half a pin's ring (26-30px) plus its border
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

function quietStyle(map: mapboxgl.Map) {
  for (const l of map.getStyle()?.layers ?? []) {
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

export default function MuseumMap({ pins, sites }: { pins: MapPin[]; sites: MapSite[] }) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markers = useRef(new Map<string, HTMLButtonElement>());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpenState] = useState<Spot | null>(null);
  const [full, setFull] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLButtonElement>(null);
  const spots = useMemo<Spot[]>(() => [...sites, ...pins], [sites, pins]);

  const stage = () => box.current?.closest<HTMLElement>('.mu-stage') ?? null;
  const phone = () => window.matchMedia(PHONE_MQ).matches;

  /** What covers the map, in px from each edge, plus a margin and a pin's radius. */
  const padding = useCallback((cardOpen = false) => {
    const st = stage();
    const m = 14 + PIN_R;
    if (!st) return { top: m, right: m, bottom: m, left: m };
    const sr = st.getBoundingClientRect();
    const rel = (sel: string) => { const r = st.querySelector(sel)?.getBoundingClientRect(); return r && r.width ? r : null; };
    const cue = rel('.mu-cue');
    const cueH = cue ? sr.bottom - cue.top : 0;
    const title = rel('.mu-otitle');
    const top = Math.max(m, title ? title.bottom - sr.top + 10 + PIN_R : m);
    // the controls column: 12px inset + 44px (phones) / 40px (desktop) + border
    const right = 12 + (phone() ? 44 : 40) + 2 + 12 + PIN_R;
    if (phone()) {
      const peek = parseFloat(getComputedStyle(st).getPropertyValue('--mu-peek')) || 0;
      const sheetH = cardOpen ? Math.min(sr.height * 0.46, 330) : peek;
      return { top, right, bottom: Math.round(cueH + sheetH + 10 + PIN_R), left: m };
    }
    const panel = st.classList.contains('is-collapsed') ? null : rel('.mu-panel');
    const left = panel ? panel.right - sr.left + 16 + PIN_R : m;
    // a floating card sits top-right, beside the controls: keep a selected pin left of it
    return { top, right: cardOpen ? right + 280 + 16 : right, bottom: Math.round(cueH + m), left: Math.round(left) };
  }, []);

  const bounds = useCallback(() => {
    const b = new mapboxgl.LngLatBounds();
    for (const s of spots) b.extend([s.lng, s.lat]);
    return b;
  }, [spots]);

  const showAll = useCallback((animate = true) => {
    const map = mapRef.current;
    if (!map || !spots.length) return;
    map.fitBounds(bounds(), { padding: padding(), maxZoom: 14, duration: animate && !prefersReducedMotion() ? 800 : 0, easing: ease });
  }, [bounds, padding, spots]);

  /** Fly to a spot: short and eased (never a cut), instant with reduced motion. */
  const flyTo = useCallback((s: Spot) => {
    const map = mapRef.current;
    if (!map) return;
    const zoom = Math.max(map.getZoom(), 13.5);
    const pad = padding(true);
    if (prefersReducedMotion()) { map.jumpTo({ center: [s.lng, s.lat], zoom, padding: pad }); return; }
    map.flyTo({ center: [s.lng, s.lat], zoom, padding: pad, speed: 1.4, curve: 1.3, maxDuration: 1400, easing: ease, essential: true });
  }, [padding]);

  const setOpen = useCallback((s: Spot | null) => {
    setOpenState(s);
    for (const [k, el] of markers.current) el.classList.toggle('is-hot', !!s && k === s.key);
    emit<OpenDetail>(OPEN, { key: s?.key ?? null });
  }, []);

  // rows / archive / links -> the map
  useEffect(() => {
    const offHot = on<HotDetail>(HOT, d => {
      if (d.from === 'map') return;
      for (const [k, el] of markers.current) el.classList.toggle('is-near', k === d.key);
    });
    const offSel = on<SelectDetail>(SELECT, d => {
      const s = spots.find(x => x.key === d.key);
      if (!s) return;
      setOpen(s);
      flyTo(s);
      const el = markers.current.get(s.key);
      if (el && !prefersReducedMotion()) { el.classList.remove('is-pulse'); void el.offsetWidth; el.classList.add('is-pulse'); }
    });
    return () => { offHot(); offSel(); };
  }, [flyTo, setOpen, spots]);

  // /museum#salon: on arrival, and when the hash changes later (header search, back/forward)
  useEffect(() => {
    if (!ready) return;
    const fromHash = () => {
      const k = decodeURIComponent(location.hash.slice(1));
      if (!k || !spots.some(s => s.key === k)) return;
      // the visitor may be down in the archive (header search from this page): map first
      const st = document.getElementById('map');
      const top = st?.getBoundingClientRect().top ?? 0;
      if (st && (top < -2 || top > 120)) st.scrollIntoView({ block: 'start', behavior: 'auto' });
      emit<SelectDetail>(SELECT, { key: k, from: 'hash' });
    };
    fromHash();
    // Next's router changes the hash with pushState, which fires no hashchange: catch the
    // link click itself (same page) and history moves too
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href*="#"]') as HTMLAnchorElement | null;
      if (a && a.pathname.replace(/\/$/, '') === '/museum' && location.pathname.replace(/\/$/, '') === '/museum') setTimeout(fromHash, 0);
    };
    window.addEventListener('hashchange', fromHash);
    window.addEventListener('popstate', fromHash);
    document.addEventListener('click', click);
    const nav = (window as Window & { navigation?: EventTarget }).navigation;
    nav?.addEventListener('navigatesuccess', fromHash);
    return () => {
      window.removeEventListener('hashchange', fromHash);
      window.removeEventListener('popstate', fromHash);
      document.removeEventListener('click', click);
      nav?.removeEventListener('navigatesuccess', fromHash);
    };
  }, [ready, spots]);

  // the map
  useEffect(() => {
    if (!box.current || mapRef.current) return;
    const mbx = mapboxgl as typeof mapboxgl & { supported?: () => boolean };
    if (!MAPBOX_TOKEN || mbx.supported?.() === false) { queueMicrotask(() => setFailed(true)); return; }
    mapboxgl.accessToken = MAPBOX_TOKEN;
    const reduced = prefersReducedMotion();
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const all = spots;
    const b = bounds();
    const map = new mapboxgl.Map({
      container: box.current,
      style: 'mapbox://styles/mapbox/light-v11',
      center: all.length ? b.getCenter() : HCMC_CENTER,
      zoom: MAP_DEFAULT_ZOOM,
      attributionControl: false,
      // phones: the map is the screen, one finger moves it. Desktop: the wheel keeps
      // scrolling the page (ctrl/⌘ + wheel zooms the map).
      cooperativeGestures: !coarse,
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
    if (all.length) {
      // start a touch wide, then settle onto the pins (the padding goes with every move)
      map.fitBounds(b, { padding: padding(), maxZoom: 14, duration: 0 });
      if (!reduced) map.setZoom(map.getZoom() - 0.6);
    }
    let loaded = false;
    map.on('style.load', () => quietStyle(map));
    map.on('load', () => {
      loaded = true;
      setReady(true);
      if (all.length && !reduced) map.fitBounds(b, { padding: padding(), maxZoom: 14, duration: 1100, easing: ease });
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
    map.on('click', () => { setOpen(null); emit<HotDetail>(HOT, { key: null, from: 'map' }); });

    const mks: { s: Spot; m: mapboxgl.Marker }[] = [];
    for (const s of all) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = s.kind === 'site' ? 'mu-pin is-site' : 'mu-pin';
      el.setAttribute('aria-label', labelOf(s));
      el.dataset.key = s.key;
      const dot = document.createElement('span');
      dot.textContent = s.kind === 'site' ? '+1' : String(s.no);
      el.appendChild(dot);
      el.addEventListener('click', e => {
        e.stopPropagation();
        setOpen(s);
        emit<HotDetail>(HOT, { key: s.key, from: 'map' });
        // phones: the card rises over the lower part of the map; bring the pin above it
        if (phone()) map.easeTo({ center: [s.lng, s.lat], padding: padding(true), duration: prefersReducedMotion() ? 0 : 450, easing: ease });
      });
      el.addEventListener('pointerenter', () => emit<HotDetail>(HOT, { key: s.key, from: 'map' }));
      el.addEventListener('pointerleave', () => emit<HotDetail>(HOT, { key: null, from: 'map' }));
      markers.current.set(s.key, el);
      mks.push({ s, m: new mapboxgl.Marker({ element: el, anchor: 'center' }).setLngLat([s.lng, s.lat]).addTo(map) });
    }
    const spread = () => {
      const pts = mks.map(({ s }) => ({ s, pt: map.project([s.lng, s.lat]) }));
      const parent = pts.map((_, i) => i);
      const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++)
        if (Math.hypot(pts[i].pt.x - pts[j].pt.x, pts[i].pt.y - pts[j].pt.y) < 30) parent[find(i)] = find(j);
      const groups = new Map<number, number[]>();
      pts.forEach((_, i) => { const r = find(i); groups.set(r, [...(groups.get(r) ?? []), i]); });
      const ord = (s: Spot) => (s.kind === 'site' ? -1 : s.no);
      for (const g of groups.values()) {
        g.sort((i, j) => pts[i].pt.x - pts[j].pt.x || ord(pts[i].s) - ord(pts[j].s));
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
  }, [bounds, padding, setOpen, spots]);

  // fullscreen: the real API where there is one, a fixed overlay where there is not (iPhone)
  const toggleFull = () => {
    const el = stage();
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
    const f = () => setFull(!!document.fullscreenElement || !!stage()?.classList.contains('is-full'));
    document.addEventListener('fullscreenchange', f);
    document.addEventListener('webkitfullscreenchange', f);
    return () => { document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f); };
  }, []);
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && stage()?.classList.contains('is-full')) toggleFull(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  // the card: Esc or a press anywhere else closes it; swipe the sheet down to close (phones)
  const close = useCallback(() => { setOpen(null); emit<HotDetail>(HOT, { key: null, from: 'map' }); }, [setOpen]);
  useEffect(() => {
    if (!open) return;
    preloadGallery();
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t?.closest('.mu-card, .mu-pin, .mu-ctl, .pswp, .mu-panel [data-key], .mu-pinbtn')) return;
      close();
    };
    document.addEventListener('pointerdown', away);
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.pswp')) close(); };
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); document.removeEventListener('pointerdown', away); };
  }, [open, close]);
  const drag = useRef<{ y: number; id: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' || (e.target as HTMLElement).closest('button, a')) return;
    drag.current = { y: e.clientY, id: e.pointerId };
    sheet.current?.setPointerCapture(e.pointerId);
    sheet.current?.classList.add('is-dragging');
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return;
    sheet.current.style.transform = `translateY(${Math.max(0, e.clientY - drag.current.y)}px)`;
  };
  const onUp = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return;
    const dy = e.clientY - drag.current.y;
    drag.current = null;
    sheet.current.classList.remove('is-dragging');
    sheet.current.style.transform = '';
    if (dy > 70) close();
  };

  const zoom = (d: number) => mapRef.current?.easeTo({ zoom: (mapRef.current.getZoom() ?? 12) + d, duration: prefersReducedMotion() ? 0 : 250 });

  if (failed) return <p className="mu-map-note c-mono">the map could not load. everything on it is listed here and below.</p>;

  const photo = (s: Spot) => {
    const t = s.thumb;
    if (!t) return s.kind === 'site' ? null : <span className="mu-card-photo c-type" style={{ aspectRatio: '3 / 2' }}><span className="c-type-name">{s.title}</span></span>;
    const ratio = t.w && t.h ? `${t.w} / ${t.h}` : '3 / 2';
    // eslint-disable-next-line @next/next/no-img-element
    const img = <img src={thumbSrc(t, 640)} alt="" width={t.w} height={t.h} />;
    return s.items.length
      ? <button ref={photoRef} type="button" className="mu-card-photo" aria-label={`view the photos of ${nameOf(s)}`} style={{ aspectRatio: ratio }}
          onClick={() => openGallery({ items: s.items, index: 0, title: nameOf(s), thumbFor: k => (k === 0 ? photoRef.current : null) })}>{img}</button>
      : <span className="mu-card-photo is-static" style={{ aspectRatio: ratio }}>{img}</span>;
  };

  return (
    <>
      <div ref={box} className={`mu-map-live${ready ? ' is-ready' : ''}`} aria-label="map of the +1 museum placements and MoT+++ sites" role="region" />
      <div className="mu-ctl" role="group" aria-label="map controls" hidden={!ready}>
        <button type="button" onClick={() => zoom(1)} aria-label="zoom in"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg></button>
        <button type="button" onClick={() => zoom(-1)} aria-label="zoom out"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4 10h12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg></button>
        <button type="button" onClick={() => showAll()} aria-label="show everything on the map" className="mu-ctl-text">all</button>
        <button type="button" onClick={toggleFull} aria-label={full ? 'leave full screen' : 'full screen'} aria-pressed={full}>
          {full
            ? <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M8 3v5H3M12 3v5h5M8 17v-5H3M12 17v-5h5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
            : <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M3 8V3h5M17 8V3h-5M3 12v5h5M17 12v5h-5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>}
        </button>
      </div>
      {open && (
        <div ref={sheet} className={`mu-card${open.kind === 'site' ? ' is-site' : ''}${open.thumb ? '' : ' no-photo'}`} role="dialog" aria-label={labelOf(open)}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <span className="mu-card-grab" aria-hidden="true" />
          {photo(open)}
          {open.kind === 'site' ? (
            <>
              <p className="c-mono mu-card-no">MoT+++ site</p>
              <p className="mu-card-title">{open.name}</p>
              <p className="c-mono mu-card-facts">{[open.neighbourhood, open.byAppointment ? 'by appointment only' : ''].filter(Boolean).join(' · ')}</p>
              {open.line && <p className="mu-card-line">{open.line}</p>}
              <a className="mu-card-book" href={open.visitHref}>book a visit</a>
            </>
          ) : (
            <>
              <p className="c-mono mu-card-no">no. {open.no}</p>
              <p className="mu-card-title">{open.title}</p>
              <p className="c-mono mu-card-facts">{[open.artistLine, open.dates].filter(Boolean).join(' · ')}</p>
              <a className="c-mono mu-card-go" href={`/museum/${open.key}/`}>view placement →</a>
            </>
          )}
          <button type="button" className="mu-card-x" aria-label="close" onClick={close}>
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
          </button>
        </div>
      )}
    </>
  );
}
