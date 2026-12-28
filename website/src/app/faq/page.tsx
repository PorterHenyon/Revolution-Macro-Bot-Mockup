import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, FAQAccordion, PageHeader } from "@/components/ui";
import { OpenHashTarget } from "@/components/OpenHashTarget";
import { getFaqs } from "@/lib/queries";

export const metadata: Metadata = { title: "FAQ", description: "Answers about Revolution Macro roles, applications and progression." };

export default async function Faq() {
  const faqs = await getFaqs();
  return (
    <>
      <PageHeader eyebrow="Help" title="Frequently asked questions">Where something is not confirmed, the answer says so.</PageHeader>
      <div className="wrap max-w-3xl space-y-6 py-8">
        {faqs.length ? <FAQAccordion faqs={faqs} /> : <EmptyState title="No questions have been published." />}
        <p className="text-sm text-muted">Still unsure? <Link className="link" href="/contact">Contact the relevant department</Link>.</p>
        <OpenHashTarget />
      </div>
    </>
  );
}
