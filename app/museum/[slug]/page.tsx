/** /museum/[slug] (2026-12-10): one +1 museum placement. Same system as an event page:
 *  a hero only when the photo is big enough (>= 1200 px; small phone photos go in the
 *  grid instead, never stretched), one monospace block (no., artists linked to their
 *  profiles, medium, year, lender, host, neighbourhood, a small static map, dates), the
 *  text with the events EN / VN switch, the photos in the shared viewer with credits,
 *  related events and other works at the same site. Never shows hostEmail, contact or
 *  access details (lib/museum.ts does not fetch them). */

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import WarmPage from '@/components/work/WarmPage';
import { CImg, TypeCard, imgSrc } from '@/components/cat/Pieces';
import GalleryGrid from '@/components/ui/GalleryGrid';
import Correction from '@/components/ui/Correction';
import { toGalleryItems } from '@/lib/galleryItems';
import { fromText } from '@/lib/prose';
import { getCatalogue } from '@/lib/catalogue';
import { toEntry } from '@/lib/eventEntry';
import { BIO_SLUGS, HIDDEN_SLUGS } from '@/lib/events';
import { getPinsStaticUrl } from '@/lib/mapConstants';
import { photoCreditText } from '@/lib/photoCredit';
import { getPlacements, photosOf, coverOf, isPlaceholder, isHeroSize, sameSite, type Placement } from '@/lib/museum';
import { EventText, Hero } from '@/app/events/[slug]/EventIslands';
import { StaticMap } from '../MuseumIslands';
import '../museum.css';

export async function generateStaticParams() {
  const ps = await getPlacements();
  // Next's static export needs at least one param; an empty museum builds no pages
  return ps.length ? ps.map(p => ({ slug: p.slug })) : [{ slug: '_none' }];
}

const lead = (p: Placement) => [`no. ${p.no}`, p.artistLine, p.host, p.dates].filter(Boolean).join(' · ');

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = (await getPlacements()).find(x => x.slug === slug);
  if (!p) return {};
  const cover = coverOf(p);
  const text = p.description.replace(/\s+/g, ' ').trim();
  const desc = `${lead(p)}: ${text}`.slice(0, 160).replace(/\s+\S*$/, '') + (text ? '…' : '');
  const og = cover && !isPlaceholder(cover)
    ? { url: `${cover.url}?w=1200&h=630&fit=crop&fm=jpg&q=80`, width: 1200, height: 630, alt: p.title }
    : { url: 'https://motplusplusplus.com/og-default.jpg', width: 1200, height: 630, alt: 'MoT+++' };
  const title = `${p.title}, ${p.artistLine} · +1 museum`;
  return {
    title,
    description: desc,
    openGraph: { title, description: desc, url: `https://motplusplusplus.com/museum/${slug}/`, images: [og], type: 'article' },
    twitter: { card: 'summary_large_image', title, description: desc, images: [og.url] },
    alternates: { canonical: `https://motplusplusplus.com/museum/${slug}/` },
  };
}

function Card({ p }: { p: Placement }) {
  const c = coverOf(p);
  return (
    <a className="c-card" href={`/museum/${p.slug}/`}>
      {c ? <CImg img={c} sizes="(min-width: 760px) 22vw, 46vw" alt="" contain={isPlaceholder(c)} /> : <TypeCard name={p.title} facts={`no. ${p.no}`} />}
      <span className="c-card-title" style={{ fontSize: 14 }}>{p.title}</span>
      <span className="c-card-meta c-mono c-quiet">{[`no. ${p.no}`, p.artistLine, p.dates].filter(Boolean).join(' · ')}</span>
    </a>
  );
}

