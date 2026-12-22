#!/usr/bin/env node
/**
 * Gives the world's characters their Korean names (`local/korean-names.json`)
 * as aliases on their World Wiki pages, `shared/wiki/characters/<id>.md`.
 *
 * Why: Kazusa works out who a line names from each page's name and aliases
 * alone (`addressesThem` in `context-engine/decision-context.ts`, `mentionsIn`
 * in `memory/retrieve.ts`). Lines written in Korean name people in Hangul, and
 * no page has a Hangul name, so in a group nobody would know they were spoken
 * to, and recall would miss who a line is about. Names in other scripts match
 * anywhere in a line, so 카즈사 also finds 카즈사가 and 카즈사한테.
 *
 * Only adds what is missing, to the frontmatter's `aliases` and nothing else,
 * and checks each page still reads the same otherwise before writing it. Run
 * at every start by `local/start.mjs`, or by hand:
 *
 *   node local/korean-names.mjs            add what is missing
 *   node local/korean-names.mjs --dry-run  only say what it would add
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import YAML from "yaml";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NAMES = path.join(ROOT, "local/korean-names.json");
const WORLD = path.join(ROOT, "apps/kazusa/world");

/**
 * The page with `add` among its aliases, or `null` where its frontmatter is
 * written in a way this doesn't know how to add to. The same text back when
 * nothing is missing.
 */
export function withAliases(text, add) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/.exec(text);
  if (!match) return null;
  let before;
  try {
    before = YAML.parse(match[1]) ?? {};
  } catch {
    return null;
  }
  const have = Array.isArray(before.aliases) ? before.aliases.map(String) : [];
  if (before.aliases !== undefined && !Array.isArray(before.aliases))
    return null;
  const missing = add.filter((name) => !have.includes(name));
  if (!missing.length) return text;

  const lines = match[1].split(/\r?\n/);
  const at = lines.findIndex((line) => /^aliases:/.test(line));
  if (at < 0) {
    const name = lines.findIndex((line) => /^name:/.test(line));
    if (name < 0) return null;
    lines.splice(name + 1, 0, "aliases:", ...missing.map((n) => `  - ${n}`));
  } else if (/^aliases:\s*\[\s*\]\s*$/.test(lines[at])) {
    lines[at] = `aliases: [${missing.join(", ")}]`;
  } else if (/^aliases:\s*\[.*\]\s*$/.test(lines[at])) {
    lines[at] = lines[at].replace(/\]\s*$/, `, ${missing.join(", ")}]`);
  } else if (
    /^aliases:\s*$/.test(lines[at]) &&
    /^\s+\[\s*$/.test(lines[at + 1] ?? "")
  ) {
    // A flow list a formatter broke over lines, one name a line.
    const close = lines.findIndex(
      (line, index) => index > at + 1 && /^\s+\]\s*$/.test(line),
    );
    if (close < 0 || close === at + 2) return null;
    const indent = /^(\s*)/.exec(lines[close - 1])[1];
    if (!/,\s*$/.test(lines[close - 1])) lines[close - 1] += ",";
    lines.splice(close, 0, ...missing.map((n) => `${indent}${n},`));
  } else if (/^aliases:\s*$/.test(lines[at])) {
    let last = at;
    while (last + 1 < lines.length && /^\s+- /.test(lines[last + 1])) last++;
    if (last === at) return null;
    const indent = /^(\s+)- /.exec(lines[last])[1];
    lines.splice(last + 1, 0, ...missing.map((n) => `${indent}- ${n}`));
  } else return null;

  // Nothing but the aliases may read differently afterwards.
  let after;
  try {
    after = YAML.parse(lines.join("\n")) ?? {};
  } catch {
    return null;
  }
  const kept = Array.isArray(before.aliases) ? before.aliases : [];
  if (!isDeepStrictEqual(after, { ...before, aliases: [...kept, ...missing] }))
    return null;
  return (
    text.slice(0, match.index) +
    `---${eol}${lines.join(eol)}${eol}---` +
    text.slice(match.index + match[0].length)
  );
}

/** Adds the names to every listed character's page that lacks them. */
export function ensureKoreanNames(
  world = WORLD,
  { dryRun = false, names = NAMES } = {},
) {
  const dir = path.join(world, "shared/wiki/characters");
  const result = { added: [], skipped: [], absent: [] };
  if (!existsSync(dir) || !existsSync(names)) return result;
  const table = JSON.parse(readFileSync(names, "utf8"));
  for (const [id, add] of Object.entries(table)) {
    if (id.startsWith("//") || !Array.isArray(add)) continue;
    const file = path.join(dir, `${id}.md`);
    if (!existsSync(file)) {
      result.absent.push(id);
      continue;
    }
    const text = readFileSync(file, "utf8");
    const next = withAliases(text, add);
    if (next === null) result.skipped.push(id);
    else if (next !== text) {
      if (!dryRun) writeFileSync(file, next);
      result.added.push(id);
    }
  }
  return result;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const dryRun = process.argv.includes("--dry-run");
  const { added, skipped, absent } = ensureKoreanNames(WORLD, { dryRun });
  console.log(
    `${dryRun ? "Would add" : "Added"} Korean names on ${added.length} pages.`,
  );
  if (skipped.length)
    console.log(`Left alone (frontmatter not understood): ${skipped.join(", ")}`);
  if (absent.length) console.log(`No page for: ${absent.join(", ")}`);
}
