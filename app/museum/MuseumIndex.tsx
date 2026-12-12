/** /museum and /vi/museum (2026-12-10): one page in two languages. The map is the page: it
 *  fills the first screen (static picture of the pins at the exact size, the live map fades
 *  in over it), with the title in a corner and the list beside it (desktop side panel) or
 *  under it (phone bottom sheet): the MoT+++ sites first, then the placements. Below,
 *  scrolling past the map: the numbered placements in full (grid or list), the concept, the
 *  manifesto and "host the next one". Data: lib/museum.ts (placements, sites), fetched at
 *  build time; words: lib/i18n/museum.ts. Client code: MuseumIslands (panel/sheet, archive)
 *  and the map island (components/MuseumMap.tsx), talking through lib/museumEvents.ts.
 *  The demo layer that used to live here is kept on branch archive/museum-demo-2026-12-06. */

import { preconnect } from 'react-dom';
import type { Metadata } from 'next';
import Link from 'next/link';
import Collapsible from '@/components/Collapsible';
import WarmPage from '@/components/work/WarmPage';
import { CImg, TypeCard } from '@/components/cat/Pieces';
import MuseumMapWrapper from '@/components/MuseumMapWrapper';
import LangSwitch from '@/components/i18n/LangSwitch';
import type { MapPin, MapSite } from '@/components/MuseumMap';
import { ogImage } from '@/lib/og';
import { CONTACTS } from '@/lib/contacts';
import { BASEMAP_KEY, STATIC_STYLE, getPinsStaticUrl } from '@/lib/mapConstants';
import { toGalleryItems } from '@/lib/galleryItems';
import { alternatesFor, localePath, type Locale } from '@/lib/i18n/locale';
import { MUSEUM, type MuseumStrings } from '@/lib/i18n/museum';
import { fmt } from '@/lib/i18n/fmt';
import { assertMuseumVi } from '@/lib/i18n/museumCheck';
import { getPlacements, getSites, photosOf, coverOf, isPlaceholder, localized, localizedSite, type Placement, type Site } from '@/lib/museum';
import { MuseumControls, PhotoButton, PinButton, StagePanel } from './MuseumIslands';
import './museum.css';

export function museumMetadata(locale: Locale): Metadata {
  const t = MUSEUM[locale].meta;
  const alternates = alternatesFor('/museum/', locale);
  return {
    title: t.title,
    description: t.desc,
    keywords: ['art museum ho chi minh city', 'contemporary art museum saigon', 'art museum vietnam', 'contemporary art hcmc', 'saigon art museum', 'MoT+++', '+1 museum', 'contemporary art space vietnam',
      ...(locale === 'vi' ? ['bảo tàng nghệ thuật đương đại', 'bảo tàng nghệ thuật sài gòn', 'nghệ thuật đương đại thành phố hồ chí minh'] : [])],
    openGraph: { title: t.title, description: t.desc, url: alternates.canonical, locale: locale === 'vi' ? 'vi_VN' : 'en_US', images: [ogImage(undefined, 'MoT+++')] },
    twitter: { card: 'summary_large_image', title: t.twitterTitle, description: t.desc, images: [ogImage(undefined, 'MoT+++').url] },
    alternates,
  };
}

const bodyStyle = { fontSize: '15px', lineHeight: 1.85, color: '#44403a', marginBottom: '16px' } as const;
const sectionLabelStyle = { fontSize: '11px', color: 'var(--mot-quiet)', letterSpacing: '0.1em', marginBottom: '16px' } as const;

// grid everywhere (the photos are the point) unless the visitor chose the list this
// session. Applied before first paint.
const VIEW_SCRIPT = `(function(){try{var v=null;try{v=sessionStorage.getItem('mot:museum:view')}catch(e){}var a=document.getElementById('mu-list');if(!a)return;if(v==='list'){a.classList.remove('is-grid');a.classList.add('is-list')}if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&'IntersectionObserver' in window){var items=a.querySelectorAll('.mu-item');var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting||e.boundingClientRect.bottom<0){e.target.classList.add('is-in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -40px 0px'});var vh=window.innerHeight;for(var i=0;i<items.length;i++){var r=items[i].getBoundingClientRect();if(r.top<vh)items[i].classList.add('is-in');else io.observe(items[i])}a.classList.add('mu-anim')}}catch(e){}})();`;

