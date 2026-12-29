import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/ActionForm";
import { FilePicker } from "@/components/FilePicker";
import { MyTickets } from "@/components/TicketBits";
import { openTicketAction } from "@/app/actions/support";
import { CATEGORIES } from "@/lib/labels";

export const metadata: Metadata = { title: "BSS Help", description: "Get help with Bee Swarm Simulator or Revolution Macro. No account needed." };

export default function Support() {
  return (
    <div className="wrap max-w-2xl py-10 sm:py-14">
      <h1>BSS help</h1>
      <p className="lede mb-8 mt-3">Ask about Bee Swarm or tell us what&apos;s wrong with the macro, and one of our helpers will reply. You don&apos;t need an account.</p>
      <MyTickets />
      <ActionForm action={openTicketAction} submit="Send to support" className="space-y-6">
        <Field label="Your Discord username" name="name" required maxLength={60} autoComplete="username" />
        <fieldset>
          <legend className="label">What&apos;s it about?</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(CATEGORIES).map(([k, label]) => (
              <label key={k} className="cursor-pointer rounded-full border border-line2 px-3.5 py-2 text-sm transition-colors hover:border-accent-hi has-checked:border-accent has-checked:bg-accent has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-accent-hi">
                <input type="radio" name="category" value={k} required className="sr-only" />{label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="What do you need help with?" name="body" textarea rows={6} required hint="What you were doing, what happened, and any error message. Never send passwords or tokens." />
        <FilePicker />
        <details className="text-sm">
          <summary className="cursor-pointer text-muted hover:text-fg">Macro version or email updates (optional)</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Macro version" name="version" maxLength={60} />
            <Field label="Email me when there's a reply" name="email" type="email" autoComplete="email" />
          </div>
        </details>
        <div aria-hidden className="hidden"><input name="website" tabIndex={-1} autoComplete="off" /></div>
        <p className="text-xs text-muted">Support staff and the developer can read what you send. Usernames, emails and tokens found in logs are hidden first. See the <Link className="link" href="/privacy">Privacy Policy</Link>.</p>
      </ActionForm>
    </div>
  );
}
