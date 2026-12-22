#!/usr/bin/env node
/**
 * This PC's way into Kazusa, behind `start-kazusa.cmd` (this PC only) and
 * `start-kazusa-public.cmd` (this PC and a phone) one folder up.
 *
 * Kazusa itself is not part of this kit: the first start clones it from its
 * own repository into `kazusa/` beside this folder, as its README says to, so
 * it stays a plain checkout of `main` that Settings > Updates can update.
 * Then this kit's `local/` (Korean lines, the phone launcher) is laid over
 * it. Files already there are never overwritten, so what is edited in
 * `kazusa/local/` stays; only files the kit has gained since are added.
 * `local/` is listed in the checkout's `.git/info/exclude`, never tracked.
 *
 * After that it only hands over: `local/start.mjs` or `local/public.mjs`.
 */
import { spawn, spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const KIT = path.dirname(fileURLToPath(import.meta.url));
const BASE = path.resolve(KIT, "..");
const APP = path.join(BASE, "kazusa");
const REPO = "https://github.com/f1yingbanana/kazusa.git";
const EXCLUDED = "/local/";

function fail(message) {
  console.error(`\n[설치] ${message}\n`);
  process.exit(1);
}
const say = (message) => console.log(`[설치] ${message}`);

/** `scripts/dev.mjs`'s own rule, checked here so the reason is in Korean. */
function requireSupportedNode() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if ((major === 24 && minor >= 16) || (major === 26 && minor >= 1)) return;
  if (major > 26) return;
  fail(
    `Kazusa는 Node.js 24.16 이상(24.x) 또는 26.1 이상이 필요한데, 지금은 ${process.version}입니다. 이 폴더의 node 폴더가 온전한지 확인해 주세요.`,
  );
}

function requireGit() {
  const git = spawnSync("git", ["--version"], { encoding: "utf8" });
  if (git.status === 0) return;
  fail(
    "Git을 찾지 못했습니다. tools\\git 폴더가 온전한지 확인하거나, https://git-scm.com 에서 Git for Windows를 설치한 뒤 다시 실행해 주세요.",
  );
}

function ensureKazusa() {
  if (existsSync(path.join(APP, ".git"))) return;
  if (existsSync(APP) && readdirSync(APP).length)
    fail(
      `${APP} 폴더에 Kazusa가 아닌 다른 것이 들어 있습니다. 폴더를 비우거나 옮긴 뒤 다시 실행해 주세요.`,
    );
  say("Kazusa를 내려받습니다.");
  const clone = spawnSync("git", ["clone", REPO, APP], { stdio: "inherit" });
  if (clone.status !== 0)
    fail(
      "Kazusa를 내려받지 못했습니다. 인터넷 연결을 확인하고 다시 실행해 주세요.",
    );
}

function layKit() {
  cpSync(path.join(KIT, "local"), path.join(APP, "local"), {
    recursive: true,
    force: false,
    errorOnExist: false,
  });
  const info = path.join(APP, ".git", "info");
  const file = path.join(info, "exclude");
  const listed =
    existsSync(file) &&
    readFileSync(file, "utf8")
      .split(/\r?\n/)
      .some((line) => line.trim() === EXCLUDED);
  if (listed) return;
  mkdirSync(info, { recursive: true });
  appendFileSync(
    file,
    `\n# This PC's kit (Korean lines, the phone launcher). Never tracked, so\n# Settings > Updates keeps working.\n${EXCLUDED}\n`,
  );
}

/**
 * `scripts/dev.mjs` installs what's missing itself, but `local/start.mjs`
 * imports one of Kazusa's dependencies (`yaml`, in `korean-names.mjs`) before
 * it gets there. So a checkout with nothing installed is installed here, the
 * way `dev.mjs` does it.
 */
function ensureDependencies() {
  if (existsSync(path.join(APP, "node_modules", "yaml"))) return;
  say(
    "처음 실행입니다. 설치와 빌드에 10~20분쯤 걸릴 수 있습니다. 이 창을 닫지 말고 기다려 주세요.",
  );
  say("Kazusa에 필요한 것들을 설치합니다.");
  const install = spawnSync("npm", ["ci", "--no-audit", "--no-fund"], {
    cwd: APP,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (install.status !== 0)
    fail(
      "설치가 끝나지 못했습니다. 위에 나온 오류를 확인하고, 인터넷 연결이 괜찮다면 다시 실행해 주세요.",
    );
}

const [mode, ...rest] = process.argv.slice(2);
if (mode !== "local" && mode !== "public")
  fail("start-kazusa.cmd 또는 start-kazusa-public.cmd로 실행해 주세요.");

requireSupportedNode();
requireGit();
ensureKazusa();
layKit();

const script = path.join(
  APP,
  "local",
  mode === "public" ? "public.mjs" : "start.mjs",
);
if (process.env.KAZUSA_KIT_DRYRUN) {
  say(`(dry run) ${script} ${rest.join(" ")}`);
  process.exit(0);
}
ensureDependencies();
say(
  mode === "public"
    ? "Kazusa를 켭니다 (이 PC + 폰). 준비되면 브라우저에 QR 페이지가 열립니다."
    : "Kazusa를 켭니다 (이 PC 전용). 준비되면 http://localhost:3000 을 엽니다.",
);
say("끌 때는 이 창에서 Ctrl+C를 한 번 누르고 기다립니다.");

const child = spawn(process.execPath, [script, ...rest], {
  cwd: APP,
  stdio: "inherit",
});
// Ctrl+C reaches Kazusa on its own; this only waits for it to finish.
process.on("SIGINT", () => undefined);
process.on("SIGTERM", () => child.kill("SIGTERM"));
child.once("error", (error) => fail(`Kazusa를 켜지 못했습니다: ${error.message}`));
child.once("exit", (code) => process.exit(code ?? 0));
