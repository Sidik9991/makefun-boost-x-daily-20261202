// Boost X Daily entry program (program/v1).
//
// Reads POSTS.json from the bot directory, checks that it names exactly the
// four pinned X posts of this entry, then copies the file unchanged into the
// output directory and confirms the copy is byte-identical to the source.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const EXPECTED_POSTS: string[] = [
  "https://x.com/dik_prmn/status/2128041129019162677",
  "https://x.com/dik_prmn/status/2128041431256404140",
  "https://x.com/dik_prmn/status/2128041670847742131",
  "https://x.com/dik_prmn/status/2128041892692836847",
];

const CANONICAL_POST = /^https:\/\/x\.com\/dik_prmn\/status\/\d+$/;

function fail(message: string): never {
  console.error(`boost-x-daily: ${message}`);
  process.exit(1);
}

function main(): void {
  const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  const sourcePath = join(botDir, "POSTS.json");

  let raw: Buffer;
  try {
    raw = readFileSync(sourcePath);
  } catch {
    fail(`cannot read ${sourcePath}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.toString("utf8"));
  } catch {
    fail("POSTS.json is not valid JSON");
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    fail("POSTS.json must be a JSON object");
  }

  // The file's shape is fixed: "posts" is the only top-level key allowed.
  // Anything extra means the file was not produced for this entry, so refuse
  // it rather than quietly ignoring fields nobody here defined.
  const topLevelKeys = Object.keys(parsed as Record<string, unknown>);
  if (topLevelKeys.length !== 1 || topLevelKeys[0] !== "posts") {
    fail(
      `POSTS.json must carry only the "posts" key, found: ${topLevelKeys.join(", ") || "(none)"}`,
    );
  }

  const posts = (parsed as { posts?: unknown }).posts;
  if (!Array.isArray(posts)) {
    fail('POSTS.json field "posts" must be an array');
  }
  if (posts.length !== 4) {
    fail(`expected exactly 4 posts, found ${posts.length}`);
  }
  for (const post of posts) {
    if (typeof post !== "string") {
      fail("every post must be a string URL");
    }
    if (!CANONICAL_POST.test(post)) {
      fail(`post is not a canonical @dik_prmn status URL: ${post}`);
    }
  }
  if (new Set(posts).size !== posts.length) {
    fail("posts must all be distinct");
  }

  const expected = new Set(EXPECTED_POSTS);
  for (const post of posts as string[]) {
    if (!expected.has(post)) {
      fail(`unexpected post in POSTS.json: ${post}`);
    }
  }

  mkdirSync(outputDir, { recursive: true });
  const targetPath = join(outputDir, "POSTS.json");
  writeFileSync(targetPath, raw);

  const copied = readFileSync(targetPath);
  if (!copied.equals(raw)) {
    fail("copied POSTS.json differs from the source bytes");
  }

  console.log(
    `boost-x-daily: 4 pinned posts verified; POSTS.json copied to ${targetPath} and confirmed byte-identical`,
  );
}

main();