export default async function PlacementPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const all = await getPlacements();
  const p = all.find(x => x.slug === slug);
  if (!p) notFound();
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
  const heroCredit = hero ? photoCreditText(hero.credit) : null;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VisualArtwork',
    name: p.title,
    url: `https://motplusplusplus.com/museum/${slug}/`,
    ...(p.medium ? { artMedium: p.medium } : {}),
    ...(p.year ? { dateCreated: String(p.year) } : {}),
    creator: people.map(a => ({ '@type': 'Person', name: a.name, ...(a.linked ? { url: `https://motplusplusplus.com/profiles/${a.slug}/` } : {}) })),
    ...(hero || photos[0] ? { image: imgSrc((hero ?? photos[0])!, 1200) } : {}),
    locationCreated: { '@type': 'Place', name: [p.host, p.neighbourhood].filter(Boolean).join(', '), geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng } },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <WarmPage />
      <div className="c-wrap">
        <p className="c-mono" style={{ margin: '18px 0 0' }}><Link href="/museum/" className="c-quiet" style={{ textDecoration: 'none' }}>← +1 museum</Link></p>

        {hero && (
          <>
            <Hero items={toGalleryItems(photos)} title={p.title}>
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
          <div className="c-ev-hero c-ev-type" style={{ cursor: 'default' }}><TypeCard name={p.title} facts={lead(p)} big /></div>
        )}

        <div className="c-ev-block">
          <h1 className="c-ev-title" data-ev-title>{p.title}</h1>
          {p.vnTitle && p.vnTitle !== p.title && <p className="c-ev-vn" lang="vi">{p.vnTitle}</p>}
          <dl className="c-ev-dl">
            <div><dt>no.</dt><dd>{p.no}</dd></div>
            <div><dt>{people.length > 1 ? 'artists' : 'artist'}</dt><dd>{people.length
              ? people.map((a, k) => <span key={a._id}>{k ? ', ' : ''}{a.linked ? <a href={`/profiles/${a.slug}/`}>{people.length === 1 ? p.artistLine : a.name}</a> : (people.length === 1 ? p.artistLine : a.name)}</span>)
              : p.artistLine}</dd></div>
            {p.medium && <div><dt>medium</dt><dd>{p.medium}</dd></div>}
            {p.year && <div><dt>year</dt><dd>{p.year}</dd></div>}
            {p.lender && <div><dt>on loan from</dt><dd>{p.lender}</dd></div>}
            {p.host && <div><dt>host</dt><dd>{p.host}</dd></div>}
            {p.neighbourhood && <div><dt>where</dt><dd><a href={mapsUrl} target="_blank" rel="noopener noreferrer">{p.neighbourhood}</a></dd></div>}
            {p.dates && <div><dt>on view</dt><dd>{p.dates}{p.onView ? ' (now)' : ''}</dd></div>}
          </dl>
          {smallMap && <StaticMap src={smallMap} href={mapsUrl} label={`${p.neighbourhood ?? p.title} on a map`} />}
        </div>

        <EventText en={fromText(p.description)} vn={fromText(p.vnDescription)} titleEn={p.title} titleVn={p.vnTitle} />

        {rest.length > 0 && (
          <section className="c-sec" aria-labelledby="mg-h">
            <div className="c-sec-h"><h2 id="mg-h">{hero ? 'more photos' : 'photos'} · {rest.length}</h2></div>
            <GalleryGrid items={rest} all={photos} offset={hero ? 1 : 0} title={p.title} autoOpen={!hero} captions />
          </section>
        )}

        {events.length > 0 && (
          <section className="c-sec" aria-labelledby="me-h">
            <div className="c-sec-h"><h2 id="me-h">{events.length === 1 ? 'the event' : 'events'}</h2></div>
            <div className="mu-row">{events.map(e => (
              <a key={e.slug} className="c-card" href={`/events/${e.slug}/`}>
                {e.cover ? <CImg img={e.cover} sizes="(min-width: 760px) 22vw, 46vw" alt="" /> : <TypeCard name={e.title} facts={String(e.year || '')} />}
                <span className="c-card-title" style={{ fontSize: 14 }}>{e.title}</span>
                <span className="c-card-meta c-mono c-quiet">{e.displayDate || e.start}</span>
              </a>
            ))}</div>
          </section>
        )}

        {site.length > 0 && (
          <section className="c-sec" aria-labelledby="ms-h">
            <div className="c-sec-h"><h2 id="ms-h">other works at this site</h2></div>
            <div className="mu-row">{site.map(o => <Card key={o._id} p={o} />)}</div>
          </section>
        )}

        {(newer || older) && (
          <nav className="c-prevnext" aria-label="placements">
            {older ? <a href={`/museum/${older.slug}/`} rel="prev" data-nav="prev"><span className="c-mono">← no. {older.no}</span>{older.title}</a> : <span />}
            {newer ? <a href={`/museum/${newer.slug}/`} rel="next" data-nav="next"><span className="c-mono">no. {newer.no} →</span>{newer.title}</a> : <span />}
          </nav>
        )}

        <Correction pageTitle={`${p.title} (+1 museum)`} />
      </div>
    </>
  );
}
