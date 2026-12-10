/** The URL slug of a +1 museum placement (/museum/[slug]/). No imports: shared by the
 *  build (lib/museum.ts) and the browser search index (lib/searchIndex.ts).
 *
 *  museumLocation has no slug field. Records made by script have readable ids
 *  ("museumlocation-dao-tung-it-seems-to-be"), and the slug is the id without its
 *  prefix, so it never changes when a title is edited. A record created in the Studio
 *  gets a random id; for those the slug falls back to artist + title. If that ever
 *  matters, add a slug field to the schema and prefer it here. */
export function museumSlug(id: string, title?: string | null, artist?: string | null): string {
  const bare = id.replace(/^drafts\./, '');
  const m = bare.match(/^museumlocation-([a-z0-9-]+)$/);
  if (m) return m[1];
  const s = `${artist ?? ''} ${title ?? ''}`
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s || bare.toLowerCase().replace(/[^a-z0-9-]/g, '-');
}
