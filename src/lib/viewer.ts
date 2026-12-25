import { requireIdentity } from "../../cursor/identity.js";
import { error } from "./http";

export type Viewer = {
  sub: string;
  name: string;
  email: string;
  stage: "preview" | "production";
};

export async function requirePerson(request: Request): Promise<Viewer | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (identity.kind !== "person") {
    return error("Spendid is for signed-in people.", 403);
  }
  return {
    sub: identity.sub,
    name: identity.name,
    email: identity.email,
    stage: identity.stage === "preview" ? "preview" : "production",
  };
}

export function dataKey(viewer: Viewer): string {
  return `${viewer.stage}:${viewer.sub}`;
}
