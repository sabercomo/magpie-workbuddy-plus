import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAutoUpdater } from "../auto-update.mjs";
import { readJSON, settle, validateConfig, writeJSON, defaults } from "../storage.mjs";

const repo = "sabercomo/magpie-workbuddy-plus", name = "magpie-workbuddy-plus";
const target = "c".repeat(40);

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "wb-update-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const host = join(dir, "magpie"), root = join(host, "plugins", "node_modules", name);
  const register = (spec, off = false) => {
    writeJSON(join(host, "plugins.json"), { plugins: [{ spec, off }] });
    writeJSON(join(host, "plugins", "package.json"), { dependencies: { [name]: spec } });
  };
  register(repo);
  writeJSON(join(root, "package.json"), { name, version: "0.8.22" });
  const env = { on: true, busy: false, time: 1, release: { tag_name: "v0.8.23", draft: false, prerelease: false }, manifest: { name, version: "0.8.23" }, urls: [], commands: [] };
  const runner = { dir, hostConfig: host, config: () => ({ autoUpdate: env.on }), working: () => env.busy, magpie: () => "/fixture/magpie" };
  const make = (extra = {}) => createAutoUpdater(runner, root, {
    mine: "0.8.22", now: () => env.time,
    fetcher: async (url, opts) => {
      assert.equal(opts.redirect, "error");
      assert.ok(opts.signal instanceof AbortSignal);
      assert.ok(url.startsWith("https://api.github.com/repos/" + repo + "/"));
      env.urls.push(url);
      if (url.endsWith("/releases/latest")) return Response.json(env.release);
      if (url.endsWith("/git/ref/tags/v0.8.23")) return Response.json({ object: { type: "commit", sha: target } });
      assert.ok(url.endsWith("package.json?ref=" + target));
      return Response.json(env.manifest);
    },
    command: async (bin, args, opts) => {
      assert.equal(runner.autoUpdating, true);
      env.commands.push({ bin, args, timeout: opts.timeout });
    }, ...extra
  });
  return { env, runner, register, make, root };
}

test("old configurations opt out and keep their existing schedules", () => {
  const saved = { ...defaults, schedules: { ...defaults.schedules, daily: ["07:12"] } };
  delete saved.autoUpdate;
  assert.equal(settle(saved).autoUpdate, false);
  assert.deepEqual(settle(saved).schedules.daily, ["07:12"]);
  assert.throws(() => validateConfig({ ...defaults, autoUpdate: "true" }), /自动更新开关无效/);
});

test("auto-update ignores disabled, manually pinned and non-Magpie installs", async t => {
  const { env, make, register, runner } = fixture(t);
  const check = make();
  env.on = false; await check();
  env.on = true; env.busy = true; await check();
  env.busy = false;
  for (const [spec, off] of [[repo, true], [repo + "#v0.8.22"], [repo + "#" + "a".repeat(40)], ["/tmp/local-plus"], ["other/fork"]]) {
    register(spec, off);
    await check();
  }
  register(repo);
  runner.hostConfig = undefined;
  await make()();
  assert.deepEqual(env.urls, []);
  assert.deepEqual(env.commands, []);
});

test("install only the immutable stable release of Plus, at most once per check", async t => {
  const { env, runner, make } = fixture(t);
  const check = make();
  await Promise.all([check(), check()]);
  await check();
  assert.equal(env.urls.length, 3);
  assert.deepEqual(env.commands, [{ bin: "/fixture/magpie", args: ["plugin", "add", "github:" + repo + "#" + target], timeout: 240000 }]);
  assert.deepEqual(readJSON(join(runner.dir, "auto-update.json")), [target]);
  assert.equal(runner.autoUpdating, false);
});

test("no installation for draft, prerelease, wrong repo manifest, or a version not newer", async t => {
  const { env, make } = fixture(t);
  const original = env.release;
  for (const patch of [{ draft: true }, { prerelease: true }, { tag_name: "v0.8.22" }, { tag_name: "v0.8.23;other" }]) {
    env.release = { ...original, ...patch }; await make()();
  }
  env.release = original;
  env.manifest.name = "another-plugin";
  await assert.rejects(make()(), /发布版本不匹配/);
  assert.deepEqual(env.commands, []);
});

test("waits for newly queued jobs and rechecks opt-out before installation", async t => {
  const { env, make, register } = fixture(t);
  const ordinary = make;
  // At the last read of the candidate, an already accepted job starts.
  const check = ordinary({ fetcher: async url => {
    if (url.endsWith("/releases/latest")) return Response.json(env.release);
    if (url.includes("/git/ref/")) return Response.json({ object: { type: "commit", sha: target } });
    env.busy = true; return Response.json(env.manifest);
  } });
  await check();
  assert.deepEqual(env.commands, []);
  env.busy = false;
  env.on = false; await check();
  assert.deepEqual(env.commands, []);
  env.on = true;
  register(repo + "#v0.8.22"); await check();
  assert.deepEqual(env.commands, []);
  register(repo); await check();
  assert.equal(env.commands.length, 1);
});

test("an installation failure releases the job gate and tries again only at the next check", async t => {
  const { env, runner, register, make } = fixture(t);
  const previous = "d".repeat(40);
  register("github:" + repo + "#" + previous);
  writeJSON(join(runner.dir, "auto-update.json"), [previous]);
  let attempts = 0;
  const check = make({ command: async () => { attempts++; throw new Error("install failed"); } });
  await assert.rejects(check(), /install failed/);
  assert.equal(runner.autoUpdating, false);
  assert.deepEqual(readJSON(join(runner.dir, "auto-update.json")), [previous, target]);
  await check();
  assert.equal(attempts, 1);
  env.time += 60 * 60_000;
  await assert.rejects(check(), /install failed/);
  assert.equal(attempts, 2);
});
