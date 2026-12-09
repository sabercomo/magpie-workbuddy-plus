import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { connect, createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const image = "ghcr.io/yetone/magpie@sha256:d4d808722985d20deb0d08f8aa5c9b226ab260b1886930f6d63663129970ffa6";
const bunDigest = "04778f1f42399a69d086853e9c7af4acf574b2f21a43d0dc673853d8b84a2923";
const linuxCiBunDigest = "f05d28a3862f4b84395c7fa32480b835dd47482e80b7e7a49a115227f0c06083";

function forward(port) {
  const socket = connect({ host: "127.0.0.1", port });
  process.stdin.pipe(socket);
  socket.pipe(process.stdout);
  socket.on("error", () => { process.exitCode = 1; process.stdin.destroy(); });
  socket.on("close", () => process.stdin.destroy());
}

function synthetic() {
  const localFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const { hostname, pathname } = new URL(url);
    if (hostname === "127.0.0.1" || hostname === "localhost") return localFetch(url, init);
    if (/\/(report|accept|claim|redeem|open|depart|draw|checkin)$/.test(pathname) && init?.method === "POST") {
      throw new Error("unexpected upstream write in sidebar fixture");
    }
    const data = pathname.endsWith("/growth/tasks") ? { tasks: [] } :
      pathname.endsWith("/v3/config") ? { agents: [], models: [] } :
      /get-user-(daily-usage|request-usage)$/.test(pathname) ? { data: [] } : {};
    return Response.json({ code: 0, data });
  };
}

function textCommand(bin, args, options = {}) {
  return execFileSync(bin, args, { encoding: "utf8", timeout: 60_000, ...options }).trim();
}

