/** Events between the /museum islands (2026-12-10): the map (components/MuseumMap.tsx),
 *  the side panel / bottom sheet and the archive list (app/museum/MuseumIslands.tsx).
 *  A key is a placement slug or a MoT+++ site key (lib/museum.ts keeps them apart).
 *  Plain module, no 'use client': only browser code calls these. */

/** hover/focus highlight, pin <-> rows <-> archive */
export const HOT = 'mot:museum:hot';
/** a row (or the archive's "map" button, or a #key link) asks the map to fly there and open the card */
export const SELECT = 'mot:museum:select';
/** the map says which card is open (null = none): rows follow it */
export const OPEN = 'mot:museum:open';

export type HotDetail = { key: string | null; from: 'map' | 'list' };
export type SelectDetail = { key: string; from: 'list' | 'archive' | 'hash' };
export type OpenDetail = { key: string | null };

export const emit = <T,>(name: string, detail: T) => window.dispatchEvent(new CustomEvent<T>(name, { detail }));
export const on = <T,>(name: string, f: (d: T) => void) => {
  const h = (e: Event) => f((e as CustomEvent<T>).detail);
  window.addEventListener(name, h);
  return () => window.removeEventListener(name, h);
};

/** phones: the sheet layout (one breakpoint with the site header, components/Header.tsx) */
export const PHONE_MQ = '(max-width: 768px)';