// The visitor who chose the street map gets its picture as the placeholder, so the live map
// does not flash from satellite to street. Runs right after the <picture>, before it loads.
const BASE_SCRIPT = `(function(){try{if(localStorage.getItem('${BASEMAP_KEY}')!=='street')return;var s=document.getElementById('map');if(!s)return;s.setAttribute('data-base','street');var p=s.querySelector('picture');if(!p)return;var o=p.querySelector('source');if(o)o.srcset=o.getAttribute('data-street');var i=p.querySelector('img');if(i)i.src=i.getAttribute('data-street')}catch(e){}})();`;

const ratioOf = (w?: number, h?: number) => (w && h ? `${w} / ${h}` : '3 / 2');

/** "flowers · hoa": the title as written, its translation quiet beside it (/vi only) */
const TitleTr = ({ p }: { p: Placement }) => (p.titleTr ? <span className="mu-tr" lang="vi"> · {p.titleTr}</span> : null);

function Item({ p, priority, t, locale }: { p: Placement; priority: boolean; t: MuseumStrings; locale: Locale }) {
  const photos = photosOf(p);
  const cover = coverOf(p);
  const index = cover ? Math.max(0, photos.findIndex(x => x.url === cover.url)) : 0;
  const img = cover ? <CImg img={cover} sizes="(min-width: 1280px) 600px, (min-width: 900px) 46vw, 92vw" widths={[480, 640, 960, 1280]} alt={cover.alt || `${p.title}, ${p.artistLine}`} priority={priority} minFill={480} /> : null;
  const no = fmt(t.archive.no, { n: p.no });
  return (
    <li className="mu-item" id={`p-${p.slug}`} data-key={p.slug}>
      {!cover
        ? <span className="mu-media is-static is-type"><TypeCard name={p.title} facts={[no, p.artistLine, p.dates].filter(Boolean).join(' · ')} big /></span>
        : isPlaceholder(cover) || !photos.length
          ? <span className="mu-media is-static" style={{ aspectRatio: ratioOf(cover.w, cover.h) }}>{img}</span>
          : <PhotoButton items={toGalleryItems(photos)} index={index} title={p.title} ratio={ratioOf(cover.w, cover.h)} ui={locale === 'en' ? undefined : t.viewer}
              aria={fmt(photos.length === 1 ? t.archive.photoAria : t.archive.photosAria, { n: photos.length, title: p.title })}>{img}</PhotoButton>}
      <div className="mu-cap c-mono">
        <span className="mu-no">{no}</span>
        <span className="mu-titleline"><a className="mu-title" href={localePath(`/museum/${p.slug}/`, locale)}>{p.title}</a><TitleTr p={p} /></span>
        <span className="mu-facts">
          {[p.artistLine, p.host, p.neighbourhood, p.dates].filter(Boolean).map((x, i) => <span key={i}>{x}</span>)}
        </span>
        <PinButton slug={p.slug} no={p.no} label={fmt(t.archive.mapAria, { n: p.no })} text={t.archive.map} />
      </div>
    </li>
  );
}

const sanityThumb = (url: string, px: number) =>
  url.startsWith('https://cdn.sanity.io/') ? `${url}?w=${px}&h=${px}&fit=crop&q=70&auto=format` : url;

// The sheet's rest height on phones = its head, the sites, the placements heading and the
// first placement. Row heights are fixed in museum.css (keep the numbers in step), so the
// sheet starts at its exact size, before any script runs.
const ROW = { head: 64, group: 28, site: 48, placement: 60 } as const;
const peekOf = (sites: number) => ROW.head + (sites ? ROW.group + sites * ROW.site : 0) + ROW.group + ROW.placement;

