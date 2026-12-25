declare module "../../../cursor/identity.js" {
  export function requireIdentity(
    request: Request,
  ): Promise<
    | Response
    | {
        verified: true;
        sub: string;
        name: string;
        email: string;
        kind: "person" | "key";
        stage?: string;
      }
  >;
}
