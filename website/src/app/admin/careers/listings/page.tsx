import Link from "next/link";
import { DeptIcon } from "@/components/dept";
import { ListingForm } from "@/components/AdminForms";
import { EmptyState, StatusBadge } from "@/components/ui";
import { asUser } from "@/lib/db";
import { HIRING } from "@/lib/labels";
import { LISTING_SELECT, getOrg, type Listing } from "@/lib/queries";
import { requireStaff } from "@/lib/session";
import { date } from "@/lib/view";

export default async function Listings() {
  const user = await requireStaff("listings.manage");
  const listings = await asUser(user.id, (tx) => tx.query<Listing>(`${LISTING_SELECT} where app_can('listings.manage', d.id) order by l.id desc`));
  const { roles, departments } = await getOrg();
  const hiring = new Set<number | null>(departments.filter((d) => HIRING.includes(d.slug)).map((d) => d.id));
  return (
    <div className="space-y-6">
      <h1 className="!text-2xl">Job listings</h1>
      {!listings.length && <EmptyState title="No listings yet." />}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {listings.map((l) => (
          <li key={l.id}>
            <Link href={`/admin/careers/listings/${l.id}`} className={`card-link h-full ${l.status === "open" ? "!border-ok/40 !bg-ok/5" : l.status === "draft" ? "!border-warn/40 !bg-warn/5" : ""}`}>
              <span className="flex items-center justify-between"><DeptIcon slug={l.department_slug} /><StatusBadge tone={l.status === "open" ? "success" : l.status === "draft" ? "warning" : "muted"}>{l.status}</StatusBadge></span>
              <span className="mt-3 block font-semibold">{l.title}</span>
              <span className="block text-sm text-muted">{l.role_title}</span>
              <span className="mt-3 block border-t border-line pt-2 text-xs text-muted">Posted {date(l.published_at)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <details className="card">
        <summary className="cursor-pointer font-medium">New listing</summary>
        <div className="mt-4 max-w-3xl"><p className="mb-4 text-sm text-muted">Only create a listing for a position leadership has approved. It starts as a private draft.</p><ListingForm roles={roles.filter((r) => hiring.has(r.department_id))} /></div>
      </details>
    </div>
  );
}
