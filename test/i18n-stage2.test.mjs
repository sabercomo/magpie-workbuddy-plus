import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import vm from "node:vm";
import { defaults, initialize, readJSON, version, writeJSON } from "../storage.mjs";
import { Runner } from "../runner.mjs";
import { collect, taskBoard } from "../board.mjs";
import { ledger } from "../history.mjs";
import { perform } from "../engine.mjs";
import { WorkBuddyClient, UpstreamError, RateLimited, isRestricted } from "../client.mjs";
import { dropped } from "../network.mjs";
import { createService } from "../server.mjs";
import { cleanParams, detectLocale, envLocale, hostLocale, i18n, localizeError, localizeRecord, localizeText, localizeView, normalizeLocale, requestLocale, systemLocale, text } from "../i18n.mjs";

const root = new URL("../", import.meta.url);
const read = file => readFileSync(new URL(file, root), "utf8");
const clone = value => JSON.parse(JSON.stringify(value));
const ok = data => Response.json({ code: 0, data });
const done = job => !["running", "queued"].includes(job.status);
async function until(check, label = "condition", timeout = 8000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await check()) return;
    await delay(5);
  }
  throw new Error("Timed out: " + label);
}

function fixture(t, { state, auths } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "wb-i18n-stage2-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  initialize(dir);
  const magpieDir = join(dir, "magpie");
  mkdirSync(magpieDir, { recursive: true });
  const auth = { type: "oauth", uid: "u1", accountId: "fixture@example.test", access: "private-access", refresh: "private-refresh", expires: Date.now() + 86400_000 };
  writeJSON(join(magpieDir, "plugin-auth.json"), auths || { "workbuddy#u1": auth });
  writeJSON(join(dir, "config.json"), {
    ...defaults, magpieDir, spread: 0,
    schedules: Object.fromEntries(Object.keys(defaults.schedules).map(key => [key, []])),
    intlSchedules: Object.fromEntries(Object.keys(defaults.intlSchedules).map(key => [key, []]))
  });
  if (state) writeJSON(join(dir, "state.json"), state);
  return { dir, magpieDir, auth };
}

const META_KEYS = new Set(["msgId", "msgParams", "errorMeta", "errorStatus", "logFailed", "errorMsgId", "errorMsgParams", "noteId", "stateId", "blockedId", "noticeMsgId", "noticeMsgParams"]);
function paths(value, prefix = "", out = []) {
  if (Array.isArray(value)) value.forEach(item => paths(item, prefix + "[]", out));
  else if (value && typeof value === "object") {
    for (const key of Object.keys(value).sort()) {
      const next = prefix ? `${prefix}.${key}` : key;
      out.push(next);
      paths(value[key], next, out);
    }
  }
  return out.sort();
}
function metaPaths(value, prefix = "", out = []) {
  if (Array.isArray(value)) value.forEach((item, index) => metaPaths(item, `${prefix}[${index}]`, out));
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      const next = prefix ? `${prefix}.${key}` : key;
      if (META_KEYS.has(key)) out.push(next);
      metaPaths(item, next, out);
    }
  }
  return out;
}

test("locale detection follows Chinese, other languages to English, and undetermined to Chinese", () => {
  for (const tag of ["zh", "zh-CN", "zh-TW", "zh_HK", "zh-Hans-CN"]) assert.equal(detectLocale(tag), "zh", tag);
  for (const tag of ["en", "en-GB", "ja", "de-DE", "fr-FR", "ko"]) assert.equal(detectLocale(tag), "en", tag);
  for (const tag of ["", "  ", "*", "und", "mul", "zxx", "C", "POSIX", "C.UTF-8", null, undefined]) assert.equal(detectLocale(tag), null, String(tag));
  assert.equal(normalizeLocale("fr-FR"), "en");
  assert.equal(normalizeLocale(""), "zh");
  assert.equal(normalizeLocale("zh-TW"), "zh");

  assert.equal(requestLocale({}), "zh");
  assert.equal(requestLocale({ "accept-language": "zh;q=0,en;q=1" }), "en");
  assert.equal(requestLocale({ "accept-language": "en;q=0.1,zh;q=0.8" }), "zh");
  assert.equal(requestLocale({ "accept-language": "en-US,en;q=0.9,zh-CN;q=0.8" }), "en");
  assert.equal(requestLocale({ "accept-language": "fr-FR,zh-CN;q=0.9" }), "en");
  assert.equal(requestLocale({ "accept-language": "zh-TW,en;q=0.9" }), "zh");
  assert.equal(requestLocale({ "accept-language": "und,*" }), "zh");
  assert.equal(requestLocale(new Headers({ "Accept-Language": "ja-JP" })), "en");
  assert.equal(requestLocale({ "accept-language": ["zh-CN", "en-US"] }), "zh");

  assert.equal(envLocale({ LC_ALL: "en_US.UTF-8", LANG: "zh_CN.UTF-8" }), "en");
  assert.equal(envLocale({ LC_ALL: "", LC_MESSAGES: "zh_CN.UTF-8", LANG: "en_US.UTF-8" }), "zh");
  assert.equal(envLocale({ LANG: "C" }), "zh");
  assert.equal(envLocale({ LANGUAGE: "de_DE:en_US" }), "en");
  assert.equal(envLocale({}), "zh");

  const run = value => () => value;
  assert.equal(systemLocale({ platform: "darwin", env: {}, readAppleLanguages: run(["zh-Hans-CN"]) }), "zh");
  assert.equal(systemLocale({ platform: "darwin", env: {}, readAppleLanguages: run(["en-US"]) }), "en");
  assert.equal(systemLocale({ platform: "darwin", env: {}, readAppleLanguages: run(["ja-JP"]) }), "en");
  assert.equal(systemLocale({ platform: "linux", env: { LANG: "en_US.UTF-8" }, readAppleLanguages: run(["zh-Hans-CN"]) }), "en");
  assert.equal(systemLocale({ platform: "linux", env: {}, readAppleLanguages: run(["en-US"]) }), "zh");
  assert.equal(systemLocale({ platform: "darwin", env: {}, readAppleLanguages: () => { throw new Error("no defaults"); } }), "zh");

  const dir = mkdtempSync(join(tmpdir(), "wb-i18n-host-"));
  try {
    const write = lang => writeFileSync(join(dir, "settings.json"), JSON.stringify({ lang }));
    write("zh-TW");
    assert.equal(hostLocale({ dir, env: { LANG: "en_US.UTF-8" }, appleLanguages: ["en-US"] }), "zh");
    write("en");
    assert.equal(hostLocale({ dir, env: { LANG: "zh_CN.UTF-8" }, appleLanguages: ["zh-Hans-CN"] }), "en");
    write("ja");
    assert.equal(hostLocale({ dir, env: {}, appleLanguages: ["zh-Hans-CN"] }), "en");
    write("system");
    assert.equal(hostLocale({ dir, env: { LANG: "en_US.UTF-8" }, appleLanguages: ["en-US"] }), "en");
    assert.equal(hostLocale({ dir, env: { LANG: "zh_CN.UTF-8" }, appleLanguages: ["zh-Hans-CN"] }), "zh");
    writeFileSync(join(dir, "settings.json"), "{broken");
    assert.equal(hostLocale({ dir, env: { LANG: "en_US.UTF-8" }, appleLanguages: ["en-US"] }), "en");
    assert.equal(hostLocale({ dir: join(dir, "missing"), env: { LANG: "zh_CN.UTF-8" }, appleLanguages: ["zh-Hans-CN"] }), "zh");
  } finally { rmSync(dir, { recursive: true, force: true }); }
  // Importing the shared catalog in Node must not activate a browser or host locale.
  assert.equal(globalThis.WBI18n.locale, "zh");
});

test("CLI usage errors follow the environment language", () => {
  const cli = fileURLToPath(new URL("../cli.mjs", import.meta.url));
  const run = env => spawnSync(process.execPath, [cli, "not-a-command"], { encoding: "utf8", env: { ...process.env, ...env } });
  const en = run({ LC_ALL: "en_US.UTF-8", LC_MESSAGES: "en_US.UTF-8", LANG: "en_US.UTF-8", LANGUAGE: "" });
  assert.notEqual(en.status, 0);
  assert.match(en.stderr, /Usage: bun cli\.mjs status/);
  assert.doesNotMatch(en.stderr, /[\u4e00-\u9fff]/);
  const zh = run({ LC_ALL: "", LC_MESSAGES: "", LANG: "C", LANGUAGE: "" });
  assert.notEqual(zh.status, 0);
  assert.match(zh.stderr, /用法：bun cli\.mjs status/);
  assert.doesNotMatch(zh.stderr, /Usage: bun cli\.mjs status/);
});

