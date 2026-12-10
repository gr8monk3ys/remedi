import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { SUPPORT_EMAIL } from "@/lib/contact";

// Every address a visitor sees must reach the owner's inbox. remedi.app and
// remedi.com are not his domains, so mail sent there was lost.
describe("contact address", () => {
  it("is the owner's Gmail, tagged for Remedi", () => {
    expect(SUPPORT_EMAIL).toBe("lorenzosca7+remedi@gmail.com");
  });

  it.each([
    "app/faq/page.tsx",
    "app/legal/privacy/page.tsx",
    "app/legal/terms/page.tsx",
    "app/legal/disclaimer/page.tsx",
    "lib/email/templates/base-layout.tsx",
  ])("%s shows no address on a domain he does not own", (file) => {
    expect(readFileSync(file, "utf8")).not.toMatch(/@remedi\.(app|com)/);
  });
});
