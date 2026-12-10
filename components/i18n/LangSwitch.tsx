'use client';

/** "en | vi" (2026-12-10): the same page in the other language, as plain links (no
 *  redirect, ever). The choice is remembered (localStorage) when a link is used.
 *  On an English page, a visitor whose browser asks for Vietnamese and who has not chosen
 *  gets a quiet one-time offer, "xem bằng tiếng việt?", fixed at the top (no layout shift).
 *  Any page with a Vietnamese version can use it: see lib/i18n/locale.ts. */

import { useEffect, useState } from 'react';
import { LANG_KEY, localePath, type Locale } from '@/lib/i18n/locale';

const OFFERED = 'mot:lang:offered';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

export type LangStrings = { switchLabel: string; offer: string; offerYes: string; offerNo: string };

export default function LangSwitch({ path, locale, t, className = '' }: { path: string; locale: Locale; t: LangStrings; className?: string }) {
  const [offer, setOffer] = useState(false);
  useEffect(() => {
    if (locale !== 'en' || get(LANG_KEY) || get(OFFERED)) return;
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    if (!langs.some(l => /^vi\b/i.test(l))) return;
    set(OFFERED, '1');
    queueMicrotask(() => setOffer(true));
  }, [locale]);
  const link = (l: Locale, label: string) => (
    <a href={localePath(path, l)} hrefLang={l} lang={l} aria-current={l === locale ? 'true' : undefined}
      className={l === locale ? 'is-on' : undefined} onClick={() => set(LANG_KEY, l)}>{label}</a>
  );
  return (
    <>
      <span className={`mot-lang c-mono ${className}`} role="group" aria-label={t.switchLabel}>
        {link('en', 'en')}<span aria-hidden="true"> | </span>{link('vi', 'vi')}
      </span>
      {offer && (
        <p className="mot-lang-offer c-mono" role="status" lang="vi">
          {t.offer}{' '}
          <a href={localePath(path, 'vi')} hrefLang="vi" onClick={() => set(LANG_KEY, 'vi')}>{t.offerYes}</a>
          {' · '}
          <button type="button" onClick={() => { set(LANG_KEY, 'en'); setOffer(false); }}>{t.offerNo}</button>
        </p>
      )}
    </>
  );
}
