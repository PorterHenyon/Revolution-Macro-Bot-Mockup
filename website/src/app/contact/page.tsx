import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/ActionForm";
import { PageHeader } from "@/components/ui";
import { contactAction } from "@/app/actions/applicant";
import { getOrg } from "@/lib/queries";
import { HIRING } from "@/lib/labels";

export const metadata: Metadata = { title: "Contact", description: "Send a message to the Revolution Macro team." };

export default async function Contact({ searchParams }: { searchParams: Promise<{ department?: string }> }) {
  const { department } = await searchParams;
  const { departments, settings } = await getOrg();
  return (
    <>
      <PageHeader title="Contact">Questions about applying or anything else. Only the people who handle it can read your message.</PageHeader>
      <div className="wrap max-w-xl space-y-4 py-8">
        <p className="rounded-lg border border-line bg-surface px-4 py-3 text-sm">Bee Swarm question or a problem with the macro? <Link className="link" href="/support">Get help here</Link> instead. It's faster.</p>
        {settings.contact_email && <p className="text-sm text-muted">Email: <a className="link text-fg" href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a></p>}
        <ActionForm action={contactAction} submit="Send message" resetOnOk>
          <div>
            <label className="label" htmlFor="departmentId">What&apos;s it about?</label>
            <select id="departmentId" name="departmentId" className="input" defaultValue={department ?? ""}>
              <option value="">General enquiry</option>
              {departments.filter((d) => HIRING.includes(d.slug)).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <Field label="Name" name="name" required autoComplete="name" />
          <Field label="Email" name="email" type="email" required autoComplete="email" />
          <Field label="Message" name="message" textarea required hint="Do not include passwords, tokens or financial details." />
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" />
        </ActionForm>
        <p className="text-xs text-muted">See the <Link className="link" href="/privacy">Privacy Policy</Link>.</p>
      </div>
    </>
  );
}
