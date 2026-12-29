import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { ListingForm } from "@/components/AdminForms";
import { StatusBadge } from "@/components/ui";
import { listingStatusAction } from "@/app/actions/admin";
import { asUser } from "@/lib/db";
import { HIRING } from "@/lib/labels";
import { LISTING_SELECT, getOrg, type Listing } from "@/lib/queries";
import { requireStaff } from "@/lib/session";

export default async function EditListing({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff("listings.manage");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [l] = await asUser(user.id, (tx) => tx.query<Listing>(`${LISTING_SELECT} where l.id = $1 and app_can('listings.manage', d.id)`, [id]));
  if (!l) notFound();
  const { roles, departments } = await getOrg();
  const hiring = new Set<number | null>(departments.filter((d) => HIRING.includes(d.slug)).map((d) => d.id));
  const actions: [string, string][] = [
    ...(l.status !== "open" ? [["publish", "Publish"] as [string, string]] : [["close", "Close"], ["filled", "Mark filled"]] as [string, string][]),
    ...(l.status !== "draft" ? [["unpublish", "Unpublish to draft"] as [string, string]] : []),
    ...(l.status !== "archived" ? [["archive", "Archive"] as [string, string]] : []),
  ];
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="!text-2xl">{l.title}</h1>
        <p className="mt-2 flex gap-3 text-sm"><StatusBadge>{l.status}</StatusBadge>{["open", "closed", "filled"].includes(l.status) && <Link className="link" href={`/recruitment/${l.slug}`}>View public page</Link>}</p>
      </div>
      <ActionForm action={listingStatusAction.bind(null, l.id)} submit="Apply change" buttonClass="btn" className="card space-y-3">
        <label className="block max-w-xs"><span className="label">Change status</span><select key={l.status} className="input" name="action">{actions.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
      </ActionForm>
      <ListingForm l={l} roles={roles.filter((r) => r.id === l.role_id || hiring.has(r.department_id))} />
    </div>
  );
}