test("backend message catalog covers both languages, keeps placeholders aligned and falls back safely", () => {
  const messages = i18n.messages, source = read("page/i18n.js");
  const block = source.slice(source.indexOf("const MESSAGES = {"), source.indexOf("const hasOwn ="));
  const declared = [...block.matchAll(/^\s{4}"([^"]+)":\s*\{/gm)].map(match => match[1]);
  assert.deepEqual([...new Set(declared)].sort(), declared.slice().sort(), "no duplicate catalog keys");
  assert.equal(Object.keys(messages).length, declared.length);
  const params = fn => /\(([^)]*)\)\s*=>/.exec(fn.toString())?.[1].split(",").map(item => item.trim().replace(/^\{|\}$/g, "")).filter(Boolean).sort().join(",") || "";
  for (const [id, entry] of Object.entries(messages)) {
    assert.ok(entry && "zh" in entry && "en" in entry, `${id} has zh and en`);
    for (const lang of ["zh", "en"]) assert.ok(["string", "function"].includes(typeof entry[lang]), `${id}.${lang} is a string or function`);
    if (typeof entry.zh === "string" && typeof entry.en === "string") {
      const placeholders = value => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join(",");
      assert.equal(placeholders(entry.zh), placeholders(entry.en), `${id} placeholders match`);
    } else {
      assert.equal(params(entry.zh), params(entry.en), `${id} function parameters match`);
    }
    if (entry.legacy) for (const pattern of entry.legacy) assert.ok(pattern instanceof RegExp, `${id} legacy pattern`);
    if (typeof entry.zh === "string" && !/\{\w+\}/.test(entry.zh)) {
      assert.equal(localizeText("en", entry.zh), typeof entry.en === "string" ? entry.en : entry.en({}), `${id} old Chinese message is recognized`);
    }
  }
  // Every literal id used by backend code exists in the catalog.
  const referenced = new Set();
  for (const file of ["board.mjs", "campaign.mjs", "cli.mjs", "client.mjs", "engine.mjs", "events.mjs", "history.mjs", "index.mjs", "install.mjs", "models.mjs", "runner.mjs", "server.mjs", "skills.mjs", "storage.mjs", "tui.mjs", "usage-history.mjs", "webagent.mjs", "sync/host.mjs"]) {
    const code = read(file);
    for (const match of code.matchAll(/(?:text|translate|say|sayAppend|sayWith|error|i18nError|meta|ref|tagError|record|infoOf)\(\s*(?:[A-Za-z_$][\w$.]*\s*,\s*)?["']([a-z]+\.[A-Za-z0-9_.]+)["']/g)) referenced.add(match[1]);
    for (const match of code.matchAll(/(?:msgId|noteId)\s*[:=]\s*["']([a-z]+\.[A-Za-z0-9_.]+)["']/g)) referenced.add(match[1]);
  }
  for (const id of referenced) assert.ok(id in messages, `catalog missing referenced id ${id}`);
  assert.ok(referenced.size > 150);

  // Missing translation falls back to the Chinese source; unknown ids use the caller's fallback.
  messages["test.zhOnly"] = { zh: "只有中文" };
  try {
    assert.equal(text("en", "test.zhOnly"), "只有中文");
    assert.equal(text("zh", "test.zhOnly"), "只有中文");
  } finally { delete messages["test.zhOnly"]; }
  assert.equal(text("en", "test.notThere", {}, "raw fallback"), "raw fallback");
  assert.equal(text("en", "test.notThere"), "");
  assert.equal(localizeError("en", { error: "unrecognized upstream diagnostic" }), "unrecognized upstream diagnostic");
});

test("one run record toggles between Chinese and English repeatedly without rerunning or rewriting state", async t => {
  const p = fixture(t);
  const runner = new Runner(p.dir, { gap: 0, wait: async () => {}, fetcher: async url => {
    const path = new URL(url).pathname;
    if (path === "/v2/activity/growth/subscribe-task/status") return ok({});
    if (path === "/v2/report") return ok({});
    if (path === "/activity/growth/streak") return ok({ streak: { days: 3 } });
    throw new Error("unexpected endpoint " + path);
  } });
  const job = runner.submit(["activity"], ["cn:u1"]);
  await until(() => done(job), "activity job");
  assert.equal(job.status, "succeeded");
  assert.ok(job.logs.every(entry => entry.msgId && entry.msgParams), "new logs persist a stable id and params beside Chinese text");
  const raw = runner.boardView();
  const rawSnapshot = JSON.stringify(raw);
  const stateBefore = JSON.stringify(runner.state.jobs);
  const fileBefore = readFileSync(join(p.dir, "state.json"), "utf8");
  const zhMessages = job.logs.map(entry => entry.message);
  assert.deepEqual(zhMessages, ["开始连登活跃", "国内活跃已生效，连续 3 天", "连登活跃已完成"]);

  const seen = [];
  for (const locale of ["en", "zh", "en", "en", "zh", "en"]) {
    const view = localizeView(locale, raw);
    const messages = view.jobs[0].logs.map(entry => entry.message);
    if (locale === "en") assert.deepEqual(messages, ["Starting Streak activity", "China activity is active; 3-day streak", "Streak activity completed"]);
    else assert.deepEqual(messages, zhMessages);
    assert.equal(JSON.stringify(view.jobs[0].status), JSON.stringify("succeeded"));
    assert.equal(JSON.stringify(view.jobs[0].counts), JSON.stringify(job.counts));
    seen.push(JSON.stringify(messages));
    // Frontends get the raw Chinese view for zh; metadata stripping only affects MCP-shaped output.
    if (locale === "zh") assert.equal(view, raw);
    const stripped = localizeView(locale, raw, { stripMetadata: true });
    assert.deepEqual(metaPaths(stripped), []);
    assert.equal(stripped.jobs[0].logs.length, 3);
  }
  assert.equal(seen.at(0), seen.at(2));
  assert.equal(seen.at(0), seen.at(3));
  assert.equal(seen.at(1), seen.at(4));
  assert.equal(JSON.stringify(raw), rawSnapshot, "localizing never mutates the snapshot");
  assert.equal(JSON.stringify(runner.state.jobs), stateBefore, "localizing never mutates runner state");
  assert.equal(readFileSync(join(p.dir, "state.json"), "utf8"), fileBefore, "localizing never rewrites stored history");
  // MCP-shaped zh and en outputs keep exactly the same field layout.
  const zhStripped = localizeView("zh", raw, { stripMetadata: true });
  const enStripped = localizeView("en", raw, { stripMetadata: true });
  assert.deepEqual(paths(enStripped), paths(zhStripped));
  assert.deepEqual(metaPaths(zhStripped), []);
  assert.equal(zhStripped.jobs[0].logs[0].message, "开始连登活跃");
  assert.equal(enStripped.jobs[0].logs[0].message, "Starting Streak activity");
});

test("old history records are translated when recognizable, left alone otherwise, and never rewritten", t => {
  const now = new Date().toISOString();
  const oldLogs = [
    { at: now, account: "cn:u1", message: "Chat task：已领奖，100 积分 / 5 能量" },
    { at: now, account: "cn:u1", message: "活动：完成 2 项，领取 1 项 +50 积分" },
    { at: now, account: "cn:u1", message: "国际版网页会话：今天已完成" },
    { at: now, account: "cn:u1", message: "/v2/activity/growth/tasks: HTTP 500，boom" },
    { at: now, account: "cn:u1", message: "/v2/activity/growth/tasks: HTTP 502，上游返回 未知类型，不是 JSON" },
    { at: now, account: "cn:u1", message: "网络/代理连续失败 3 次，自动任务暂停到 10:30；手动执行仍可" },
    { at: now, account: "cn:u1", message: "本轮有部分失败的项目：tasks、travel；详见执行记录" },
    { at: now, account: "cn:u1", message: "开始全部任务" },
    { at: now, account: "cn:u1", message: "全部任务已完成" },
    { at: now, account: "cn:u1", message: "任务一：已领奖，20 积分 / 0 能量" },
    { at: now, account: "cn:u1", message: "未知的旧记录，保持原样" }
  ];
  const oldState = {
    daily: {}, slots: {}, reports: {},
    jobs: [
      {
        id: "old-legacy", actions: ["tasks"], accounts: ["cn:u1"], status: "failed", trigger: "manual", created: now, started: now, finished: now,
        logs: oldLogs,
        results: [{ account: "cn:u1", action: "tasks", ok: false, error: "部分任务失败：create_canvas：boom" }],
        queue: [{ account: "cn:u1", status: "failed", actions: ["tasks"], completed: 1, total: 1, message: "任务已暂停，跳过后续操作" }]
      },
      {
        id: "old-running", actions: ["tasks"], accounts: ["cn:u1"], status: "running", trigger: "schedule", created: now,
        logs: [{ at: now, account: "cn:u1", message: "开始成长任务" }], results: [],
        queue: [{ account: "cn:u1", status: "running", actions: ["tasks"], completed: 0, total: 1 }]
      }
    ]
  };
  const p = fixture(t, { state: oldState });
  const runner = new Runner(p.dir);
  const persisted = readJSON(join(p.dir, "state.json"));
  const oldJob = persisted.jobs.find(job => job.id === "old-legacy");
  assert.deepEqual(oldJob.logs, oldLogs, "old log entries are preserved byte for byte, without added metadata");
  assert.equal(oldJob.results[0].error, "部分任务失败：create_canvas：boom");
  assert.equal(oldJob.queue[0].message, "任务已暂停，跳过后续操作");
  const interrupted = persisted.jobs.find(job => job.id === "old-running");
  assert.equal(interrupted.status, "interrupted");
  assert.equal(interrupted.queue[0].status, "interrupted");
  assert.equal(interrupted.logs[0].message, "开始成长任务", "previous log kept");
  assert.equal(interrupted.logs.at(-1).msgId, "runner.restartInterrupted");
  assert.equal(interrupted.logs.at(-1).message, "服务重启中断了执行；定时任务会在重试窗口补跑");

  const view = runner.boardView();
  const en = localizeView("en", view);
  const legacyJob = en.jobs.find(job => job.id === "old-legacy");
  assert.deepEqual(legacyJob.logs.map(entry => entry.message), [
    "Chat task: claimed, 100 credits / 5 energy",
    "Campaigns: 2 completed, claimed 1, +50 credits",
    "WorkBuddy AI web session: already done today",
    "/v2/activity/growth/tasks: HTTP 500: boom",
    "/v2/activity/growth/tasks: HTTP 502; upstream returned an unknown content type instead of JSON",
    "Network/proxy failed 3 times in a row; automatic tasks paused until 10:30; manual runs still work",
    "Some tasks failed this round: Growth tasks, Buddy travel; see the run history",
    "Starting All tasks",
    "All tasks completed",
    "任务一: claimed, 20 credits / 0 energy",
    "未知的旧记录，保持原样"
  ]);
  assert.equal(localizeView("en", { jobs: runner.state.jobs }).jobs.find(job => job.id === "old-legacy").results[0].error, "Some tasks failed: create_canvas: boom");
  assert.equal(legacyJob.queue[0].message, "Tasks are paused; skipping remaining actions");
  const restarted = en.jobs.find(job => job.id === "old-running");
  assert.equal(restarted.logs[0].message, "Starting Growth tasks");
  assert.equal(restarted.logs.at(-1).message, "The service restarted and interrupted this run; scheduled tasks will catch up within the retry window");

  const zh = localizeView("zh", view);
  assert.deepEqual(zh.jobs.find(job => job.id === "old-legacy").logs.map(entry => entry.message), oldLogs.map(entry => entry.message));
  assert.deepEqual(readJSON(join(p.dir, "state.json")).jobs.find(job => job.id === "old-legacy").logs, oldLogs, "switching display language never rewrites old history");
});

test("legacy snapshots localize at display while raw fields stay backward compatible", () => {
  const now = Date.parse("2026-12-26T10:00:00+08:00"), day = "2026-12-26";
  const raw = {
    generated: new Date(now).toISOString(), at: now, version, enabled: true,
    fault: { state: "后台无响应", notice: "后台无响应：访问 http://127.0.0.1:3439 超时，请查看 /tmp/service.log。", blocked: "后台没有响应，暂时不能操作" },
    networkPaused: { until: now + 600_000, at: now, message: "网络/代理连续失败 3 次，自动任务暂停到 10:30；手动执行仍可" },
    sync: { role: "master", target: "00000000-0000-0000-0000-000000000001", paused: false, picks: [], devices: [{ name: "设备 102A4DEC", role: "master", online: true }], snapshot: { name: "设备 AABBCCDD", local: false, online: true, until: now, generation: 2 }, choices: [{ id: "api", name: "密钥 ABCDEF", realm: "cn", kind: "api" }] },
    models: {
      cn: { plan: { name: "Free", paid: false }, models: [{ id: "m1", name: "M1", rate: 1, promo: { label: "夜间折扣", note: "原说明", hours: "23:00–08:00、08:00–09:00", rate: 0.5, until: now } }], error: "/v3/config: HTTP 500，boom" },
      ent: { plan: { name: "企业", paid: true }, models: [] }
    },
    intlModels: ["m1"],
    jobs: [{ id: "j", actions: ["tasks"], accounts: ["cn:u1"], status: "partial", counts: { succeeded: 1, failed: 1, limited: 0, total: 2 }, created: new Date(now).toISOString(), logs: [], results: [], queue: [] }],
    accounts: [{
      id: "cn:u1", name: "Fixture", realm: "cn", enabled: true,
      errors: {
        balance: "/billing/meter/get-user-resource: HTTP 500，boom",
        login: "/login: HTTP 401，unauthorized",
        usage: "/billing/usage: HTTP 429，slow down"
      },
      balance: { balance: 100, size: 300, packages: [{ name: "积分包", balance: 10, size: 20 }, { name: "企业月度额度", balance: 5, size: 50 }] },
      campaigns: [{ code: "campaign_starbucks_2026", label: "星巴克协作", tasks: [{ code: "ai_chat", label: "与 AI 对话 3 次", progress: 0, target: 3 }], error: "活动任务读取失败：boom" }],
      tasks: { total: 1, claimed: 0, credit: 0, open: [{ code: "missing", title: "Unsupported", state: "manual", note: "尚未适配此任务，欢迎到 GitHub 提 issue" }] },
      usage: { credit: 5, models: [{ model: "未知", credit: 5, count: 1 }], recent: [{ at: now, credit: 5, model: "未知" }] },
      ledger: { gained: 10, used: 0, sources: [["每日签到", 10], ["猫猫旅行", 2]], entries: [{ at: now, credit: 10, source: "每日签到", name: "积分包" }], earned: { day, total: 10, modules: { checkin: 10 } } },
      restricted: { at: now, message: "/v2/report: HTTP 403，账号存在异常行为" },
      webPaused: { at: now, message: "网页会话：需要可用的 CODEBUDDY_API_KEY。当前 OAuth 登录没有提供该 Key，免费账号也无法创建个人 API Key；请使用已有 Key 的付费账号" }
    }]
  };
  const before = JSON.stringify(raw);
  const view = localizeView("en", raw);
  assert.equal(JSON.stringify(raw), before, "display localization does not mutate the legacy snapshot");
  assert.deepEqual(localizeView("zh", raw), raw, "the Chinese view keeps every raw field");
  assert.equal(view.fault.state, "Backend not responding");
  assert.equal(view.fault.notice, "Backend not responding: timed out accessing http://127.0.0.1:3439; see /tmp/service.log.");
  assert.equal(view.fault.blocked, "The backend is not responding; actions are unavailable for now");
  assert.equal(view.networkPaused.message, "Network/proxy failed 3 times in a row; automatic tasks paused until 10:30; manual runs still work");
  assert.equal(view.sync.devices[0].name, "Device 102A4DEC");
  assert.equal(view.sync.snapshot.name, "Device AABBCCDD");
  assert.equal(view.sync.choices[0].name, "Key ABCDEF");
  assert.equal(view.models.cn.error, "/v3/config: HTTP 500: boom");
  assert.equal(view.models.cn.models[0].promo.hours, "23:00–08:00, 08:00–09:00");
  assert.equal(view.models.cn.models[0].promo.label, "夜间折扣", "upstream promotion label is kept as a proper name");
  assert.equal(view.models.ent.plan.name, "Enterprise");
  const row = view.accounts[0];
  assert.equal(row.errors.balance, "/billing/meter/get-user-resource: HTTP 500: boom");
  assert.equal(row.errors.login, "/login: HTTP 401: unauthorized");
  assert.equal(row.errors.usage, "/billing/usage: HTTP 429: slow down");
  assert.deepEqual(row.errorStatus, { balance: 500, login: 401, usage: 429 });
  assert.deepEqual(row.balance.packages.map(item => item.name), ["Credit package", "Enterprise monthly quota"]);
  assert.equal(row.campaigns[0].label, "Starbucks Collab");
  assert.equal(row.campaigns[0].tasks[0].label, "Chat with AI 3 times");
  assert.equal(row.campaigns[0].error, "Could not read campaign tasks: boom");
  assert.equal(row.tasks.open[0].note, "This task is not supported yet; feel free to open a GitHub issue");
  assert.equal(row.usage.models[0].model, "Unknown");
  assert.equal(row.usage.recent[0].model, "Unknown");
  assert.deepEqual(row.ledger.sources, [["Daily check-in", 10], ["Buddy travel", 2]]);
  assert.equal(row.ledger.entries[0].source, "Daily check-in");
  assert.equal(row.ledger.entries[0].name, "Credit package");
  assert.equal(row.restricted.message, "/v2/report: HTTP 403: 账号存在异常行为");
  assert.match(row.webPaused.message, /^Web session: a valid CODEBUDDY_API_KEY is required/);
  // Stripped MCP-shaped views keep the raw legacy fields they had before, minus only additive metadata.
  const stripped = localizeView("en", raw, { stripMetadata: true });
  assert.deepEqual(metaPaths(stripped), []);
  assert.equal(stripped.accounts[0].errors.balance, "/billing/meter/get-user-resource: HTTP 500: boom");
});

class Element {
  constructor(tag) {
    this.tag = tag; this.children = []; this.dataset = {}; this.style = {}; this.attributes = {}; this.className = "";
    this.classList = { toggle() {}, add() {}, remove() {} };
  }
  append(...children) { this.children.push(...children); }
  prepend(...children) { this.children.unshift(...children); }
  replaceChildren(...children) { this.children = [...children]; this._text = ""; }
  setAttribute(name, value) { this.attributes[name] = String(value); if (name === "class") this.className = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener() {}
  remove() {}
  focus() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
  closest() { return null; }
  getBoundingClientRect() { return { left: 0, right: 500, width: 500, top: 0, height: 300 }; }
  get firstChild() { return this.children[0]; }
  get lastChild() { return this.children.at(-1); }
  get textContent() { return this.children.length ? this.children.map(child => typeof child === "string" ? child : child.textContent ?? "").join("") : (this._text || ""); }
  set textContent(value) { this.children = []; this._text = String(value ?? ""); }
}
function collectText(node, out = []) {
  if (typeof node === "string") { out.push(node); return out; }
  if (!node || typeof node !== "object") return out;
  if (node._text) out.push(node._text);
  for (const child of node.children || []) collectText(child, out);
  return out;
}
function loadBoard(extras) {
  const document = { documentElement: { lang: "" }, body: { dataset: {} }, getElementById: () => null, createElement: tag => new Element(tag), createElementNS: (ns, tag) => new Element(tag), querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, activeElement: null };
  const context = vm.createContext({ console, document, ResizeObserver: undefined, ...extras });
  for (const file of ["page/i18n.js", "page/board.js"]) vm.runInContext(read(file), context);
  return context;
}
function boardAccount(now) {
  return {
    id: "cn:u1", name: "Fixture", realm: "cn", expires: now + 86400_000, errors: {}, health: { state: "normal", failures: 0 },
    balance: { balance: 120, size: 300, packages: [] }, streak: { days: 3, active: true, makeupCards: 0 },
    tasks: { total: 0, claimed: 0, credit: 0, open: [] }, travel: { state: "idle" }, checkin: { outcome: "claimed", credit: 30 },
    ledger: { gained: 0, used: 0, sources: [], entries: [], earned: { day: "2026-12-26", total: 0, modules: {} } }
  };
}
function boardView(now, extra = {}) {
  return {
    generated: new Date(now).toISOString(), at: now, enabled: true, version: "0.8.59",
    accounts: [boardAccount(now)], schedules: { daily: [], tasks: [], sweep: [], night: [] }, intlSchedules: { daily: [], web: [] },
    today: { timezone: "Asia/Shanghai", slots: [], next: null }, jobs: [], pageReceipts: [], ...extra
  };
}

test("the same backend serves a Chinese Magpie sidebar and an English standalone panel at once", async t => {
  const p = fixture(t);
  const runner = new Runner(p.dir, { gap: 0, wait: async () => {}, fetcher: async url => {
    const path = new URL(url).pathname;
    if (path === "/v2/activity/growth/subscribe-task/status") return ok({});
    if (path === "/v2/report") return ok({});
    if (path === "/activity/growth/streak") return ok({ streaks: null, streak: { days: 2 } });
    throw new Error("unexpected endpoint " + path);
  } });
  const job = runner.submit(["activity"], ["cn:u1"]);
  await until(() => done(job), "job");
  const { server } = createService({ dir: p.dir, runner });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = lang => ({ "Content-Type": "application/json", "X-WorkBuddy-Plus": "1", "Accept-Language": lang });
  // Concurrent requests from both front ends to the same service.
  const [zhStatus, enStatus, zhRetry, enRetry, noHeader] = await Promise.all([
    fetch(base + "/api/status", { headers: headers("zh-CN") }),
    fetch(base + "/api/status", { headers: headers("en-US") }),
    fetch(base + "/api/retry", { method: "POST", headers: headers("zh-CN,zh;q=0.9"), body: JSON.stringify({ id: "missing" }) }),
    fetch(base + "/api/retry", { method: "POST", headers: headers("en-US,en;q=0.9"), body: JSON.stringify({ id: "missing" }) }),
    fetch(base + "/api/retry", { method: "POST", headers: { "Content-Type": "application/json", "X-WorkBuddy-Plus": "1" }, body: JSON.stringify({ id: "missing" }) })
  ]);
  assert.equal(zhStatus.status, 200);
  const [zhView, enView] = [await zhStatus.json(), await enStatus.json()];
  assert.deepEqual(zhView, enView, "read snapshots stay raw Chinese for old clients and do not switch globally");
  assert.equal(zhView.jobs[0].logs[0].message, "开始连登活跃");
  assert.equal(zhRetry.status, 400);
  assert.equal(enRetry.status, 400);
  assert.equal((await noHeader.json()).error, "没有需要重试的操作", "old clients without Accept-Language keep Chinese");
  const zhError = await zhRetry.json(), enError = await enRetry.json();
  assert.equal(zhError.error, "没有需要重试的操作");
  assert.equal(enError.error, "Nothing to retry");
  assert.equal(zhError.errorMsgId, "runner.nothingToRetry");
  assert.equal(enError.errorMsgId, "runner.nothingToRetry");
  assert.equal(runner.state.jobs[0].logs[0].message, "开始连登活跃", "localized errors do not change stored business data");
  assert.equal(runner.boardView().jobs[0].logs[0].message, "开始连登活跃");

  // Two independent front-end runtimes render the same raw snapshot simultaneously.
  const now = Date.now();
  const baseView = boardView(now, {
    jobs: clone(runner.boardView().jobs)
  });
  const sidebar = loadBoard({ magpie: { theme: { lang: "zh-CN" }, ready: Promise.resolve({ lang: "zh-CN" }), onTheme() {} }, navigator: { language: "en-US" } });
  const standalone = loadBoard({ navigator: { languages: ["en-US", "zh-CN"], language: "en-US" } });
  assert.equal(sidebar.WBI18n.locale, "zh");
  assert.equal(standalone.WBI18n.locale, "en");
  const hostZh = new Element("div"), hostEn = new Element("div");
  sidebar.WBBoard.goTab("schedule");
  standalone.WBBoard.goTab("schedule");
  sidebar.WBBoard.render(hostZh, clone(baseView), now, {});
  standalone.WBBoard.render(hostEn, clone(baseView), now, {});
  const zhText = collectText(hostZh).join(" | "), enText = collectText(hostEn).join(" | ");
  assert.match(zhText, /连登活跃已完成/);
  assert.match(zhText, /定时与记录/);
  assert.doesNotMatch(zhText, /Streak activity completed/);
  assert.match(enText, /Streak activity completed/);
  assert.match(enText, /Schedule & Logs/);
  assert.doesNotMatch(enText, /定时与记录|连登活跃已完成/);
  assert.doesNotMatch(enText, /连登活跃|国内版/);
  assert.equal(sidebar.WBI18n.locale, "zh", "English panel does not change the sidebar runtime locale");
  assert.equal(standalone.WBI18n.locale, "en", "Chinese sidebar does not change the standalone runtime locale");
  // Switching one front end later does not affect the other.
  standalone.WBI18n.setLang("zh");
  assert.equal(sidebar.WBI18n.locale, "zh");
  assert.equal(standalone.WBI18n.locale, "zh");
  const hostEnAgain = new Element("div");
  standalone.WBBoard.render(hostEnAgain, clone(baseView), now, {});
  assert.match(collectText(hostEnAgain).join(" | "), /连登活跃已完成|连登活跃/);
});

test("success, failure, partial failure and legacy record shapes produce equal business results in both languages", async t => {
  const dir = mkdtempSync(join(tmpdir(), "wb-i18n-engine-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  initialize(dir);
  const account = { id: "cn:u1", realm: "cn", name: "fixture", auth: { uid: "u1", access: "private-access", expires: Date.now() + 86400_000 }, source: "magpie" };
  const state = readJSON(join(dir, "state.json")), seen = [];
  const logs = [];
  const serve = async (path, request) => {
    if (path === "/v2/activity/growth/subscribe-task/status") return ok({});
    if (path === "/v2/report") {
      if (request?.body && JSON.stringify(request.body).includes("fail-round")) return Response.json({ code: 500, msg: "boom" }, { status: 500 });
      if (request?.body && JSON.stringify(request.body).includes("limit")) return Response.json({ code: 1, msg: "slow down" }, { status: 429 });
      return ok({});
    }
    if (path === "/activity/growth/streak") return ok({ streak: { days: 2 } });
    if (path === "/v2/activity/growth/tasks") return ok({ tasks: [
      { task_code: "done_task", title: "Chat task", accept_status: "claimed", progress: { current: 1, target: 1 } },
      { task_code: "create_canvas", title: "Canvas", accept_status: "accepted", progress: null }
    ] });
    if (path === "/activity/growth/heatmap") return ok({ cells: [] });
    if (path === "/portal/activity/config") return ok({});
    if (path === "/v2/activity/growth/tasks/accept") return ok({ results: [] });
    throw new Error("unexpected endpoint " + path);
  };
  const client = new WorkBuddyClient(account, { ...defaults, proxy: "" }, { gap: 0, wait: async () => {}, fetcher: async (url, init = {}) => {
    const path = new URL(url).pathname;
    const request = init.body === undefined ? undefined : { body: JSON.parse(init.body) };
    seen.push(path);
    return serve(path, request);
  } });
  const context = { account, config: { ...defaults, proxy: "" }, state, log: (message, level, info) => logs.push({ message, level, ...(info || {}) }), checkpoint() {}, pollDelay: 0, pace: 0, signal: new AbortController().signal, web: { poll: 0, sleep: async () => {} } };
  const run = action => perform(action, client, context);

  // success
  const success = await run("activity");
  assert.deepEqual(success, { days: 2 });
  assert.equal(logs.at(-1).msgId, "engine.activityEffective");
  assert.equal(localizeRecord("zh", logs.at(-1)), "国内活跃已生效，连续 2 天");
  assert.equal(localizeRecord("en", logs.at(-1)), "China activity is active; 2-day streak");
  assert.equal(logs.at(-1).message, "国内活跃已生效，连续 2 天", "stored message remains Chinese");

  // partial failure: one unsupported task raises a task error inside the round
  logs.length = 0;
  let partial;
  try { await run("tasks"); } catch (error) { partial = error; }
  assert.ok(partial, "the partial round rejects");
  assert.equal(partial.partial, true);
  assert.equal(partial.limited, false);
  assert.deepEqual(partial.counts, { succeeded: 1, failed: 1, limited: 0, total: 2 });
  assert.equal(partial.msgId, "engine.roundPartial");
  assert.equal(partial.message, "部分任务失败：create_canvas：create_canvas 缺少有效进度信息");
  assert.equal(localizeError("en", partial), "Some tasks failed: create_canvas: create_canvas is missing valid progress data");
  assert.equal(localizeError("zh", partial), partial.message);
  const failedLog = logs.find(entry => entry.msgId === "engine.taskFailed");
  assert.ok(failedLog && failedLog.msgParams.code === "create_canvas");
  assert.equal(localizeRecord("zh", failedLog), failedLog.message);
  assert.equal(localizeRecord("en", failedLog), "create_canvas: create_canvas is missing valid progress data");

  // failure: upstream HTTP 500
  state.daily = {};
  const failClient = new WorkBuddyClient(account, { ...defaults, proxy: "" }, { gap: 0, wait: async () => {}, fetcher: async () => Response.json({ code: 500, msg: "boom" }, { status: 500 }) });
  let failure;
  try { await perform("activity", failClient, { ...context, log: () => {} }); } catch (error) { failure = error; }
  assert.ok(failure instanceof UpstreamError);
  assert.equal(failure.status, 500);
  assert.ok(!failure.limited);
  assert.equal(failure.restricted, false);
  assert.equal(dropped(failure), false);
  assert.equal(failure.msgId, "client.httpError");
  assert.equal(failure.message, "/v2/report: HTTP 500，boom");
  assert.equal(localizeError("en", failure), "/v2/report: HTTP 500: boom");
  assert.equal(localizeError("zh", failure), failure.message);
  assert.equal(localizeView("en", { jobs: [{ logs: [{ message: failure.message, msgId: failure.msgId, msgParams: failure.msgParams }], results: [{ ok: false, error: failure.message, errorMsgId: failure.msgId, errorMsgParams: failure.msgParams }] }] }).jobs[0].logs[0].message, "/v2/report: HTTP 500: boom");
});

function runnerWithFetcher(t, fetcher, state) {
  const p = fixture(t, { state });
  const runner = new Runner(p.dir, { gap: 0, wait: async () => {}, fetcher });
  return { ...p, runner };
}

test("rate limits, risk control and timeouts keep their error class and retry behavior in both languages", async t => {
  const account = { id: "cn:u1", name: "A", realm: "cn", auth: { access: "private-access", uid: "u1" } };
  // A 429 retries exactly three times and surfaces as RateLimited; display localization changes no flags.
  let calls = 0; const retries = [];
  const limited = new WorkBuddyClient(account, { ...defaults, proxy: "" }, { gap: 0, wait: async () => {}, onRetry: event => retries.push(event), fetcher: async () => { calls++; return Response.json({ code: 6004, msg: "slow down" }, { status: 429 }); } });
  let rateError;
  try { await limited.request("/v2/chat/completions", { body: { model: "glm-5.2" } }); } catch (error) { rateError = error; }
  assert.ok(rateError instanceof RateLimited);
  assert.equal(rateError.status, 429);
  assert.equal(rateError.limited, true);
  assert.equal(rateError.restricted, false);
  assert.equal(rateError.msgId, "client.rateLimited");
  assert.equal(rateError.message, "/v2/chat/completions: 上游限流（HTTP 429），稍后会自动重试");
  assert.equal(localizeError("en", rateError), "/v2/chat/completions: upstream rate limit (HTTP 429); retrying automatically later");
  assert.equal(localizeError("zh", rateError), rateError.message);
  assert.equal(calls, 3);
  assert.deepEqual(retries.map(event => [event.attempt, event.status, event.error, event.waitMs]), [[1, 429, true, 5000], [2, 429, true, 20000], [3, 429, true, 0]]);
  assert.equal(localizeView("en", { jobs: [{ status: "deferred", counts: { succeeded: 0, failed: 1, limited: 1, total: 1 }, logs: [{ message: rateError.message, msgId: rateError.msgId, msgParams: rateError.msgParams }] }] }).jobs[0].status, "deferred");

  // A transient 429 followed by success retries once and completes the same way.
  let attempts = 0; const successRetries = [];
  const recovering = new WorkBuddyClient(account, { ...defaults, proxy: "" }, { gap: 0, wait: async () => {}, onRetry: event => successRetries.push(event), fetcher: async () => { attempts++; return attempts === 1 ? Response.json({ code: 1, msg: "slow" }, { status: 429 }) : ok({ ok: true }); } });
  assert.deepEqual(await recovering.request("/v2/test"), { ok: true });
  assert.equal(attempts, 2);
  assert.deepEqual(successRetries.map(event => [event.attempt, event.status, event.error, event.waitMs]), [[1, 429, true, 5000], [2, 200, false, 0]]);

  // Risk control still triggers on both upstream wordings, and is not confused with localization.
  for (const message of ["账号存在异常行为，请稍后再试", "Account has been restricted"]) {
    let reply = () => Response.json({ code: "11-128", msg: message }, { status: 403 });
    const client = new WorkBuddyClient(account, { ...defaults, proxy: "" }, { gap: 0, wait: async () => {}, fetcher: async () => reply() });
    let error;
    try { await client.request("/v2/report", { body: {} }); } catch (caught) { error = caught; }
    assert.equal(error.restricted, true, message + " must stay restricted");
    assert.ok(!error.limited);
    assert.equal(error.status, 403);
    assert.equal(dropped(error), false);
    assert.equal(isRestricted(429, { msg: message }), false);
    assert.match(localizeError("en", error), /^\/v2\/report: HTTP 403: /, "wrapper is localized");
    assert.ok(localizeError("en", error).endsWith(message), "raw upstream detail is retained for diagnosis");
  }

  // Timeout transport failures stay network failures.
  const timedOut = Object.assign(new Error("timed out"), { code: "ETIMEDOUT" });
  const timeoutFetcher = async () => { throw timedOut; };
  const timed = new WorkBuddyClient(account, { ...defaults, proxy: "" }, { gap: 0, wait: async () => {}, fetcher: timeoutFetcher });
  await assert.rejects(timed.request("/v2/report", { body: {} }), error => {
    assert.equal(error, timedOut);
    assert.equal(dropped(error), true);
    assert.equal(error.status, undefined);
    return true;
  });
});

test("runner scenarios localize success, restriction, timeout pause, retry and interruption without changing outcomes", async t => {
  // Restricted upstream stops the account and records metadata; output switches language at display.
  {
    const p = fixture(t);
    const runner = new Runner(p.dir, { gap: 0, wait: async () => {}, fetcher: async () => Response.json({ code: "11-128", msg: "账号存在异常行为" }, { status: 403 }) });
    const job = runner.submit(["activity"], ["cn:u1"]);
    await until(() => done(job), "restricted job");
    assert.equal(job.status, "failed");
    assert.equal(job.results[0].restricted, true);
    assert.equal(job.results[0].ok, false);
    assert.equal(job.results[0].errorMsgId, "client.httpError");
    assert.equal(job.logs.at(-1).msgId, "runner.restricted");
    const view = runner.boardView();
    const en = localizeView("en", view), zh = localizeView("zh", view);
    assert.equal(en.jobs[0].logs.at(-1).message, "Streak activity was restricted by upstream: /v2/report: HTTP 403: 账号存在异常行为; automatic tasks for this account are paused for today");
    assert.equal(zh.jobs[0].logs.at(-1).message, job.logs.at(-1).message);
    assert.equal(en.jobs[0].status, zh.jobs[0].status);
    assert.deepEqual(en.jobs[0].counts, zh.jobs[0].counts);
    assert.equal(runner.state.restricted["cn:u1"].msgId, "client.httpError");
    const detailEn = localizeView("en", { jobs: runner.state.jobs });
    assert.equal(detailEn.jobs[0].results[0].restricted, true);
    const stripped = localizeView("en", view, { stripMetadata: true });
    assert.deepEqual(metaPaths(stripped), []);
    assert.equal(stripped.jobs[0].status, "failed");
  }

  // Timeout counts as a network failure, and three failures pause the route with a localized notice.
  {
    const p = fixture(t);
    const timedOut = Object.assign(new Error("timed out"), { code: "ETIMEDOUT" });
    const runner = new Runner(p.dir, { gap: 0, wait: async () => {}, fetcher: async () => { throw timedOut; } });
    for (let i = 0; i < 3; i++) {
      const job = runner.submit(["activity"], ["cn:u1"]);
      await until(() => done(job), "timeout job " + i);
      assert.equal(job.status, "failed");
      assert.equal(job.results[0].network, true);
    }
    const view = runner.boardView();
    assert.ok(view.networkPaused, "third network failure paused the route");
    const en = localizeView("en", view), zh = localizeView("zh", view);
    assert.equal(en.networkPaused.message, "China: timed out");
    assert.equal(zh.networkPaused.message, view.networkPaused.message);
    assert.match(en.jobs[0].logs.at(-1).message, /^Network\/proxy failed 3 times in a row; automatic tasks paused until \d{2}:\d{2}; manual runs still work$/);
    assert.match(en.jobs.at(-1).logs.at(-1).message, /^Streak activity: network\/proxy failure \(1\/3\): timed out$/);
    assert.equal(en.networkPaused.until, zh.networkPaused.until);
  }

  // Retry repeats only failed actions; localized views keep the same status, counts and retry link.
  {
    const p = fixture(t);
    let refuse = true;
    const runner = new Runner(p.dir, { gap: 0, wait: async () => {}, fetcher: async url => {
      const path = new URL(url).pathname;
      if (refuse && path === "/v2/report") return Response.json({ code: 500, msg: "boom" }, { status: 500 });
      if (path === "/v2/report") return ok({});
      if (path === "/activity/growth/streak") return ok({ streak: { days: 4 } });
      throw new Error("unexpected endpoint " + path);
    } });
    const first = runner.submit(["activity"], ["cn:u1"]);
    await until(() => done(first), "failed first job");
    assert.equal(first.status, "failed");
    refuse = false;
    const retried = runner.retry(first.id);
    await until(() => done(retried), "retried job");
    assert.equal(retried.status, "succeeded");
    assert.equal(retried.retryOf, first.id);
    assert.deepEqual([...new Set(retried.results.map(result => result.action))], ["activity"]);
    const view = { jobs: runner.state.jobs };
    const en = localizeView("en", view), zh = localizeView("zh", view);
    for (const localeView of [en, zh]) {
      const rows = Object.fromEntries(localeView.jobs.map(job => [job.id === first.id ? "first" : "retry", { status: job.status, counts: job.counts, retryOf: job.retryOf ? "first" : undefined, actions: job.results.map(result => [result.action, result.ok]) }]));
      assert.deepEqual(rows, {
        first: { status: "failed", counts: { succeeded: 0, failed: 1, limited: 0, total: 1 }, retryOf: undefined, actions: [["activity", false]] },
        retry: { status: "succeeded", counts: { succeeded: 1, failed: 0, limited: 0, total: 1 }, retryOf: "first", actions: [["activity", true]] }
      });
    }
    const firstEn = en.jobs.find(job => job.id === first.id), retryEn = en.jobs.find(job => job.id === retried.id);
    const firstZh = zh.jobs.find(job => job.id === first.id);
    assert.equal(retryEn.logs.at(-1).message, "Streak activity completed");
    assert.equal(firstEn.logs.at(-1).message, "Streak activity failed: /v2/report: HTTP 500: boom");
    assert.equal(firstZh.logs.at(-1).message, "activity 失败：/v2/report: HTTP 500，boom");
  }

  // Cancelling an in-flight job marks it cancelled instead of failing or finishing it.
  {
    const p = fixture(t);
    const entered = Promise.withResolvers();
    const runner = new Runner(p.dir, { gap: 0, wait: async () => {}, fetcher: async (url, init) => {
      entered.resolve();
      await new Promise((resolve, reject) => init.signal.addEventListener("abort", () => reject(init.signal.reason), { once: true }));
    } });
    const job = runner.submit(["activity"], ["cn:u1"]);
    await entered.promise;
    runner.cancel(job.id);
    await until(() => done(job), "cancelled job");
    assert.equal(job.status, "cancelled");
    const view = runner.boardView();
    const en = localizeView("en", view);
    assert.equal(en.jobs[0].status, "cancelled");
    assert.equal(en.jobs[0].queue[0].status, "cancelled");
    assert.equal(localizeError("en", Object.assign(new Error("用户停止了执行"), { msgId: "runner.userStopped" })), "Stopped by user");
    assert.equal(localizeError("zh", Object.assign(new Error("用户停止了执行"), { msgId: "runner.userStopped" })), "用户停止了执行");
  }
});

test("message parameters are sanitized and never leak tokens, proxy passwords, request bodies or account secrets", async t => {
  const dirty = cleanParams({
    url: "http://alice:supersecret@proxy.example:8080/path",
    header: "Authorization: Bearer abc.def.ghi",
    basic: "Basic dXNlcjpwYXNz",
    query: "https://api.example/x?access_token=tok123&api_key=key456&password=pw789",
    cookie: "Cookie: session=abc",
    secret: "client_secret=shh",
    nested: [{ legacy: "代理 http://bob:pass@host Bearer zzz access_token=xyz" }],
    ref: { msgId: "client.httpError", msgParams: { detail: "api_key=key123" } },
    big: "x".repeat(1500),
    number: 42, flag: true
  });
  const serialized = JSON.stringify(dirty);
  for (const secret of ["supersecret", "abc.def.ghi", "dXNlcjpwYXNz", "tok123", "key456", "pw789", "session=abc", "shh", "bob:pass", "zzz", "xyz", "key123"])
    assert.ok(!serialized.includes(secret), `redacted ${secret}`);
  assert.equal(dirty.number, 42);
  assert.equal(dirty.flag, true);
  assert.ok(dirty.url.includes("http://***@proxy.example:8080"));
  assert.ok(dirty.big.endsWith("...") && dirty.big.length <= 1000);
  assert.equal(dirty.ref.msgId, "client.httpError");
  assert.ok(!JSON.stringify(dirty.ref).includes("key123"));
  assert.ok(!JSON.stringify(dirty.nested).includes("bob:pass"));

  // End-to-end: an upstream error echoing a token and proxy login is stored redacted in every view.
  const p = fixture(t);
  const upstream = "boom Authorization: Bearer sk-live-secret123 api_key=plainkey456 at http://user:pass123@proxy.example:8080";
  const runner = new Runner(p.dir, { gap: 0, wait: async () => {}, fetcher: async (url, init) => {
    const path = new URL(url).pathname;
    if (path === "/v2/report") return Response.json({ code: 500, msg: upstream }, { status: 500 });
    throw new Error("unexpected endpoint " + path);
  } });
  const job = runner.submit(["activity"], ["cn:u1"]);
  await until(() => done(job), "redaction job");
  assert.equal(job.status, "failed");
  const raw = runner.boardView();
  const en = localizeView("en", raw);
  const stripped = localizeView("en", raw, { stripMetadata: true });
  const pageData = `globalThis.WBPLUS = ${JSON.stringify(raw)};`;
  for (const [name, value] of [["runner state", runner.state], ["status", runner.status()], ["raw board", raw], ["English board", en], ["MCP-shaped board", stripped], ["page snapshot", pageData]]) {
    const body = typeof value === "string" ? value : JSON.stringify(value);
    for (const secret of ["sk-live-secret123", "plainkey456", "user:pass123"]) assert.ok(!body.includes(secret), `${name} leaks ${secret}`);
    assert.ok(!body.includes("private-access") && !body.includes("private-refresh"));
  }
  assert.match(en.jobs[0].logs.find(entry => entry.level === "error").message, /Bearer \*\*\*/);
  assert.match(en.jobs[0].logs.find(entry => entry.level === "error").message, /http:\/\/\*\*\*@proxy\.example:8080/);
  assert.deepEqual(metaPaths(stripped), []);

  // Proxy errors keep secrets out of messages and diagnostics too.
  const proxyError = await new WorkBuddyClient({ id: "cn:u1", realm: "cn", auth: { access: "private-access", uid: "u1" } }, { ...defaults, proxy: "http://alice:pw-secret@127.0.0.1:1082" }, {
    gap: 0, fetcher: async () => { throw Object.assign(new Error("ECONNREFUSED: Unable to connect"), { code: "ECONNREFUSED" }); }
  }).fetch("https://www.workbuddy.cn/v2/test").catch(error => error);
  assert.equal(proxyError.msgId, "client.proxyConnect");
  assert.equal(proxyError.message, "代理 127.0.0.1:1082 连不上，检查代理设置或清空代理");
  assert.equal(localizeError("en", proxyError), "Cannot connect to proxy 127.0.0.1:1082; check the proxy settings or clear the proxy");
  assert.ok(!/alice|pw-secret/.test(`${proxyError.message} ${proxyError.diagnostic} ${JSON.stringify(proxyError.msgParams)}`));
});

test("HTTP error responses localize per request while keeping status codes, identifiers and old clients intact", async t => {
  const p = fixture(t);
  const runner = new Runner(p.dir, { gap: 0, wait: async () => {}, fetcher: async url => {
    const path = new URL(url).pathname;
    if (path === "/v2/report") return ok({});
    if (path === "/activity/growth/streak") return ok({ streak: { days: 1 } });
    throw new Error("unexpected endpoint " + path);
  } });
  const job = runner.submit(["activity"], ["cn:u1"]);
  await until(() => done(job), "job");
  const { server } = createService({ runner });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, lang, extra = {}) => fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json", "X-WorkBuddy-Plus": "1", ...(lang ? { "Accept-Language": lang } : {}), ...extra }, body: JSON.stringify(body) });

  const configBefore = readFileSync(join(p.dir, "config.json"), "utf8");
  const invalidZh = await post("/api/config", { ...runner.config(), proxy: "ftp://bad" }, "zh-CN");
  const invalidEn = await post("/api/config", { ...runner.config(), proxy: "ftp://bad" }, "en-US");
  assert.equal(invalidZh.status, 400);
  assert.equal(invalidEn.status, 400);
  const [zhBody, enBody] = [await invalidZh.json(), await invalidEn.json()];
  assert.equal(zhBody.error, "代理需要 http:// 或 https:// 地址");
  assert.equal(enBody.error, "Proxy must be an http:// or https:// address");
  assert.equal(enBody.errorZh, zhBody.error);
  assert.equal(zhBody.errorMsgId, "storage.proxyScheme");
  assert.equal(enBody.errorMsgId, "storage.proxyScheme");
  assert.equal(readFileSync(join(p.dir, "config.json"), "utf8"), configBefore, "rejected config changes nothing in either language");

  const badJson = await post("/api/retry", undefined, "en-US", {});
  assert.equal(badJson.status, 400);
  const badJsonBody = await badJson.json();
  assert.equal(badJsonBody.errorMsgId, "server.invalidJson");
  assert.equal(typeof badJsonBody.error, "string");
  assert.match(badJsonBody.error, /JSON/);

  const missing = await post("/api/retry", { id: "nope" }, null);
  assert.equal(missing.status, 400);
  assert.equal((await missing.json()).error, "没有需要重试的操作");

  const crossZh = await fetch(base + "/api/status", { headers: { "Accept-Language": "zh-CN" } });
  const crossEn = await fetch(base + "/api/status", { headers: { "Accept-Language": "en-US" } });
  assert.deepEqual(await crossZh.json(), await crossEn.json());
  assert.deepEqual(await (await fetch(base + "/api/status")).json(), runner.status());

  const accepted = await post("/api/run", { action: "activity" }, "en-US");
  assert.equal(accepted.status, 202, "a valid action starts normally in English");
  const acceptedJob = await accepted.json();
  await until(() => done(runner.state.jobs.find(job => job.id === acceptedJob.id)), "accepted English run");
  assert.equal(localizeView("en", { jobs: [runner.state.jobs.find(job => job.id === acceptedJob.id)] }).jobs[0].status, "succeeded");
  const invalidRun = await post("/api/run", { action: "all", accounts: "cn:u1" }, "en-US");
  assert.equal(invalidRun.status, 400);
  const invalidRunBody = await invalidRun.json();
  assert.equal(invalidRunBody.error, "Invalid account list");
  assert.equal(invalidRunBody.errorMsgId, "server.invalidAccounts");
});

test("an international Bonus Pack stays credited on the same board across locale changes", () => {
  const now = Date.now(), row = { ...boardAccount(now), realm: "intl", id: "intl:a" };
  row.balance.grants = [{ name: "Bonus Pack", credit: 30, at: now - 100, left: 30 }];
  row.ledger = ledger(row.balance, {}, [], null, now, 7, "intl");
  const raw = boardView(now, { accounts: [row], intlEnabled: true, intl: { accounts: 1, web: true } });
  const original = clone(raw);
  const { WBI18n, WBBoard } = loadBoard({});
  const host = new Element("div");
  for (const lang of ["zh", "en", "zh"]) {
    WBI18n.setLang(lang);
    WBBoard.render(host, raw, now, {});
    assert.ok(host.textContent.includes(lang === "en" ? "Received today +30" : "今日到账 +30"));
    assert.doesNotMatch(host.textContent, /今日未到账|Not received today/);
  }
  assert.deepEqual(raw, original);
});

test("two paused routes and legacy shared routes keep their realm names", t => {
  const runner = new Runner(fixture(t).dir), now = Date.now();
  runner.state.networkByRoute = Object.fromEntries(["cn", "intl"].map(realm => ["direct:" + realm, {
    pausedUntil: now + 600_000, last: { at: now, message: "timeout " + realm }
  }]));
  const notice = runner.networkNotice({ timezone: "Asia/Shanghai" }, now);
  assert.match(notice.message, /国内版：.*timeout cn；国际版：.*timeout intl/);
  assert.match(localizeRecord("en", notice), /China: .*timeout cn; International: .*timeout intl/);
  assert.equal(localizeText("en", "国内版、国际版：timed out"), "China, International: timed out");
  assert.equal(localizeText("en", notice.message), localizeRecord("en", notice));
});

test("account display names and upstream notes cannot select catalog entries", () => {
  const choices = ["成长任务", "猫猫旅行", "密钥 ABCDEF"].map(name => ({ name, kind: "personal" }));
  assert.deepEqual(i18n.localizeSync("en", { choices }).choices, choices);
  const tasks = taskBoard([{ task_code: "other", title: "Other", note: "raw", noteId: "engine.roundPartial" }]);
  assert.equal(tasks.open[0].noteId, undefined);
  const old = { accounts: [{ tasks: { open: [{ note: "raw", noteId: "engine.roundPartial" }] } }] };
  assert.equal(localizeView("en", old).accounts[0].tasks.open[0].note, "raw");
});

test("error metadata never expands a short diagnostic into upstream secrets or request bodies", async t => {
  const echo = { access_token: "FAKE_ACCESS", refresh: "FAKE_REFRESH", input: "FAKE_PROMPT words", inputTrunc: "FAKE_BODY" };
  const msg = "upstream " + ".".repeat(175) + JSON.stringify(echo);
  const err = new UpstreamError("/billing/fixture", 500, { code: echo, msg });
  const row = await collect({ id: "intl:a", realm: "intl", auth: {} }, { request: async () => { throw err; } },
    {}, null, undefined, { readActivity: false, history: false });
  const runner = new Runner(fixture(t).dir);
  runner.board = { accounts: [row], at: Date.now() };
  const board = runner.boardView();
  assert.match(row.errors.balance, /HTTP 500/);
  assert.match(localizeView("en", board).accounts[0].errors.balance, /HTTP 500/);
  const dirty = cleanParams({ ...echo, nested: echo, detail: 'Cookie: a=1; session=FAKE_COOKIE', more: 'inputTrunc=FAKE_TEXT with spaces' });
  const objError = new UpstreamError("/fixture", 500, { msg: echo });
  for (const value of [row, board, localizeView("en", board, { stripMetadata: true }), dirty, objError.message, objError.msgParams]) {
    assert.doesNotMatch(JSON.stringify(value), /FAKE_|with spaces/);
  }
  const cached = await collect({ id: "intl:a", realm: "intl", auth: {} }, {}, {}, null, undefined,
    { readActivity: false, history: false, readBalance: false, previous: row });
  assert.deepEqual(cached.errorMeta, row.errorMeta);
});

test("unstructured transport failures are redacted before the runner saves them", async t => {
  const dir = fixture(t).dir;
  const runner = new Runner(dir, { gap: 0, wait: async () => {}, fetcher: async () => {
    throw Object.assign(new Error('connect failed http://fake:FAKE_PASSWORD@proxy.example:80'), { code: "ECONNREFUSED" });
  } });
  const job = runner.submit(["activity"], ["cn:u1"]);
  await until(() => done(job));
  assert.equal(job.status, "failed");
  assert.match(job.results[0].error, /connect failed/);
  assert.doesNotMatch(JSON.stringify([runner.status(), runner.boardView(), readJSON(join(dir, "state.json"))]), /FAKE_PASSWORD/);
});

test("macOS accepts unquoted Apple language entries", () => {
  assert.equal(systemLocale({ platform: "darwin", env: {}, runDefaults: () => '(\n    en,\n    "zh-Hans-CN"\n)' }), "en");
});

test("CLI localizes legacy lock failures", t => {
  const dir = fixture(t).dir;
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("../cli.mjs", import.meta.url)), "recover-legacy-lock", "--confirm-all-stopped"], {
    encoding: "utf8", env: { ...process.env, WORKBUDDY_PLUS_DIR: dir, LC_ALL: "en_US.UTF-8" }
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /legacy .*lock/i);
  assert.doesNotMatch(result.stderr, /[一-龥]/);
});

test("diagnostics cannot inject message references or expose quoted credentials", () => {
  const invalid = { msgId: "engine.roundPartial", msgParams: { access: "FAKE_KEY" } };
  const error = new UpstreamError("/fixture", 403, { msg: invalid, code: 11140 });
  assert.match(error.message, /HTTP 403/);
  assert.doesNotMatch(JSON.stringify(error.msgParams), /FAKE_KEY|engine.roundPartial/);
  const secret = cleanParams({ detail: 'echo: {"apiKey":"FAKE_KEY","inputTrunc":"private words"}', extra: "client_secret='FAKE_KEY'" });
  assert.doesNotMatch(JSON.stringify(secret), /FAKE_KEY|private words/);
});

test("escaped request echoes, raw login secrets and the actual web prompt stay out of diagnostics", async () => {
  const account = { id: "intl:a", realm: "intl", auth: { access: "FAKE_ACCESS", refresh: "FAKE_REFRESH", uid: "a" } };
  const prompt = "FAKE_PROMPT with spaces";
  const fetcher = async () => Response.json({
    code: 500, msg: "backend failed: FAKE_ACCESS FAKE_REFRESH " + prompt + " " + JSON.stringify({ nested: JSON.stringify({ input: "FAKE_NESTED" }) })
  }, { status: 500 });
  const client = new WorkBuddyClient(account, defaults, { gap: 0, fetcher });
  const { webActivity } = await import("../webagent.mjs");
  const error = await webActivity(client, { prompt }).catch(e => e);
  assert.equal(error.status, 500);
  assert.match(error.message, /backend failed/);
  assert.doesNotMatch(JSON.stringify([error.message, error.msgParams]), /FAKE_|with spaces/);
  const failed = await client.request("/fixture").catch(e => e);
  assert.equal(failed.status, 500);
  assert.doesNotMatch(JSON.stringify([failed.message, failed.msgParams]), /FAKE_ACCESS|FAKE_REFRESH|FAKE_NESTED/);
});

test("unrelated history ending like a completion receipt remains verbatim", () => {
  assert.equal(localizeText("en", "外部工单已完成"), "外部工单已完成");
  assert.equal(localizeText("en", "成长任务已完成"), "Growth tasks completed");
});
