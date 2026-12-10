import { MetadataRoute } from 'next';
import { getAllEvents, getAllSanityArtistSlugs, getAllTrashItemSlugs } from '@/lib/sanity';
import { BIO_SLUGS, HIDDEN_SLUGS } from '@/lib/events';
import { getArtistSlugs, CONSOLIDATED_BIO_SLUGS } from '@/lib/artists';
import { getAllStudios } from '@/lib/studios';
import { getPlacements } from '@/lib/museum';

export const dynamic = 'force-static';

const BASE = 'https://motplusplusplus.com';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [allEvents, allStudios, sanityArtistSlugs, trashItemSlugs, placements] = await Promise.all([
    getAllEvents(), getAllStudios(), getAllSanityArtistSlugs(), getAllTrashItemSlugs(), getPlacements(),
  ]);
  // Same union generateStaticParams uses for app/profiles/[slug] -- without this,
  // any artist that exists only in Sanity (no artists-data.json entry, no bio-page
  // stub) gets a real, live page but was silently absent from the sitemap.
  const allProfileSlugs = Array.from(new Set([...getArtistSlugs(), ...sanityArtistSlugs]))
    .filter(slug => !CONSOLIDATED_BIO_SLUGS.has(slug));

  const staticPages = [
    { url: `${BASE}`,                 priority: 1.0 },
    { url: `${BASE}/museum`,          priority: 1.0 },
    { url: `${BASE}/afarm`,           priority: 1.0 },
    { url: `${BASE}/afarm/studios`,   priority: 0.9 },
    { url: `${BASE}/afarm/track-record`, priority: 0.8 },
    { url: `${BASE}/afarm/hotel`,     priority: 0.8 },
    { url: `${BASE}/directexperience`, priority: 0.8 },
    { url: `${BASE}/events`,          priority: 0.9 },
    { url: `${BASE}/profiles`,         priority: 0.8 },
    { url: `${BASE}/trash`,           priority: 0.8 },
    { url: `${BASE}/contemporary`,    priority: 0.7 },
    { url: `${BASE}/performance`,     priority: 0.7 },
    { url: `${BASE}/sound`,           priority: 0.7 },
    { url: `${BASE}/collective`,      priority: 0.7 },
    { url: `${BASE}/press`,           priority: 0.6 },
    { url: `${BASE}/about`,           priority: 0.6 },
    { url: `${BASE}/contact`,         priority: 0.5 },
  ].map(p => ({ ...p, changeFrequency: 'monthly' as const, lastModified: new Date() }));

  const afarmStudioPages = allStudios.filter(s => !s.hidden).map(s => ({
    url: `${BASE}/afarm/studios/${s.slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.8,
  }));

  const eventPages = allEvents
    .filter(e => !HIDDEN_SLUGS.has(e.slug) && !e.slug.endsWith('-vn') && !BIO_SLUGS.has(e.slug) && !e.isBioPage)
    .map(e => ({
      url: `${BASE}/events/${e.slug}`,
      lastModified: new Date(),
      changeFrequency: 'yearly' as const,
      priority: 0.6,
    }));

  const artistPages = allProfileSlugs.map(slug => ({
    url: `${BASE}/profiles/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'yearly' as const,
    priority: 0.7,
  }));

  // /trash/[slug] work pages are only reachable from the grid via a client-side
  // lightbox (no real <a> in the static HTML), so the sitemap is their only
  // crawlable discovery path. Same slug source as generateStaticParams.
  const trashPages = trashItemSlugs.map(slug => ({
    url: `${BASE}/trash/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }));

  const museumPages = placements.map(p => ({
    url: `${BASE}/museum/${p.slug}`,
    lastModified: new Date(),
    changeFrequency: 'yearly' as const,
    priority: 0.7,
  }));

  return [...staticPages, ...afarmStudioPages, ...eventPages, ...artistPages, ...trashPages, ...museumPages];
}
