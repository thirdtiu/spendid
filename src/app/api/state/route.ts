import { json, error } from "@/lib/http";
import { isPeriod, todayIso } from "@/lib/periods";
import { getOverview, getProfile, listCategories } from "@/lib/store";
import { dataKey, requirePerson } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  const url = new URL(request.url);
  const periodParam = url.searchParams.get("period") ?? "month";
  const period = isPeriod(periodParam) ? periodParam : "month";
  const anchor = url.searchParams.get("anchor") ?? todayIso();
  const monthAnchor = url.searchParams.get("month") ?? todayIso();
  const key = dataKey(viewer);
  const profile = await getProfile(key);
  const categories = profile ? await listCategories(key) : [];
  const overview = profile ? await getOverview(key, profile, period, anchor, monthAnchor) : null;
  return json({
    viewer: { name: viewer.name, email: viewer.email },
    profile,
    categories,
    overview,
  });
}

export async function POST() {
  return error("Method not allowed", 405);
}
