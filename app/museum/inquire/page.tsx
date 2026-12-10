/** /museum/inquire: the hosting inquiry, in English (the form is shared with /vi). */
import type { Metadata } from 'next';
import { alternatesFor } from '@/lib/i18n/locale';
import InquireForm from './InquireForm';

export const metadata: Metadata = {
  title: 'host a work · +1 museum by any other name',
  description: 'Host one work of the +1 museum in your space, anywhere in the world. Tell us about the space.',
  alternates: alternatesFor('/museum/inquire/', 'en'),
};

export default function MuseumInquirePage() {
  return <InquireForm lang="en" />;
}
