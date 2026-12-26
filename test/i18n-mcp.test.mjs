import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { actions } from "../engine.mjs";
import { version, publicConfig } from "../storage.mjs";
import { WorkBuddyPlusPlugin } from "../index.mjs";
import { record, ref, text } from "../i18n.mjs";

const META_KEYS = new Set(["msgId", "msgParams", "errorMeta", "errorStatus", "logFailed", "errorMsgId", "errorMsgParams", "noteId", "stateId", "blockedId", "noticeMsgId", "noticeMsgParams"]);
const CJK = /[\u4e00-\u9fff]/;
const created = "2026-12-26T01:00:00.000Z";

async function until(check, label = "condition", timeout = 8000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await check()) return;
    await delay(5);
  }
  throw new Error("Timed out: " + label);
}

function metaKeys(value, path = "", found = []) {
  if (Array.isArray(value)) value.forEach((item, index) => metaKeys(item, `${path}[${index}]`, found));
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (META_KEYS.has(key)) found.push(`${path}.${key}`);
      metaKeys(item, `${path}.${key}`, found);
    }
  }
  return found;
}

function keyPaths(value, path = "", found = []) {
  if (Array.isArray(value)) {
    if (!value.length) found.push(`${path}[]`);
    value.forEach((item, index) => keyPaths(item, `${path}[${index}]`, found));
  } else if (value && typeof value === "object") {
    const keys = Object.keys(value).sort();
    found.push(`${path}{${keys.join(",")}}`);
    for (const key of keys) keyPaths(value[key], `${path}.${key}`, found);
  } else found.push(`${path}:${value === null ? "null" : typeof value}`);
  return found;
}

