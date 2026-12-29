import type { Tx } from "./db";
import { departments, roles, faqs, pages } from "./seed-data";

/** Inserts the initial editable content once. Later edits made in the admin area are never overwritten. */
export async function seed(tx: Tx) {
  const [{ count }] = await tx.query<{ count: number }>("select count(*)::int as count from departments");
  if (count > 0) return;

  const deptId = new Map<string, number>();
  for (const [i, d] of departments.entries()) {
    const [row] = await tx.query<{ id: number }>(
      `insert into departments (name, slug, summary, description, why, responsibilities, skills, collaboration, progression, staff_team, status, display_order)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,
      [d.name, d.slug, d.summary, d.description, d.why, d.responsibilities, d.skills, d.collaboration, d.progression, d.staff ?? false, d.status ?? "active", i],
    );
    deptId.set(d.slug, row.id);
  }

  const roleId = new Map<string, number>();
  // Roles are listed so that a manager always precedes their reports.
  for (const [i, r] of roles.entries()) {
    const [row] = await tx.query<{ id: number }>(
      `insert into roles (title, slug, department_id, kind, role_category, is_leadership, is_technical, is_community_facing, is_entry_level,
         description, responsibilities, required_skills, preferred_skills, authority, training, growth, collaborates, reports_to_role_id, reports_to_note, status, display_order)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) returning id`,
      [
        r.title, r.slug, r.dept ? deptId.get(r.dept) : null, r.kind ?? "role", r.category,
        r.flags.includes("L"), r.flags.includes("T"), r.flags.includes("C"), r.flags.includes("E"),
        r.description, r.responsibilities, r.skills, r.preferred ?? [], r.authority, r.training, r.growth, r.collaborates,
        r.reportsTo ? roleId.get(r.reportsTo) : null, r.reportsNote ?? "", r.status ?? "active", i,
      ],
    );
    roleId.set(r.slug, row.id);
  }

  // Named publicly at the project's request. Edit or hide them under Admin → Content → Public profiles.
  for (const [name, slug] of [["Liam", "founder-ceo"], ["Liam", "lead-developer"], ["Yukon", "head-of-operations"], ["Quassit", "head-of-staff"]])
    await tx.query("insert into people (display_name, public_role_id, public_visibility) values ($1,$2,true)", [name, roleId.get(slug)]);

  for (const [i, f] of faqs.entries()) {
    await tx.query("insert into faqs (question, answer, department_id, display_order) values ($1,$2,$3,$4)", [
      f.q, f.a, f.dept ? deptId.get(f.dept) : null, i,
    ]);
  }
  for (const p of pages) {
    await tx.query("insert into pages (slug, title, body) values ($1,$2,$3)", [p.slug, p.title, p.body]);
  }
  await tx.query("insert into settings (key, value) values ('structure_status','proposed')");
}
