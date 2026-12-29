import { redirect } from "next/navigation";
import { discordEnabled } from "@/lib/env";
import { rateLimit } from "@/lib/ratelimit";
import { readPerson, signInWithDiscord } from "@/lib/services/discord";
import { clientId, currentUser, setSession, takeOAuthState } from "@/lib/session";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if (!discordEnabled()) redirect("/sign-in");
  const q = new URL(request.url).searchParams;
  const expected = await takeOAuthState();
  const code = q.get("code");
  let to = "/staff";
  if (q.get("error")) to = "/sign-in?discord=cancelled";
  else if (!code || !expected || q.get("state") !== expected) to = "/sign-in?discord=failed";
  else {
    try {
      const client = await clientId();
      await rateLimit("discord", client, client === "unknown" ? 200 : 30, 900);
      const person = await readPerson(code);
      // Someone signed in with a password is adding Discord to that account.
      const user = await currentUser();
      const r = await signInWithDiscord(person, user && !user.viaDiscord ? user.id : undefined);
      if ("refused" in r) to = `/sign-in?discord=${r.refused}`;
      else await setSession(r.token, r.maxAge);
    } catch (err) {
      console.error("Discord sign-in failed:", (err as Error).message);
      to = "/sign-in?discord=failed";
    }
  }
  redirect(to);
}