function hostDir(t, lang = "zh") {
  const dir = mkdtempSync(join(tmpdir(), "wb-i18n-mcp-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "settings.json"), JSON.stringify({ lang }));
  writeFileSync(join(dir, "workbuddy-plus-sync.json"), JSON.stringify({ machine: randomUUID(), role: "off", picks: [] }));
  return dir;
}

function setHostLang(dir, lang) {
  writeFileSync(join(dir, "settings.json"), JSON.stringify({ lang }));
}

const httpError = record("client.httpError", { path: "/v2/report", status: 500, detail: "boom" });
const activityLog = { at: created, account: "cn:u1", ...record("engine.activityEffective", { where: ref("label.realmCnShort"), days: 2 }) };
const doneLog = { at: created, account: "cn:u1", ...record("runner.actionDone", { action: ref("action.tasks") }) };
const failedLog = { at: created, account: "cn:u1", ...record("runner.actionOutcome", { action: "tasks", label: ref("action.tasks"), outcome: ref("engine.outcomeFailed"), detail: httpError }) };
const networkNotice = record("runner.networkNotice", { realms: [ref("label.realmCn")], time: "", detail: { legacy: "timed out" } });

function fixtures() {
  const rawConfig = {
    enabled: true, intlEnabled: false,
    schedules: { daily: ["09:00"], tasks: [], sweep: [], night: [] },
    intlSchedules: { daily: [], web: [] },
    timezone: "Asia/Shanghai", proxy: "http://user:secret@proxy.example:8080", intlProxy: "",
    spread: 10, intlWeb: true, campaignApp: false, skillShare: true,
    disabledAccounts: [], pausedAccounts: []
  };
  const account = {
    id: "cn:u1", name: "Fixture", realm: "cn", enterprise: false, enabled: true,
    errors: { balance: httpError.message },
    errorMeta: { balance: { msgId: httpError.msgId, msgParams: httpError.msgParams } }
  };
  const job = {
    id: "job-1", actions: ["activity", "tasks"], accounts: ["cn:u1"], status: "partial", trigger: "manual", created,
    counts: { succeeded: 1, failed: 1, limited: 0, total: 2 },
    logs: [activityLog, failedLog],
    results: [
      { ok: true, account: "cn:u1", action: "activity", at: created },
      { ok: false, account: "cn:u1", action: "tasks", at: created, error: httpError.message, errorMsgId: httpError.msgId, errorMsgParams: httpError.msgParams }
    ],
    queue: [{ account: "cn:u1", actions: ["activity", "tasks"], status: "failed", completed: 2, total: 2, message: "任务已暂停，跳过后续操作", msgId: "runner.tasksPausedSkip" }]
  };
  const status = {
    version, magpieTimezone: "Asia/Shanghai", config: publicConfig(rawConfig), syncPaused: false,
    intlSchedules: rawConfig.intlSchedules, intlModels: [], accounts: [account], jobs: [job], daily: {}, slots: {}
  };
  const board = {
    version, magpieTimezone: "Asia/Shanghai", generated: created, at: Date.now(), enabled: true, intlEnabled: false,
    schedules: rawConfig.schedules, intlSchedules: rawConfig.intlSchedules,
    accounts: [{ ...account, health: { state: "attention", failures: 1 } }],
    jobs: [job], today: { timezone: "Asia/Shanghai", slots: [], next: null },
    networkPaused: { until: Date.now() + 600_000, at: Date.now(), ...networkNotice }
  };
  const runJob = body => {
    const action = Array.isArray(body?.actions) ? body.actions[0] : body?.action;
    return {
      id: "run-1", actions: Array.isArray(body?.actions) ? body.actions : [body?.action], ...(body?.task ? { task: body.task } : {}),
      accounts: body?.accounts?.length ? body.accounts : ["cn:u1"], status: "partial", trigger: "manual", created,
      counts: { succeeded: 1, failed: 1, limited: 0, total: 2 },
      logs: [doneLog, failedLog],
      results: [
        { ok: true, account: "cn:u1", action, at: created },
        { ok: false, account: "cn:u1", action, at: created, error: httpError.message, errorMsgId: httpError.msgId, errorMsgParams: httpError.msgParams }
      ],
      queue: []
    };
  };
  return { rawConfig, status, board, runJob };
}

function mockBackend(t) {
  const calls = [], state = { config: null, fail: null };
  const data = fixtures();
  state.config = { ...data.rawConfig };
  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString("utf8");
    const body = raw ? JSON.parse(raw) : undefined;
    const url = new URL(request.url, "http://127.0.0.1");
    const locale = /^en/i.test(request.headers["accept-language"] || "") ? "en" : "zh";
    calls.push({ path: url.pathname, method: request.method, headers: request.headers, body });
    const send = (status, payload) => {
      response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify(payload));
    };
    const failure = state.fail?.({ path: url.pathname, method: request.method, body, locale });
    if (failure) return send(failure.status, failure.body);
    if (request.method === "GET" && url.pathname === "/api/status") return send(200, { ...data.status, config: publicConfig(state.config) });
    if (request.method === "GET" && url.pathname === "/api/board") return send(200, data.board);
    if (request.method === "POST" && url.pathname === "/api/page-target") return send(200, {});
    if (request.method === "POST" && url.pathname === "/api/run") return send(202, data.runJob(body));
    if (request.method === "POST" && url.pathname === "/api/config") {
      state.config = { ...state.config, ...body };
      return send(200, publicConfig(state.config));
    }
    send(404, { error: "fixture route not found" });
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve({
    calls, state, data, port: server.address().port,
    close: () => new Promise(done => server.close(done))
  }))).then(backend => {
    t.after(() => backend.close());
    return backend;
  });
}

async function loadPlugin(input, backend) {
  const before = backend.calls.filter(call => call.path === "/api/page-target").length;
  const { tool } = await WorkBuddyPlusPlugin(input, { port: backend.port });
  await until(() => backend.calls.filter(call => call.path === "/api/page-target").length > before, "plugin ready");
  return tool;
}

