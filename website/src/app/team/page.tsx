import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { getOrg, getPeople } from "@/lib/queries";

export const metadata: Metadata = { title: "Team" };

export default async function Team() {
  const [people, { roles }] = await Promise.all([getPeople(), getOrg()]);
  if (!people.length) notFound(); // no approved public profiles, no page
  return (
    <>
      <PageHeader eyebrow="Team" title="Public profiles">Only people who have approved a public profile are listed.</PageHeader>
      <ul className="wrap grid-cards py-8">
        {people.map((p) => (
          <li key={p.id} className="card">
            <h3>{p.display_name}</h3>
            <p className="text-sm text-muted">{roles.find((r) => r.id === p.public_role_id)?.title}</p>
            {p.approved_public_bio && <p className="mt-2 text-sm">{p.approved_public_bio}</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
