import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, FAQAccordion, PageHeader } from "@/components/ui";
import { OpenHashTarget } from "@/components/OpenHashTarget";
import { getFaqs } from "@/lib/queries";

export const metadata: Metadata = { title: "FAQ", description: "Answers about Revolution Macro applying and joining the team." };

export default async function Faq() {
  const faqs = await getFaqs();
  return (
    <>
      <PageHeader title="Frequently asked questions">Where something is not confirmed, the answer says so.</PageHeader>
      <div className="wrap max-w-3xl space-y-6 py-8">
        {faqs.length ? <FAQAccordion faqs={faqs} /> : <EmptyState title="No questions have been published." />}
        <p className="text-sm text-muted">Still unsure? <Link className="link" href="/contact">Contact us</Link>.</p>
        <OpenHashTarget />
      </div>
    </>
  );
}
