import { json, error } from "@/lib/http";
import { addCategory, getProfile, listCategories } from "@/lib/store";
import { cleanName } from "@/lib/validate";
import { dataKey, requirePerson } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  const key = dataKey(viewer);
  if (!(await getProfile(key))) return error("Finish account setup first.", 409);
  return json({ categories: await listCategories(key) });
}

export async function POST(request: Request) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  const key = dataKey(viewer);
  if (!(await getProfile(key))) return error("Finish account setup first.", 409);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const name = cleanName(body?.name, 40);
  if (!name) return error("Enter a category name up to 40 characters.", 400);
  const categories = await listCategories(key);
  if (categories.length >= 50) return error("You can keep up to 50 categories.", 400);
  const created = await addCategory(key, name);
  if (created === "duplicate") return error("That category already exists.", 409);
  return json({ category: created }, 201);
}
