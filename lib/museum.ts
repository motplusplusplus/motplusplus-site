/** +1 museum placements (2026-12-10, stage 2 of the museum overhaul). Server only.
 *
 *  Fetched once at build time, like events (ARCHITECTURE.md §12). Nothing on the live
 *  site reads museumLocation from the browser except the search index, which only
 *  needs title/artist/medium and the slug.
 *
 *  Privacy: hostEmail, contactMethod, accessDetails and internalNotes are never
 *  fetched, so they cannot reach a page, the map island's props or any JSON.
 *
 *  Exclusion: every record runs through isExcludedPerson (lib/excludedPeople.ts). A
 *  record whose artist or host is an excluded person is dropped; a text field that
 *  names one is blanked. Both are logged at build so the record gets fixed.
 *
 *  This module does not import lib/catalogue.ts (the catalogue imports it, for the
 *  "+1 museum" badge). Pages join placements to profiles and events themselves. */

import { buildClient } from './sanity';
import { isExcludedPerson } from './excludedPeople';
import { museumSlug } from './museumSlug';
import { fold } from './fold';
import type { Img } from './catalogue';
import { CONTACTS, type ContactKey } from './contacts';
import type { Locale } from './i18n/locale';

export type PlacementArtist = { _id: string; name: string; slug: string | null; active: boolean };

export type Placement = {
  _id: string;
  slug: string;
  /** position in the sequence, oldest = 0 (the 2017 matchbox; "it seems to be" is no. 1, the first numbered placement) */
  no: number;
  title: string;
  vnTitle: string | null;
  /** the title's translation shown beside it on /vi ("flowers · hoa"); null when the
   *  title is already Vietnamese, a name, or untranslated. Set by localized() only. */
  titleTr?: string | null;
  /** the record's display line ("Thy Truong & Hoang Nam Viet") */
  artistLine: string;
  artists: PlacementArtist[];
  medium: string | null;
  vnMedium: string | null;
  year: number | null;
  /** from the description's "on loan from …" sentence; the schema has no lender field */
  lender: string | null;
  description: string;
  vnDescription: string;
  host: string | null;
  /** only for a descriptive host line ("the street"); a host's own name is never translated */
  vnHost: string | null;
  neighbourhood: string | null;
  lat: number;
  lng: number;
  start: string | null;
  end: string | null;
  /** "aug 2018 – aug 2019", "23–24 nov 2018", "sep 2017" */
  dates: string;
  onView: boolean;
  main: MImg | null;
  images: MImg[];
  relatedEventSlugs: string[];
};

/** The preview build (a throwaway Worker) shows records before they are set active.
 *  Never set this for a production deploy. */
const INCLUDE_INACTIVE = process.env.MUSEUM_PREVIEW_INACTIVE === '1';

const IMG = `"url": asset->url, "w": asset->metadata.dimensions.width, "h": asset->metadata.dimensions.height, hotspot, "credit": photographerName, caption, alt, vnCaption, vnAlt`;

/** a photo with its Vietnamese caption/alt (/vi); `placeholder` survives translation */
export type MImg = Img & { vnCaption?: string | null; vnAlt?: string | null; placeholder?: boolean };

const QUERY = `*[_type == "museumLocation" && !(_id in path("drafts.**")) && defined(location.lat) && ${INCLUDE_INACTIVE ? '(active == true || isPast == true)' : 'active == true'}]{
  _id, title, vnTitle, artist, medium, vnMedium, year, description, vnDescription,
  hostName, vnHostName, neighbourhood, location, locationStart, locationEnd, isPast,
  "artistRefs": coalesce(artists[]->{_id, name, "slug": slug.current, active}, []),
  "artistRef": artistRef->{_id, name, "slug": slug.current, active},
  "main": mainImage{ ${IMG} },
  "images": images[]{ ${IMG} },
  "events": relatedEvents[@->active == true]->{"slug": slug.current},
}`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const ymd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };

/** Month precision, with days only for a placement inside one month (a 2-day opening).
 *  Vietnamese: "tháng 4 năm 2019", "tháng 8 năm 2018 – tháng 8 năm 2019", "ngày 23–24 tháng 11 năm 2018". */
