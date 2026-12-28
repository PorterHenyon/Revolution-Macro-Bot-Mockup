import { ActionForm, Field } from "@/components/ActionForm";
import { AdminDataTable } from "@/components/AdminDataTable";
import { Select } from "@/components/AdminFields";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { grantAction, revokeAction } from "@/app/actions/admin";
import { listStaffAccounts } from "@/lib/services/admin";
import { getOrg } from "@/lib/queries";
import { requireStaff } from "@/lib/session";
import { PERMISSIONS, PRESETS } from "@/lib/labels";

export default async function Users() {
  const user = await requireStaff("users.manage");
  const [grants, { departments }] = await Promise.all([listStaffAccounts(user.id), getOrg()]);
  return (
    <div className="space-y-6">
      <div><h1 className="!text-2xl">Permissions</h1><p className="text-sm text-muted">These control this website only. They are unrelated to Discord roles.</p></div>
      <AdminDataTable caption="Permission grants" empty="No grants." head={["Person", "MFA", "Permission", "Scope", ""]}
        rows={grants.map((g) => ({ key: g.grant_id, cells: [
          <span key="p">{g.name}<span className="block text-xs text-muted">{g.email}</span></span>, g.mfa ? "On" : "Off", PERMISSIONS[g.permission], g.department ?? "All departments",
          <ConfirmationDialog key="r" triggerClass="btn btn-sm" trigger="Remove" title="Remove permission?" description={`${g.email} will lose: ${PERMISSIONS[g.permission]} (${g.department ?? "all departments"}).`} confirm="Remove" action={revokeAction.bind(null, g.grant_id)} />,
        ] }))} />
      <section className="max-w-xl space-y-3">
        <h2>Grant access</h2>
        <ActionForm action={grantAction} submit="Grant">
          <Field label="Account email" name="email" type="email" required hint="The person must have registered and confirmed this address." />
          <Select name="preset" label="Preset" options={[...Object.entries(PRESETS).map(([k, p]): [string, string] => [k, p.label]), ["custom", "Single permission (choose below)"]]} />
          <Select name="permission" label="Single permission" blank="—" options={Object.entries(PERMISSIONS)} />
          <Select name="departmentId" label="Department" blank="All departments" options={departments.map((d) => [d.id, d.name])} />
        </ActionForm>
      </section>
    </div>
  );
}
