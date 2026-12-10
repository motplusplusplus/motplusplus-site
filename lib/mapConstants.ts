// Shared between MuseumMap (live Mapbox GL map) and MuseumMapWrapper (static placeholder).
//
// Cloudflare Workers Assets bug: the 1.7MB mapbox-gl chunk can silently 404 after deploy
// even though wrangler reports "already uploaded". Fix: make any trivial change to
// components/MuseumMap.tsx (e.g. tweak HCMC_CENTER below by ±0.000001), rebuild with the
// token set, redeploy, then run npm run verify-deploy to confirm. The change forces a new
// content hash so Cloudflare uploads a fresh copy instead of reusing the stale/corrupted
// cached entry.
export const HCMC_CENTER: [number, number] = [106.700903, 10.776901];
export const MAP_DEFAULT_ZOOM = 12.5;

/** /museum's basemap (2026-12-10): satellite (black and white) by default, or the warm street
 *  map. The choice is kept in localStorage under this key; the page's inline script reads it
 *  before the static picture loads, the map island when it starts. */
export const BASEMAP_KEY = 'mot:museum:basemap';
export type Basemap = 'satellite' | 'street';
/** the Static Images style for each basemap. Satellite has no labels here: the grayscale and
 *  tone are a CSS filter on the <img> (never on the map), matched to the live raster paint. */
export const STATIC_STYLE: Record<Basemap, string> = { satellite: 'mapbox/satellite-v9', street: 'mapbox/light-v11' };

// Mapbox Static Images API — renders a server-side PNG snapshot of the map for use as an
// instant placeholder while the ~1.7MB mapbox-gl JS bundle downloads and initializes.
export function getStaticMapUrl(token: string, width = 1280, height = 800): string {
  if (!token) return '';
  const [lng, lat] = HCMC_CENTER;
  return `https://api.mapbox.com/styles/v1/mapbox/light-v11/static/${lng},${lat},${MAP_DEFAULT_ZOOM},0/${width}x${height}@2x?access_token=${token}`;
}

/** Static picture of numbered pins, framed on them ("auto"). The /museum map band shows
 *  it until the live map has loaded over it, and placement pages use it as their small
 *  map. Labels are 0-99; the color is the site's quiet ink. */
export function getPinsStaticUrl(
  token: string,
  pins: { no: number; lat: number; lng: number }[],
  width = 1280, height = 640, zoom?: number,
  /** MoT+++ sites: solid, unlabelled pins */
  sites: { lat: number; lng: number }[] = [],
  /** "auto" framing padding, CSS order: "top,right,bottom,left" or one number */
  padding: string | number = 60,
  style: string = STATIC_STYLE.street,
): string {
  if (!token || !pins.length) return '';
  const overlay = [
    ...pins.map(p => `pin-s-${Math.min(99, Math.max(0, p.no))}+1c1a17(${p.lng.toFixed(5)},${p.lat.toFixed(5)})`),
    ...sites.map(t => `pin-s+1c1a17(${t.lng.toFixed(5)},${t.lat.toFixed(5)})`),
  ].join(',');
  const view = zoom != null && pins.length === 1 && !sites.length ? `${pins[0].lng.toFixed(5)},${pins[0].lat.toFixed(5)},${zoom},0` : 'auto';
  const pad = view === 'auto' ? `&padding=${encodeURIComponent(String(padding))}` : '';
  return `https://api.mapbox.com/styles/v1/${style}/static/${overlay}/${view}/${width}x${height}@2x?access_token=${token}${pad}`;
}
