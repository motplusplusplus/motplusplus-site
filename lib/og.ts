export const DEFAULT_OG_IMAGE = "https://motplusplusplus.com/og-default.jpg";

/** Image dimensions are only known (1200x630) for the default fallback — real
 *  subject photos have arbitrary aspect ratios, so we don't assert a size for them. */
export function ogImage(url: string | undefined | null, subjectAlt: string) {
  if (!url || url === DEFAULT_OG_IMAGE) {
    return { url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: "MoT+++" };
  }
  return { url, alt: subjectAlt };
}

/** Title, og:title and twitter:title for a page that has no image of its own.
 *  A page that sets only `title` keeps the layout's og/twitter titles, so its share
 *  card would read as the homepage (the duplicate-title finding of 2026-12-12). */
export function pageTitle(title: string, description?: string) {
  const full = `${title} | MoT+++`;
  return {
    title,
    ...(description ? { description } : {}),
    openGraph: {
      type: "website" as const, siteName: "MoT+++", title: full,
      ...(description ? { description } : {}),
      images: [ogImage(null, "MoT+++")],
    },
    twitter: { card: "summary_large_image" as const, title: full, ...(description ? { description } : {}), images: [DEFAULT_OG_IMAGE] },
  };
}
