#!/usr/bin/env node
/**
 * This machine's way of starting Kazusa (`start-kazusa.cmd`): `scripts/dev.mjs`
 * as it is, plus one thing of its own. Characters write their lines in Korean.
 *
 * Kazusa has no language setting: a character writes in the language its
 * prompts and card are in, which is English. What it does have is a way for a
 * world to replace any of Kazusa's prompt skills: `<world>/shared/skills/<name>/
 * SKILL.md` wins over `apps/kazusa/shared/skills` (`skill-loader.ts`). So this
 * keeps a `roleplay-conventions` there: Kazusa's own, as it is in this checkout
 * today, with `local/korean-language.md` added at the end. Made again at every
 * start, so an update to Kazusa's wording is picked up, and never a tracked
 * file, so Settings > Updates keeps working.
 *
 * A world appears while setup runs, after this has started, and the Gateway
 * reads skills once. So it also watches for a world that has none yet and
 * writes it before setup finishes.
 *
 * It also gives the world's characters their Korean names as wiki aliases
 * (`local/korean-names.mjs`), once at start: a world set up in this run gets
 * them at the next.
 */
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureKoreanNames } from "./korean-names.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP = path.join(ROOT, "apps/kazusa");
const SKILL = "shared/skills/roleplay-conventions/SKILL.md";
const RULE = path.join(ROOT, "local/korean-language.md");
/** `<character id>.md`: how that one character sounds in Korean. */
const VOICES = path.join(ROOT, "local/korean-voices");
/** A character's own skills win over the world's (`skill-loader.ts`). */
const OWN_SKILL = "skills/roleplay-conventions/SKILL.md";
/** A frontmatter line that marks the file as made here, so safe to remake. */
const MARK = "kazusa-korean: generated";
const POLL_MS = 1000;

/** As Kazusa's `isClone`: a world is whole once its `.git` has an origin. */
function isWorld(world) {
  try {
    return /^\[remote "origin"\]/m.test(
      readFileSync(path.join(world, ".git/config"), "utf8"),
    );
  } catch {
    return false;
  }
}

/** Kazusa's `roleplay-conventions` with the Korean rule after it. */
export function koreanSkill(defaults, rule) {
  const text = defaults.replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  const frontmatter = match ? match[1] : "name: roleplay-conventions";
  const body = (match ? text.slice(match[0].length) : text).trim();
  return `---\n${frontmatter}\n${MARK}\n---\n\n${body}\n\n${rule.replace(/\r\n/g, "\n").trim()}\n`;
}

/**
 * Writes the world's Korean `roleplay-conventions` where it is missing or was
 * made here. One the world or its player wrote (no mark) is left alone, and so
 * is a world setup is still moving into place (`scripts/world.mjs` moves it in
 * from `library/.world.cloning`, part by part).
 */
export function ensureKorean(app = APP, rule = RULE) {
  const world = path.join(app, "world");
  if (!isWorld(world)) return "no world yet";
  if (existsSync(path.join(app, "library/.world.cloning")))
    return "world being installed";
  const target = path.join(world, SKILL);
  const wanted = koreanSkill(
    readFileSync(path.join(app, SKILL), "utf8"),
    readFileSync(rule, "utf8"),
  );
  if (existsSync(target)) {
    const have = readFileSync(target, "utf8");
    if (!have.includes(MARK)) return "world has its own";
    keepOutOfSaves(world);
    if (have === wanted) return "up to date";
  }
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, wanted);
  keepOutOfSaves(world);
  return "written";
}

/**
 * A character with a `local/korean-voices/<id>.md` gets a
 * `roleplay-conventions` of their own: the world's Korean one with that note
 * after it. Kazusa reads a character's own copy instead of the world's, so
 * the note reaches only them. Same care as `ensureKorean`: a copy not made
 * here is left alone. Returns the ids written.
 */