async function tunnel(args, port, servers, children) {
  const server = createServer(socket => {
    const child = spawn("docker", [...args, "/tmp/bun", "/tmp/sidebar-fixture.mjs", "--forward", String(port)],
      { stdio: ["pipe", "pipe", "ignore"] });
    children.add(child);
    socket.pipe(child.stdin);
    child.stdout.pipe(socket);
    child.stdin.on("error", () => socket.destroy());
    child.on("error", () => socket.destroy());
    child.once("close", () => { children.delete(child); socket.end(); });
    socket.once("close", () => child.kill());
    socket.on("error", () => child.kill());
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  servers.push(server);
  return "http://127.0.0.1:" + server.address().port;
}

async function visit(chromium, chrome, web, panel, key) {
  const browser = await chromium.launch({ executablePath: chrome, args: ["--disable-background-networking"] });
  try {
    const ctx = await browser.newContext();
    await ctx.route("**/*", r => [web, panel].includes(new URL(r.request().url()).origin) ? r.continue() : r.abort());
    const page = await ctx.newPage(), errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(web + "/?k=" + key, { waitUntil: "domcontentloaded", timeout: 20_000 });
    await page.getByText("WorkBuddy Plus", { exact: true }).first().click({ timeout: 15_000 });
    const iframe = page.locator("iframe.plugin-frame").first(), frame = iframe.contentFrame();
    await frame.locator(".wb-realm-kpis").first().waitFor({ timeout: 30_000 });
    assert.equal(await iframe.getAttribute("sandbox"), "allow-scripts");
    assert.equal(await frame.locator("body").evaluate(() => {
      try { void localStorage; return false; } catch (e) { return e.name === "SecurityError"; }
    }), true);
    await frame.locator("#open-settings").click();
    await frame.locator('input[name=spread]').fill("13");
    await frame.locator("#save-settings").click();
    await frame.getByText("已保存设置。", { exact: true }).waitFor({ timeout: 25_000 });
    assert.equal(await frame.locator("#settings").isVisible(), true);
    assert.equal(await frame.locator('input[name=spread]').inputValue(), "13");
    const status = async () => (await ctx.request.get(panel + "/api/status")).json();
    assert.equal((await status()).config.spread, 13);

    await frame.locator("#close-settings").click();
    await frame.locator(".wb-top-nav [data-tab=tasks]").click();
    await frame.locator("body").evaluate(() => { globalThis.testFrameBeforeRequest = true; });
    await frame.locator(".wb-task-sweep").click();
    await frame.locator("#request-status[data-phase=accepted]").waitFor({ timeout: 25_000 });
    assert.equal(await frame.locator("body").getAttribute("data-wb-tab"), "tasks");
    assert.equal(await frame.locator("body").evaluate(() => globalThis.testFrameBeforeRequest), undefined);
    assert.equal((await status()).jobs.filter(j => j.actions.includes("sweep")).length, 1);

    const standalone = await ctx.newPage();
    await standalone.goto(panel, { waitUntil: "domcontentloaded", timeout: 20_000 });
    await standalone.locator(".wb-top-nav [data-tab=tasks]").click({ timeout: 15_000 });
    await standalone.reload({ waitUntil: "domcontentloaded" });
    await standalone.locator("body[data-wb-tab=tasks]").waitFor({ timeout: 20_000 });
    assert.deepEqual(errors, []);
    return ["save-in-settings", "task-reload", "standalone-tab"];
  } finally {
    await browser.close();
  }
}

async function main([source, dir, mode]) {
  assert.ok(mode === undefined || mode === "--linux-ci", "unknown fixture mode");
  const linuxCi = mode === "--linux-ci";
  if (linuxCi) assert.ok(process.platform === "linux" && process.arch === "x64",
    "Linux CI fixture requires a Linux x64 host");
  const { WBPLUS_MAINTENANCE_BUN: bun, WBPLUS_MAINTENANCE_PLAYWRIGHT: playwright,
    WBPLUS_MAINTENANCE_CHROME: chrome, WBPLUS_MAINTENANCE_DOCKER_CONTEXT: context } = process.env;
  assert.ok(source && dir && bun && playwright && chrome, "isolated Magpie fixture prerequisites are missing");
  const binary = readFileSync(bun), stagedBun = join(dir, "fixture-bun");
  assert.equal(createHash("sha256").update(binary).digest("hex"), linuxCi ? linuxCiBunDigest : bunDigest, "unexpected fixture Bun executable");
  writeFileSync(stagedBun, binary);
  chmodSync(stagedBun, 0o755);
  const { chromium } = createRequire(import.meta.url)(playwright);
  const [pkg] = JSON.parse(textCommand("npm", ["pack", "--ignore-scripts", "--json", "--pack-destination", dir], { cwd: source }));
  const name = "wbplus-sidebar-fixture-" + randomBytes(6).toString("hex"), key = randomBytes(16).toString("hex");
  const dockerArgs = context ? ["--context", context] : [];
  const docker = (...args) => textCommand("docker", [...dockerArgs, ...args]);
  const exec = (...args) => docker("exec", name, ...args);
  const servers = [], children = new Set();
  docker("run", "--detach", "--rm", "--pull=never", "--network", "none",
    ...(linuxCi ? ["--platform", "linux/amd64", "--cap-drop=ALL", "--security-opt=no-new-privileges:true"] : []),
    "--name", name, "--entrypoint", "/bin/sh",
    "-e", "HOME=/tmp/home", "-e", "XDG_CONFIG_HOME=/tmp/config", "-e", "XDG_CACHE_HOME=/tmp/cache",
    "-e", "XDG_STATE_HOME=/tmp/state", "-e", "XDG_DATA_HOME=/tmp/data", "-e", "MAGPIE_ADDR=127.0.0.1:3425",
    "-e", "MAGPIE_WEB_KEY=" + key, "-e", "WORKBUDDY_PLUS_DIR=/tmp/wbdata", "-e", "WORKBUDDY_PLUS_PORT=4389",
    "-e", "WORKBUDDY_PLUS_MAGPIE_DIR=/tmp/config/magpie",
    "-e", "PATH=/tmp:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin", image, "-c", "sleep 240");
  try {
    docker("cp", join(dir, pkg.filename), name + ":/tmp/plugin.tgz");
    docker("cp", stagedBun, name + ":/tmp/bun");
    docker("cp", fileURLToPath(import.meta.url), name + ":/tmp/sidebar-fixture.mjs");
    exec("/tmp/bun", "/tmp/sidebar-fixture.mjs", "--seed");
    exec("tar", "-xzf", "/tmp/plugin.tgz", "--strip-components=1", "-C", "/tmp/magpie-workbuddy-plus");
    docker("exec", "-d", name, "sh", "-c", "exec /tmp/bun --preload /tmp/sidebar-fixture.mjs /tmp/magpie-workbuddy-plus/server.mjs > /tmp/plus.log 2>&1");
    exec("/magpie", "plugin", "add", "/tmp/magpie-workbuddy-plus");
    exec("/magpie", "plugin", "options", "magpie-workbuddy-plus", '{"port":4389}');
    docker("exec", "-d", name, "sh", "-c", "exec /magpie serve --web=127.0.0.1:3430 > /tmp/web.log 2>&1");
    const web = await tunnel([...dockerArgs, "exec", "-i", name], 3430, servers, children);
    const panel = await tunnel([...dockerArgs, "exec", "-i", name], 4389, servers, children);
    let ready = false, failure = null;
    for (let i = 0; i < 25 && !ready; i++) {
      try {
        const response = await fetch(web, { signal: AbortSignal.timeout(1500), redirect: "manual" });
        ready = true;
        await response.body?.cancel();
      } catch (e) { failure = e.cause?.code ?? e.name; }
      if (!ready) await delay(400);
    }
    if (!ready) {
      console.error("Fixture loopback:", failure, exec("tail", "-12", "/tmp/web.log").replaceAll(key, "[fixture key]"));
      throw new Error("isolated Magpie web host did not start");
    }
    console.log(JSON.stringify(await visit(chromium, chrome, web, panel, key)));
  } finally {
    for (const server of servers) server.close();
    for (const child of children) child.kill();
    docker("stop", "-t", "2", name);
  }
}

async function seed() {
  const { mkdirSync, symlinkSync, writeFileSync } = await import("node:fs");
  const root = "/tmp/config/magpie";
  for (const p of ["/tmp/home", "/tmp/magpie-workbuddy-plus", "/tmp/wbdata"]) mkdirSync(p, { recursive: true });
  for (const version of ["1.4.2", "1.4.5"]) {
    const dir = root + "/runtimes/bun/" + version;
    mkdirSync(dir, { recursive: true });
    symlinkSync("/tmp/bun", dir + "/magpie-bun");
  }
  writeFileSync(root + "/plugin-auth.json", JSON.stringify({
    "workbuddy#fixture": { type: "oauth", uid: "fixture", accountId: "Fixture", access: "fake-fixture-only", expires: Date.now() + 8640000 },
  }));
  writeFileSync("/tmp/wbdata/config.json", JSON.stringify({ enabled: false, intlEnabled: false, timezone: "Asia/Shanghai", magpieDir: root }));
}

const entry = fileURLToPath(import.meta.url);
if (process.argv[1] === entry) {
  if (process.argv[2] === "--forward") forward(Number(process.argv[3]));
  else if (process.argv[2] === "--seed") await seed();
  else await main(process.argv.slice(2));
} else if (entry === "/tmp/sidebar-fixture.mjs") synthetic();