export function placementDates(start: string | null, end: string | null, locale: Locale = 'en'): string {
  if (!start) return '';
  const a = ymd(start);
  if (locale === 'vi') {
    const my = (m: number, y: number) => `tháng ${m} năm ${y}`;
    if (!end) return my(a.m, a.y);
    const b = ymd(end);
    if (a.y === b.y && a.m === b.m) return `ngày ${a.d === b.d ? a.d : `${a.d}–${b.d}`} ${my(a.m, a.y)}`;
    if (a.y === b.y) return `tháng ${a.m} – ${my(b.m, b.y)}`;
    return `${my(a.m, a.y)} – ${my(b.m, b.y)}`;
  }
  if (!end) return `${MONTHS[a.m - 1]} ${a.y}`;
  const b = ymd(end);
  if (a.y === b.y && a.m === b.m) return a.d === b.d ? `${a.d} ${MONTHS[a.m - 1]} ${a.y}` : `${a.d}–${b.d} ${MONTHS[a.m - 1]} ${a.y}`;
  if (a.y === b.y) return `${MONTHS[a.m - 1]} – ${MONTHS[b.m - 1]} ${a.y}`;
  return `${MONTHS[a.m - 1]} ${a.y} – ${MONTHS[b.m - 1]} ${b.y}`;
}

function toImg(i: Raw): MImg | null {
  if (!i?.url) return null;
  return {
    vnCaption: (i.vnCaption ?? '').trim() || null,
    vnAlt: (i.vnAlt ?? '').trim() || null,
    placeholder: /^placeholder\b/i.test(i.caption ?? ''),
    url: i.url, w: i.w ?? undefined, h: i.h ?? undefined,
    fx: i.hotspot?.x, fy: i.hotspot?.y,
    credit: (i.credit ?? '').trim() || null,
    caption: (i.caption ?? '').trim() || null,
    alt: (i.alt ?? '').trim() || null,
  };
}

const lenderOf = (text: string): string | null => {
  const m = text.match(/\bon loan from (?:the )?([^.;]+)/i);
  return m ? m[1].trim() : null;
};

/** Today in Ho Chi Minh City, YYYY-MM-DD. */
export const hcmcToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

function clean(r: Raw): Omit<Placement, 'no'> | null {
  const refs: PlacementArtist[] = [...(r.artistRefs ?? []), ...(r.artistRefs?.length ? [] : r.artistRef ? [r.artistRef] : [])]
    .filter((a: Raw) => a?._id && a.name)
    .map((a: Raw) => ({ _id: a._id, name: a.name, slug: a.slug ?? null, active: a.active !== false }));
  const names = [r.artist ?? '', r.hostName ?? '', ...refs.map(a => a.name)];
  if (names.some(n => n && isExcludedPerson(n))) {
    console.warn(`[museum] ${r._id} dropped: artist or host is an excluded person (CLAUDE.md)`);
    return null;
  }
  const text = (field: string, v: string | null | undefined) => {
    if (v && isExcludedPerson(v)) { console.warn(`[museum] ${r._id}: ${field} blanked, it names an excluded person`); return ''; }
    return v ?? '';
  };
  const description = text('description', r.description);
  const start = r.locationStart ?? null;
  const end = r.locationEnd ?? null;
  const today = hcmcToday();
  const images = (r.images ?? []).map(toImg).filter(Boolean) as MImg[];
  return {
    _id: r._id,
    slug: museumSlug(r._id, r.title, r.artist),
    title: text('title', r.title) || 'untitled',
    vnTitle: text('vnTitle', r.vnTitle) || null,
    artistLine: r.artist || refs.map(a => a.name).join(' & '),
    artists: refs,
    medium: text('medium', r.medium) || null,
    vnMedium: text('vnMedium', r.vnMedium) || null,
    year: r.year ?? (start ? +start.slice(0, 4) : null),
    lender: lenderOf(description),
    description,
    vnDescription: text('vnDescription', r.vnDescription),
    host: r.hostName || null,
    vnHost: text('vnHostName', r.vnHostName) || null,
    neighbourhood: r.neighbourhood || null,
    lat: r.location.lat,
    lng: r.location.lng,
    start, end,
    dates: placementDates(start, end),
    onView: !r.isPast && (!start || start <= today) && (!end || end >= today),
    main: toImg(r.main),
    images,
    relatedEventSlugs: (r.events ?? []).map((e: Raw) => e?.slug).filter(Boolean),
  };
}

let memo: Promise<Placement[]> | null = null;

