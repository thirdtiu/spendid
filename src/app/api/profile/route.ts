import { json, error } from "@/lib/http";
import { upsertProfile } from "@/lib/store";
import { cleanCurrency, cleanIncome, cleanName, cleanThreshold } from "@/lib/validate";
import { dataKey, requirePerson } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function PUT(request: Request) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return error("Send profile details as JSON.", 400);
  const displayName = cleanName(body.displayName);
  const monthlyIncome = cleanIncome(body.monthlyIncome);
  const currency = cleanCurrency(body.currency);
  const spendingThresholdPercent = cleanThreshold(body.spendingThresholdPercent ?? 70);
  if (!displayName) return error("Enter a name up to 80 characters.", 400);
  if (monthlyIncome == null) return error("Enter a monthly income of 0 or more.", 400);
  if (!currency) return error("Choose a supported currency.", 400);
  if (spendingThresholdPercent == null) return error("Set the spending warning between 1% and 100%.", 400);
  const profile = await upsertProfile(dataKey(viewer), {
    displayName,
    monthlyIncome,
    currency,
    spendingThresholdPercent,
  });
  return json({ profile });
}