test("MCP tools advertise localized descriptions without changing names or argument schemas", async t => {
  const backend = await mockBackend(t);
  const dir = hostDir(t, "zh");
  const zh = await loadPlugin({ magpie: true, directory: dir }, backend);
  assert.deepEqual(Object.keys(zh).sort(), ["board", "run", "schedules", "status", "sync_now"]);
  for (const [tool, key] of [["status", "mcp.status.description"], ["run", "mcp.run.description"], ["board", "mcp.board.description"], ["schedules", "mcp.schedules.description"], ["sync_now", "mcp.syncNow.description"]]) {
    const description = zh[tool].description;
    assert.equal(description, text("zh", key), `${tool} uses the shared Chinese catalog`);
    assert.match(description, CJK);
    assert.equal(zh[tool].args?.type ?? "object", "object");
    assert.equal(zh[tool].args?.additionalProperties ?? false, false);
  }
  assert.equal(zh.run.args.properties.accounts.description, text("zh", "mcp.run.accounts"));
  assert.equal(zh.run.args.properties.task.description, text("zh", "mcp.run.task"));
  assert.deepEqual(zh.run.args.properties.action.enum, actions);
  assert.deepEqual(zh.run.args.required, ["action"]);
  assert.equal(zh.sync_now.args.properties && Object.keys(zh.sync_now.args.properties).length, 0);
  assert.equal(zh.sync_now.args.additionalProperties, false);

  setHostLang(dir, "en");
  const en = await loadPlugin({ magpie: true, directory: dir }, backend);
  assert.deepEqual(Object.keys(en).sort(), ["board", "run", "schedules", "status", "sync_now"]);
  for (const [tool, key] of [["status", "mcp.status.description"], ["run", "mcp.run.description"], ["board", "mcp.board.description"], ["schedules", "mcp.schedules.description"], ["sync_now", "mcp.syncNow.description"]]) {
    assert.equal(en[tool].description, text("en", key), `${tool} uses the same catalog in English`);
    assert.doesNotMatch(en[tool].description, CJK);
    assert.ok(!en[tool].description.includes(zh[tool].description), `${tool} is not a concatenated bilingual description`);
    assert.notEqual(en[tool].description, zh[tool].description);
  }
  assert.equal(en.run.args.properties.accounts.description, text("en", "mcp.run.accounts"));
  assert.equal(en.run.args.properties.task.description, text("en", "mcp.run.task"));
  assert.doesNotMatch(en.run.args.properties.accounts.description, CJK);
  assert.doesNotMatch(en.run.args.properties.task.description, CJK);
  assert.deepEqual(en.run.args.properties.action.enum, actions, "action enum stays unchanged");
  assert.deepEqual(en.run.args.required, ["action"]);
  assert.equal(en.run.args.additionalProperties, false);
  assert.deepEqual(en.schedules.args.properties, zh.schedules.args.properties, "boolean schedule switches keep the same schema");
  assert.equal(en.schedules.args.additionalProperties, false);
  assert.deepEqual(en.sync_now.args, zh.sync_now.args);
  for (const name of Object.keys(zh)) {
    const protocol = value => JSON.parse(JSON.stringify(value, (key, item) => key === "description" ? undefined : item));
    assert.deepEqual(protocol(en[name].args), protocol(zh[name].args), `${name} argument schema is language-independent`);
  }

  const standalone = await loadPlugin({}, backend);
  assert.equal(standalone.sync_now, undefined, "sync_now is only exposed when Magpie passes its settings directory");
  for (const name of ["status", "run", "board", "schedules"]) assert.equal(typeof standalone[name].execute, "function");
});

