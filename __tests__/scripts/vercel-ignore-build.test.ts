import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const script = resolve(__dirname, "../../scripts/vercel-ignore-build.sh");

function repo(): { dir: string; commit: (file: string) => string } {
  const dir = mkdtempSync(join(tmpdir(), "ignore-build-"));
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "test");
  const commit = (file: string) => {
    mkdirSync(join(dir, file, ".."), { recursive: true });
    writeFileSync(join(dir, file), `${Math.random()}\n`);
    git("add", "-A");
    git("commit", "-qm", file);
    return git("rev-parse", "HEAD");
  };
  return { dir, commit };
}

// Exit 0 skips the build, exit 1 builds.
function run(dir: string, previousSha: string): number {
  return (
    spawnSync("bash", [script], {
      cwd: dir,
      env: { ...process.env, VERCEL_GIT_PREVIOUS_SHA: previousSha },
    }).status ?? -1
  );
}

describe("vercel-ignore-build.sh", () => {
  it("builds a redeploy of the commit already deployed", () => {
    const { dir, commit } = repo();
    const sha = commit("app/page.tsx");
    expect(run(dir, sha)).toBe(1);
  });

  it("skips when only docs changed since the last deploy", () => {
    const { dir, commit } = repo();
    const base = commit("app/page.tsx");
    commit("docs/notes.md");
    expect(run(dir, base)).toBe(0);
  });

  it("builds when app code changed since the last deploy", () => {
    const { dir, commit } = repo();
    const base = commit("app/page.tsx");
    commit("lib/thing.ts");
    expect(run(dir, base)).toBe(1);
  });
});