/** Every public placement, numbered oldest = 0, returned newest first. */
export function getPlacements(): Promise<Placement[]> {
  memo ??= (async () => {
    const rows: Raw[] = await buildClient.fetch(QUERY);
    const list = rows.map(clean).filter(Boolean) as Omit<Placement, 'no'>[];
    list.sort((a, b) => (a.start ?? '9999').localeCompare(b.start ?? '9999') || a.title.localeCompare(b.title));
    const seen = new Set<string>();
    for (const p of list) { // a slug collision would silently drop a page
      if (seen.has(p.slug)) throw new Error(`[museum] two placements share the slug "${p.slug}"`);
      seen.add(p.slug);
    }
    return list.map((p, no) => ({ ...p, no })).reverse();
  })();
  return memo;
}

/** Profile slugs with a placement: the "+1 museum" badge (lib/badges.ts). */
export async function getMuseumArtistSlugs(): Promise<Set<string>> {
  const ps = await getPlacements();
  return new Set(ps.flatMap(p => p.artists.map(a => a.slug).filter(Boolean) as string[]));
}

/** Other placements at the same site: the same host (folded, so "Hoàng Thị Coffee" and
 *  "Hoang Thi Coffee" match) or within 60 m. */
export function sameSite(p: Placement, all: Placement[]): Placement[] {
  const h = fold(p.host ?? '');
  const metres = (o: Placement) => {
    const dy = (o.lat - p.lat) * 111_320, dx = (o.lng - p.lng) * 111_320 * Math.cos((p.lat * Math.PI) / 180);
    return Math.hypot(dx, dy);
  };
  return all.filter(o => o._id !== p._id && ((h && fold(o.host ?? '') === h) || metres(o) < 60));
}

/** "no. 4 · title · artist · host · neighbourhood · dates" pieces, for captions. */
export function captionParts(p: Placement): string[] {
  return [`no. ${p.no}`, p.title, p.artistLine, p.host ?? '', p.neighbourhood ?? '', p.dates].filter(Boolean);
}

/** A photo big enough to be a full-width hero. Smaller ones (phone photos, the 300 px
 *  entrances still) go in the grid instead: never drawn larger than their real pixels. */
export const isHeroSize = (i: Img | null): i is Img => !!i && (i.w ?? 0) >= 1200;

/** The matchbox has a drawn stand-in for a photo that does not exist (caption
 *  "placeholder: no photograph of the matchbox exists"). It is shown, never offered
 *  in the viewer as a photograph. */
export const isPlaceholder = (i: MImg | null) => !!i && (i.placeholder ?? /^placeholder\b/i.test(i.caption ?? ''));

/** The placement's photographs, for the viewer: the main image first, then the rest. */
export function photosOf(p: Placement): MImg[] {
  const list = [...(p.main && !isPlaceholder(p.main) ? [p.main] : []), ...p.images];
  return list.map(i => ({ ...i, caption: i.caption || p.title }));
}

/** The picture that represents a placement in the sequence and on its map card: the
 *  main image, unless it is tiny (under 600 px) and a bigger photo exists. */
export function coverOf(p: Placement): MImg | null {
  if (!p.main) return p.images[0] ?? null;
  if ((p.main.w ?? 0) >= 600 || isPlaceholder(p.main)) return p.main;
  const big = [...p.images].sort((a, b) => (b.w ?? 0) - (a.w ?? 0))[0];
  return big && (big.w ?? 0) > (p.main.w ?? 0) ? big : p.main;
}

// ── languages (2026-12-10): /vi/museum ───────────────────────────────────────────────
/** "Tân Thới Nhất, District 12" -> "Tân Thới Nhất, Quận 12" (place names are Vietnamese already) */
export const vnPlace = (s: string | null) => (s ? s.replace(/\bDistrict (\d+)\b/g, 'Quận $1') : s);

const localImg = (i: MImg | null): MImg | null => (i ? { ...i, caption: i.vnCaption || i.caption, alt: i.vnAlt || i.alt } : i);

/** The placement as the Vietnamese pages show it: description, medium, a descriptive host
 *  line, captions and alt text in Vietnamese where Sanity has them (English otherwise), dates
 *  and districts in Vietnamese. Titles, artist and host names stay exactly as written; the
 *  title's translation goes in titleTr, shown beside it. English: unchanged. */
