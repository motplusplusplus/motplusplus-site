/** Names that are never translated (2026-12-10). One list for the whole site: brand names
 *  stay exactly as written in every language. Artist and host names are not listed: they
 *  are data (Sanity), and the pages print them as stored in both languages.
 *
 *  checkProtected() runs at build over every Vietnamese string of a translated page (the
 *  dictionary and the Sanity fields), and the build fails on any problem: a name present
 *  in the English that is missing or altered in the Vietnamese, or a near-spelling of a name
 *  ("Mot+++", "a.farm", "+1 Salon") anywhere in the Vietnamese. */

export const PROTECTED_NAMES = [
  '+1 museum by any other name',
  '+1 museum',
  'MoT+++',
  'a.Farm',
  'MoTsound',
  'MoTcyclopedia',
  '+1 trash',
  '+1 salon',
  '+1 amanaki',
  'mot | mót | hoard',
] as const;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** loose: any case, any run of spaces, with or without the diacritic of "mót" */
const loose = (name: string) =>
  new RegExp(esc(name).replace(/\\ |\s+/g, '\\s*').replace(/ó|o/g, '[oóòỏõọ]'), 'giu');

export type Pair = { where: string; en: string | null | undefined; vi: string | null | undefined };

export function checkProtected(pairs: Pair[]): string[] {
  const problems: string[] = [];
  for (const { where, en, vi } of pairs) {
    if (!vi) continue;
    for (const name of PROTECTED_NAMES) {
      if (en && en.includes(name) && !vi.includes(name)) problems.push(`${where}: "${name}" is in the English but not, exactly, in the Vietnamese`);
      for (const m of vi.matchAll(loose(name))) {
        // an exact match, or a longer protected name that contains this one, is fine
        if (m[0] === name) continue;
        if (PROTECTED_NAMES.some(n => n !== name && n.toLowerCase().includes(name.toLowerCase()) && vi.slice(m.index, m.index + n.length) === n)) continue;
        problems.push(`${where}: "${m[0]}" looks like an altered "${name}"`);
      }
    }
  }
  return problems;
}

/** Throws (failing the build) with every problem listed. */
export function assertProtected(pairs: Pair[]): void {
  const p = checkProtected(pairs);
  if (p.length) throw new Error(`[i18n] protected names altered in Vietnamese strings:\n  ${p.join('\n  ')}`);
}
