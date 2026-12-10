import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const name = "magpie-workbuddy-plus";
const registry = "https://registry.npmjs.org";
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const integrityPattern = /^sha512-[A-Za-z0-9+/]{86}==$/;
const registryOptions = () => ({ redirect: "error", signal: AbortSignal.timeout(15_000) });

export async function checkNpmArtifact(version, integrity, fetcher = fetch) {
  if (!versionPattern.test(version) || !integrityPattern.test(integrity)) throw new Error("invalid release version or integrity");
  const base = registry + "/" + name;
  const manifest = await fetcher(base + "/" + version, registryOptions());
  if (manifest.status === 404) { await manifest.body?.cancel(); return "pending"; }
  if (!manifest.ok) throw new Error(`npm manifest returned HTTP ${manifest.status}`);
  const data = await manifest.json(), url = base + "/-/" + name + "-" + version + ".tgz";
  if (data.name !== name || data.version !== version || data.dist?.tarball !== url) {
    throw new Error("npm reported an unexpected package or canonical tarball URL");
  }
  if (data.dist.integrity !== integrity) throw new Error("npm package differs from the release archive");
  const pkg = await fetcher(url, registryOptions());
  if (pkg.status === 404) { await pkg.body?.cancel(); return "pending"; }
  if (!pkg.ok || !pkg.body) throw new Error(`canonical npm tarball returned HTTP ${pkg.status}`);
  const hash = createHash("sha512");
  for await (const chunk of pkg.body) hash.update(chunk);
  if ("sha512-" + hash.digest("base64") !== integrity) throw new Error("npm tarball integrity mismatch");
  return "verified";
}

export async function waitForNpmInstall(version, integrity, { fetcher = fetch, install, sleep = delay, attempts = 32 }) {
  for (let i = 0; i < attempts; i++) {
    if (await checkNpmArtifact(version, integrity, fetcher) === "verified" && await install(version)) return;
    if (i + 1 < attempts) await sleep(15_000);
  }
  throw new Error(`npm ${version} is still not normally installable; keeping latest unchanged`);
}

export async function readNpmLatest(fetcher = fetch) {
  const response = await fetcher(registry + "/-/package/" + name + "/dist-tags", registryOptions());
  if (!response.ok) throw new Error(`npm dist-tags returned HTTP ${response.status}`);
  const { latest } = await response.json();
  if (!versionPattern.test(latest)) throw new Error("npm latest is not a stable version");
  return latest;
}

export async function promoteNpmLatest(version, { latest = readNpmLatest, setLatest, sleep = delay, attempts = 12 }) {
  if (!versionPattern.test(version)) throw new Error("invalid stable release version");
  const candidate = version.split(".").map(BigInt);
  const check = current => {
    if (!versionPattern.test(current)) throw new Error("npm latest is not a stable version");
    const stable = current.split(".").map(BigInt);
    const i = stable.findIndex((part, j) => part !== candidate[j]);
    if (i !== -1 && stable[i] > candidate[i]) throw new Error(`npm latest ${current} is already newer than ${version}`);
    return current === version;
  };
  if (check(await latest())) return;
  await setLatest(version);
  for (let i = 0; i < attempts; i++) {
    if (check(await latest())) return;
    if (i + 1 < attempts) await sleep(10_000);
  }
  throw new Error(`npm latest has not confirmed ${version}; do not republish`);
}

function installWithBun(bun, version) {
  const dir = mkdtempSync(join(tmpdir(), "wbplus-npm-install-"));
  try {
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "wbplus-install-check", private: true }));
    try {
      execFileSync(bun, ["add", name + "@" + version, "--registry", registry, "--ignore-scripts"], {
        cwd: dir, env: { ...process.env, BUN_INSTALL_CACHE_DIR: join(dir, "cache") },
        timeout: 40_000, stdio: ["ignore", "inherit", "inherit"]
      });
    } catch { return false; }
    const pkg = JSON.parse(readFileSync(join(dir, "node_modules", name, "package.json"), "utf8"));
    if (pkg.name !== name || pkg.version !== version) throw new Error("Bun installed a different package");
    return true;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, tag, integrity, bun, ...extra] = process.argv.slice(2), version = tag?.slice(1);
  if (tag !== "v" + version || !versionPattern.test(version) || extra.length) throw new Error("expected a stable vX.Y.Z release tag");
  if (mode === "verify" && bun) {
    await waitForNpmInstall(version, integrity, { install: v => installWithBun(bun, v) });
    console.log(`Verified canonical tarball and normal Bun install of ${name}@${version}`);
  } else if (mode === "promote" && process.env.GITHUB_ACTIONS === "true" && !integrity) {
    await promoteNpmLatest(version, { setLatest: v => execFileSync("npm", [
      "dist-tag", "add", name + "@" + v, "latest", "--registry", registry
    ], { stdio: "inherit", timeout: 45_000 }) });
    console.log(`Verified npm latest=${version}`);
  } else {
    throw new Error("usage: npm-release-gate.mjs verify TAG INTEGRITY BUN; promotion runs only in GitHub Actions");
  }
}
