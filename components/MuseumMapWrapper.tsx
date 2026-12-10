'use client';

/** Loads the map island (components/MuseumMap.tsx, ~1.7 MB with mapbox-gl) only when
 *  the map band comes within a screen of the viewport. Until then, and while it loads,
 *  the server-rendered static picture of the same pins stays in place (app/museum/page.tsx),
 *  so nothing shifts when the live map fades in over it. */

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { MapPin } from './MuseumMap';

const MuseumMap = dynamic(() => import('./MuseumMap'), { ssr: false, loading: () => null });

export default function MuseumMapWrapper({ pins }: { pins: MapPin[] }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [go, setGo] = useState(false);
  useEffect(() => {
    const el = anchor.current?.closest('.mu-map');
    // the static picture is refused off the token's allowed URLs: show the plain band instead
    const pic = el?.querySelector<HTMLImageElement>('.mu-map-static');
    const hide = () => { if (pic) pic.style.visibility = 'hidden'; };
    if (pic) { if (pic.complete && !pic.naturalWidth) hide(); else pic.addEventListener('error', hide, { once: true }); }
    if (!el || !('IntersectionObserver' in window)) { queueMicrotask(() => setGo(true)); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setGo(true); io.disconnect(); } }, { rootMargin: '100% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <><span ref={anchor} hidden />{go && <MuseumMap pins={pins} />}</>;
}
