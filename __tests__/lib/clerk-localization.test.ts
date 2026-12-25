import { describe, expect, it } from "vitest";
import { clerkLocalization } from "@/lib/clerk-localization";

// Remedi shares a Clerk instance whose application name is another app's, so
// any Clerk string that interpolates {{applicationName}} would show that
// name. Every string we override must name Remedi and none may fall back.
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object")
    return Object.values(value).flatMap(strings);
  return [];
}

describe("clerkLocalization", () => {
  it("titles the sign-in screens with Remedi", () => {
    expect(clerkLocalization.signIn?.start?.title).toBe("Sign in to Remedi");
    expect(clerkLocalization.signIn?.start?.titleCombined).toBe(
      "Continue to Remedi",
    );
  });

  it("never leaves the shared Clerk app name to fill in", () => {
    const all = strings(clerkLocalization);
    expect(all.length).toBeGreaterThan(0);
    for (const s of all) expect(s).not.toContain("{{applicationName}}");
  });
});
