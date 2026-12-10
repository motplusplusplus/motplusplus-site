/** /museum (2026-12-10). The map is the page: it fills the first screen (static picture
 *  of the pins at the exact size, the live map fades in over it), with the title in a
 *  corner and the list beside it (desktop side panel) or under it (phone bottom sheet):
 *  the MoT+++ sites first, then the placements. Below, scrolling past the map: the
 *  numbered placements in full (grid or list), the concept, the manifesto and "host the
 *  next one". Data: lib/museum.ts (placements, sites), fetched at build time.
 *  Client code: MuseumIslands (panel/sheet, archive) and the map island
 *  (components/MuseumMap.tsx), talking through lib/museumEvents.ts.
 *  The demo layer that used to live here is kept on branch archive/museum-demo-2026-12-06. */

import { preconnect } from 'react-dom';
import type { Metadata } from 'next';
import Link from 'next/link';
import Collapsible from '@/components/Collapsible';
import WarmPage from '@/components/work/WarmPage';
import { CImg, TypeCard } from '@/components/cat/Pieces';
import MuseumMapWrapper from '@/components/MuseumMapWrapper';
import type { MapPin, MapSite } from '@/components/MuseumMap';
import { ogImage } from '@/lib/og';
import { CONTACTS } from '@/lib/contacts';
import { getPinsStaticUrl } from '@/lib/mapConstants';
import { toGalleryItems } from '@/lib/galleryItems';
import { getPlacements, getSites, photosOf, coverOf, isPlaceholder, type Placement, type Site } from '@/lib/museum';
import { MuseumControls, PhotoButton, PinButton, StagePanel } from './MuseumIslands';
import './museum.css';

const DESC = 'An art museum without walls in Ho Chi Minh City. Since 2017, MoT+++ has placed one work at a time in a host’s space: a café window, a flower shop, a street, a broken elevator. The archive of every placement, with photographs and a map.';

export const metadata: Metadata = {
  title: '+1 museum by any other name | contemporary art museum, ho chi minh city',
  description: DESC,
  keywords: ['art museum ho chi minh city', 'contemporary art museum saigon', 'art museum vietnam', 'contemporary art hcmc', 'saigon art museum', 'MoT+++', '+1 museum', 'contemporary art space vietnam'],
  openGraph: {
    title: '+1 museum by any other name | contemporary art museum, ho chi minh city',
    description: DESC,
    url: 'https://motplusplusplus.com/museum',
    images: [ogImage(undefined, 'MoT+++')],
  },
  twitter: { card: 'summary_large_image', title: '+1 museum by any other name', description: DESC, images: [ogImage(undefined, 'MoT+++').url] },
  alternates: { canonical: 'https://motplusplusplus.com/museum' },
};

const bodyStyle = { fontSize: '15px', lineHeight: 1.85, color: '#44403a', marginBottom: '16px' } as const;
const sectionLabelStyle = { fontSize: '11px', color: 'var(--mot-quiet)', letterSpacing: '0.1em', marginBottom: '16px' } as const;

// grid on desktop, list on phones? No: the photos are the point, so grid everywhere
// unless the visitor chose the list this session. Applied before first paint.
const VIEW_SCRIPT = `(function(){try{var v=null;try{v=sessionStorage.getItem('mot:museum:view')}catch(e){}var a=document.getElementById('mu-list');if(!a)return;if(v==='list'){a.classList.remove('is-grid');a.classList.add('is-list')}if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&'IntersectionObserver' in window){var items=a.querySelectorAll('.mu-item');var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting||e.boundingClientRect.bottom<0){e.target.classList.add('is-in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -40px 0px'});var vh=window.innerHeight;for(var i=0;i<items.length;i++){var r=items[i].getBoundingClientRect();if(r.top<vh)items[i].classList.add('is-in');else io.observe(items[i])}a.classList.add('mu-anim')}}catch(e){}})();`;

