// scripts/prune-preview-databases.mjs permanently deletes Neon branches, so it
// runs here against a stub Neon API and a throwaway git remote.
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRIPT = path.resolve(
  __dirname,
  "../../scripts/prune-preview-databases.mjs",
);

const BRANCHES = [
  { id: "br-main", name: "main", default: true, creation_source: "console" },
  {
    id: "br-open",
    name: "preview/fix/open",
    default: false,
    creation_source: "vercel",
  },
  {
    id: "br-merged",
    name: "preview/fix/merged",
    default: false,
    creation_source: "vercel",
  },
  // Gone, though its name is part of a live branch's name.
  {
    id: "br-partial",
    name: "preview/fix/op",
    default: false,
    creation_source: "vercel",
  },
  {
    id: "br-hand",
    name: "preview/by-hand",
    default: false,
    creation_source: "console",
  },
  {
    id: "br-default",
    name: "preview/default",
    default: true,
    creation_source: "vercel",
  },
];

describe("prune-preview-databases.mjs", () => {
  let dir: string;
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", dir, ...args], { stdio: "pipe" });

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "prune-"));
    git("init", "-q", "-b", "master");
    git(
      "-c",
      "user.name=t",
      "-c",
      "user.email=t@example.com",
      "commit",
      "-q",
      "--allow-empty",
      "-m",
      "x",
    );
    git("branch", "fix/open");
    git("remote", "add", "origin", dir);
  });
  afterEach(() => rmSync(dir, { recursive: true }));

  async function prune({ listStatus = 200 } = {}) {
    const deleted: string[] = [];
    const server = createServer((req, res) => {
      if (req.method === "DELETE") deleted.push(req.url ?? "");
      res.statusCode =
        req.headers.authorization === "Bearer test-key" ? listStatus : 401;
      res.end(JSON.stringify({ branches: BRANCHES }));
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const child = spawn(process.execPath, [SCRIPT], {
      cwd: dir,
      env: {
        ...process.env,
        NO_PROXY: "*",
        NEON_API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
        NEON_API_KEY: "test-key",
        NEON_PROJECT_ID: "p1",
      },
    });
    const status = await new Promise((resolve) => child.on("close", resolve));
    server.close();
    return { status, deleted };
  }

  it("deletes only the previews whose git branch is gone", async () => {
    expect(await prune()).toEqual({
      status: 0,
      deleted: [
        "/projects/p1/branches/br-merged",
        "/projects/p1/branches/br-partial",
      ],
    });
  });

  it("fails without deleting when Neon cannot list its branches", async () => {
    expect(await prune({ listStatus: 500 })).toEqual({
      status: 1,
      deleted: [],
    });
  });

  it("fails without deleting when the git branches cannot be read", async () => {
    git("remote", "set-url", "origin", path.join(dir, "missing"));
    expect(await prune()).toEqual({ status: 1, deleted: [] });
  });

  it("fails without deleting when git answers with no branches at all", async () => {
    git("init", "-q", "--bare", "empty.git");
    git("remote", "set-url", "origin", path.join(dir, "empty.git"));
    expect(await prune()).toEqual({ status: 1, deleted: [] });
  });
});
