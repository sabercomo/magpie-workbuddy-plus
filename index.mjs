import { execFile, spawn } from "node:child_process";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { appendFileSync, closeSync, openSync, mkdirSync, readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import { dataDir, newer, publicConfig, version } from "./storage.mjs";
import { proxyEnvironment } from "./network.mjs";
import { answering, portTaken } from "./server.mjs";
import { actions } from "./engine.mjs";
import { writePage } from "./board.mjs";
import { hostTick, startSync } from "./sync/host.mjs";
import { envLocale, error as i18nError, hostLocale, localizeError, localizeText, localizeView, text as translate } from "./i18n.mjs";

// The service's port: the plugin option "port" (set with `magpie plugin options`,
// since Magpie starts plugins with no environment of the user's), else
// WORKBUDDY_PLUS_PORT, else 3439. Windows may reserve 3439 for itself.
export function portOf(options, env = process.env) {
  for (const value of [options?.port, env.WORKBUDDY_PLUS_PORT]) {
    const port = Number(value);
    if (Number.isInteger(port) && port > 0 && port < 65536) return port;
  }
  return 3439;
}
let port = portOf();
let hostConfig;
const base = () => `http://127.0.0.1:${port}`;
// Both accept anything: an error without a cause is neither refused nor timed out.
const refused = e => ["ECONNREFUSED", "ConnectionRefused"].includes(e?.cause?.code || e?.code);
const reset = e => ["ECONNRESET", "ConnectionReset"].includes(e?.cause?.code || e?.code);
const timedOut = e => e?.name === "TimeoutError" || ["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT", "UND_ERR_BODY_TIMEOUT"].includes(e?.cause?.code || e?.code);
const noResponse = (cause, locale = "zh") => {
  const msgParams = { base: base(), log: join(dataDir, "service.log"), win32: process.platform === "win32" };
  return Object.assign(new Error(translate(locale, "index.noResponse", msgParams), { cause }), { msgId: "index.noResponse", msgParams, unreachable: true });
};
const lastLine = file => { try { return readFileSync(file, "utf8").trim().split("\n").at(-1) || ""; } catch { return ""; } };

// Magpie terminates its entire Windows plugin Job Object on reload, including
// detached children. Have Windows start the standalone service independently.
const windowsLaunch = String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$environment = [string[]] ([Environment]::GetEnvironmentVariables().GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" })
$startup = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16] 0; EnvironmentVariables = $environment }
$command = '"' + $env:ComSpec + '" /d /v:on /s /c ""!WBPLUS_EXECUTABLE!" "!WBPLUS_ENTRY!" >> "!WBPLUS_LOG!" 2>&1"'
$result = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $command; ProcessStartupInformation = $startup }
if ($result.ReturnValue -ne 0) { throw "Win32_Process.Create: $($result.ReturnValue)" }
`;

async function rpc(path, body, locale = "zh") {
  const accept = locale === "en" ? "en-US" : "zh-CN";
  const request = async () => {
    const signal = AbortSignal.timeout(5000);
    try {
      const response = await fetch(base() + path, {
        method: body === undefined ? "GET" : "POST",
        headers: { "Content-Type": "application/json", "X-WorkBuddy-Plus": "1", "Accept-Language": accept },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal
      });
      const value = await response.json().catch(e => { if (signal.aborted || timedOut(e)) throw e; });
      return { ok: response.ok, status: response.status, value };
    } catch (error) {
      if (signal.aborted || timedOut(error)) throw noResponse(error, locale);
      throw error;
    }
  };
  let response;
  try { response = await request(); }
  catch (e) {
    if (!refused(e)) throw e;
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const file = join(dataDir, "service.log");
    const entry = join(dirname(fileURLToPath(import.meta.url)), "server.mjs");
    const env = { ...process.env, WORKBUDDY_PLUS_PORT: String(port), ...(hostConfig ? { WORKBUDDY_PLUS_HOST_CONFIG: hostConfig } : {}) };
    for (const key of proxyEnvironment) env[key] = "";
    let exited = false;
    if (process.platform === "win32") {
      const powershell = join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
      await promisify(execFile)(powershell, ["-NoProfile", "-NonInteractive", "-Command", windowsLaunch], {
        windowsHide: true, timeout: 8000,
        env: { ...env, WBPLUS_EXECUTABLE: process.execPath, WBPLUS_ENTRY: entry, WBPLUS_LOG: file, WORKBUDDY_PLUS_WINDOWS_LAUNCH: "1" }
      });
    } else {
      const log = openSync(file, "a", 0o600);
      const child = spawn(process.execPath, [entry], { detached: true, stdio: ["ignore", log, log], env });
      closeSync(log);
      child.unref();
      child.once("exit", () => { exited = true; });
    }
    for (let attempt = 0; attempt < 40 && !exited; attempt++) {
      await delay(100);
      try { response = await request(); break; }
      catch (e) { if (!refused(e)) throw e; }
    }
    if (!response) throw new Error((exited || process.platform === "win32") && lastLine(file) || translate(locale, "index.serviceNotStarted", { file }));
  }
  const { value } = response;
  if (response.ok && value !== undefined) return value;
  // Another program answering on the port (Windows' own http.sys serves some)
  // means no service of ours can start there: say so where the page points.
  if (!(await answering(port))) {
    const reason = portTaken(port, `HTTP ${response.status}`, locale);
    try { appendFileSync(join(dataDir, "service.log"), reason + "\n", { mode: 0o600 }); } catch {}
    throw new Error(reason);
  }
  if (value && value.error !== undefined) {
    // New services already answer in the requested language and attach metadata;
    // older ones answer in Chinese, so localize recognized messages here too.
    const message = value.errorMsgId ? localizeError(locale, value) : localizeText(locale, value.error);
    throw new Error(message || translate(locale, "index.backendHttp", { status: response.status }));
  }
  throw new Error(translate(locale, "index.backendHttp", { status: response.status }));
}

// Local terminal clients reuse the same service start, timeout and error
// handling as the plugin and CLI commands. Magpie calls every exported
// function of the entry module as a plugin entry, so this stays an object.
export const service = {
  request: (path, body, locale = envLocale()) => rpc(path, body, locale)
};

const pageFile = join(dirname(fileURLToPath(import.meta.url)), "page", "data.js");

// The page only reads data.js, so when the plugin cannot reach the service the
// reason goes there too, not only into Magpie's log. A board the service wrote
// in the last 25 minutes is left alone: that service is alive, and its next
// publish replaces whatever is here. An earlier fault is always replaced, so
// its time stays honest while the service stays unreachable.
const FRESH = 25 * 60_000;
function pageIsStale() {
  try {
    const text = readFileSync(pageFile, "utf8");
    if (/"fault":\{/.test(text)) return true;
    const generated = Date.parse(text.match(/"generated":"([^"]+)"/)?.[1] ?? "");
    // Unreadable, absent or undatable all mean there is nothing live to protect.
    return !Number.isFinite(generated) || Date.now() - generated > FRESH;
  } catch { return true; }
}
// Three outcomes reach here, each with the reason the service or the plugin already worded:
// the port answers but not in time (a frozen process, or a firewall dropping loopback packets),
// a service that exits at startup (its last log line), and a port held by another program.
export function describeFault(error) {
  const notice = String(error?.message || error).split("\n")[0].slice(0, 400);
  const unreachable = timedOut(error?.cause) || reset(error?.cause) || error?.unreachable === true || /后台无响应/.test(notice);
  const stateId = unreachable ? "unresponsive" : "startFailed", blockedId = unreachable ? "unresponsive" : "notRunning";
  return {
    state: translate("zh", unreachable ? "index.faultUnresponsive" : "index.faultStartFailed"), stateId, notice,
    blocked: translate("zh", unreachable ? "index.faultBlockedUnresponsive" : "index.faultBlockedNotRunning"), blockedId,
    ...(error?.msgId ? { noticeMsgId: error.msgId, noticeMsgParams: error.msgParams } : {})
  };
}
function notePageFault(error) {
  try {
    if (!pageIsStale()) return false;
    const at = new Date().toISOString();
    writePage(pageFile, { generated: at, fault: { ...describeFault(error), severity: "bad", at } });
    return true;
  } catch { return false; }
}

async function targetPage(result, retryTimeout = false) {
  if (result === "old") console.warn("[workbuddy-plus]", translate(envLocale(), "index.handoffFailed"));
  const register = () => rpc("/api/page-target", { file: pageFile });
  try {
    await register().catch(error => {
      // Registering the same snapshot path twice is safe. An action has not
      // been sent yet, so retry the target only, never an uncertain dispatch.
      if (!retryTimeout || result === "old" || !timedOut(error?.cause)) throw error;
      return register();
    });
  } catch (error) {
    if (result !== "old") throw error;
    // Some old services cannot publish to this install's page at all.
    try { writePage(pageFile, { generated: new Date().toISOString(), handoff: "old" }); }
    catch (e) { console.error("[workbuddy-plus]", e.message); }
    throw error;
  }
  return result;
}

// Updating the plugin replaces its files, not the service already running:
// that one keeps the old code until it stops. So a newer plugin, when loaded,
// asks an older service to step aside and starts its own (rpc does, once
// nothing answers). With a job in flight the old one says busy, and this asks
// again a minute later. Services before 0.5.5 can't be asked; they need one
// restart.
export async function handoff({ fetcher = fetch, wait = delay, mine = version, retry = (f, ms) => setTimeout(f, ms).unref?.(), tries = 10 } = {}) {
  let running;
  // Retry the status read once on a timeout or reset; neither proves that the
  // port is free. Never replay the handoff write.
  for (let attempt = 0; attempt < 2; attempt++) {
    const signal = AbortSignal.timeout(3000);
    try {
      const response = await fetcher(base() + "/api/status", { signal });
      running = response.ok ? await response.json() : null;
    } catch (e) {
      if (signal.aborted || timedOut(e) || reset(e)) {
        if (!attempt) { if (reset(e)) await wait(100); continue; }
        if (reset(e)) throw i18nError("index.connectionReset", { log: join(dataDir, "service.log") }, { cause: e });
        throw noResponse(e);
      }
      if (!attempt || refused(e)) return "none";
      throw e;
    }
    if (attempt && (!running?.config || !/^\d+\.\d+\.\d+$/.test(running.version))) {
      throw i18nError("index.versionUnconfirmed", { base: base() });
    }
    break;
  }
  if (!running?.config || !newer(mine, running.version)) return "current";
  let response;
  try { response = await fetcher(base() + "/api/handoff", { method: "POST", headers: { "Content-Type": "application/json", "X-WorkBuddy-Plus": "1" }, body: JSON.stringify({ version: mine }), signal: AbortSignal.timeout(5000) }); }
  catch { return "old"; }
  if (response.status === 202) {
    for (let i = 0; i < 50; i++) {
      await wait(100);
      try {
        const status = await fetcher(base() + "/api/status", { signal: AbortSignal.timeout(500) });
        const next = status.ok && await status.json();
        if (next?.config && next.version && !newer(mine, next.version)) return "current";
      }
      catch (e) { if (refused(e)) return "stopped"; }
    }
    // A supervisor may already have restarted its old installed copy.
    return "old";
  }
  const reply = await response.json().catch(() => ({}));
  if (reply.busy && tries > 1) retry(() => handoff({ fetcher, wait, mine, retry, tries: tries - 1 }).then(targetPage).catch(() => {}), 60_000);
  return reply.busy ? "busy" : "old";
}

// Magpie starts its plugin host at launch and again after each restart, so
// loading the plugin is when the service is brought up (rpc starts it when
// nothing answers) and told where this copy's page reads its snapshot.
// Magpie also restarts its plugins with new options whenever the page's
// buttons save a request into them; the service recognizes its last receipt.
export const WorkBuddyPlusPlugin = async (input, options) => {
  port = portOf(options);
  // Magpie passes its active settings directory, including for portable installs.
  hostConfig = input?.magpie && isAbsolute(input.directory || "") ? input.directory : undefined;
  // Tool descriptions are fixed when Magpie loads plugins, and Magpie has no
  // language field in the plugin-host input or MCP requests. Read its saved UI
  // language from the active settings directory; results re-read it per call.
  const directory = hostConfig;
  const toolLocale = () => input?.magpie ? hostLocale({ dir: directory }) : envLocale();
  const locale = toolLocale();
  const request = options?.request;
  const ready = handoff().then(result => targetPage(result, Boolean(request?.id)));
  // Reaching the service at all failed: show why where the page reads, not only in the log.
  ready.catch(notePageFault).catch(() => {});
  ready.then(result => {
    if (!request) return;
    const settingsWrite = ["config", "pause", "resume", "intl-on", "intl-off", "pause-tasks", "resume-tasks"].includes(request.action);
    if (settingsWrite && !["none", "current", "stopped"].includes(result)) return;
    return rpc("/api/page", request);
  }).catch(e => console.error("[workbuddy-plus]", localizeError(envLocale(), e)));
  const publishSync = async () => {
    await ready.catch(() => {});
    await rpc("/api/page-target", { file: pageFile }).catch(() => {});
  };
  if (directory) startSync(directory, options?.syncRequest, publishSync);
  return { tool: {
    ...(directory ? { sync_now: {
      description: translate(locale, "mcp.syncNow.description"),
      args: { type: "object", properties: {}, additionalProperties: false },
      execute: async () => {
        try { return { code: await hostTick(directory, null, { force: true, onChange: publishSync }) }; }
        catch { return { code: "failed" }; }
      }
    } } : {}),
    status: {
      description: translate(locale, "mcp.status.description"),
      args: { type: "object", properties: {}, additionalProperties: false },
      execute: async () => {
        const current = toolLocale();
        return localizeView(current, await rpc("/api/status", undefined, current), { stripMetadata: true });
      }
    },
    run: {
      description: translate(locale, "mcp.run.description"),
      args: { type: "object", properties: { action: { type: "string", enum: actions }, accounts: { type: "array", items: { type: "string" }, description: translate(locale, "mcp.run.accounts") }, task: { type: "string", description: translate(locale, "mcp.run.task") } }, required: ["action"], additionalProperties: false },
      execute: async args => {
        const current = toolLocale();
        const job = await rpc("/api/run", args, current);
        return localizeView(current, { jobs: [job] }, { stripMetadata: true }).jobs[0];
      }
    },
    board: {
      description: translate(locale, "mcp.board.description"),
      args: { type: "object", properties: {}, additionalProperties: false },
      execute: async () => {
        const current = toolLocale();
        return localizeView(current, await rpc("/api/board", undefined, current), { stripMetadata: true });
      }
    },
    schedules: {
      description: translate(locale, "mcp.schedules.description"),
      args: { type: "object", properties: { enabled: { type: "boolean" }, intlEnabled: { type: "boolean" } }, additionalProperties: false },
      async execute(args) {
        const current = toolLocale();
        const running = await rpc("/api/status", undefined, current);
        if (args.enabled === undefined && args.intlEnabled === undefined) return publicConfig(running.config);
        // An older service may still be finishing a job during the upgrade.
        const changes = newer("0.8.0", running.version) ? { ...running.config, ...args } : args;
        return publicConfig(await rpc("/api/config", changes, current));
      }
    }
  } };
};
