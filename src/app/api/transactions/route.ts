import { json, error } from "@/lib/http";
import { parseAmount } from "@/lib/money";
import { notifySlackTransaction } from "@/lib/slack";
import { addTransaction, getCategory, getProfile } from "@/lib/store";
import { cleanDate, cleanId, cleanNote } from "@/lib/validate";
import { dataKey, requirePerson } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  const key = dataKey(viewer);
  const profile = await getProfile(key);
  if (!profile) return error("Finish account setup first.", 409);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return error("Send the entry as JSON.", 400);
  const kind = body.kind === "income" || body.kind === "spending" ? body.kind : null;
  const amount = parseAmount(body.amount);
  const note = cleanNote(body.note);
  const occurredOn = cleanDate(body.occurredOn);
  if (!kind) return error("Choose spending or incoming money.", 400);
  if (amount == null || amount <= 0) return error("Enter an amount greater than 0.", 400);
  if (note == null) return error("Keep notes to 200 characters.", 400);
  if (!occurredOn) return error("Choose a valid date.", 400);

  let categoryId: string | null = null;
  if (kind === "spending") {
    categoryId = cleanId(body.categoryId);
    if (!categoryId) return error("Choose a category for this spending.", 400);
    const category = await getCategory(key, categoryId);
    if (!category) return error("That category is not on your list.", 400);
  }

  const transaction = await addTransaction(key, { kind, amount, categoryId, note, occurredOn });
  const slack = await notifySlackTransaction(transaction, profile.currency);
  return json({ transaction, slack }, 201);
}
