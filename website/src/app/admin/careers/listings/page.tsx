import Link from "next/link";
import { AdminDataTable } from "@/components/AdminDataTable";
import { ListingForm } from "@/components/AdminForms";
import { StatusBadge } from "@/components/ui";
import { asUser } from "@/lib/db";
import { LISTING_SELECT, getOrg, type Listing } from "@/lib/queries";
import { requireStaff } from "@/lib/session";
import { date } from "@/lib/view";

export default async function Listings() {
  const user = await requireStaff("listings.manage");
  const listings = await asUser(user.id, (tx) => tx.query<Listing>(`${LISTING_SELECT} where app_can('listings.manage', d.id) order by l.id desc`));
  const { roles } = await getOrg();
  return (
    <div className="space-y-6">
      <h1 className="!text-2xl">Job listings</h1>
      <AdminDataTable caption="Job listings" empty="No listings yet." head={["Title", "Role", "Status", "Posted"]}
        rows={listings.map((l) => ({ key: l.id, cells: [<Link key="t" className="link" href={`/admin/careers/listings/${l.id}`}>{l.title}</Link>, l.role_title, <StatusBadge key="s">{l.status}</StatusBadge>, date(l.published_at)] }))} />
      <details className="card">
        <summary className="cursor-pointer font-medium">New listing</summary>
        <div className="mt-4 max-w-3xl"><p className="mb-4 text-sm text-muted">Only create a listing for a position leadership has approved. It starts as a private draft.</p><ListingForm roles={roles} /></div>
      </details>
    </div>
  );
}
