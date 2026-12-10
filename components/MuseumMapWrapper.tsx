'use client';

/** Loads the map island (components/MuseumMap.tsx, ~1.7 MB with mapbox-gl). The map is
 *  /museum's first screen, so it starts at once; the observer stays for any page that
 *  puts the stage lower down. Until it is ready, the server-rendered static picture of
 *  the same pins fills the stage at its exact size (app/museum/page.tsx), so nothing
 *  shifts when the live map fades in over it. */

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { MapPin, MapSite } from './MuseumMap';
import type { MapStrings, ViewerStrings } from '@/lib/i18n/museum';

const MuseumMap = dynamic(() => import('./MuseumMap'), { ssr: false, loading: () => null });

export default function MuseumMapWrapper({ pins, sites, t, ui }: { pins: MapPin[]; sites: MapSite[]; t: MapStrings; ui?: ViewerStrings }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [go, setGo] = useState(false);
  useEffect(() => {
    const el = anchor.current?.closest('.mu-stage');
    // the static picture is refused off the token's allowed URLs: show the plain ground instead
    const pic = el?.querySelector<HTMLImageElement>('.mu-map-static');
    const hide = () => { if (pic) pic.style.visibility = 'hidden'; };
    if (pic) { if (pic.complete && !pic.naturalWidth) hide(); else pic.addEventListener('error', hide, { once: true }); }
    if (!el || !('IntersectionObserver' in window)) { queueMicrotask(() => setGo(true)); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setGo(true); io.disconnect(); } }, { rootMargin: '100% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <><span ref={anchor} hidden />{go && <MuseumMap pins={pins} sites={sites} t={t} ui={ui} />}</>;
}