function PanelRows({ placements, sites, t }: { placements: Placement[]; sites: Site[]; t: MuseumStrings }) {
  return (
    <>
      {sites.length > 0 && (
        <>
          <h2 className="mu-pgroup c-mono">{t.panel.sitesGroup}</h2>
          <ul className="mu-prows">
            {sites.map(s => (
              <li key={s._id}>
                <button type="button" className="mu-prow is-site" data-key={s.key} aria-label={fmt(t.panel.siteRowAria, { name: s.name, where: s.neighbourhood })}>
                  <span className="mu-pkey is-site" aria-hidden="true">+1</span>
                  <span className="mu-ptext">
                    <span className="mu-pname">{s.name}</span>
                    <span className="mu-pmeta c-mono">{[s.neighbourhood, s.byAppointment ? t.panel.byAppointment : ''].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2 className="mu-pgroup c-mono">{fmt(t.panel.placementsGroup, { n: placements.length })}</h2>
      <ol className="mu-prows" reversed>
        {placements.map((p, i) => {
          const cover = coverOf(p);
          return (
            <li key={p._id}>
              <button type="button" className="mu-prow" data-key={p.slug} aria-label={fmt(t.panel.placementRowAria, { no: p.no, title: p.title, artist: p.artistLine, dates: p.dates })}>
                <span className="mu-pkey" aria-hidden="true">{p.no}</span>
                <span className="mu-pthumb" aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {cover && <img src={sanityThumb(cover.url, 96)} alt={cover.alt || `${p.title}, ${p.artistLine}`} width={44} height={44} loading={i < 2 ? 'eager' : 'lazy'} decoding="async" />}
                </span>
                <span className="mu-ptext">
                  <span className="mu-pname">{p.title}<TitleTr p={p} /></span>
                  <span className="mu-pmeta c-mono">{[p.artistLine, p.dates].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <a className="mu-pmore c-mono" href="#archive">{t.panel.more}</a>
    </>
  );
}

/** a paragraph; "\n" in the dictionary is a line break */
const Para = ({ text, style }: { text: string; style: React.CSSProperties }) => (
  <p style={style}>{text.split('\n').map((l, i) => <span key={i}>{i > 0 && <br />}{l}</span>)}</p>
);

export default async function MuseumIndex({ locale }: { locale: Locale }) {
  preconnect('https://api.mapbox.com', { crossOrigin: 'anonymous' });
  const t = MUSEUM[locale];
  const [rawPlacements, rawSites] = await Promise.all([getPlacements(), getSites()]);
  if (locale === 'vi') assertMuseumVi(rawPlacements, rawSites);
  const placements = rawPlacements.map(p => localized(p, locale));
  const sites = rawSites.map(s => localizedSite(s, locale));
  const n = placements.length;
  const since = n ? Math.min(...placements.map(p => +(p.start ?? '9999').slice(0, 4))) : null;
  const onView = placements.filter(p => p.onView).length;
  const count = fmt(n === 1 ? t.status.placement : t.status.placements, { n });
  const status = [
    n ? (since && since < 9999 ? fmt(t.status.since, { s: count, y: since }) : count) : t.status.none,
    onView ? fmt(t.status.onView, { n: onView }) : t.status.noneOnView,
  ];
  const viewer = locale === 'en' ? undefined : t.viewer;
  const pins: MapPin[] = placements.map(p => {
    const cover = coverOf(p);
    return {
      kind: 'placement', key: p.slug, no: p.no, title: p.title, titleTr: p.titleTr ?? null, artistLine: p.artistLine, dates: p.dates, lat: p.lat, lng: p.lng,
      thumb: cover ? { url: cover.url, w: cover.w, h: cover.h } : null,
      items: toGalleryItems(photosOf(p)).map(i => ({ ...i })),
    };
  });
  const sitePins: MapSite[] = sites.map(s => ({
    kind: 'site', key: s.key, name: s.name, neighbourhood: s.neighbourhood, byAppointment: s.byAppointment, line: s.line,
    lat: s.lat, lng: s.lng, visitHref: s.visitHref,
    thumb: s.photo ? { url: s.photo.url, w: s.photo.w, h: s.photo.h } : null,
    items: s.photo ? toGalleryItems([s.photo]).map(i => ({ ...i })) : [],
  }));
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';
  // the placeholder picture, framed roughly as the live map will be (padding: top,right,bottom,left),
  // in the default basemap (satellite) and the street one for visitors who chose it
  const peek = peekOf(sites.length);
  const pic = (style: string) => ({
    desk: getPinsStaticUrl(token, placements, 1280, 760, undefined, sites, '70,80,70,390', style),
    phone: getPinsStaticUrl(token, placements, 400, 700, undefined, sites, `70,70,${peek + 60},30`, style),
  });
  const sat = pic(STATIC_STYLE.satellite);
  const street = pic(STATIC_STYLE.street);
  const legend = (
    <>
      {sites.length > 0 && <><span className="mu-key is-site" aria-hidden="true" />{t.legend.sites} · </>}
      <span className="mu-key" aria-hidden="true" />{t.legend.past}
    </>
  );
  const P = t.prose;

  return (
    <>
      <WarmPage />
      <section id="map" className="mu-stage" aria-labelledby="mu-h1" style={{ ['--mu-peek' as string]: `${peek}px` }}>
        {sat.desk && (
          <picture>
            <source media="(max-width: 768px)" srcSet={sat.phone} data-street={street.phone} />
            <img className="mu-map-static" src={sat.desk} data-street={street.desk} alt="" aria-hidden="true" decoding="async" fetchPriority="high" />
          </picture>
        )}
        <script dangerouslySetInnerHTML={{ __html: BASE_SCRIPT }} />
        {(n > 0 || sites.length > 0) && <MuseumMapWrapper pins={pins} sites={sitePins} t={t.map} ui={viewer} />}
        <div className="mu-otitle">
          <h1 id="mu-h1">+1 museum by any other name</h1>
          <span className="mu-otitle-sub"> · mot | mót | hoard</span>
          <span className="mu-otitle-lang"> · <LangSwitch path="/museum/" locale={locale} t={t.lang} /></span>
        </div>
        <StagePanel status={status.join(' · ')} legend={legend} t={t.panel}>
          <PanelRows placements={placements} sites={sites} t={t} />
        </StagePanel>
        <a className="mu-cue c-mono" href="#archive">{t.cue} <span aria-hidden="true">↓</span></a>
      </section>

      <div className="c-wrap" id="archive">
        <header className="mu-head">
          <p className="mu-concept">{t.archive.concept}</p>
          <p className="mu-status c-mono">{status.join(' · ')} · <a href="#host">{t.archive.hostLink}</a></p>
        </header>

        {n > 0 && (
          <section aria-labelledby="mu-seq-h">
            <div className="mu-bar">
              <h2 id="mu-seq-h">{fmt(t.archive.heading, { n })}</h2>
              <MuseumControls t={t.archive} />
            </div>
            <ol id="mu-list" className="mu-list is-grid" reversed suppressHydrationWarning>
              {placements.map((p, i) => <Item key={p._id} p={p} priority={i < 2} t={t} locale={locale} />)}
            </ol>
            <script dangerouslySetInnerHTML={{ __html: VIEW_SCRIPT }} />
          </section>
        )}

        {/* concept + manifesto, server-rendered: the page's substance is in the first HTML */}
        <div className="mu-prose">
          <h2>{P.heading}</h2>
          {P.intro.map((x, i) => <Para key={i} text={x} style={{ ...bodyStyle, marginBottom: '20px' }} />)}
          {/* origin story (owner, 2026-12-06): sources are the 2019 "about the +1 museum"
              text in the Drive and the a.Farm event page */}
          <Para text={P.origin} style={{ ...bodyStyle, marginBottom: '48px' }} />

          <div id="manifesto" style={{ borderTop: '1px solid var(--mot-line)', paddingTop: '48px', scrollMarginTop: '80px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 400, letterSpacing: '0.04em', color: 'var(--mot-ink)', margin: '0 0 12px' }}>
              {P.manifestoTitle}
            </h3>
            <Collapsible label={P.read} openLabel={P.close}>
              {P.manifestoLead.map((x, i) => <Para key={i} text={x} style={i === P.manifestoLead.length - 1 ? { ...bodyStyle, marginBottom: '40px' } : bodyStyle} />)}
              {P.manifesto.map(sec => (
                <div key={sec.label}>
                  <p style={sectionLabelStyle}>{sec.label}</p>
                  {sec.paras.map((x, i) => <Para key={i} text={x} style={i === sec.paras.length - 1 ? { ...bodyStyle, marginBottom: '40px' } : bodyStyle} />)}
                </div>
              ))}
              {P.manifestoEnd.map((x, i) => <Para key={i} text={x} style={{ ...bodyStyle, marginBottom: '32px' }} />)}
              <p style={{ fontSize: '14px', color: 'var(--mot-quiet)', lineHeight: 1.8 }}>
                {P.contact.split('{email}')[0]}
                <a href={`mailto:${CONTACTS.museum}`} style={{ color: 'var(--mot-ink)', textDecoration: 'underline', textUnderlineOffset: '2px' }}>{CONTACTS.museum}</a>
                {P.contact.split('{email}')[1]}
              </p>
            </Collapsible>
          </div>
        </div>

        <section id="host" className="mu-host" aria-label={t.host.aria}>
          <p>{t.host.line}</p>
          <Link className="mu-cta" href={localePath('/museum/inquire/', locale)}>{t.host.cta}</Link>
        </section>
      </div>
    </>
  );
}