export function localized(p: Placement, locale: Locale): Placement {
  if (locale === 'en') return p;
  return {
    ...p,
    titleTr: p.vnTitle && p.vnTitle !== p.title ? p.vnTitle : null,
    description: p.vnDescription || p.description,
    medium: p.vnMedium || p.medium,
    host: p.vnHost || p.host,
    neighbourhood: vnPlace(p.neighbourhood),
    dates: placementDates(p.start, p.end, 'vi'),
    main: localImg(p.main),
    images: p.images.map(i => localImg(i)!),
  };
}

// ── MoT+++ sites (2026-12-10): +1 salon and +1 amanaki on the /museum map ────────────
// `venue` records with hq == true (the Studio's "MoT+++ site" fields). They are not
// placements: not numbered, not counted in the status line, no page of their own.
// The venue's `address` is NEVER fetched: the salon is in a residential building, and the
// card names the neighbourhood only. "book a visit" mails an intent-named inbox from
// lib/contacts.ts; no address lives in Sanity.

export type Site = {
  _id: string;
  /** the link key: /museum#<key> opens this site's card */
  key: string;
  name: string;
  neighbourhood: string;
  lat: number;
  lng: number;
  byAppointment: boolean;
  /** one line on what is there */
  line: string;
  vnLine: string;
  photo: MImg | null;
  /** "book a visit": a mailto to the inbox the record names */
  visitHref: string;
  vnVisitHref: string;
};

const SITE_QUERY = `*[_type == "venue" && hq == true && !(_id in path("drafts.**")) && defined(location.lat) && defined(siteKey)]
  | order(coalesce(siteOrder, 99) asc, siteName asc){
  _id, "key": siteKey, "name": coalesce(siteName, name), neighbourhood, location,
  byAppointment, "line": siteLine, "vnLine": vnSiteLine, "photo": sitePhoto{ ${IMG} }, "contact": visitContact,
}`;

function visitMailto(name: string, neighbourhood: string, contact: string | null, locale: Locale = 'en'): string {
  const to = CONTACTS[(contact && contact in CONTACTS ? contact : 'general') as ContactKey];
  const where = neighbourhood ? ` (${neighbourhood})` : '';
  const subject = locale === 'vi' ? `đặt lịch tham quan: ${name}` : `visit: ${name}`;
  const body = locale === 'vi'
    ? `xin chào,\n\ntôi muốn đặt lịch tham quan ${name}${where}.\n\nngày và giờ mong muốn:\n\ncảm ơn.`
    : `hello,\n\ni would like to book a visit to ${name}${where}.\n\npreferred days and times:\n\nthank you.`;
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

let siteMemo: Promise<Site[]> | null = null;

export function getSites(): Promise<Site[]> {
  siteMemo ??= (async () => {
    const rows: Raw[] = await buildClient.fetch(SITE_QUERY);
    const out: Site[] = [];
    for (const r of rows) {
      const fields = [r.name, r.neighbourhood, r.line, r.vnLine].filter(Boolean) as string[];
      if (fields.some(f => isExcludedPerson(f))) { console.warn(`[museum] site ${r._id} dropped: names an excluded person`); continue; }
      if (!/^[a-z0-9-]+$/.test(r.key ?? '')) { console.warn(`[museum] site ${r._id} skipped: bad link key "${r.key}"`); continue; }
      out.push({
        _id: r._id, key: r.key, name: r.name, neighbourhood: r.neighbourhood ?? '',
        lat: r.location.lat, lng: r.location.lng,
        byAppointment: r.byAppointment !== false,
        line: r.line ?? '',
        vnLine: r.vnLine ?? '',
        photo: toImg(r.photo),
        visitHref: visitMailto(r.name, r.neighbourhood ?? '', r.contact ?? null),
        vnVisitHref: visitMailto(r.name, r.neighbourhood ?? '', r.contact ?? null, 'vi'),
      });
    }
    const placements = await getPlacements();
    for (const s of out) // one key space for the map: a clash would open the wrong card
      if (placements.some(p => p.slug === s.key)) throw new Error(`[museum] site key "${s.key}" is also a placement slug`);
    return out;
  })();
  return siteMemo;
}

/** The site as the Vietnamese pages show it (its name is never translated). */
export function localizedSite(s: Site, locale: Locale): Site {
  if (locale === 'en') return s;
  return { ...s, line: s.vnLine || s.line, visitHref: s.vnVisitHref, photo: localImg(s.photo) };
}
