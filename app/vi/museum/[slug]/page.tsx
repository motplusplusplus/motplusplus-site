/** /vi/museum/[slug]: one placement, in Vietnamese (same component as /museum/[slug]). */
import PlacementView, { placementMetadata, placementParams } from '@/app/museum/PlacementView';

export const generateStaticParams = placementParams;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return placementMetadata((await params).slug, 'vi');
}

export default async function PlacementPageVi({ params }: { params: Promise<{ slug: string }> }) {
  return <PlacementView slug={(await params).slug} locale="vi" />;
}
