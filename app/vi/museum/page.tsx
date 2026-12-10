/** /vi/museum: the Vietnamese page (same component as /museum, lib/i18n/museum.ts words). */
import MuseumIndex, { museumMetadata } from '@/app/museum/MuseumIndex';

export const metadata = museumMetadata('vi');

export default function MuseumPageVi() {
  return <MuseumIndex locale="vi" />;
}
