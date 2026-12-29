import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ApplicationForm } from "@/components/ApplicationForm";
import { EmptyState, PageHeader } from "@/components/ui";
import { getListing } from "@/lib/queries";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Apply", robots: { index: false, follow: false } };

export default async function Apply({ params }: { params: Promise<{ slug: string }> }) {
  const l = await getListing((await params).slug);
  if (!l) notFound();
  if (!l.accepting) redirect(`/recruitment/${l.slug}`);
  const user = await requireUser(`/recruitment/${l.slug}/apply`);
  return (
    <>
      <PageHeader title={`Apply: ${l.title}`} crumbs={[["Recruitment", "/"], [l.title, `/recruitment/${l.slug}`], ["Apply"]]} />
      <div className="wrap max-w-2xl py-8">
        {user.verified
          ? <ApplicationForm listingId={l.id} name={user.name} email={user.email} questions={l.questions} askGithub={l.ask_github} askPortfolio={l.ask_portfolio} />
          : <EmptyState title="Confirm your email address before applying.">Use the link sent when you registered, or reset your password to receive a new one.</EmptyState>}
      </div>
    </>
  );
}