const ratioOf = (w?: number, h?: number) => (w && h ? `${w} / ${h}` : '3 / 2');

function Item({ p, priority }: { p: Placement; priority: boolean }) {
  const photos = photosOf(p);
  const cover = coverOf(p);
  const index = cover ? Math.max(0, photos.findIndex(x => x.url === cover.url)) : 0;
  const img = cover ? <CImg img={cover} sizes="(min-width: 1280px) 600px, (min-width: 900px) 46vw, 92vw" widths={[480, 640, 960, 1280]} alt={cover.alt || `${p.title}, ${p.artistLine}`} priority={priority} minFill={480} /> : null;
  return (
    <li className="mu-item" id={`p-${p.slug}`} data-key={p.slug}>
      {!cover
        ? <span className="mu-media is-static is-type"><TypeCard name={p.title} facts={[`no. ${p.no}`, p.artistLine, p.dates].filter(Boolean).join(' · ')} big /></span>
        : isPlaceholder(cover) || !photos.length
          ? <span className="mu-media is-static" style={{ aspectRatio: ratioOf(cover.w, cover.h) }}>{img}</span>
          : <PhotoButton items={toGalleryItems(photos)} index={index} title={p.title} ratio={ratioOf(cover.w, cover.h)}>{img}</PhotoButton>}
      <div className="mu-cap c-mono">
        <span className="mu-no">no. {p.no}</span>
        <a className="mu-title" href={`/museum/${p.slug}/`}>{p.title}</a>
        <span className="mu-facts">
          {[p.artistLine, p.host, p.neighbourhood, p.dates].filter(Boolean).map((t, i) => <span key={i}>{t}</span>)}
        </span>
        <PinButton slug={p.slug} no={p.no} />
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

function PanelRows({ placements, sites }: { placements: Placement[]; sites: Site[] }) {
  return (
    <>
      {sites.length > 0 && (
        <>
          <h2 className="mu-pgroup c-mono">MoT+++ sites</h2>
          <ul className="mu-prows">
            {sites.map(s => (
              <li key={s._id}>
                <button type="button" className="mu-prow is-site" data-key={s.key} aria-label={`${s.name}, ${s.neighbourhood}, by appointment: show on the map`}>
                  <span className="mu-pkey is-site" aria-hidden="true">+1</span>
                  <span className="mu-ptext">
                    <span className="mu-pname">{s.name}</span>
                    <span className="mu-pmeta c-mono">{[s.neighbourhood, s.byAppointment ? 'by appointment' : ''].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2 className="mu-pgroup c-mono">placements · {placements.length}</h2>
      <ol className="mu-prows" reversed>
        {placements.map((p, i) => {
          const cover = coverOf(p);
          return (
            <li key={p._id}>
              <button type="button" className="mu-prow" data-key={p.slug} aria-label={`no. ${p.no}, ${p.title}, ${p.artistLine}, ${p.dates}: show on the map`}>
                <span className="mu-pkey" aria-hidden="true">{p.no}</span>
                <span className="mu-pthumb" aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {cover && <img src={sanityThumb(cover.url, 96)} alt="" width={44} height={44} loading={i < 2 ? 'eager' : 'lazy'} decoding="async" />}
                </span>
                <span className="mu-ptext">
                  <span className="mu-pname">{p.title}</span>
                  <span className="mu-pmeta c-mono">{[p.artistLine, p.dates].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <a className="mu-pmore c-mono" href="#archive">the full archive, concept and manifesto ↓</a>
    </>
  );
}

export default async function MuseumPage() {
  preconnect('https://api.mapbox.com', { crossOrigin: 'anonymous' });
  const [placements, sites] = await Promise.all([getPlacements(), getSites()]);
  const n = placements.length;
  const since = n ? Math.min(...placements.map(p => +(p.start ?? '9999').slice(0, 4))) : null;
  const onView = placements.filter(p => p.onView).length;
  const status = [
    n ? `${n} placement${n === 1 ? '' : 's'}${since && since < 9999 ? ` since ${since}` : ''}` : 'no placements yet',
    onView ? `${onView} on view now` : 'none on view now',
  ];
  const pins: MapPin[] = placements.map(p => {
    const cover = coverOf(p);
    return {
      kind: 'placement', key: p.slug, no: p.no, title: p.title, artistLine: p.artistLine, dates: p.dates, lat: p.lat, lng: p.lng,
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
  // the placeholder picture, framed roughly as the live map will be (padding: top,right,bottom,left)
  const peek = peekOf(sites.length);
  const staticDesk = getPinsStaticUrl(token, placements, 1280, 760, undefined, sites, '70,80,70,390');
  const staticPhone = getPinsStaticUrl(token, placements, 400, 700, undefined, sites, `70,70,${peek + 60},30`);
  const legend = (
    <>
      {sites.length > 0 && <><span className="mu-key is-site" aria-hidden="true" />MoT+++ sites, by appointment · </>}
      <span className="mu-key" aria-hidden="true" />past placements
    </>
  );

  return (
    <>
      <WarmPage />
      <section id="map" className="mu-stage" aria-labelledby="mu-h1" style={{ ['--mu-peek' as string]: `${peek}px` }}>
        {staticDesk && (
          <picture>
            <source media="(max-width: 768px)" srcSet={staticPhone} />
            <img className="mu-map-static" src={staticDesk} alt="" aria-hidden="true" decoding="async" fetchPriority="high" />
          </picture>
        )}
        {(n > 0 || sites.length > 0) && <MuseumMapWrapper pins={pins} sites={sitePins} />}
        <div className="mu-otitle">
          <h1 id="mu-h1">+1 museum by any other name</h1>
          <span className="mu-otitle-sub"> · mot | mót | hoard</span>
        </div>
        <StagePanel status={status.join(' · ')} legend={legend}>
          <PanelRows placements={placements} sites={sites} />
        </StagePanel>
        <a className="mu-cue c-mono" href="#archive">scroll for the archive <span aria-hidden="true">↓</span></a>
      </section>

      <div className="c-wrap" id="archive">
        <header className="mu-head">
          <p className="mu-concept">hosting one work, in one place anywhere in the world.</p>
          <p className="mu-status c-mono">{status.join(' · ')} · <a href="#host">host the next one</a></p>
        </header>

        {n > 0 && (
          <section aria-labelledby="mu-seq-h">
            <div className="mu-bar">
              <h2 id="mu-seq-h">placements · {n}</h2>
              <MuseumControls />
            </div>
            <ol id="mu-list" className="mu-list is-grid" reversed suppressHydrationWarning>
              {placements.map((p, i) => <Item key={p._id} p={p} priority={i < 2} />)}
            </ol>
            <script dangerouslySetInnerHTML={{ __html: VIEW_SCRIPT }} />
          </section>
        )}

        {/* concept + manifesto, server-rendered: the page's substance is in the first HTML */}
        <div className="mu-prose">
          <h2>+1 museum by any other name</h2>
          <p style={{ ...bodyStyle, marginBottom: '20px' }}>
            +1 museum by any other name is a decentralized collection sited across the city, in private homes, businesses, studios, and public spaces. the works are real, documented, and curated. what is unconventional is where they live and what it takes to see them. each work has its own location, its own host, and its own conditions of access: some are freely visible, others require a phone call, an introduction, a time of day. the platform maps all of this and tells you what you need to know to get there.
          </p>
          <p style={{ ...bodyStyle, marginBottom: '20px' }}>
            navigating the collection means navigating the world. someone might plan an afternoon across several works in different neighborhoods, or discover a piece while already somewhere else entirely. the map is the floor plan. the city is the building.
          </p>
          <p style={{ ...bodyStyle, marginBottom: '20px' }}>
            works enter the collection through artists, through collectors who open their spaces, and through the a.Farm residency program. the collection grows as the network does.
          </p>
          {/* origin story (owner, 2026-12-06): sources are the 2019 "about the +1 museum"
              text in the Drive and the a.Farm event page */}
          <p style={{ ...bodyStyle, marginBottom: '48px' }}>
            it began in september 2017, when MoT+++ founder cam xanh placed a single, closed matchbox at an unmarked spot in the former việt hương factory in district 12. the factory, one of vietnam&apos;s biggest exporters of scents and flavors, became the a.Farm residency the following year. that matchbox marked the beginning of the museum.
          </p>

          {/* manifesto */}
          <div id="manifesto" style={{ borderTop: '1px solid var(--mot-line)', paddingTop: '48px', scrollMarginTop: '80px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 400, letterSpacing: '0.04em', color: 'var(--mot-ink)', margin: '0 0 12px' }}>
              a manifesto for virgin lands
            </h3>
            <Collapsible label="read the manifesto" openLabel="close the manifesto">
              <p style={bodyStyle}>
                ho chi minh city has no contemporary art museum.
              </p>
              <p style={bodyStyle}>
                this is not a failure. it is not a missing building. it is not a gap on a cultural map waiting to be filled by a foreign foundation or a state-approved monument.
              </p>
              <p style={bodyStyle}>
                it is virgin land.
              </p>
              <p style={bodyStyle}>
                untouched by the monumental classical model. unburdened by legacy. uncaptured by the corruption of power, the domination of ownership, the agenda of any flag or party.
                what grows here will not be a copy of the white cube. it will be something else entirely.
              </p>
              <p style={{ ...bodyStyle, marginBottom: '40px' }}>
                +1 museum by any other name is that something.
              </p>

              <p style={sectionLabelStyle}>i. the museum without walls</p>
              <p style={bodyStyle}>
                there is no building. instead, +1 is a decentralized collection sited across the city: in private homes, businesses, studios, and public spaces. the works are real. they are documented. they are curated. what is unconventional is where they live and what it takes to see them.
              </p>
              <p style={bodyStyle}>
                each work has its own location, its own host, its own conditions of access. some are freely visible. others require a phone call, an introduction, a time of day. one piece can only be seen at dawn. another only during rain.
              </p>
              <p style={bodyStyle}>
                navigating the collection means navigating the world. someone plans an afternoon across five works in three neighborhoods. someone else discovers a piece while already somewhere else entirely. the map is the floor plan. the city is the building.
              </p>
              <p style={bodyStyle}>
                there is no central lobby, no admissions desk, no gift shop, no board of directors to be captured by developers. +1 cannot be closed. it cannot be captured. it has no single point of control.
              </p>
              <p style={{ ...bodyStyle, marginBottom: '40px' }}>
                works enter the collection through artists, through collectors who open their spaces, and through the a.Farm residency program. the collection grows as the network does.
              </p>

              <p style={sectionLabelStyle}>ii. the unheld exhibition</p>
              <p style={bodyStyle}>
                +1 also makes room for the unheld exhibition: art that appears where attention lands. a drawing on a steamed window. a melody hummed into a busy market and never repeated. a sentence scratched into wet cement and gone by morning. these are not works in the institutional sense. they have no permanent form. they arise, they meet a witness, they dissolve.
              </p>
              <p style={bodyStyle}>
                art as event, not object. as gift, not commodity. as breath, not property.
              </p>
              <p style={bodyStyle}>
                no one can sell the result. if a political party claims it, it becomes propaganda. if a corporation buys the residue, it becomes a product. if an artist insists on credit or control, the work collapses into ego. art survives only in the absence of domination.
              </p>
              <p style={{ ...bodyStyle, marginBottom: '40px' }}>
                you cannot build this concept. building implies control. the only way to give rise to art itself is to stop trying to give rise to it. to make, to vanish, to let the making stand alone.
                +1 holds space for that vanishing.
              </p>

              <p style={sectionLabelStyle}>iii. the virgin lands</p>
              <p style={bodyStyle}>
                there are cities across the world with no contemporary art museum. ho chi minh city. phnom penh. yangon. dhaka. addis ababa. karachi. lagos. they are already cultural producers, just without the monumental container.
              </p>
              <p style={bodyStyle}>
                each is virgin land. each can invent its own logic from the ground up, with one shared principle: innovation over monument.
              </p>
              <p style={bodyStyle}>
                monument: permanent, heavy, expensive, exclusive, static.<br />
                innovation: temporary, light, low-cost, porous, adaptive.
              </p>
              <p style={bodyStyle}>
                +1 expands through a simple protocol. survey the territory first: map what already exists, artist-run spaces, cafe galleries, studio open days, street interventions. the map is the gift back to the city. then introduce the lightest possible structure, not a building, not a foundation, but a protocol: any space can host art for any duration, any person can be a host, no permanent accession, no ownership. connect virgin lands to each other.
              </p>
              <p style={bodyStyle}>
                a residency sends an artist from ho chi minh city to lagos, not to a studio but to live in someone&apos;s home and leave a work in a local market. a traveling library of manifestos: each city writes its own, passes it on.
              </p>
              <p style={bodyStyle}>
                the museum exists as a time-based event, present for three months in any fixed form, then gone. then reappearing somewhere else. no permanent address. you have to follow it.
              </p>
              <p style={{ ...bodyStyle, marginBottom: '40px' }}>
                every six months, one question: do we still need to exist? if yes, it reinvents. if no, it dissolves. no legacy. no endowment. no ego.
              </p>

              <p style={sectionLabelStyle}>iv. why start here. why start now.</p>
              <p style={bodyStyle}>
                ho chi minh city has no contemporary art museum. that absence is not a problem to solve. it is a platform to build from.
              </p>
              <p style={bodyStyle}>
                the monumental classical concept is exhausted. it produces debt, exclusion, spectacle, and corruption. the virgin lands can leapfrog it entirely, just as mobile phones leapfrogged landlines.
              </p>
              <p style={bodyStyle}>
                you do not need a building to have a museum. you do not need a collection to have art. you do not need permission to show a work.
              </p>
              <p style={{ ...bodyStyle, marginBottom: '40px' }}>
                one host, one work, one visitor at a time. then another. then another.<br />
                the map grows. the city becomes the building. the world becomes the collection.<br />
                no walls. no owners. no domination. only art, rising where it is needed most.
              </p>

              <p style={sectionLabelStyle}>v. the name</p>
              <p style={bodyStyle}>
                +1 museum by any other name.
              </p>
              <p style={bodyStyle}>
                the &ldquo;+1&rdquo; is an invitation. you are always the next guest, the next host, the next work. the museum grows by one every time someone participates.
              </p>
              <p style={bodyStyle}>
                &ldquo;by any other name&rdquo; means it refuses to be a brand. call it what you want. it has no trademark, no logo, no director to interview.
              </p>
              <p style={{ ...bodyStyle, marginBottom: '40px' }}>
                it is simply what happens when people in a city without a contemporary art museum decide to show art outside the monument.
              </p>
              <p style={{ ...bodyStyle, marginBottom: '32px' }}>
                you are already part of it. no application. no fee. no permission.
              </p>

              <p style={{ fontSize: '14px', color: 'var(--mot-quiet)', lineHeight: 1.8 }}>
                get in touch at{' '}
                <a href={`mailto:${CONTACTS.museum}`} style={{ color: 'var(--mot-ink)', textDecoration: 'underline', textUnderlineOffset: '2px' }}>{CONTACTS.museum}</a>.
              </p>
            </Collapsible>
          </div>
        </div>

        <section id="host" className="mu-host" aria-label="host the next one">
          <p>host the next one: one work, in your space, anywhere in the world.</p>
          <Link className="mu-cta" href="/museum/inquire/">inquire about hosting</Link>
        </section>
      </div>
    </>
  );
}
