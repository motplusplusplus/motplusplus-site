/** /vi/museum/inquire: the hosting inquiry, in Vietnamese. */
import type { Metadata } from 'next';
import { alternatesFor } from '@/lib/i18n/locale';
import InquireForm from '@/app/museum/inquire/InquireForm';

export const metadata: Metadata = {
  title: 'đón một tác phẩm · +1 museum by any other name',
  description: 'Đón một tác phẩm của +1 museum trong không gian của bạn, ở bất kỳ đâu trên thế giới. Hãy cho chúng tôi biết về không gian.',
  alternates: alternatesFor('/museum/inquire/', 'vi'),
};

export default function MuseumInquirePageVi() {
  return <InquireForm lang="vi" />;
}