test("MCP execution follows the live host language per call, strips metadata, and keeps protocol results identical", async t => {
  const backend = await mockBackend(t);
  const dir = hostDir(t, "zh");
  const tool = await loadPlugin({ magpie: true, directory: dir }, backend);
  const language = /^en/i.test(tool.status.description) ? "en" : "zh";
  assert.equal(language, "zh");
  const lastCall = path => [...backend.calls].reverse().find(call => call.path === path);

  // status in Chinese
  const statusZh = await tool.status.execute();
  assert.equal(lastCall("/api/status").headers["accept-language"], "zh-CN");
  assert.equal(statusZh.accounts[0].errors.balance, "/v2/report: HTTP 500，boom");
  assert.equal(statusZh.jobs[0].logs[0].message, "国内活跃已生效，连续 2 天");
  assert.equal(statusZh.jobs[0].logs[1].message, failedLog.message);
  assert.equal(statusZh.jobs[0].results[1].error, "/v2/report: HTTP 500，boom");
  assert.deepEqual(metaKeys(statusZh), []);

  // the same tool switches to English once Magpie's saved language changes
  setHostLang(dir, "en");
  const statusEn = await tool.status.execute();
  assert.equal(lastCall("/api/status").headers["accept-language"], "en-US");
  assert.equal(statusEn.accounts[0].errors.balance, "/v2/report: HTTP 500: boom");
  assert.equal(statusEn.jobs[0].logs[0].message, "China activity is active; 2-day streak");
  assert.equal(statusEn.jobs[0].logs[1].message, "Growth tasks failed: /v2/report: HTTP 500: boom");
  assert.equal(statusEn.jobs[0].results[1].error, "/v2/report: HTTP 500: boom");
  assert.doesNotMatch(JSON.stringify(statusEn), CJK);
  assert.deepEqual(metaKeys(statusEn), []);
  assert.deepEqual(keyPaths(statusEn), keyPaths(statusZh), "status keeps the same fields and array shapes");
  assert.equal(statusEn.accounts[0].id, statusZh.accounts[0].id);
  assert.equal(statusEn.jobs[0].status, statusZh.jobs[0].status);
  assert.equal(statusEn.jobs[0].counts.failed, statusZh.jobs[0].counts.failed);
  assert.equal(tool.status.description, text("zh", "mcp.status.description"), "descriptions stay fixed until Magpie reloads the plugin (host limitation)");

  // switching back restores Chinese without rerunning or rewriting anything
  setHostLang(dir, "zh");
  const statusZhAgain = await tool.status.execute();
  assert.equal(lastCall("/api/status").headers["accept-language"], "zh-CN");
  assert.deepEqual(statusZhAgain, statusZh);

  // board in both languages
  const boardZh = await tool.board.execute();
  assert.equal(lastCall("/api/board").headers["accept-language"], "zh-CN");
  assert.equal(boardZh.networkPaused.message, "国内版：timed out");
  assert.equal(boardZh.accounts[0].errors.balance, "/v2/report: HTTP 500，boom");
  assert.equal(boardZh.jobs[0].logs[0].message, "国内活跃已生效，连续 2 天");
  setHostLang(dir, "en");
  const boardEn = await tool.board.execute();
  assert.equal(lastCall("/api/board").headers["accept-language"], "en-US");
  assert.equal(boardEn.networkPaused.message, "China: timed out");
  assert.equal(boardEn.accounts[0].errors.balance, "/v2/report: HTTP 500: boom");
  assert.equal(boardEn.jobs[0].logs[0].message, "China activity is active; 2-day streak");
  assert.equal(boardEn.jobs[0].logs[1].message, "Growth tasks failed: /v2/report: HTTP 500: boom");
  assert.doesNotMatch(JSON.stringify(boardEn), CJK);
  assert.deepEqual(metaKeys(boardEn), []);
  assert.deepEqual(keyPaths(boardEn), keyPaths(boardZh));
  assert.equal(boardEn.networkPaused.until, boardZh.networkPaused.until);

  // run: args and result fields stay identical; logs localize per call
  const args = { action: "tasks", accounts: ["cn:u1"], task: "black_cat" };
  const runArgs = () => lastCall("/api/run");
  const runEn = await tool.run.execute(args);
  assert.equal(runArgs().headers["accept-language"], "en-US");
  assert.deepEqual(runArgs().body, args, "MCP forwards the protocol arguments unchanged");
  assert.equal(runEn.id, "run-1");
  assert.equal(runEn.logs[0].message, "Growth tasks completed");
  assert.equal(runEn.logs[1].message, "Growth tasks failed: /v2/report: HTTP 500: boom");
  assert.equal(runEn.results[1].error, "/v2/report: HTTP 500: boom");
  assert.doesNotMatch(JSON.stringify(runEn), CJK);
  assert.deepEqual(metaKeys(runEn), []);
  setHostLang(dir, "zh");
  const runZh = await tool.run.execute(args);
  assert.equal(runArgs().headers["accept-language"], "zh-CN");
  assert.deepEqual(runArgs().body, args);
  assert.equal(runZh.logs[0].message, "成长任务已完成");
  assert.equal(runZh.logs[1].message, failedLog.message);
  assert.equal(runZh.results[1].error, "/v2/report: HTTP 500，boom");
  assert.deepEqual(metaKeys(runZh), []);
  assert.deepEqual(keyPaths(runZh), keyPaths(runEn));

  // schedules: read and write keep their arguments; proxy secrets never leave the service
  setHostLang(dir, "en");
  const schedulesEn = await tool.schedules.execute({});
  assert.equal(lastCall("/api/status").headers["accept-language"], "en-US");
  assert.equal(schedulesEn.proxy, "http://***@proxy.example:8080");
  assert.equal(schedulesEn.enabled, true);
  assert.doesNotMatch(JSON.stringify(schedulesEn), /secret/);
  assert.deepEqual(metaKeys(schedulesEn), []);
  setHostLang(dir, "zh");
  const schedulesZh = await tool.schedules.execute({});
  assert.equal(lastCall("/api/status").headers["accept-language"], "zh-CN");
  assert.deepEqual(schedulesZh, schedulesEn, "schedule config fields do not depend on language");
  setHostLang(dir, "en");
  const updated = await tool.schedules.execute({ enabled: false });
  assert.equal(lastCall("/api/config").headers["accept-language"], "en-US");
  assert.deepEqual(lastCall("/api/config").body, { enabled: false });
  assert.equal(updated.enabled, false);
  assert.equal(updated.proxy, "http://***@proxy.example:8080");
  assert.doesNotMatch(JSON.stringify(updated), /secret/);

  // sync_now: the fifth tool keeps its protocol return code in both languages
  assert.deepEqual(await tool.sync_now.execute(), { code: "off" });
  setHostLang(dir, "zh");
  assert.deepEqual(await tool.sync_now.execute(), { code: "off" });
});

