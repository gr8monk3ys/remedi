import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("OpenAI model names", () => {
  it("are written in lib/ai/models.ts and nowhere else", () => {
    // OpenAI shut the last model down while four files still asked for it.
    const files = execFileSync(
      "git",
      ["grep", "-lE", "[\"'`]gpt-[0-9]", "--", "lib", "app", "components"],
      { encoding: "utf8" },
    );
    expect(files.trim().split("\n")).toEqual(["lib/ai/models.ts"]);
  });
});
