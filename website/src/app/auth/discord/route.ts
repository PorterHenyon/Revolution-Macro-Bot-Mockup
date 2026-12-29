import { redirect } from "next/navigation";
import { newToken } from "@/lib/crypto";
import { discordEnabled } from "@/lib/env";
import { authorizeUrl } from "@/lib/services/discord";
import { setOAuthState } from "@/lib/session";

export const dynamic = "force-dynamic";
export async function GET() {
  if (!discordEnabled()) redirect("/sign-in");
  const state = newToken();
  await setOAuthState(state);
  redirect(authorizeUrl(state));
}
