import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Area, Check, Select, Text, opts } from "@/components/AdminFields";
import { removeAction, saveAction, settingsAction } from "@/app/actions/admin";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { asUser } from "@/lib/db";
import { getOrg, type Contribution, type Faq, type Person } from "@/lib/queries";
import { requireStaff } from "@/lib/session";

export default async function Content() {
  const user = await requireStaff("org.manage");
  const { departments, roles, settings } = await getOrg();
  const data = await asUser(user.id, async (tx) => ({
    people: await tx.query<Person>("select * from people order by id"),
    faqs: await tx.query<Faq>("select * from faqs order by display_order, id"),
    contributions: await tx.query<Contribution>("select * from contributions order by id"),
    pages: await tx.query<{ slug: string; title: string; status: string }>("select slug, title, status from pages order by slug"),
  }));

  const person = (p?: Person) => (
    <ActionForm action={saveAction.bind(null, "people", p?.id ?? null)} submit="Save profile">
      <Text name="display_name" label="Display name" value={p?.display_name} required />
      <Select name="public_role_id" label="Public role" value={p?.public_role_id} blank="None" options={roles.map((r) => [r.id, r.title])} />
      <Area name="approved_public_bio" label="Approved public bio" value={p?.approved_public_bio} />
      <Check name="public_visibility" label="This person has approved being publicly identified" value={p?.public_visibility} />
    </ActionForm>
  );
  const faq = (f?: Faq) => (
    <ActionForm action={saveAction.bind(null, "faqs", f?.id ?? null)} submit="Save question" resetOnOk={!f}>
      <Text name="question" label="Question" value={f?.question} required />
      <Area name="answer" label="Answer" value={f?.answer} />
      <Select name="department_id" label="Department" value={f?.department_id} blank="General" options={departments.map((d) => [d.id, d.name])} />
      <Text name="display_order" label="Order" type="number" value={f?.display_order ?? 0} />
      <Check name="public_visibility" label="Published" value={f?.public_visibility ?? true} />
    </ActionForm>
  );
  const contribution = (c?: Contribution) => (
    <ActionForm action={saveAction.bind(null, "contributions", c?.id ?? null)} submit="Save activity">
      <Text name="title" label="Activity title" value={c?.title} required />
      <Select name="category" label="Category" value={c?.category ?? "feedback"} options={opts(["feedback", "suggestions", "bugs", "documentation", "events", "program"])} />
      <Area name="description" label="Description" value={c?.description} />
      <Area name="eligibility" label="Eligibility" value={c?.eligibility} />
      <Text name="compensation" label="Whether compensation applies" value={c?.compensation} />
      <Text name="time_expectations" label="Time expectations" value={c?.time_expectations} />
      <Area name="instructions" label="Participation instructions" value={c?.instructions} />
      <Area name="terms" label="Relevant terms" value={c?.terms} />
      <Select name="approval_status" label="Approval status" value={c?.approval_status ?? "draft"} options={opts(["draft", "approved", "retired"])} />
      <Text name="approval_reference" label="Approval reference" value={c?.approval_reference} hint="Required to publish: who approved it and where that is recorded." />
    </ActionForm>
  );
  const item = (key: string | number, title: string, body: React.ReactNode) => (
    <details key={key} className="card"><summary className="cursor-pointer font-medium">{title}</summary><div className="mt-4 max-w-2xl space-y-3">{body}</div></details>
  );
  const del = (table: "faqs" | "people", id: number) => (
    <ConfirmationDialog trigger="Delete" title="Delete this entry?" description="This cannot be undone." confirm="Delete" action={removeAction.bind(null, table, id)} />
  );

  return (
    <div className="space-y-10">
      <h1 className="!text-2xl">Public content</h1>
      <section className="max-w-xl space-y-3">
        <h2>Site settings</h2>
        <ActionForm action={settingsAction} submit="Save settings">
          <Select name="structure_status" label="Organization structure" value={settings.structure_status} options={[["proposed", "Proposed"], ["approved", "Approved"]]} />
          <Text name="contact_email" label="Public contact email" value={settings.contact_email} hint="Leave empty to show only the contact form." />
          <Text name="hiring_organization_name" label="Hiring organization name (search engine job data)" value={settings.hiring_organization_name} hint="Only set a verified name. Job structured data is not published without it." />
        </ActionForm>
      </section>
      <section className="space-y-2">
        <h2>Public profiles</h2>
        {data.people.map((p) => item(p.id, `${p.display_name} (${p.public_visibility ? "public" : "hidden"})`, <>{person(p)}{del("people", p.id)}</>))}
        {item("new-person", "Add a profile", person())}
      </section>
      <section className="space-y-2">
        <h2>Legal and information pages</h2>
        <ul className="space-y-1">{data.pages.map((p) => <li key={p.slug}><Link className="link" href={`/admin/careers/content/pages/${p.slug}`}>{p.title}</Link> <span className="badge">{p.status}</span></li>)}</ul>
      </section>
      <section className="space-y-2">
        <h2>Community contributions</h2>
        {data.contributions.map((c) => item(c.id, `${c.title} (${c.approval_status})`, contribution(c)))}
        {item("new-contribution", "New activity", contribution())}
      </section>
      <section className="space-y-2">
        <h2>FAQs</h2>
        {data.faqs.map((f) => item(f.id, f.question, <>{faq(f)}{del("faqs", f.id)}</>))}
        {item("new-faq", "New question", faq())}
      </section>
    </div>
  );
}
