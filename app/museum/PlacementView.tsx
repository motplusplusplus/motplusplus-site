/** /museum/[slug] and /vi/museum/[slug] (2026-12-10): one +1 museum placement, in either
 *  language. Same system as an event page: a hero only when the photo is big enough
 *  (>= 1200 px; small phone photos go in the grid instead, never stretched), one monospace
 *  block (no., artists linked to their profiles, medium, year, lender, host, neighbourhood, a
 *  small static map, dates), the text, the photos in the shared viewer with credits, related
 *  events and other works at the same site. English pages keep the events EN / VN text
 *  switch; Vietnamese pages show the Vietnamese text (English where Sanity has none).
 *  Never shows hostEmail, contact or access details (lib/museum.ts does not fetch them). */

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import WarmPage from '@/components/work/WarmPage';
import { CImg, TypeCard, imgSrc } from '@/components/cat/Pieces';
import GalleryGrid from '@/components/ui/GalleryGrid';
import Correction from '@/components/ui/Correction';
import Prose from '@/components/ui/Prose';
import LangSwitch from '@/components/i18n/LangSwitch';
import { toGalleryItems } from '@/lib/galleryItems';
import { fromText } from '@/lib/prose';
import { getCatalogue } from '@/lib/catalogue';
import { toEntry } from '@/lib/eventEntry';
import { BIO_SLUGS, HIDDEN_SLUGS } from '@/lib/events';
import { getPinsStaticUrl } from '@/lib/mapConstants';
import { photoCreditText } from '@/lib/photoCredit';
import { alternatesFor, localePath, type Locale } from '@/lib/i18n/locale';
import { MUSEUM, type MuseumStrings } from '@/lib/i18n/museum';
import { fmt } from '@/lib/i18n/fmt';
import { assertMuseumVi } from '@/lib/i18n/museumCheck';
import { getPlacements, getSites, photosOf, coverOf, isPlaceholder, isHeroSize, sameSite, localized, type Placement } from '@/lib/museum';
import { EventText, Hero } from '@/app/events/[slug]/EventIslands';
import { StaticMap } from './MuseumIslands';
import './museum.css';

export async function placementParams() {
  const ps = await getPlacements();
  // Next's static export needs at least one param; an empty museum builds no pages
  return ps.length ? ps.map(p => ({ slug: p.slug })) : [{ slug: '_none' }];
}

const lead = (p: Placement, t: MuseumStrings) => [fmt(t.archive.no, { n: p.no }), p.artistLine, p.host, p.dates].filter(Boolean).join(' · ');

async function find(slug: string, locale: Locale) {
  const all = (await getPlacements()).map(p => localized(p, locale));
  return { all, p: all.find(x => x.slug === slug) };
}

export async function placementMetadata(slug: string, locale: Locale): Promise<Metadata> {
  const { p } = await find(slug, locale);
  if (!p) return {};
  const t = MUSEUM[locale];
  const cover = coverOf(p);
  const text = p.description.replace(/\s+/g, ' ').trim();
  const desc = `${lead(p, t)}: ${text}`.slice(0, 160).replace(/\s+\S*$/, '') + (text ? '…' : '');
  const og = cover && !isPlaceholder(cover)
    ? { url: `${cover.url}?w=1200&h=630&fit=crop&fm=jpg&q=80`, width: 1200, height: 630, alt: p.title }
    : { url: 'https://motplusplusplus.com/og-default.jpg', width: 1200, height: 630, alt: 'MoT+++' };
  // the Vietnamese page says so: its title would otherwise equal the English one when the work has no translated title
  const title = `${p.title}${p.titleTr ? ` · ${p.titleTr}` : ''}, ${p.artistLine} · +1 museum${locale === 'vi' ? ' · tiếng việt' : ''}`;
  const alternates = alternatesFor(`/museum/${slug}/`, locale);
  return {
    title,
    description: desc,
    openGraph: { title, description: desc, url: alternates.canonical, images: [og], type: 'article', locale: locale === 'vi' ? 'vi_VN' : 'en_US' },
    twitter: { card: 'summary_large_image', title, description: desc, images: [og.url] },
    alternates,
  };
}

