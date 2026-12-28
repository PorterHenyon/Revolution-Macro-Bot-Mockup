import { z } from "zod";

// Shared by the browser form and the server. The server result is the one that counts.
const url = z.string().trim().max(300).refine((v) => {
  try { return new URL(v).protocol === "https:"; } catch { return false; }
}, "Use a full https:// link.");

const text = (min: number, message: string) => z.string().trim().min(min, message).max(4000, "Keep this under 4000 characters.");

export const applicationSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(120),
  discord: z.string().trim().max(40).default(""),
  experience: text(1, "Describe your relevant experience. “None yet” is a valid answer."),
  motivation: text(1, "Say why you are applying."),
  availability: z.string().trim().min(1, "Describe your availability.").max(500),
  github: z.union([z.literal(""), url]).default(""),
  portfolio: z.array(url).max(5, "Add at most five links.").default([]),
  answers: z.array(z.string().trim().max(4000)).max(20).default([]),
  consent: z.literal(true, { error: "You need to accept the applicant privacy notice." }),
});
export type ApplicationInput = z.input<typeof applicationSchema>;
