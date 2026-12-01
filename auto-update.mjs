import { execFile } from "node:child_process";
import { realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { newer, readJSON, version, writeJSON } from "./storage.mjs";

const repo = "sabercomo/magpie-workbuddy-plus", name = "magpie-workbuddy-plus";
const spec = "github:" + repo, api = "https://api.github.com/repos/" + repo;
const sha = /^[a-f0-9]{40}$/, tag = /^v\d+\.\d+\.\d+$/;
const PERIOD = 60 * 60_000;

function installed(host, root, managed) {
  try {
    if (!host || !isAbsolute(host) || realpathSync(join(host, "plugins", "node_modules", name)) !== realpathSync(root)) return;
    const plugins = readJSON(join(host, "plugins.json")).plugins.filter(e => e.spec?.split("#")[0] === spec || e.spec?.split("#")[0] === repo);
    if (plugins.length !== 1 || plugins[0].off) return;
    const [source, ref] = plugins[0].spec.split("#");
    if (ref !== undefined && !(sha.test(ref) && managed.includes(ref))) return;
    const dep = readJSON(join(host, "plugins", "package.json")).dependencies?.[name];
    if (![plugins[0].spec, ref ? spec + "#" + ref : spec, ref ? repo + "#" + ref : repo].includes(dep)) return;
    return { source, ref };
  } catch {}
}

export function createAutoUpdater(runner, root, {
  fetcher = fetch, command = promisify(execFile), now = Date.now, mine = version
} = {}) {
  const host = runner.hostConfig, pinFile = join(runner.dir, "auto-update.json");
  const pins = () => { try { const value = readJSON(pinFile); return Array.isArray(value) ? value.filter(x => typeof x === "string" && sha.test(x)) : []; } catch { return []; } };
  let inFlight = false, due = 0, candidate;
  async function json(url, options = {}) {
    const response = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(10_000), ...options });
    if (!response.ok) throw new Error("更新源暂时不可用");
    return response.json();
  }
  async function latest() {
    const release = await json(api + "/releases/latest");
    if (!tag.test(release.tag_name) || release.draft !== false || release.prerelease !== false || !newer(release.tag_name.slice(1), mine)) return;
    let object = (await json(api + "/git/ref/tags/" + release.tag_name)).object;
    if (object?.type === "tag" && sha.test(object.sha)) object = (await json(api + "/git/tags/" + object.sha)).object;
    if (object?.type !== "commit" || !sha.test(object.sha)) throw new Error("无法核对发布版本");
    const manifest = await json(api + "/contents/package.json?ref=" + object.sha, { headers: { Accept: "application/vnd.github.raw+json" } });
    if (manifest.name !== name || manifest.version !== release.tag_name.slice(1)) throw new Error("发布版本不匹配");
    return object.sha;
  }
  return async function check() {
    if (inFlight || runner.config().autoUpdate !== true || runner.working()) return;
    const previous = installed(host, root, pins());
    if (!previous) return;
    const bin = runner.magpie();
    if (!bin) return;
    inFlight = true;
    try {
      if (now() >= due) {
        due = now() + PERIOD;
        candidate = undefined;
        candidate = await latest();
      }
      if (!candidate || runner.config().autoUpdate !== true || runner.working()) return;
      // Re-read the registration after the network requests. An explicit pin,
      // plugin removal or disable while checking must not be overwritten.
      const current = installed(host, root, pins());
      if (!current || current.source !== previous.source || current.ref !== previous.ref) return;
      if (!/^\d+\.\d+\.\d+$/.test(mine) || readJSON(join(root, "package.json")).version !== mine) return;
      const target = candidate;
      candidate = undefined; // On failure let the next scheduled check retry.
      runner.autoUpdating = true;
      try {
        // Record both pins before Magpie reloads the plugin. An explicit pin
        // not written by Plus will still be respected on subsequent checks.
        writeJSON(pinFile, [...new Set([current.ref, target].filter(Boolean))]);
        await command(bin, ["plugin", "add", spec + "#" + target], {
          windowsHide: true, timeout: 4 * 60_000, maxBuffer: 1024 * 1024,
          ...(basename(host) === "magpie" ? { env: { ...process.env, XDG_CONFIG_HOME: dirname(host) } } : {})
        });
      } finally { runner.autoUpdating = false; }
    } finally { inFlight = false; }
  };
}