export function ensureKoreanVoices(app = APP, rule = RULE, voices = VOICES) {
  const world = path.join(app, "world");
  if (!isWorld(world) || !existsSync(voices)) return [];
  if (existsSync(path.join(app, "library/.world.cloning"))) return [];
  const base = koreanSkill(
    readFileSync(path.join(app, SKILL), "utf8"),
    readFileSync(rule, "utf8"),
  );
  const written = [];
  for (const file of readdirSync(voices)) {
    if (!file.endsWith(".md")) continue;
    const id = file.slice(0, -3);
    const workspace = path.join(world, "workspaces", id);
    if (!existsSync(workspace)) continue;
    const note = readFileSync(path.join(voices, file), "utf8");
    const wanted = `${base}\n${note.replace(/\r\n/g, "\n").trim()}\n`;
    const target = path.join(workspace, OWN_SKILL);
    if (existsSync(target)) {
      const have = readFileSync(target, "utf8");
      if (!have.includes(MARK) || have === wanted) continue;
    }
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, wanted);
    written.push(id);
  }
  keepOutOfSaves(world, `/workspaces/*/${path.posix.dirname(OWN_SKILL)}/`);
  return written;
}

/**
 * The file is this machine's setting, not the world's story: the world's git
 * is told to ignore it. A save then leaves it out, and loading a save, which
 * cleans away world files the save lacks (`loadGame` in `saves.ts`), keeps it.
 */
function keepOutOfSaves(world, line = `/${path.posix.dirname(SKILL)}/`) {
  const exclude = path.join(world, ".git/info/exclude");
  const have = existsSync(exclude) ? readFileSync(exclude, "utf8") : "";
  if (have.split(/\r?\n/).includes(line)) return;
  mkdirSync(path.dirname(exclude), { recursive: true });
  writeFileSync(
    exclude,
    `${have}${have && !have.endsWith("\n") ? "\n" : ""}${line}\n`,
  );
}

function report(result) {
  if (result === "written")
    console.log(
      `[korean] Characters write in Korean: wrote world/${SKILL}. A Gateway already running reads it at its next start.`,
    );
  else if (result === "world has its own")
    console.log(
      `[korean] world/${SKILL} isn't the one made here, so it is left as it is.`,
    );
}

function check() {
  try {
    const result = ensureKorean();
    const voiced = ensureKoreanVoices();
    if (voiced.length)
      console.log(`[korean] Korean voice notes written for: ${voiced.join(", ")}`);
    return result;
  } catch (error) {
    return `failed: ${error.message}`;
  }
}

// Only when started, not when a test imports it.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let last = check();
  report(last);
  if (last.startsWith("failed")) console.warn(`[korean] ${last}`);
  // Lines in Korean name people in Hangul, which Kazusa only recognises from
  // a page's aliases (`local/korean-names.mjs`). Before the Gateway starts.
  try {
    const { added, skipped } = ensureKoreanNames();
    if (added.length)
      console.log(
        `[korean] Added Korean names to ${added.length} characters' wiki pages.`,
      );
    if (skipped.length)
      console.warn(
        `[korean] Couldn't add Korean names to: ${skipped.join(", ")}`,
      );
  } catch (error) {
    console.warn(`[korean] Couldn't add Korean names: ${error.message}`);
  }
  const watch = setInterval(() => {
    const now = check();
    if (now !== last) {
      report(now);
      if (now.startsWith("failed")) console.warn(`[korean] ${now}`);
    }
    last = now;
  }, POLL_MS);

  const dev = spawn(
    process.execPath,
    [path.join(ROOT, "scripts/dev.mjs"), ...process.argv.slice(2)],
    { cwd: ROOT, stdio: "inherit" },
  );
  // Ctrl+C reaches dev.mjs on its own; this only waits for it to finish.
  process.on("SIGINT", () => undefined);
  process.on("SIGTERM", () => dev.kill("SIGTERM"));
  dev.once("error", (error) => {
    console.error(`Couldn't start Kazusa: ${error.message}`);
    process.exit(1);
  });
  dev.once("exit", (code) => {
    clearInterval(watch);
    process.exit(code ?? 0);
  });
}
