/** Everything under /vi is Vietnamese (2026-12-10). The root layout is shared with English,
 *  so its <html lang="en"> is rewritten to "vi" in the exported /vi pages
 *  (scripts/postbuild-lang.mjs), and HtmlLang keeps it right across client navigation. */
import HtmlLang from '@/components/i18n/HtmlLang';

export default function ViLayout({ children }: { children: React.ReactNode }) {
  return <><HtmlLang lang="vi" />{children}</>;
}
