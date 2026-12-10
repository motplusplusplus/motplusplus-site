// After `next build` (2026-12-10): the exported pages under out/vi/ are Vietnamese, but the
// root layout (shared with English) writes <html lang="en">. Rewrite it to "vi" there, so
// the first HTML a browser, screen reader or crawler gets says the right language.
// components/i18n/HtmlLang.tsx keeps it right after client-side navigation.
// Runs as npm's "postbuild" (Workers Build, the Action) and from scripts/deploy.js.
// Fails if out/vi exists but no page could be rewritten (the layout changed shape).
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('out', 'vi');
if (!fs.existsSync(root)) { console.log('postbuild-lang: no out/vi, nothing to do'); process.exit(0); }
let pages = 0, fixed = 0;
const walk = dir => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f);
    else if (e.name.endsWith('.html')) {
      pages++;
      const s = fs.readFileSync(f, 'utf8');
      const t = s.replace(/<html lang="en"/, '<html lang="vi"');
      if (t !== s) { fs.writeFileSync(f, t); fixed++; }
      else if (!/<html lang="vi"/.test(s)) { console.error(`postbuild-lang: no <html lang> to rewrite in ${f}`); process.exit(1); }
    }
  }
};
walk(root);
console.log(`postbuild-lang: ${fixed} of ${pages} /vi pages set to lang="vi"`);
