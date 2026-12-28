import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Applicant Privacy Notice" };

export default function Page() {
  return <LegalPage slug="applicant-privacy" />;
}
