/** The build's check of the Vietnamese museum strings (2026-12-10): the dictionary and every
 *  Vietnamese field in Sanity keep the protected names exactly (lib/i18n/protectedNames.ts).
 *  Called while /vi/museum is generated, so a bad string fails `next build`. Server only. */

import { assertProtected, type Pair } from './protectedNames';
import { pairs } from './museum';
import { INQUIRE } from './museumInquire';
import type { Placement, Site } from '../museum';

let done = false;

export function assertMuseumVi(placements: Placement[], sites: Site[]): void {
  if (done) return;
  const list: Pair[] = [
    ...pairs().map(p => ({ ...p, where: `lib/i18n/museum.ts ${p.where}` })),
    ...pairs(INQUIRE.en, INQUIRE.vi).map(p => ({ ...p, where: `lib/i18n/museumInquire.ts ${p.where}` })),
  ];
  for (const p of placements) {
    const w = (f: string) => `museumLocation ${p._id} ${f}`;
    list.push({ where: w('vnTitle'), en: p.title, vi: p.vnTitle });
    list.push({ where: w('vnDescription'), en: p.description, vi: p.vnDescription });
    list.push({ where: w('vnMedium'), en: p.medium, vi: p.vnMedium });
    list.push({ where: w('vnHostName'), en: p.host, vi: p.vnHost });
    for (const [k, i] of [p.main, ...p.images].entries()) {
      if (!i) continue;
      list.push({ where: w(`photo ${k} vnCaption`), en: i.caption, vi: i.vnCaption });
      list.push({ where: w(`photo ${k} vnAlt`), en: i.alt, vi: i.vnAlt });
    }
  }
  for (const s of sites) list.push({ where: `venue ${s._id} vnSiteLine`, en: s.line, vi: s.vnLine });
  assertProtected(list);
  done = true;
}
