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
      <PageHeader title="Team">The people running Revolution Macro.</PageHeader>
      <ul className="wrap grid-cards py-8">
        {[...new Map(people.map((p) => [p.display_name, p])).values()].map((p) => (
          <li key={p.id} className="card">
            <h2 className="!text-base">{p.display_name}</h2>
            <p className="text-sm text-muted">{people.filter((x) => x.display_name === p.display_name).map((x) => roles.find((r) => r.id === x.public_role_id)?.title).filter(Boolean).join(" and ")}</p>
            {p.approved_public_bio && <p className="mt-2 text-sm">{p.approved_public_bio}</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
