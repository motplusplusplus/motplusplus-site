/** /museum/[slug]: one placement, in English. The page is PlacementView (shared with /vi). */
import PlacementView, { placementMetadata, placementParams } from '../PlacementView';

export const generateStaticParams = placementParams;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return placementMetadata((await params).slug, 'en');
}

export default async function PlacementPage({ params }: { params: Promise<{ slug: string }> }) {
  return <PlacementView slug={(await params).slug} locale="en" />;
}
