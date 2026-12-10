'use client';

/** Keeps <html lang> right after client-side navigation between languages. The exported
 *  HTML of /vi pages already says lang="vi" (scripts/postbuild-lang.mjs rewrites it, since
 *  the root layout is shared); this covers moving between pages without a reload. */

import { useEffect } from 'react';

export default function HtmlLang({ lang }: { lang: string }) {
  useEffect(() => {
    const el = document.documentElement;
    const prev = el.lang;
    el.lang = lang;
    return () => { el.lang = prev === lang ? 'en' : prev; };
  }, [lang]);
  return null;
}
