#!/usr/bin/env node
/**
 * Kazusa on this PC and a phone at once (`start-kazusa-public.cmd`):
 * `local/start.mjs --public`, plus a Cloudflare quick tunnel to it.
 *
 * `--public` is Kazusa's own mode for a tunnel (`scripts/dev.mjs`): a built
 * frontend on loopback, where everyone watches and whoever signs in with the
 * Gateway token is the owner. A quick tunnel needs no account, but it gets a
 * new address at every start, so a sign-in on the phone never outlives a run.
 * So once the tunnel is up, this opens a page on this PC with a QR code of the
 * owner's sign-in link (`<address>/#owner=<token>`, read by Kazusa's own
 * `apps/web/features/setup/owner-link.tsx`): scan it and the phone is the
 * owner. The same page has a link that signs this PC's browser in, which even
 * the setup guide asks for in this mode. So when there is no tunnel (no
 * cloudflared, or it didn't get an address), the page still opens, with that
 * link alone.
 *
 * That page carries the token, so it is written to the temp folder, never into
 * this checkout (whose `local/` is backed up to a public branch), and removed
 * when Kazusa stops.
 *
 * Two things it guards:
 * - It only opens the tunnel once the frontend says it is in public mode. A
 *   local-mode frontend makes every visitor the owner and must never be put on
 *   the internet (`.agents/skills/kazusa/references/auth.md`).
 * - `next build`, which public mode runs at every start, rewrites the tracked
 *   `apps/web/next-env.d.ts` (`…/dev/types/…` becomes `…/types/…`), and any
 *   changed tracked file stops Settings > Updates. Nothing reads that file at
 *   run time, so it is put back as soon as the frontend is up.
 */