function Card({ p, t, locale }: { p: Placement; t: MuseumStrings; locale: Locale }) {
  const c = coverOf(p);
  const no = fmt(t.archive.no, { n: p.no });
  return (
    <a className="c-card" href={localePath(`/museum/${p.slug}/`, locale)}>
      {c ? <CImg img={c} sizes="(min-width: 760px) 22vw, 46vw" alt={c.alt || `${p.title}, ${p.artistLine}`} contain={isPlaceholder(c)} /> : <TypeCard name={p.title} facts={no} />}
      <span className="c-card-title" style={{ fontSize: 14 }}>{p.title}{p.titleTr && <span className="mu-tr" lang="vi"> · {p.titleTr}</span>}</span>
      <span className="c-card-meta c-mono c-quiet">{[no, p.artistLine, p.dates].filter(Boolean).join(' · ')}</span>
    </a>
  );
}

export default async function PlacementView({ slug, locale }: { slug: string; locale: Locale }) {
  const { all, p } = await find(slug, locale);
  if (!p) notFound();
  if (locale === 'vi') assertMuseumVi(await getPlacements(), await getSites());
  const t = MUSEUM[locale];
  const T = t.place;
  const ui = locale === 'en' ? undefined : t.viewer;
  const c = await getCatalogue();

  const photos = photosOf(p);
  const hero = p.main && isHeroSize(p.main) && !isPlaceholder(p.main) ? p.main : null;
  const rest = hero ? photos.filter(i => i !== photos[0]) : photos;
  const placeholder = p.main && isPlaceholder(p.main) ? p.main : null;

  const people = p.artists.map(a => ({ ...a, linked: !!a.slug && a.active && c.peopleBySlug.has(a.slug) }));
  const events = p.relatedEventSlugs
    .map(s => c.eventsBySlug.get(s))
    .filter(e => e && !BIO_SLUGS.has(e.slug) && !HIDDEN_SLUGS.has(e.slug))
    .map(e => toEntry(e!));
  const site = sameSite(p, all);
  const i = all.findIndex(x => x._id === p._id);
  const newer = i > 0 ? all[i - 1] : null;
  const older = i < all.length - 1 ? all[i + 1] : null;

  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';
  const smallMap = getPinsStaticUrl(token, [p], 600, 300, 15);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
  const credit = (name: string | null | undefined) => {
    const x = photoCreditText(name);
    return x && locale !== 'en' ? fmt(t.viewer.photo, { name: x.replace(/^photo: /, '') }) : x;
  };
  const heroCredit = hero ? credit(hero.credit) : null;
  const url = `https://motplusplusplus.com${localePath(`/museum/${slug}/`, locale)}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VisualArtwork',
    name: p.title,
    ...(p.titleTr ? { alternateName: p.titleTr } : {}),
    inLanguage: locale,
    url,
    ...(p.medium ? { artMedium: p.medium } : {}),
    ...(p.year ? { dateCreated: String(p.year) } : {}),
    creator: people.map(a => ({ '@type': 'Person', name: a.name, ...(a.linked ? { url: `https://motplusplusplus.com/profiles/${a.slug}/` } : {}) })),
    ...(hero || photos[0] ? { image: imgSrc((hero ?? photos[0])!, 1200) } : {}),
    locationCreated: { '@type': 'Place', name: [p.host, p.neighbourhood].filter(Boolean).join(', '), geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng } },
  };
  const text = fromText(p.description);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <WarmPage />
      <div className="c-wrap">
        <p className="c-mono mu-crumbs" style={{ margin: '18px 0 0' }}>
          <Link href={localePath('/museum/', locale)} className="c-quiet" style={{ textDecoration: 'none' }}>{T.back}</Link>
          <LangSwitch path={`/museum/${slug}/`} locale={locale} t={t.lang} />
        </p>

        {hero && (
          <>
            <Hero items={toGalleryItems(photos)} title={p.title} ui={ui} aria={fmt(T.heroAria, { n: photos.length, title: p.title })}>
              <CImg img={hero} sizes="(min-width: 1280px) 1216px, 100vw" widths={[640, 960, 1280, 1600, 2000]} alt={hero.alt || p.title} priority minFill={480} />
            </Hero>
            {heroCredit && <p className="c-mono c-quiet" style={{ margin: '6px 0 0' }}>{heroCredit}</p>}
          </>
        )}
        {placeholder && (
          <figure className="mu-placeholder" style={{ margin: '12px 0 0' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imgSrc(placeholder, 1440)} alt={placeholder.alt || placeholder.caption || ''} width={placeholder.w} height={placeholder.h} />
          </figure>
        )}
        {!hero && !placeholder && !photos.length && (
          <div className="c-ev-hero c-ev-type" style={{ cursor: 'default' }}><TypeCard name={p.title} facts={lead(p, t)} big /></div>
        )}

        <div className="c-ev-block">
          <h1 className="c-ev-title" data-ev-title>{p.title}</h1>
          {locale === 'en'
            ? p.vnTitle && p.vnTitle !== p.title && <p className="c-ev-vn" lang="vi">{p.vnTitle}</p>
            : p.titleTr && <p className="c-ev-vn" lang="vi">{p.titleTr}</p>}
          <dl className="c-ev-dl">
            <div><dt>{T.no}</dt><dd>{p.no}</dd></div>
            <div><dt>{people.length > 1 ? T.artists : T.artist}</dt><dd>{people.length
              ? people.map((a, k) => <span key={a._id}>{k ? ', ' : ''}{a.linked ? <a href={`/profiles/${a.slug}/`}>{people.length === 1 ? p.artistLine : a.name}</a> : (people.length === 1 ? p.artistLine : a.name)}</span>)
              : p.artistLine}</dd></div>
            {p.medium && <div><dt>{T.medium}</dt><dd>{p.medium}</dd></div>}
            {p.year && <div><dt>{T.year}</dt><dd>{p.year}</dd></div>}
            {p.lender && <div><dt>{T.lender}</dt><dd>{p.lender}</dd></div>}
            {p.host && <div><dt>{T.host}</dt><dd>{p.host}</dd></div>}
            {p.neighbourhood && <div><dt>{T.where}</dt><dd><a href={mapsUrl} target="_blank" rel="noopener noreferrer">{p.neighbourhood}</a></dd></div>}
            {p.dates && <div><dt>{T.onView}</dt><dd>{p.dates}{p.onView ? T.now : ''}</dd></div>}
          </dl>
          {smallMap && <StaticMap src={smallMap} href={mapsUrl} label={fmt(T.onMap, { place: p.neighbourhood ?? p.title })} />}
        </div>

        {locale === 'en'
          ? <EventText en={fromText(p.description)} vn={fromText(p.vnDescription)} titleEn={p.title} titleVn={p.vnTitle} />
          : text.length > 0 && <div style={{ marginTop: 20 }}><Prose paras={text} limit={150} className="c-prose" lang={p.vnDescription ? 'vi' : 'en'} labels={t.prosePart} /></div>}

        {rest.length > 0 && (
          <section className="c-sec" aria-labelledby="mg-h">
            <div className="c-sec-h"><h2 id="mg-h">{fmt(hero ? T.morePhotos : T.photos, { n: rest.length })}</h2></div>
            <GalleryGrid items={rest} all={photos} offset={hero ? 1 : 0} title={p.title} autoOpen={!hero} captions
              ui={ui} labels={locale === 'en' ? undefined : T} />
          </section>
        )}

        {events.length > 0 && (
          <section className="c-sec" aria-labelledby="me-h">
            <div className="c-sec-h"><h2 id="me-h">{events.length === 1 ? T.event : T.events}</h2></div>
            <div className="mu-row">{events.map(e => (
              <a key={e.slug} className="c-card" href={`/events/${e.slug}/`}>
                {e.cover ? <CImg img={e.cover} sizes="(min-width: 760px) 22vw, 46vw" alt={e.cover.alt || e.title} /> : <TypeCard name={e.title} facts={String(e.year || '')} />}
                <span className="c-card-title" style={{ fontSize: 14 }}>{e.title}</span>
                <span className="c-card-meta c-mono c-quiet">{e.displayDate || e.start}</span>
              </a>
            ))}</div>
          </section>
        )}

        {site.length > 0 && (
          <section className="c-sec" aria-labelledby="ms-h">
            <div className="c-sec-h"><h2 id="ms-h">{T.sameSite}</h2></div>
            <div className="mu-row">{site.map(o => <Card key={o._id} p={o} t={t} locale={locale} />)}</div>
          </section>
        )}

        {(newer || older) && (
          <nav className="c-prevnext" aria-label={T.nav}>
            {older ? <a href={localePath(`/museum/${older.slug}/`, locale)} rel="prev" data-nav="prev"><span className="c-mono">← {fmt(t.archive.no, { n: older.no })}</span>{older.title}</a> : <span />}
            {newer ? <a href={localePath(`/museum/${newer.slug}/`, locale)} rel="next" data-nav="next"><span className="c-mono">{fmt(t.archive.no, { n: newer.no })} →</span>{newer.title}</a> : <span />}
          </nav>
        )}

        <Correction pageTitle={`${p.title} (+1 museum${locale === 'vi' ? ', tiếng việt' : ''})`} strings={locale === 'en' ? undefined : t.correction} />
      </div>
    </>
  );
}
