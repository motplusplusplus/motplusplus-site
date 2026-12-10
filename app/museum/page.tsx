/** /museum: the English page. The page itself is MuseumIndex (shared with /vi/museum). */
import MuseumIndex, { museumMetadata } from './MuseumIndex';

export const metadata = museumMetadata('en');

export default function MuseumPage() {
  return <MuseumIndex locale="en" />;
}
