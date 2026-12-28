import { z } from "zod";
import { asSystem } from "../db";
import { rateLimit } from "../ratelimit";

export const contactSchema = z.object({
  departmentId: z.preprocess((v) => (v ? Number(v) : null), z.number().int().positive().nullable()),
  name: z.string().trim().min(1, "Enter your name.").max(120),
  email: z.string().trim().pipe(z.email("Enter a valid email address.").max(254)),
  message: z.string().trim().min(10, "Write at least a sentence.").max(4000),
});

export async function sendContact(input: unknown, client: string) {
  const d = contactSchema.parse(input);
  await rateLimit("contact", client, client === "unknown" ? 100 : 5, 3600);
  await rateLimit("contact-email", d.email.toLowerCase(), 5, 3600);
  await asSystem((tx) => tx.query("insert into contact_messages (department_id, name, email, message) values ($1,$2,$3,$4)", [d.departmentId, d.name, d.email, d.message]));
}
