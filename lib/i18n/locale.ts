/** Languages of the site (2026-12-10). English lives at the bare path (/museum), each other
 *  language under its own prefix (/vi/museum). Built for the whole site to follow: a section
 *  that gets a Vietnamese version adds its paths to TRANSLATED and its pages under app/vi/.
 *  Plain module (no 'use client', no Node APIs): server pages and client islands share it. */

export type Locale = 'en' | 'vi';
export const LOCALES: Locale[] = ['en', 'vi'];
export const SITE = 'https://motplusplusplus.com';
/** localStorage key for the visitor's chosen language (the "en | vi" switch) */
export const LANG_KEY = 'mot:lang:choice';

/** Path prefixes that exist in Vietnamese. Anything else stays English-only. */
export const TRANSLATED = ['/museum'];

const strip = (path: string) => (path.startsWith('/vi/') || path === '/vi' ? path.slice(3) || '/' : path);

/** The same page in another language: "/museum/flowers/" -> "/vi/museum/flowers/". */
export function localePath(path: string, locale: Locale): string {
  const base = strip(path);
  return locale === 'en' ? base : `/vi${base === '/' ? '/' : base}`;
}

export const localeOf = (path: string): Locale => (path === '/vi' || path.startsWith('/vi/') ? 'vi' : 'en');

export const hasTranslation = (path: string) => TRANSLATED.some(p => strip(path) === p || strip(path).startsWith(`${p}/`));

/** Next metadata `alternates` for a translated page: its canonical, and hreflang both ways
 *  (x-default = English). `path` is the English path with its trailing slash. */
export function alternatesFor(path: string, locale: Locale) {
  const en = `${SITE}${localePath(path, 'en')}`;
  const vi = `${SITE}${localePath(path, 'vi')}`;
  return { canonical: locale === 'en' ? en : vi, languages: { en, vi, 'x-default': en } };
}
