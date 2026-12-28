import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, StatusBadge } from "@/components/ui";
import { myApplications } from "@/lib/services/applications";
import { requireUser } from "@/lib/session";
import { STATUS_LABEL } from "@/lib/labels";
import { date } from "@/lib/view";

export const metadata: Metadata = { title: "My Applications" };

export default async function MyApplications() {
  const user = await requireUser();
  const list = await myApplications(user.id);
  return (
    <>
      <h1 className="mb-6 !text-2xl">My applications</h1>
      {!list.length ? <EmptyState title="You have not submitted any applications."><Link className="link" href="/careers">See current openings</Link></EmptyState> : (
        <ul className="space-y-3">
          {list.map((a) => (
            <li key={a.id}>
              <Link href={`/account/applications/${a.id}`} className="card-link flex flex-wrap items-center justify-between gap-2">
                <span><span className="font-medium">{a.listing_title}</span><span className="block text-xs text-muted">Submitted {date(a.submitted_at)}</span></span>
                <StatusBadge tone={a.status === "accepted" ? "success" : a.status === "info_requested" ? "warning" : "neutral"}>{STATUS_LABEL[a.status]}</StatusBadge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
