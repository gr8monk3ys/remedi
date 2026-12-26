#!/usr/bin/env node
// Permanently deletes the Neon branch behind each Vercel preview whose git
// branch is gone. Vercel's Neon integration only deletes one when Vercel
// deletes the preview deployment, months later, and the free plan allows ten
// branches: once they are used up, every preview build fails.
import { execFileSync } from "node:child_process";

const {
  NEON_API_KEY,
  NEON_PROJECT_ID,
  NEON_API_URL = "https://console.neon.tech/api/v2",
} = process.env;

async function neon(path, method = "GET") {
  const response = await fetch(
    `${NEON_API_URL}/projects/${NEON_PROJECT_ID}/branches${path}`,
    {
      method,
      headers: { Authorization: `Bearer ${NEON_API_KEY}` },
      signal: AbortSignal.timeout(30_000),
    },
  );
  if (!response.ok)
    throw new Error(
      `Neon answered ${response.status} to ${method} branches${path}`,
    );
  return response.json();
}

// Neon first: a preview created while this runs is then not in the list.
const { branches } = await neon("");
// --exit-code makes an empty answer an error, so it can't look like "all gone".
const refs = execFileSync(
  "git",
  ["ls-remote", "--exit-code", "--heads", "origin"],
  { encoding: "utf8" },
);
const live = new Set(
  refs
    .trim()
    .split("\n")
    .map((line) => line.split("\trefs/heads/")[1]),
);

for (const { id, name, default: isDefault, creation_source } of branches) {
  if (isDefault || creation_source !== "vercel" || !name.startsWith("preview/"))
    continue;
  if (live.has(name.slice("preview/".length))) continue;
  console.log(`Deleting ${name} (${id})`);
  await neon(`/${id}`, "DELETE");
}
