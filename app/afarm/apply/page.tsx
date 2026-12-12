import type { Metadata } from "next";
import { pageTitle } from "@/lib/og";
import { getAllStudios } from "@/lib/studios";
import ApplyFormWithSuspense from "./ApplyForm";

export const metadata: Metadata = {
  ...pageTitle("apply to a.Farm", "apply for the a.Farm international artist residency in Ho Chi Minh City."),
  alternates: { canonical: "https://motplusplusplus.com/afarm/apply" },
};

export default async function ApplyPage() {
  const studios = await getAllStudios();
  return <ApplyFormWithSuspense studios={studios} />;
}
