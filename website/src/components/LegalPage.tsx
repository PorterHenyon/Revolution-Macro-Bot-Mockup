import { notFound } from "next/navigation";
import { getPage } from "@/lib/queries";
import { PageHeader, StatusBadge } from "./ui";

export async function LegalPage({ slug }: { slug: string }) {
  const page = await getPage(slug);
  if (!page) notFound();
  return (
    <>
      <PageHeader title={page.title}>{page.status !== "approved" && <StatusBadge tone="warning">Draft awaiting review</StatusBadge>}</PageHeader>
      <div className="wrap max-w-3xl whitespace-pre-line py-10 leading-relaxed text-muted">{page.body}</div>
    </>
  );
}
