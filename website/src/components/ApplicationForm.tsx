"use client";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { applicationSchema, type ApplicationInput } from "@/lib/application-schema";
import { applyAction } from "@/app/actions/applicant";

export function ApplicationForm({ listingId, name, email, questions, askGithub, askPortfolio }: {
  listingId: number; name: string; email: string; questions: string[]; askGithub: boolean; askPortfolio: boolean;
}) {
  const [serverError, setServerError] = useState("");
  const [links, setLinks] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<ApplicationInput>({
    resolver: zodResolver(applicationSchema),
    defaultValues: { name, discord: "", experience: "", motivation: "", availability: "", github: "", portfolio: [], answers: questions.map(() => ""), consent: false as unknown as true },
  });

  const error = (id: string, message?: string) => message ? <p id={`${id}-error`} className="mt-1 text-sm text-accent-hi">Error: {message}</p> : null;
  const aria = (id: string, message?: string) => ({ id, "aria-invalid": !!message, "aria-describedby": message ? `${id}-error` : undefined, className: "input" });

  return (
    <form noValidate className="space-y-5" onSubmit={handleSubmit(async (values) => {
      setServerError("");
      const result = await applyAction(listingId, values, honeypot);
      if (result?.error) setServerError(result.error);
    })}>
      <div><label className="label" htmlFor="name">Name</label><input {...aria("name", errors.name?.message)} autoComplete="name" {...register("name")} />{error("name", errors.name?.message)}</div>
      <div><label className="label" htmlFor="email">Email (from your account)</label><input id="email" className="input opacity-70" value={email} readOnly /></div>
      <div><label className="label" htmlFor="discord">Discord username (optional)</label><input {...aria("discord", errors.discord?.message)} {...register("discord")} />{error("discord", errors.discord?.message)}</div>
      <div><label className="label" htmlFor="experience">Relevant experience</label><textarea rows={5} {...aria("experience", errors.experience?.message)} {...register("experience")} />{error("experience", errors.experience?.message)}</div>
      <div><label className="label" htmlFor="motivation">Why this role?</label><textarea rows={4} {...aria("motivation", errors.motivation?.message)} {...register("motivation")} />{error("motivation", errors.motivation?.message)}</div>
      <div><label className="label" htmlFor="availability">Availability</label><input {...aria("availability", errors.availability?.message)} {...register("availability")} />{error("availability", errors.availability?.message)}</div>
      {askGithub && <div><label className="label" htmlFor="github">GitHub profile (optional)</label><input type="url" {...aria("github", errors.github?.message)} {...register("github")} />{error("github", errors.github?.message)}</div>}
      {askPortfolio && (
        <div>
          <label className="label" htmlFor="portfolio">Portfolio links (optional, one per line)</label>
          <textarea rows={3} {...aria("portfolio", errors.portfolio ? "x" : undefined)} value={links}
            onChange={(e) => { setLinks(e.target.value); setValue("portfolio", e.target.value.split("\n").map((l) => l.trim()).filter(Boolean)); }} />
          {error("portfolio", errors.portfolio ? "Use up to five full https:// links." : undefined)}
        </div>
      )}
      {questions.map((q, i) => (
        <div key={q}><label className="label" htmlFor={`q${i}`}>{q}</label><textarea rows={3} id={`q${i}`} className="input" required {...register(`answers.${i}`)} /></div>
      ))}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      <div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" aria-invalid={!!errors.consent} aria-describedby={errors.consent ? "consent-error" : undefined} {...register("consent")} />
          <span>I have read the <Link className="link" href="/applicant-privacy" target="_blank">Applicant Privacy Notice</Link> and <Link className="link" href="/privacy" target="_blank">Privacy Policy</Link> and agree to my application being processed.</span>
        </label>
        {error("consent", errors.consent?.message)}
      </div>
      <p className="text-xs text-muted">Do not include government ID numbers, banking details, passwords or tokens.</p>
      {serverError && <p role="alert" className="rounded-md border border-accent px-3 py-2 text-sm"><strong>Error: </strong>{serverError}</p>}
      <button type="submit" className="btn-primary" disabled={isSubmitting}>{isSubmitting ? "Submitting…" : "Submit application"}</button>
    </form>
  );
}
