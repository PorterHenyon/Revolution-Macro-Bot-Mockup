import { exportCsv } from "@/lib/services/applications";
import { requireStaff } from "@/lib/session";
import { UserError } from "@/lib/errors";

export async function GET() {
  const user = await requireStaff();
  try {
    return new Response(await exportCsv(user.id), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="applications.csv"', "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof UserError) return new Response("Forbidden", { status: 403 });
    throw err;
  }
}
