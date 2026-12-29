import { fileResponse } from "@/lib/files";
import { visitorFile } from "@/lib/services/support";

export async function GET(_: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  return fileResponse(await visitorFile(token, id));
}