test("MCP localization error hints follow the current language and translate old-service errors", async t => {
  const backend = await mockBackend(t);
  const dir = hostDir(t, "en");
  const tool = await loadPlugin({ magpie: true, directory: dir }, backend);
  const reject = async (call, expected) => {
    await assert.rejects(call, error => {
      assert.equal(error.message, expected);
      return true;
    });
  };
  const headerOf = path => [...backend.calls].reverse().find(call => call.path === path).headers["accept-language"];

  // A current service answers with metadata and the requested language.
  backend.state.fail = ({ path }) => path === "/api/run"
    ? ({ status: 400, body: { error: text("en", "runner.accountsBusy"), errorMsgId: "runner.accountsBusy", errorMsgParams: {} } })
    : null;
  await reject(() => tool.run.execute({ action: "tasks", accounts: ["cn:u1"] }), "A selected account already has a task running or queued");
  assert.equal(headerOf("/api/run"), "en-US");

  backend.state.fail = ({ path, locale }) => path === "/api/run"
    ? ({ status: 400, body: { error: text(locale, "runner.accountsBusy"), errorMsgId: "runner.accountsBusy", errorMsgParams: {} } })
    : null;
  setHostLang(dir, "zh");
  await reject(() => tool.run.execute({ action: "tasks" }), "所选账号已有任务正在执行或排队");
  assert.equal(headerOf("/api/run"), "zh-CN");

  // An older service ignores Accept-Language and returns bare Chinese text.
  const oldError = text("zh", "storage.invalidScheduleCategory");
  backend.state.fail = ({ path }) => path === "/api/config" ? ({ status: 400, body: { error: oldError } }) : null;
  setHostLang(dir, "en");
  await reject(() => tool.schedules.execute({ enabled: false }), text("en", "storage.invalidScheduleCategory"));
  assert.equal(headerOf("/api/config"), "en-US");
  setHostLang(dir, "zh");
  await reject(() => tool.schedules.execute({ enabled: false }), oldError);

  // A non-JSON upstream failure falls back to the localized HTTP status hint.
  backend.state.fail = ({ path }) => path === "/api/board" ? ({ status: 500, body: {} }) : null;
  setHostLang(dir, "en");
  await reject(() => tool.board.execute(), "Backend service returned HTTP 500");
  setHostLang(dir, "zh");
  await reject(() => tool.board.execute(), "后台服务返回 HTTP 500");

  // Unknown diagnostics remain untouched in either language.
  backend.state.fail = ({ path }) => path === "/api/board" ? ({ status: 502, body: { error: "upstream gateway exploded" } }) : null;
  setHostLang(dir, "en");
  await reject(() => tool.board.execute(), "upstream gateway exploded");
  setHostLang(dir, "zh");
  await reject(() => tool.board.execute(), "upstream gateway exploded");
});

test("MCP tool descriptions read Magpie's active settings directory handed by the host", async t => {
  const backend = await mockBackend(t);
  const dir = hostDir(t, "system");
  // "system" falls back to the host environment; explicit en/zh always win.
  setHostLang(dir, "zh");
  const zh = await loadPlugin({ magpie: true, directory: dir }, backend);
  assert.equal(zh.status.description, text("zh", "mcp.status.description"));
  setHostLang(dir, "en");
  const en = await loadPlugin({ magpie: true, directory: dir }, backend);
  assert.equal(en.status.description, text("en", "mcp.status.description"));
  assert.doesNotMatch(en.status.description, CJK);
});
