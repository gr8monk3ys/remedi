import { describe, it, expect } from "vitest";
import { withVerifyFullSslmode } from "@/lib/db/pg-sslmode";

describe("withVerifyFullSslmode", () => {
  it.each(["prefer", "require", "verify-ca"])(
    "pins sslmode=%s to verify-full and keeps the rest",
    (mode) => {
      expect(
        withVerifyFullSslmode(
          `postgresql://u:p@h/db?sslmode=${mode}&channel_binding=require`,
        ),
      ).toBe(
        "postgresql://u:p@h/db?sslmode=verify-full&channel_binding=require",
      );
      expect(
        withVerifyFullSslmode(`postgresql://u:p@h/db?a=1&sslmode=${mode}`),
      ).toBe("postgresql://u:p@h/db?a=1&sslmode=verify-full");
    },
  );

  it.each([
    "postgresql://u:p@h/db",
    "postgresql://u:p@h/db?sslmode=disable",
    "postgresql://u:p@h/db?sslmode=verify-full",
    "postgresql://u:p@h/db?xsslmode=require",
    "postgresql://u:p@h/db?sslmode=required",
  ])("leaves %s alone", (url) => {
    expect(withVerifyFullSslmode(url)).toBe(url);
  });
});
