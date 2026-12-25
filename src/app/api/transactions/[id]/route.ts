import { json, error } from "@/lib/http";
import { deleteTransaction } from "@/lib/store";
import { cleanId } from "@/lib/validate";
import { dataKey, requirePerson } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  const { id: rawId } = await context.params;
  const id = cleanId(rawId);
  if (!id) return error("That entry could not be found.", 400);
  const deleted = await deleteTransaction(dataKey(viewer), id);
  if (!deleted) return error("That entry could not be found.", 404);
  return json({ ok: true });
}
