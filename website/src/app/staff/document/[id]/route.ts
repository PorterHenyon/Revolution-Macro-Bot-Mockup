import { requireMfa } from "@/lib/env";
import { fileResponse } from "@/lib/files";
import { openDocument } from "@/lib/services/team";
import { requireTeam } from "@/lib/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireTeam();
  return fileResponse(await openDocument(user.id, (await params).id, user.mfa || !requireMfa()));
}
