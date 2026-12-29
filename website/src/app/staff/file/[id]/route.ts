import { fileResponse } from "@/lib/files";
import { staffFile } from "@/lib/services/support";
import { requireTeam } from "@/lib/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireTeam("support.tickets", "support.bugs");
  return fileResponse(await staffFile(user.id, (await params).id));
}