import { spawn, spawnSync } from "node:child_process";
import {
  createWriteStream,
  existsSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { connect } from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
/** Where `scripts/dev.mjs` keeps the Gateway token. */
const ENV_FILE = path.join(ROOT, "apps/kazusa/world/.state/.env");
/** `scripts/dev.mjs`'s `WEB_PORT`. */
const WEB_PORT = 3000;
const ORIGIN = `http://127.0.0.1:${WEB_PORT}`;
const NEXT_ENV = "apps/web/next-env.d.ts";
const EXE = process.platform === "win32" ? "cloudflared.exe" : "cloudflared";
/**
 * Where `start-kazusa-public.cmd` says cloudflared is, else whatever is on
 * PATH. Kept outside this checkout: it is a 56 MB download, not the kit's.
 */
const CLOUDFLARED = process.env.KAZUSA_CLOUDFLARED?.trim() || EXE;
const PAGE = path.join(os.tmpdir(), "kazusa-phone.html");
const LOG = path.join(os.tmpdir(), "kazusa-cloudflared.log");
const POLL_MS = 1500;
/** cloudflared names its address within seconds, or something is wrong. */
const TUNNEL_WAIT_MS = 45_000;

const say = (line) => console.log(`[phone] ${line}`);
const warn = (line) => console.warn(`[phone] ${line}`);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function isListening(port) {
  return new Promise((done) => {
    const socket = connect({ host: "127.0.0.1", port });
    socket.setTimeout(1000);
    socket.once("connect", () => (socket.destroy(), done(true)));
    socket.once("timeout", () => (socket.destroy(), done(false)));
    socket.once("error", () => done(false));
  });
}

/** The Gateway token, or undefined while there is none yet. */
export function gatewayToken(file = ENV_FILE) {
  if (!existsSync(file)) return undefined;
  const found = [
    ...readFileSync(file, "utf8").matchAll(/^OPENCLAW_GATEWAY_TOKEN=(.*)$/gm),
  ].at(-1)?.[1];
  return found?.trim().replace(/^(['"])(.*)\1$/, "$2") || undefined;
}

/** The quick tunnel's address in a line of cloudflared's log, if it has one. */
export function tunnelUrl(line) {
  return /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i.exec(line)?.[0];
}

/**
 * Whether the working copy of `next-env.d.ts` differs from the tracked one
 * only the way `next build` changes it. Anything else is left alone.
 */
export function onlyBuildRewrite(tracked, working) {
  const lf = (text) => text.replaceAll("\r\n", "\n");
  return (
    lf(tracked) !== lf(working) &&
    lf(tracked).replaceAll("/dev/types/", "/types/") === lf(working)
  );
}

function keepNextEnv() {
  try {
    const git = (args) =>
      spawnSync("git", ["-C", ROOT, ...args], { encoding: "utf8" });
    const tracked = git(["show", `HEAD:${NEXT_ENV}`]);
    if (tracked.status !== 0) return;
    const working = readFileSync(path.join(ROOT, NEXT_ENV), "utf8");
    if (!onlyBuildRewrite(tracked.stdout, working)) return;
    if (git(["checkout", "--", NEXT_ENV]).status === 0)
      say(
        `Put ${NEXT_ENV} back as Kazusa ships it (the build rewrote it), so Settings > Updates keeps working.`,
      );
  } catch {
    // Without git here nothing is lost but the self-update.
  }
}

/** True only for a frontend that treats a stranger as a visitor. */
async function isPublicMode() {
  try {
    const response = await fetch(`${ORIGIN}/kazusa/access`, {
      signal: AbortSignal.timeout(10_000),
    });
    const access = await response.json();
    return access.role === "visitor" && access.signIn === true;
  } catch {
    return false;
  }
}

const escapeHtml = (text) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );

/**
 * The page for this PC's browser: this PC's sign-in link, and, when there is
 * a tunnel (`url`), the phone's QR code and the address.
 */
export function phonePage({ url, token, qr }) {
  const here = token
    ? `http://localhost:${WEB_PORT}/#owner=${token}`
    : `http://localhost:${WEB_PORT}`;
  const phone = !url
    ? ""
    : `
  <div class="qr">${qr ?? `<code>${escapeHtml(token ? `${url}/#owner=${token}` : url)}</code>`}</div>
  <div class="row">
    <code id="url">${escapeHtml(url)}</code>
    <button type="button" id="copy">주소 복사</button>
  </div>`;
  const lead = !url
    ? "터널이 열리지 않아 지금은 이 PC에서만 열 수 있습니다. 아래 버튼을 누르면 소유자로 로그인된 채 열립니다."
    : token
      ? "폰 카메라로 QR을 찍으면 소유자로 로그인된 채 열립니다."
      : "폰 카메라로 QR을 찍으면 열립니다. 로그인 링크는 만들지 못했으니 Settings > Connection에서 Gateway 토큰으로 로그인하세요.";
  const notes = !url
    ? `
    <li>폰에서도 열려면 Kazusa를 껐다가 다시 켜 보세요. 터널 기록은 <strong>${escapeHtml(LOG)}</strong>에 있습니다.</li>
    <li>이 버튼은 소유자 로그인 링크입니다. 남에게 보내지 마세요.</li>`
    : `
    <li><strong>QR은 소유자 로그인 링크입니다.</strong> 남에게 보여 주지 마세요. 구경만 시키려면 위 주소만 알려 주면 됩니다.</li>
    <li>주소는 Kazusa를 켤 때마다 바뀝니다. 다시 켜면 이 페이지가 새 주소로 다시 열립니다.</li>
    <li>Kazusa를 끄면(실행 창에서 Ctrl+C) 이 주소도 함께 닫힙니다.</li>`;
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kazusa 열기</title>
<style>
  :root { color-scheme: light dark; --ink: #1c2430; --soft: #5b6777; --line: #d9dee6; --paper: #f6f7f9; --card: #fff; --accent: #2f6fde; }
  @media (prefers-color-scheme: dark) { :root { --ink: #e8ecf2; --soft: #9aa6b6; --line: #2c3542; --paper: #12161c; --card: #1a2029; --accent: #7aa7ff; } }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 32px 16px; background: var(--paper); color: var(--ink); font: 16px/1.6 "Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif; }
  main { width: min(440px, 100%); background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 28px; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  .lead { margin: 0 0 20px; color: var(--soft); }
  .qr { background: #fff; border-radius: 12px; padding: 12px; border: 1px solid var(--line); }
  .qr svg { display: block; width: 100%; height: auto; }
  .row { display: flex; gap: 8px; margin-top: 16px; }
  code { flex: 1; min-width: 0; padding: 9px 12px; border: 1px solid var(--line); border-radius: 10px; font: 13px/1.5 ui-monospace, Consolas, monospace; overflow-wrap: anywhere; }
  button, .open { border: 1px solid var(--line); border-radius: 10px; padding: 9px 14px; font: inherit; font-size: 14px; background: transparent; color: inherit; cursor: pointer; text-decoration: none; white-space: nowrap; }
  .open { display: block; margin-top: 12px; text-align: center; background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  ul { margin: 20px 0 0; padding-left: 20px; color: var(--soft); font-size: 14px; }
  li + li { margin-top: 6px; }
  strong { color: var(--ink); overflow-wrap: anywhere; }
</style>
</head>
<body>
<main>
  <h1>${url ? "폰에서 Kazusa 열기" : "Kazusa 열기"}</h1>
  <p class="lead">${lead}</p>${phone}
  <a class="open" href="${escapeHtml(here)}" target="_blank" rel="noreferrer">이 PC에서 열기</a>
  <ul>${notes}
  </ul>
</main>
<script>
  document.getElementById("copy")?.addEventListener("click", async (event) => {
    await navigator.clipboard.writeText(document.getElementById("url").textContent);
    event.target.textContent = "복사됨";
  });
</script>
</body>
</html>
`;
}

async function qrSvg(text) {
  try {
    // Not Kazusa's own dependency, only one of its dependencies', so it may
    // go away: the page then shows the link as text.
    const { default: QRCode } = await import("qrcode");
    return await QRCode.toString(text, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 1,
    });
  } catch {
    return undefined;
  }
}

function openInBrowser(file) {
  const [command, ...args] =
    process.platform === "win32"
      ? ["cmd", "/c", "start", "", file]
      : process.platform === "darwin"
        ? ["open", file]
        : ["xdg-open", file];
  spawn(command, args, { stdio: "ignore", windowsHide: true }).once(
    "error",
    () => warn(`Open this page yourself: ${file}`),
  );
}

/** Writes and opens the page: with the tunnel's address, or for this PC alone. */
async function showPage(url) {
  const token = gatewayToken();
  const qr = url
    ? await qrSvg(token ? `${url}/#owner=${token}` : url)
    : undefined;
  writeFileSync(PAGE, phonePage({ url, token, qr }), { mode: 0o600 });
  if (url) {
    say(`Tunnel is up: ${url}`);
    say(
      token
        ? "Opened a page with a QR code that signs your phone in. Keep the QR to yourself."
        : "Opened a page with a QR code for your phone. Sign in there with the Gateway token.",
    );
  } else
    say(
      "Opened a page with a link that signs this PC's browser in. No tunnel, so no phone this time.",
    );
  say(`The page again: ${PAGE}`);
  openInBrowser(PAGE);
}

/**
 * Starts cloudflared and shows the page once it names its address, or the
 * page for this PC alone when it won't.
 */
function startTunnel() {
  const log = createWriteStream(LOG);
  const child = spawn(
    CLOUDFLARED,
    ["tunnel", "--no-autoupdate", "--url", ORIGIN],
    { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], windowsHide: true },
  );
  let shown = false;
  let rest = "";
  const show = (url) => {
    if (shown || stopping) return;
    shown = true;
    clearTimeout(late);
    showPage(url).catch((error) =>
      warn(`Couldn't open the page: ${error.message}`),
    );
  };
  const read = (chunk) => {
    log.write(chunk);
    const lines = (rest + chunk).split(/\r?\n/);
    rest = lines.pop() ?? "";
    for (const line of lines) {
      const url = tunnelUrl(line);
      if (url) show(url);
    }
  };
  child.stdout.setEncoding("utf8").on("data", read);
  child.stderr.setEncoding("utf8").on("data", read);
  const late = setTimeout(() => {
    warn(`No tunnel address yet. cloudflared's log: ${LOG}`);
    show(undefined);
  }, TUNNEL_WAIT_MS);
  child.once("error", (error) => {
    warn(
      error.code === "ENOENT"
        ? `No cloudflared at ${CLOUDFLARED}: get it from https://github.com/cloudflare/cloudflared/releases. Kazusa runs on, for this PC only.`
        : `Couldn't start cloudflared: ${error.message}`,
    );
    show(undefined);
  });
  child.once("exit", (code) => {
    clearTimeout(late);
    log.end();
    if (stopping) return;
    if (shown)
      warn(
        `The tunnel stopped${code === null ? "" : ` (${code})`}, so the phone's address is gone. Its log: ${LOG}. Start Kazusa again for a new one.`,
      );
    else {
      warn(
        `cloudflared stopped${code === null ? "" : ` (${code})`} before it had an address. Its log: ${LOG}`,
      );
      show(undefined);
    }
  });
  return child;
}

let stopping = false;

// Only when started, not when a test imports it.
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (await isListening(WEB_PORT)) {
    console.error(
      `[phone] Something already answers on port ${WEB_PORT}, most likely Kazusa itself. Stop it first (Ctrl+C in its window, then wait), and start this again.`,
    );
    process.exit(1);
  }

  const kazusa = spawn(
    process.execPath,
    [path.join(HERE, "start.mjs"), "--public", ...process.argv.slice(2)],
    { cwd: ROOT, stdio: "inherit" },
  );
  let tunnel;
  // Ctrl+C reaches Kazusa and cloudflared on its own; this only waits.
  process.on("SIGINT", () => {
    stopping = true;
  });
  process.on("SIGTERM", () => {
    stopping = true;
    kazusa.kill("SIGTERM");
  });
  kazusa.once("error", (error) => {
    console.error(`Couldn't start Kazusa: ${error.message}`);
    process.exit(1);
  });
  kazusa.once("exit", (code) => {
    stopping = true;
    tunnel?.kill();
    rmSync(PAGE, { force: true });
    process.exit(code ?? 0);
  });

  // The frontend goes down and comes back when Kazusa updates itself, with
  // a new build each time.
  let up = false;
  let refused = false;
  while (!stopping) {
    const now = await isListening(WEB_PORT);
    if (now && !up) {
      keepNextEnv();
      if (!tunnel && !refused) {
        if (await isPublicMode()) tunnel = startTunnel();
        else {
          refused = true;
          warn(
            "The frontend didn't answer as a public-mode one, so no tunnel was opened. Kazusa runs on, for this PC only.",
          );
        }
      }
    }
    up = now;
    await sleep(POLL_MS);
  }
}
