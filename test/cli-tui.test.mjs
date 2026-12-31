import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  TuiController, renderScreen, tuiHelpLines, runTui,
  mergeAccounts, realmAccounts, jobsOf, isRetryable, accountHealthState, healthLabel,
  expiryState, expiryLabel, remainingLabel, balanceText, checkinInfo, jobStatusLabel,
  actionLabel, triggerLabel, accountName, displayWidth, fitLine, wrapLine, sanitizeText,
  fmtNumber, formatDateTime
} from "../tui.mjs";
import { i18n } from "../i18n.mjs";
import { version } from "../storage.mjs";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const TZ = "UTC";
const RELOGIN = "a".repeat(64);
const cliPath = fileURLToPath(new URL("../cli.mjs", import.meta.url));

function account(overrides = {}) {
  return {
    id: "cn:u1", name: "Alice", realm: "cn", enterprise: false, enabled: true, paused: false,
    expires: NOW + 30 * 86_400_000,
    health: { state: "normal", failures: 0, cooldownUntil: 0, next: NOW + 3_600_000, lastSuccess: null },
    balance: {
      balance: 1234.5, size: 2000,
      packages: [{ name: "Growth pack", balance: 1000, size: 1000, expires: NOW + 2 * 86_400_000, lots: [{ balance: 1000, expires: NOW + 2 * 86_400_000 }] }]
    },
    checkin: { outcome: "claimed", credit: 30, streak: 3, source: "magpie", at: NOW - 3_600_000 },
    tasks: { total: 2, claimed: 1, credit: 40, open: [{ code: "chat_5", title: "Chat 5", state: "auto", credit: 20, ends: NOW + 5 * 86_400_000 }] },
    streak: { days: 3, active: true },
    travel: { state: "idle" },
    reloginTarget: RELOGIN,
    ...overrides
  };
}

function makeBoard(accounts, overrides = {}) {
  return {
    version: "0.8.62", magpieTimezone: TZ, generated: new Date(NOW).toISOString(),
    at: NOW - 60_000, balanceAt: NOW - 60_000, enabled: true, intlEnabled: false,
    accounts, today: { timezone: TZ, slots: [{ at: "09:01", kind: "daily", status: "succeeded" }] },
    jobs: [], signin: null, networkPaused: null, ...overrides
  };
}

function makeStatus(accounts, jobs = [], config = {}) {
  return {
    version: "0.8.62", magpieTimezone: TZ,
    config: { enabled: true, intlEnabled: false, pausedAccounts: [], disabledAccounts: [], timezone: TZ, ...config },
    intlSchedules: {}, daily: {}, slots: {},
    accounts: accounts.map(row => ({
      id: row.id, name: row.name, realm: row.realm, source: "magpie",
      enabled: row.enabled !== false, paused: !!row.paused, enterprise: !!row.enterprise,
      expires: row.expires, reloginTarget: row.reloginTarget
    })),
    jobs
  };
}

function makeJob(overrides = {}) {
  return {
    id: "11111111-2222-3333-4444-555555555555",
    actions: ["all"], accounts: ["cn:u1"], trigger: "schedule:daily", status: "failed",
    created: new Date(NOW - 3_600_000).toISOString(), started: new Date(NOW - 3_590_000).toISOString(),
    finished: new Date(NOW - 3_500_000).toISOString(),
    counts: { succeeded: 0, failed: 1, limited: 0, total: 1 },
    results: [{ account: "cn:u1", action: "all", ok: false, error: "HTTP 500" }],
    retries: [{ account: "cn:u1", action: "all", attempt: 2, status: 500, at: new Date(NOW - 3_550_000).toISOString(), error: true }],
    logs: [{ at: new Date(NOW - 3_550_000).toISOString(), account: "cn:u1", message: "开始连登活跃", msgId: "engine.startActivity" }],
    ...overrides
  };
}

function fakeService({ board, status, overrides = {} } = {}) {
  const calls = { status: 0, board: 0, run: [], retry: [], login: [], relogin: [], config: [] };
  const state = { board, status };
  const resolve = value => typeof value === "function" ? value() : value;
  return {
    calls, state,
    status: async () => { calls.status++; return resolve(state.status); },
    board: async () => { calls.board++; return resolve(state.board); },
    run: async (...args) => { calls.run.push(args); return overrides.run ? overrides.run(...args) : { id: "newjob1234567890" }; },
    retry: async id => { calls.retry.push(id); return overrides.retry ? overrides.retry(id) : { id: "retryjob12345678" }; },
    login: async realm => { calls.login.push(realm); return {}; },
    relogin: async (...args) => { calls.relogin.push(args); return {}; },
    config: async changes => {
      calls.config.push(changes);
      if (state.status && typeof state.status === "object" && changes && typeof changes === "object") {
        state.status = { ...state.status, config: { ...state.status.config, ...changes } };
        if (Array.isArray(changes.pausedAccounts) && state.board && typeof state.board === "object") {
          const paused = new Set(changes.pausedAccounts);
          state.board = { ...state.board, accounts: state.board.accounts.map(row => ({ ...row, paused: paused.has(row.id) })) };
        }
        if (typeof changes.enabled === "boolean" && state.board && typeof state.board === "object") state.board = { ...state.board, enabled: changes.enabled };
        if (typeof changes.intlEnabled === "boolean" && state.board && typeof state.board === "object") state.board = { ...state.board, intlEnabled: changes.intlEnabled };
      }
      return changes;
    }
  };
}

async function makeController({
  board = makeBoard([account()]),
  status,
  locale = "zh",
  size = { cols: 100, rows: 28 },
  now = NOW,
  timeoutMs = 1000,
  service
} = {}) {
  const rows = board?.accounts || [];
  const svc = service || fakeService({ board, status: status ?? makeStatus(rows) });
  const ctl = new TuiController({ service: svc, locale, now: () => now, size: () => size, timeoutMs });
  await ctl.load();
  await ctl.whenIdle();
  return { ctl, svc, size };
}

const frameText = ctl => ctl.frame().join("\n");

function assertFrame(frame, cols, rows) {
  assert.equal(frame.length, rows, `expected ${rows} lines, got ${frame.length}`);
  for (const line of frame) {
    assert.ok(displayWidth(line) <= cols, `line exceeds ${cols} columns: ${JSON.stringify(line)}`);
    assert.ok(!/[\x00-\x08\x0b-\x1f\x7f]/.test(line), `control character in line: ${JSON.stringify(line)}`);
  }
}

test("all TUI message ids exist in the catalog with both languages", () => {
  const ids = [
    "tui.title", "tui.realm.all", "tui.realm.shortIntl", "tui.header.schedule", "tui.header.on", "tui.header.off",
    "tui.help.title", "tui.help.usage", "tui.help.note", "tui.key.moves", "tui.key.quit", "tui.key.confirm",
    "tui.notice.loading", "tui.notice.loadFailed", "tui.notice.stale", "tui.notice.partial", "tui.notice.signinWaiting",
    "tui.list.emptyAll", "tui.list.emptyFilter", "tui.list.selected",
    "tui.health.normal", "tui.health.failed", "tui.healthShort.checking", "tui.expiry.ok", "tui.expiry.soon", "tui.expiry.expired",
    "tui.balance.error", "tui.balance.credits", "tui.checkin.off", "tui.checkin.enterprise",
    "tui.detail.title", "tui.detail.expiry", "tui.detail.signin", "tui.detail.tasks",
    "tui.jobs.title", "tui.jobs.checkinSectionShort", "tui.jobs.notRetryable",
    "tui.status.queued", "tui.status.succeeded", "tui.trigger.schedule", "tui.job.retryTitle",
    "tui.actionMenu.title", "tui.actionNote.buddy", "tui.taskInput.invalid", "tui.loginPick.title",
    "tui.confirm.title", "tui.confirm.prompt", "tui.confirm.loginBrowser", "tui.confirm.retryNote",
    "tui.result.runSubmitted", "tui.error.actionFailed", "tui.error.oldBackend", "tui.narrow.tooSmall",
    "tui.terminal.required", "tui.usage.badArg", "tui.label.unknownAccount"
  ];
  for (const id of ids) {
    assert.ok(i18n.messages[id], `missing catalog entry ${id}`);
    assert.equal(typeof i18n.messages[id].zh, i18n.messages[id].en === undefined ? "undefined" : typeof i18n.messages[id].zh);
    assert.ok("zh" in i18n.messages[id] && "en" in i18n.messages[id], `${id} has both languages`);
  }
});

test("both providers are mapped and filtered in one TUI, with explicit empty states", async () => {
  const cnPersonal = account({ id: "cn:u1", name: "Alice", realm: "cn" });
  const intlPersonal = account({ id: "intl:u2", name: "Bob", realm: "intl", expires: NOW + 3 * 3_600_000 });
  const cnEnterprise = account({ id: "cn:ent", name: "Org CN", realm: "cn", enterprise: true });
  const intlEnterprise = account({ id: "intl:ent", name: "Org INTL", realm: "intl", enterprise: true });
  const accounts = [cnPersonal, intlPersonal, cnEnterprise, intlEnterprise];
  const { ctl } = await makeController({ board: makeBoard(accounts), status: makeStatus(accounts), size: { cols: 100, rows: 24 } });

  assert.deepEqual(realmAccounts(ctl.state.data, "all").map(row => row.id), ["cn:u1", "intl:u2", "cn:ent", "intl:ent"]);
  assert.deepEqual(realmAccounts(ctl.state.data, "cn").map(row => row.id), ["cn:u1", "cn:ent"]);
  assert.deepEqual(realmAccounts(ctl.state.data, "intl").map(row => row.id), ["intl:u2", "intl:ent"]);
  const allFrame = frameText(ctl);
  for (const expected of ["[全部]", "Alice", "Bob", "Org CN", "Org INTL", "国内", "国际", "企业"]) assert.ok(allFrame.includes(expected), `all view shows ${expected}`);

  ctl.handleKey("tab");
  assert.equal(ctl.state.realm, "cn");
  const cnFrame = frameText(ctl);
  assert.ok(cnFrame.includes("[国内版]") && cnFrame.includes("Alice") && cnFrame.includes("Org CN"));
  assert.ok(!cnFrame.includes("Bob") && !cnFrame.includes("Org INTL"));

  ctl.handleKey("tab");
  assert.equal(ctl.state.realm, "intl");
  assert.ok(frameText(ctl).includes("[国际版]") && frameText(ctl).includes("Bob"));

  ctl.handleKey("tab");
  assert.equal(ctl.state.realm, "all");
  ctl.handleKey("shift-tab");
  assert.equal(ctl.state.realm, "intl");

  const empty = await makeController({ board: makeBoard([]), status: makeStatus([]), size: { cols: 80, rows: 20 } });
  const emptyFrame = frameText(empty.ctl);
  assert.ok(emptyFrame.includes("暂无账号"), "empty account list is explicit");
  assert.ok(emptyFrame.includes("Magpie 原生登录入口"), "empty state points to Magpie native login");
  empty.ctl.handleKey("t");
  const emptyJobs = frameText(empty.ctl);
  assert.ok(emptyJobs.includes("任务与签到") && emptyJobs.includes("没有个人账号") && emptyJobs.includes("暂无执行记录"));

  const filtered = await makeController({ board: makeBoard([cnPersonal]), status: makeStatus([cnPersonal]), size: { cols: 80, rows: 20 } });
  filtered.ctl.handleKey("tab");
  filtered.ctl.handleKey("tab");
  assert.equal(filtered.ctl.state.realm, "intl");
  assert.ok(frameText(filtered.ctl).includes("当前筛选下没有账号"));
  assert.ok(frameText(filtered.ctl).includes("Tab"));

  const pending = await makeController({
    board: makeBoard([], { at: 0, balanceAt: 0 }),
    status: makeStatus([cnPersonal]),
    size: { cols: 90, rows: 20 }
  });
  const pendingFrame = frameText(pending.ctl);
  assert.ok(pendingFrame.includes("Alice"));
  assert.ok(pendingFrame.includes("读取中"), "placeholder row shows loading balance");
  assert.ok(pendingFrame.includes("看板余额仍在读取"));
  assert.equal(pending.ctl.state.data.board.accounts.length, 0);

  const en = await makeController({ board: makeBoard(accounts), status: makeStatus(accounts), locale: "en", size: { cols: 100, rows: 24 } });
  assert.ok(frameText(en.ctl).includes("[All]"));
  assert.ok(frameText(en.ctl).includes("China") && frameText(en.ctl).includes("International"));
});

test("account rows show credits, expiry and board/status health semantics", async () => {
  const accounts = [
    account({ id: "cn:normal", name: "Normal", health: { state: "normal", failures: 0 }, checkin: { outcome: "claimed", credit: 30, streak: 3 } }),
    account({ id: "cn:paused", name: "Paused", health: { state: "paused", failures: 0 }, paused: true, checkin: { outcome: "waiting" } }),
    account({ id: "cn:restricted", name: "Restricted", health: { state: "restricted", failures: 0 } }),
    account({ id: "cn:expired", name: "Expired", health: { state: "expired", failures: 0 }, expires: NOW - 3_600_000 }),
    account({ id: "cn:checking", name: "Checking", loginSync: "unverified", health: { state: "normal", failures: 0 } }),
    account({ id: "cn:limited", name: "Limited", health: { state: "limited", failures: 0 } }),
    account({ id: "cn:quota", name: "Quota", health: { state: "quota", failures: 0 } }),
    account({ id: "cn:failed", name: "Failed", health: { state: "failed", failures: 3 } }),
    account({ id: "cn:attention", name: "Attention", health: { state: "attention", failures: 1 } }),
    account({ id: "cn:disabled", name: "Disabled", health: { state: "disabled", failures: 0 }, enabled: false }),
    account({ id: "cn:soon", name: "Soon", expires: NOW + 2 * 3_600_000, checkin: { outcome: "off" } }),
    account({ id: "cn:enterprise", name: "Enterprise", enterprise: true, balance: { balance: 900, size: 1000, packages: [] }, checkin: undefined }),
    account({ id: "cn:badbalance", name: "BadBalance", balance: undefined, errors: { balance: "HTTP 500" } }),
    account({ id: "cn:nobalance", name: "NoBalance", balance: undefined })
  ];
  assert.equal(accountHealthState(accounts[4], NOW), "checking", "loginSync marks the account as pending verification");
  assert.equal(accountHealthState(accounts[1], NOW), "paused", "paused wins over loginSync");
  assert.equal(accountHealthState({ enabled: false }, NOW), "disabled");
  assert.equal(accountHealthState({ paused: true }, NOW), "paused");
  assert.equal(accountHealthState({ enabled: false, health: { state: "disabled" } }, NOW), "disabled");
  assert.equal(accountHealthState({ expires: NOW - 1 }, NOW), "expired");
  assert.equal(accountHealthState({ health: { state: "restricted" } }, NOW), "restricted");
  assert.equal(accountHealthState({}, NOW), "normal");

  assert.equal(healthLabel("normal", "zh"), "健康");
  assert.equal(healthLabel("normal", "zh", true), "正常");
  assert.equal(healthLabel("normal", "en"), "Healthy");
  assert.equal(healthLabel("expired", "en", true), "Expired");
  assert.equal(healthLabel("unknown-state", "zh"), "未知状态");

  assert.deepEqual(expiryState(0, NOW), { state: "none", at: 0 });
  assert.equal(expiryState(NOW - 1, NOW).state, "expired");
  assert.equal(expiryState(NOW + 24 * 3_600_000, NOW).state, "soon");
  assert.equal(expiryState(NOW + 24 * 3_600_000 + 1, NOW).state, "ok");
  assert.equal(expiryLabel(NOW + 2 * 3_600_000, NOW, "zh"), "即将过期");
  assert.equal(expiryLabel(NOW - 1, NOW, "zh"), "已过期");
  assert.equal(expiryLabel(0, NOW, "zh"), "到期未知");
  assert.equal(remainingLabel(NOW + 2 * 3_600_000, NOW, "zh"), "约 2 小时");
  assert.equal(remainingLabel(NOW + 30 * 60_000, NOW, "zh"), "约 30 分钟");
  assert.equal(remainingLabel(NOW + 5 * 86_400_000, NOW, "zh"), "约 5 天");
  assert.equal(remainingLabel(NOW - 1, NOW, "en"), "Expired");

  assert.equal(balanceText(accounts[0], "zh"), "1,234.5 积分");
  assert.equal(balanceText(accounts[0], "zh", { compact: true }), "1,234.5");
  assert.equal(balanceText(accounts[11], "zh"), "900 / 1,000 积分");
  assert.equal(balanceText(accounts[11], "zh", { compact: true }), "900/1,000");
  assert.equal(balanceText(accounts[12], "zh"), "读取失败");
  assert.equal(balanceText(accounts[13], "zh"), "—");
  assert.equal(balanceText({ balancePending: true }, "zh"), "读取中");

  assert.equal(checkinInfo({ checkin: { outcome: "claimed", credit: 30 } }, "zh").label, "已签到 +30");
  assert.equal(checkinInfo({ checkin: { outcome: "waiting" } }, "zh").label, "未签到");
  const off = checkinInfo({ checkin: { outcome: "off" } }, "zh");
  assert.equal(off.label, "自动签到未开启");
  assert.match(off.note, /Magpie 官方插件/);
  assert.equal(checkinInfo({ enterprise: true }, "zh").label, "企业账号不签到");
  assert.equal(checkinInfo({ checkin: { outcome: "failed", message: "HTTP 500" } }, "zh").label, "签到失败");
  assert.equal(checkinInfo({ checkin: { outcome: "ineligible" } }, "zh").label, "需在客户端签到");

  const { ctl } = await makeController({
    board: makeBoard(accounts),
    status: makeStatus(accounts),
    size: { cols: 120, rows: 30 }
  });
  const zh = frameText(ctl);
  for (const expected of ["正常", "暂停", "受限", "已过期", "待核验", "退避", "额度", "失败", "关注", "停用", "将过期", "已签", "未签", "未开", "1,234.5", "900/1,000"]) {
    assert.ok(zh.includes(expected), `Chinese list shows ${expected}`);
  }

  const en = await makeController({ board: makeBoard(accounts.map((row, index) => ({ ...row, name: `Account${index}` }))), status: makeStatus(accounts.map((row, index) => ({ ...row, name: `Account${index}` }))), locale: "en", size: { cols: 120, rows: 30 } });
  const enFrame = frameText(en.ctl);
  for (const expected of ["State", "Account", "Credits", "Expiry", "Check-in", "OK", "Paused", "Limited", "Expired", "Verify", "Backoff", "Quota", "failed", "Warn", "Off", "Soon"]) {
    assert.ok(enFrame.includes(expected), `English list shows ${expected}`);
  }
  assert.equal(expiryLabel(NOW + 3_600_000, NOW, "en"), "Expiring soon");
  assert.equal(expiryLabel(NOW + 3_600_000, NOW, "en", { short: true }), "Soon");
  assert.doesNotMatch(enFrame, /[\u4e00-\u9fff]/, "English frame contains no Chinese copy");
});

test("narrow terminals degrade without overflow at every screen", async () => {
  const accounts = [
    account({ id: "cn:u1", name: "张三", realm: "cn" }),
    account({ id: "intl:u2", name: "李四", realm: "intl", expires: NOW + 3 * 3_600_000, paused: true, health: { state: "paused", failures: 1 } })
  ];
  const jobs = [makeJob(), makeJob({ id: "22222222-2222-3333-4444-555555555555", status: "succeeded", accounts: ["intl:u2"], actions: ["tasks"], created: new Date(NOW - 1_000).toISOString() })];
  const { ctl, size } = await makeController({ board: makeBoard(accounts), status: makeStatus(accounts, jobs), size: { cols: 40, rows: 15 } });

  assertFrame(ctl.frame(), 40, 15);
  const listFrame = ctl.frame();
  assert.ok(listFrame.some(line => line.includes("张三") && line.includes("1,234.5") && line.includes("有效")));
  assert.ok(listFrame.some(line => line.includes("李四") && line.includes("将过期")));

  ctl.handleKey("enter");
  assertFrame(ctl.frame(), 40, 15);
  ctl.handleKey("b");
  ctl.handleKey("t");
  assertFrame(ctl.frame(), 40, 15);
  ctl.handleKey("enter");
  assertFrame(ctl.frame(), 40, 15);
  ctl.handleKey("b");
  ctl.handleKey("b");
  ctl.handleKey("x");
  assertFrame(ctl.frame(), 40, 15);
  ctl.handleKey("enter");
  assertFrame(ctl.frame(), 40, 15);
  ctl.handleKey("n");
  ctl.handleKey("?");

  for (const [cols, rows] of [[40, 15], [32, 12], [24, 8]]) {
    size.cols = cols;
    size.rows = rows;
    assertFrame(ctl.frame(), cols, rows);
  }
  ctl.handleKey("escape");
  ctl.handleKey("b");

  size.cols = 20;
  size.rows = 5;
  const tooSmall = ctl.frame();
  assertFrame(tooSmall, 20, 5);
  assert.ok(tooSmall.join(" ").includes("终端窗口过小"));
  assert.ok(tooSmall.join(" ").includes("24") && tooSmall.join(" ").includes("6"));

  size.cols = 40;
  size.rows = 15;
  const english = await makeController({ board: makeBoard([account({ name: "Alice" })]), status: makeStatus([account({ name: "Alice" })]), locale: "en", size: { cols: 40, rows: 15 } });
  assertFrame(english.ctl.frame(), 40, 15);
  english.size.cols = 20;
  english.size.rows = 5;
  assert.ok(english.ctl.frame().join(" ").includes("too small"));

  assert.ok(displayWidth("中文") === 4 && displayWidth("abc") === 3);
  const clipped = fitLine("中文中文中文", 7);
  assert.ok(displayWidth(clipped) <= 7);
  assert.ok(clipped.endsWith("…"));
  const wrapped = wrapLine("中文abc中文", 4);
  assert.ok(wrapped.every(line => displayWidth(line) <= 4));
  assert.equal(wrapped.join(""), "中文abc中文");
  const dirty = sanitizeText("\x1b[31mred\x1b[0m\r\nline\x07 with http://user:pass@proxy.example:80 access_token=SECRET Bearer TOKEN");
  assert.ok(!/\x1b|[\x00-\x08\x0b-\x1f]/.test(dirty));
  assert.ok(dirty.includes("http://***@proxy.example:80"));
  assert.ok(dirty.includes("access_token=***"));
  assert.ok(dirty.includes("Bearer ***"));
  assert.ok(!dirty.includes("SECRET") && !dirty.includes("pass@"));
});

test("loading, failure, empty and stale data are readable and recoverable", async () => {
  const acct = account();
  const svc = fakeService({
    board: () => { throw new Error("boom"); },
    status: () => { throw new Error("boom"); }
  });
  const ctl = new TuiController({ service: svc, locale: "zh", now: () => NOW, size: () => ({ cols: 80, rows: 20 }), timeoutMs: 100 });
  await ctl.load();
  await ctl.whenIdle();
  assert.equal(ctl.state.status, "error");
  let screen = frameText(ctl);
  assert.ok(screen.includes("读取失败：boom"));
  assert.ok(screen.includes("按 r 重试"));

  svc.state.board = makeBoard([acct]);
  svc.state.status = makeStatus([acct]);
  ctl.handleKey("r");
  await ctl.whenIdle();
  assert.equal(ctl.state.status, "ready");
  screen = frameText(ctl);
  assert.ok(screen.includes("Alice"));
  assert.ok(!screen.includes("读取失败"));

  for (const empty of [null, undefined, {}]) {
    const blank = new TuiController({ service: { status: async () => empty, board: async () => empty }, locale: "zh", now: () => NOW, size: () => ({ cols: 80, rows: 20 }) });
    await blank.load();
    await blank.whenIdle();
    assert.equal(blank.state.status, "error");
    assert.ok(frameText(blank).includes("空响应或无法识别"));
  }

  const hanging = new TuiController({
    service: { status: () => new Promise(() => {}), board: () => new Promise(() => {}) },
    locale: "zh", now: () => NOW, size: () => ({ cols: 80, rows: 20 }), timeoutMs: 20
  });
  await hanging.load();
  await hanging.whenIdle();
  assert.ok(frameText(hanging).includes("读取超时"));

  const partialSvc = fakeService({
    board: makeBoard([acct]),
    status: () => { throw new Error("status down"); }
  });
  const partial = new TuiController({ service: partialSvc, locale: "zh", now: () => NOW, size: () => ({ cols: 90, rows: 20 }) });
  await partial.load();
  await partial.whenIdle();
  screen = frameText(partial);
  assert.ok(screen.includes("Alice"));
  assert.ok(screen.includes("部分数据读取失败"));
  assert.ok(screen.includes("status down"));
  partialSvc.state.status = makeStatus([acct]);
  partial.handleKey("r");
  await partial.whenIdle();
  assert.ok(!frameText(partial).includes("部分数据读取失败"));

  const stale = await makeController({ board: makeBoard([acct], { at: NOW - 30 * 60_000, balanceAt: NOW - 30 * 60_000 }), status: makeStatus([acct]) });
  assert.ok(frameText(stale.ctl).includes("超过 25 分钟未更新"));
  const fresh = await makeController({ board: makeBoard([acct], { at: NOW - 60_000 }), status: makeStatus([acct]) });
  assert.ok(!frameText(fresh.ctl).includes("超过 25 分钟未更新"));

  const refreshSvc = fakeService({ board: makeBoard([acct]), status: makeStatus([acct]) });
  const refreshed = new TuiController({ service: refreshSvc, locale: "zh", now: () => NOW, size: () => ({ cols: 90, rows: 20 }) });
  await refreshed.load();
  await refreshed.whenIdle();
  refreshSvc.state.board = () => { throw new Error("service down"); };
  refreshSvc.state.status = () => { throw new Error("service down"); };
  refreshed.handleKey("r");
  await refreshed.whenIdle();
  screen = frameText(refreshed);
  assert.ok(screen.includes("Alice"), "previous data stays visible after a failed refresh");
  assert.ok(screen.includes("刷新失败") && screen.includes("service down"));
});

test("keyboard navigation, multi-select, details, job history and help work", async () => {
  const accounts = [
    account({ id: "cn:a", name: "Alpha" }),
    account({ id: "cn:b", name: "Beta" }),
    account({ id: "cn:c", name: "Gamma" })
  ];
  const jobs = [
    makeJob({ id: "22222222-2222-3333-4444-555555555555", status: "succeeded", created: new Date(NOW - 1_000).toISOString(), actions: ["tasks"] }),
    makeJob({ id: "11111111-2222-3333-4444-555555555555", status: "failed", created: new Date(NOW - 3_600_000).toISOString() })
  ];
  const { ctl, svc } = await makeController({ board: makeBoard(accounts), status: makeStatus(accounts, jobs), size: { cols: 100, rows: 26 } });

  assert.ok(ctl.frame().find(line => line.includes("Alpha")).startsWith(">"));
  ctl.handleKey("down");
  assert.equal(ctl.state.cursor, 1);
  ctl.handleKey("j");
  assert.equal(ctl.state.cursor, 2);
  ctl.handleKey("down");
  assert.equal(ctl.state.cursor, 2, "cursor clamps at the last account");
  ctl.handleKey("up");
  ctl.handleKey("k");
  assert.equal(ctl.state.cursor, 0);
  ctl.handleKey("up");
  assert.equal(ctl.state.cursor, 0, "cursor clamps at the first account");

  ctl.handleKey("space");
  assert.deepEqual([...ctl.state.selected], ["cn:a"]);
  assert.ok(ctl.frame().find(line => line.includes("Alpha")).includes("[x]"));
  assert.ok(frameText(ctl).includes("已选 1 个"));
  ctl.handleKey("tab");
  assert.equal(ctl.state.selected.has("cn:a"), true, "selection survives realm switches");
  ctl.handleKey("shift-tab");
  ctl.handleKey("space");
  assert.equal(ctl.state.selected.size, 0);

  ctl.handleKey("down");
  ctl.handleKey("enter");
  assert.equal(ctl.state.screen, "detail");
  let detail = frameText(ctl);
  for (const expected of ["账号详情：Beta", "账号 ID：cn:b", "额度：1,234.5 积分", "Growth pack：1,000 积分", "签到：已签到 +30", "成长任务：共 2", "活跃连登：3 天", "猫猫旅行：在家"]) {
    assert.ok(detail.includes(expected), `detail shows ${expected}`);
  }
  ctl.handleKey("b");
  assert.equal(ctl.state.screen, "list");

  ctl.handleKey("t");
  assert.equal(ctl.state.screen, "jobs");
  assert.ok(frameText(ctl).includes("任务与签到"));
  assert.ok(frameText(ctl).includes("签到状态"));
  assert.ok(frameText(ctl).includes("执行记录"));
  assert.deepEqual(jobsOf(ctl.state.data).map(job => job.id), ["22222222-2222-3333-4444-555555555555", "11111111-2222-3333-4444-555555555555"]);
  ctl.handleKey("down");
  assert.equal(ctl.state.jobsCursor, 1);
  ctl.handleKey("enter");
  assert.equal(ctl.state.screen, "job");
  const jobFrame = frameText(ctl);
  for (const expected of ["任务详情：11111111", "状态：失败", "触发：定时:daily", "动作：全部任务", "结果：成功 0 · 失败 1", "HTTP 500", "请求重试明细", "本次请求停止重试", "执行日志", "开始连登活跃"]) {
    assert.ok(jobFrame.includes(expected), `job detail shows ${expected}`);
  }
  ctl.handleKey("escape");
  assert.equal(ctl.state.screen, "jobs");
  ctl.handleKey("b");
  assert.equal(ctl.state.screen, "list");

  ctl.handleKey("?");
  assert.equal(ctl.state.modal?.type, "help");
  const help = frameText(ctl);
  assert.ok(help.includes("按键说明") && help.includes("Magpie 原生登录入口") && help.includes("只读签到状态"));
  ctl.handleKey("escape");
  assert.equal(ctl.state.modal, null);
  ctl.handleKey("?");
  ctl.handleKey("?");
  assert.equal(ctl.state.modal, null);

  assert.deepEqual(ctl.handleKey("q"), { quit: true, code: 0 });
  assert.deepEqual(ctl.handleKey("ctrl-c"), { quit: true, code: 130 });

  const scrollAccounts = [account({ tasks: { total: 30, claimed: 0, credit: 600, open: Array.from({ length: 24 }, (_, index) => ({ code: `t_${index}`, title: `Task ${index}`, state: "auto", credit: 25 })) } })];
  const scroll = await makeController({ board: makeBoard(scrollAccounts), status: makeStatus(scrollAccounts), size: { cols: 80, rows: 10 } });
  scroll.ctl.handleKey("enter");
  assert.equal(scroll.ctl.state.detailScroll, 0);
  for (let index = 0; index < 5; index++) scroll.ctl.handleKey("down");
  assert.ok(scroll.ctl.state.detailScroll > 0);
  assert.ok(frameText(scroll.ctl).includes(`行 ${scroll.ctl.state.detailScroll + 1}-`));
  scroll.ctl.handleKey("end");
  assert.ok(scroll.ctl.state.detailScroll > 10);
  scroll.ctl.handleKey("home");
  assert.equal(scroll.ctl.state.detailScroll, 0);

  const before = svc.calls.status + svc.calls.board;
  ctl.handleKey("r");
  await ctl.whenIdle();
  assert.ok(svc.calls.status + svc.calls.board > before, "r reloads both views");
});

test("run actions require explicit confirmation and only confirm calls the service", async () => {
  const accounts = [account({ id: "cn:u1", name: "Alice" }), account({ id: "intl:u2", name: "Bob", realm: "intl" })];
  const { ctl, svc } = await makeController({ board: makeBoard(accounts), status: makeStatus(accounts), size: { cols: 100, rows: 28 } });

  ctl.handleKey("space");
  ctl.handleKey("down");
  ctl.handleKey("space");
  ctl.handleKey("x");
  assert.equal(ctl.state.modal?.type, "actionMenu");
  let screen = frameText(ctl);
  assert.ok(screen.includes("选择要执行的操作") && screen.includes("Alice") && screen.includes("Bob"));
  ctl.handleKey("down");
  ctl.handleKey("enter");
  assert.equal(ctl.state.modal?.type, "confirm");
  screen = frameText(ctl);
  assert.ok(screen.includes("运行：连登活跃 [activity]"));
  assert.ok(screen.includes("Alice") && screen.includes("Bob") && screen.includes("cn:u1") && screen.includes("intl:u2"));
  assert.ok(screen.includes("将提交到本机后台执行"));
  assert.ok(screen.includes("确认执行？[y/N]"));
  assert.equal(svc.calls.run.length, 0, "opening the confirmation has no side effect");

  ctl.handleKey("n");
  assert.equal(ctl.state.modal, null);
  assert.ok(frameText(ctl).includes("已取消，没有执行任何操作"));
  assert.equal(svc.calls.run.length, 0, "N cancels without side effects");

  for (const cancelKey of ["enter", "escape", "x", "q"]) {
    ctl.handleKey("x");
    ctl.handleKey("enter");
    assert.equal(ctl.state.modal?.type, "confirm", `confirm opened before ${cancelKey}`);
    ctl.handleKey(cancelKey);
    assert.equal(ctl.state.modal, null);
    assert.equal(svc.calls.run.length, 0, `${cancelKey} cancels without side effects`);
  }

  ctl.handleKey("x");
  ctl.handleKey("enter");
  assert.ok(frameText(ctl).replace(/\s+/g, "").includes("不会调用官方每日签到领取"));
  ctl.handleKey("y");
  ctl.handleKey("y");
  assert.equal(svc.calls.run.length, 1, "a second y while submitting does not duplicate the run");
  await ctl.whenIdle();
  assert.deepEqual(svc.calls.run, [[["all"], ["cn:u1", "intl:u2"], undefined]]);
  assert.equal(ctl.state.modal, null);
  screen = frameText(ctl);
  assert.ok(screen.includes("已提交运行 全部任务：2 个账号（任务 newjob12）"));

  ctl.handleKey("x");
  for (let index = 0; index < 6; index++) ctl.handleKey("down");
  assert.equal(ctl.ACTIONS ? true : true, true);
  screen = frameText(ctl);
  assert.ok(screen.includes("> Buddy 盲盒 (buddy)"));
  ctl.handleKey("enter");
  screen = frameText(ctl);
  assert.ok(screen.includes("将消耗成长能量开盲盒"));
  ctl.handleKey("n");

  ctl.handleKey("x");
  for (let index = 0; index < 4; index++) ctl.handleKey("down");
  ctl.handleKey("enter");
  assert.equal(ctl.state.modal?.type, "taskInput");
  ctl.handleKey("enter");
  assert.ok(frameText(ctl).includes("任务码不能为空"));
  for (const ch of "bad!") ctl.handleKey(ch);
  assert.equal(ctl.state.modal.value, "bad", "characters outside the task code alphabet are ignored");
  ctl.state.modal.value = "bad!";
  ctl.handleKey("enter");
  assert.ok(frameText(ctl).includes("任务码只能包含字母、数字"));
  assert.equal(ctl.state.modal?.type, "taskInput");
  for (let index = 0; index < 10; index++) ctl.handleKey("backspace");
  for (const ch of "chat_5") ctl.handleKey(ch);
  ctl.handleKey("enter");
  assert.equal(ctl.state.modal?.type, "confirm");
  assert.ok(frameText(ctl).includes("运行：单项任务 (chat_5) [task]"));
  ctl.handleKey("y");
  await ctl.whenIdle();
  assert.deepEqual(svc.calls.run.at(-1), [["task"], ["cn:u1", "intl:u2"], "chat_5"]);

  ctl.handleKey("space");
  ctl.handleKey("space");
  ctl.handleKey("x");
  ctl.handleKey("enter");
  ctl.handleKey("y");
  await ctl.whenIdle();
});

test("manual retry is offered only for retryable jobs and requires confirmation", async () => {
  const accounts = [account({ id: "cn:u1", name: "Alice" })];
  const succeeded = makeJob({ id: "22222222-2222-3333-4444-555555555555", status: "succeeded", created: new Date(NOW - 1_000).toISOString(), actions: ["tasks"], results: [], retries: [], logs: [] });
  const failed = makeJob({ id: "11111111-2222-3333-4444-555555555555", status: "failed" });
  const { ctl, svc } = await makeController({ board: makeBoard(accounts), status: makeStatus(accounts, [succeeded, failed]), size: { cols: 100, rows: 24 } });

  ctl.handleKey("t");
  assert.equal(ctl.state.jobsCursor, 0);
  ctl.handleKey("m");
  assert.equal(ctl.state.modal, null);
  assert.ok(frameText(ctl).includes("该任务当前不可重试"));
  assert.equal(svc.calls.retry.length, 0);

  ctl.handleKey("down");
  assert.equal(ctl.state.jobsCursor, 1);
  ctl.handleKey("m");
  assert.equal(ctl.state.modal?.type, "confirm");
  let screen = frameText(ctl);
  assert.ok(screen.includes("重试失败任务 #11111111"));
  assert.ok(screen.includes("全部任务") && screen.includes("Alice") && screen.includes("cn:u1"));
  assert.ok(screen.includes("条件由后台校验"));
  assert.equal(svc.calls.retry.length, 0);
  ctl.handleKey("escape");
  assert.equal(ctl.state.modal, null);
  assert.equal(svc.calls.retry.length, 0);

  ctl.handleKey("enter");
  assert.equal(ctl.state.screen, "job");
  ctl.handleKey("m");
  assert.equal(ctl.state.modal?.type, "confirm");
  ctl.handleKey("y");
  await ctl.whenIdle();
  assert.deepEqual(svc.calls.retry, [failed.id]);
  assert.ok(frameText(ctl).includes("已提交重试（任务 retryjob）"));
  assert.equal(isRetryable(succeeded), false);
  assert.equal(isRetryable(failed), true);
  assert.equal(jobStatusLabel("partial", "zh"), "部分失败");
  assert.equal(triggerLabel("manual", "zh"), "手动");
  assert.equal(triggerLabel("schedule:daily", "zh"), "定时:daily");
});

test("login, relogin, pause/resume and schedule toggles require confirmation", async () => {
  const accounts = [
    account({ id: "cn:u1", name: "Alice" }),
    account({ id: "intl:u2", name: "Bob", realm: "intl", reloginTarget: "b".repeat(64), paused: true, health: { state: "paused", failures: 0 } })
  ];
  const status = makeStatus(accounts, [], { pausedAccounts: ["intl:u2"] });
  const { ctl, svc } = await makeController({ board: makeBoard(accounts), status, size: { cols: 100, rows: 28 } });

  ctl.handleKey("l");
  assert.equal(ctl.state.modal?.type, "loginPick");
  let screen = frameText(ctl);
  assert.ok(screen.includes("Magpie 原生入口") && screen.includes("国内版") && screen.includes("国际版"));
  ctl.handleKey("enter");
  assert.equal(ctl.state.modal?.type, "confirm");
  screen = frameText(ctl);
  assert.ok(screen.includes("通过 Magpie 原生入口登录：国内版"));
  assert.ok(screen.includes("目标版本：国内版"));
  const compactScreen = screen.replace(/\s+/g, "");
  assert.ok(compactScreen.includes("可能打开浏览器") && compactScreen.includes("不导入Token") && compactScreen.includes("不保存或显示凭据"));
  assert.equal(svc.calls.login.length, 0);
  ctl.handleKey("n");
  assert.equal(svc.calls.login.length, 0);

  ctl.handleKey("l");
  ctl.handleKey("down");
  ctl.handleKey("enter");
  assert.ok(frameText(ctl).includes("通过 Magpie 原生入口登录：国际版"));
  ctl.handleKey("y");
  await ctl.whenIdle();
  assert.deepEqual(svc.calls.login, ["intl"]);
  assert.ok(frameText(ctl).includes("已发起登录：国际版"));

  ctl.handleKey("enter");
  assert.equal(ctl.state.screen, "detail");
  assert.ok(frameText(ctl).includes("账号详情：Alice"));
  ctl.handleKey("l");
  assert.equal(ctl.state.modal?.type, "confirm");
  screen = frameText(ctl);
  assert.ok(screen.includes("重新登录账号：Alice"));
  assert.ok(screen.replace(/\s+/g, "").includes("可能打开浏览器"));
  assert.ok(!screen.includes(RELOGIN), "the relogin target hash is never rendered");
  assert.equal(svc.calls.relogin.length, 0);
  ctl.handleKey("escape");
  assert.equal(svc.calls.relogin.length, 0);
  ctl.handleKey("l");
  ctl.handleKey("y");
  await ctl.whenIdle();
  assert.deepEqual(svc.calls.relogin, [["cn", RELOGIN, false]]);
  assert.ok(frameText(ctl).includes("已发起重新登录：Alice"));

  ctl.handleKey("b");
  ctl.handleKey("p");
  assert.equal(ctl.state.modal?.type, "confirm");
  screen = frameText(ctl);
  assert.ok(screen.includes("暂停任务：Alice"));
  assert.ok(screen.includes("只修改所选账号的自动任务开关"));
  assert.equal(svc.calls.config.length, 0);
  ctl.handleKey("n");
  assert.equal(svc.calls.config.length, 0);
  ctl.handleKey("p");
  ctl.handleKey("y");
  await ctl.whenIdle();
  assert.deepEqual(svc.calls.config.at(-1), { pausedAccounts: ["intl:u2", "cn:u1"] });
  assert.ok(frameText(ctl).includes("已暂停 1 个账号的任务"));

  ctl.handleKey("down");
  assert.ok(ctl.frame().find(line => line.includes("Bob")).startsWith(">"));
  ctl.handleKey("p");
  assert.equal(ctl.state.modal?.type, "confirm");
  assert.ok(frameText(ctl).includes("恢复任务：Bob"));
  ctl.handleKey("y");
  await ctl.whenIdle();
  assert.deepEqual(svc.calls.config.at(-1), { pausedAccounts: ["cn:u1"] });
  assert.ok(frameText(ctl).includes("已恢复 1 个账号的任务"));

  ctl.handleKey("s");
  assert.equal(ctl.state.modal?.type, "confirm");
  assert.ok(frameText(ctl).includes("暂停国内版与国际版的全部定时"));
  ctl.handleKey("n");
  assert.equal(svc.calls.config.at(-1).pausedAccounts !== undefined, true, "cancel does not write schedule config");
  const configCallsBefore = svc.calls.config.length;
  ctl.handleKey("s");
  ctl.handleKey("y");
  await ctl.whenIdle();
  assert.equal(svc.calls.config.length, configCallsBefore + 1);
  assert.deepEqual(svc.calls.config.at(-1), { enabled: false, intlEnabled: false });
  assert.ok(frameText(ctl).includes("已暂停国内版与国际版定时"));

  svc.state.status = makeStatus(accounts, [], { enabled: false, intlEnabled: false, pausedAccounts: ["cn:u1"] });
  ctl.handleKey("r");
  await ctl.whenIdle();
  ctl.handleKey("s");
  assert.ok(frameText(ctl).includes("恢复国内版与国际版的全部定时"));
  ctl.handleKey("y");
  await ctl.whenIdle();
  assert.deepEqual(svc.calls.config.at(-1), { enabled: true, intlEnabled: true });
  assert.ok(frameText(ctl).includes("已恢复国内版与国际版定时"));

  const oldSvc = fakeService({ board: makeBoard(accounts), status: makeStatus(accounts, [], { enabled: true }) });
  oldSvc.state.status = { ...makeStatus(accounts), version: "0.7.9" };
  const old = await makeController({ board: makeBoard(accounts), status: oldSvc.state.status, service: oldSvc });
  old.ctl.handleKey("x");
  assert.equal(old.ctl.state.modal, null);
  assert.ok(frameText(old.ctl).includes("后台版本过旧"));
  old.ctl.handleKey("p");
  assert.equal(old.ctl.state.modal, null);
  old.ctl.handleKey("s");
  assert.equal(old.ctl.state.modal, null);
  old.ctl.handleKey("l");
  assert.equal(old.ctl.state.modal, null);
  assert.equal(oldSvc.calls.run.length + oldSvc.calls.config.length + oldSvc.calls.login.length, 0);

  const noTarget = await makeController({ board: makeBoard([account({ reloginTarget: undefined })]), status: makeStatus([account({ reloginTarget: undefined })]), size: { cols: 90, rows: 24 } });
  noTarget.ctl.handleKey("enter");
  noTarget.ctl.handleKey("l");
  assert.equal(noTarget.ctl.state.modal?.type, "confirm");
  assert.ok(frameText(noTarget.ctl).includes("通过 Magpie 原生入口登录：国内版"));
  noTarget.ctl.handleKey("y");
  await noTarget.ctl.whenIdle();
  assert.deepEqual(noTarget.svc.calls.login, ["cn"]);
});

test("credentials and request bodies never reach TUI state or screens", async () => {
  const accounts = [
    account({ id: "cn:u1", name: "\x1b[31mAlice\r\nANSI_NAME\x1b[0m", auth: { access: "FIELD_ACCESS_TOKEN", refresh: "FIELD_REFRESH_TOKEN" } }),
    account({ id: "intl:u2", name: "Bob", realm: "intl", reloginTarget: "c".repeat(64) })
  ];
  const board = makeBoard(accounts, {
    settings: { proxy: "http://FIELD_USER:FIELD_PASSWORD@proxy.example:8080", intlProxy: "" },
    signin: { status: "waiting", realm: "cn", started: new Date(NOW).toISOString(), url: "https://login.example/authorize?access=FIELD_ACCESS_TOKEN", noOpen: false }
  });
  const status = makeStatus(accounts, [makeJob({
    logs: [{ at: new Date(NOW).toISOString(), account: "cn:u1", message: "connect http://TEXT_USER:TEXT_PASSWORD@proxy.example:8080 access_token=TEXT_ACCESS_TOKEN Bearer TEXT_REFRESH_TOKEN" }],
    results: [{ account: "cn:u1", action: "all", ok: false, error: "api_key=TEXT_ACCESS_TOKEN" }]
  })], { proxy: "http://FIELD_USER:FIELD_PASSWORD@proxy.example:8080" });
  status.accounts[0].auth = { access: "FIELD_ACCESS_TOKEN", refresh: "FIELD_REFRESH_TOKEN" };

  const { ctl } = await makeController({ board, status, size: { cols: 100, rows: 24 } });
  const stored = JSON.stringify(ctl.state.data);
  assert.doesNotMatch(stored, /FIELD_ACCESS_TOKEN|FIELD_REFRESH_TOKEN|FIELD_USER|FIELD_PASSWORD/);
  assert.doesNotMatch(stored, /"auth"|"access"|"refresh"|"apiKey"|"proxy"|"intlProxy"/);

  const frames = [ctl.frame()];
  ctl.handleKey("enter");
  frames.push(ctl.frame());
  ctl.handleKey("b");
  ctl.handleKey("t");
  frames.push(ctl.frame());
  ctl.handleKey("enter");
  frames.push(ctl.frame());
  ctl.handleKey("b");
  ctl.handleKey("b");
  ctl.handleKey("?");
  frames.push(ctl.frame());
  ctl.handleKey("escape");
  ctl.handleKey("x");
  frames.push(ctl.frame());
  ctl.handleKey("enter");
  frames.push(ctl.frame());
  ctl.handleKey("n");

  const joined = frames.map(frame => frame.join("\n")).join("\n");
  const compactJoined = joined.replace(/\s+/g, "");
  assert.ok(compactJoined.includes("http://***@proxy.example:8080"), "credentialed URLs are masked");
  assert.ok(compactJoined.includes("access_token=***"));
  assert.ok(compactJoined.includes("Bearer***"));
  assert.ok(compactJoined.includes("api_key=***"));
  assert.ok(!joined.includes("FIELD_ACCESS_TOKEN") && !joined.includes("FIELD_REFRESH_TOKEN") && !joined.includes("FIELD_USER") && !joined.includes("FIELD_PASSWORD"));
  assert.ok(!joined.includes("TEXT_ACCESS_TOKEN") && !joined.includes("TEXT_REFRESH_TOKEN"));
  assert.ok(!joined.includes("TEXT_USER") && !joined.includes("TEXT_PASSWORD"));
  assert.ok(joined.includes("ANSI_NAME"), "account name is still shown after sanitizing");
  assert.ok(!joined.includes("\x1b"));
  for (const frame of frames) for (const line of frame) assert.ok(!/[\r\n]/.test(line), "a rendered line never contains a newline");
  assert.ok(!joined.includes("c".repeat(64)), "the relogin target hash is never rendered");
  assert.ok(!joined.includes("login.example"), "the sign-in URL is not rendered");

  ctl.handleKey("b");
  ctl.handleKey("enter");
  ctl.handleKey("l");
  const confirmFrame = frameText(ctl);
  assert.ok(!confirmFrame.includes("c".repeat(64)));
  ctl.handleKey("n");
});

function fakeStreams({ columns = 100, rows = 28, throwColumns = false } = {}) {
  const stdin = new EventEmitter();
  stdin.isTTY = true;
  stdin.rawCalls = [];
  stdin.resumed = 0;
  stdin.paused = 0;
  stdin.setRawMode = value => { stdin.rawCalls.push(value); };
  stdin.resume = () => { stdin.resumed++; };
  stdin.pause = () => { stdin.paused++; };
  stdin.setEncoding = () => {};
  const stdout = new EventEmitter();
  stdout.isTTY = true;
  stdout.writes = [];
  stdout.write = chunk => { stdout.writes.push(String(chunk)); return true; };
  if (throwColumns) {
    Object.defineProperty(stdout, "columns", { get() { throw new Error("size read failed"); } });
  } else {
    stdout.columns = columns;
    stdout.rows = rows;
  }
  const stderr = { writes: [], write(chunk) { this.writes.push(String(chunk)); return true; } };
  const proc = new EventEmitter();
  return { stdin, stdout, stderr, proc };
}

function bootTui(t, { streams, service, exitCalls, refreshMs = 0, args = [], tty = true, locale = "zh" } = {}) {
  const fake = streams || fakeStreams();
  const calls = exitCalls || [];
  const svc = service || fakeService({ board: makeBoard([account()]), status: makeStatus([account()]) });
  const running = runTui({
    args, locale, stdin: fake.stdin, stdout: fake.stdout, stderr: fake.stderr,
    service: svc, refreshMs, now: () => NOW, proc: fake.proc,
    exit: code => calls.push(code), tty
  });
  return { fake, calls, svc, running };
}

test("terminal lifecycle restores raw mode, cursor, alternate screen and listeners on every exit", async t => {
  const ENTER = "\x1b[?1049h\x1b[?25l\x1b[2J\x1b[H";

  const first = bootTui(t);
  await delay(20);
  assert.equal(first.fake.stdout.writes[0], ENTER);
  assert.deepEqual(first.fake.stdin.rawCalls, [true]);
  assert.ok(first.fake.stdout.writes.some(chunk => chunk.includes("Alice")));
  first.fake.stdin.emit("data", "j");
  first.fake.stdin.emit("data", "q");
  assert.equal(await first.running, 0);
  assert.equal(first.fake.stdout.writes.at(-1), "\x1b[0m\x1b[?25h\x1b[?1049l");
  assert.deepEqual(first.fake.stdin.rawCalls, [true, false]);
  assert.equal(first.fake.stdin.listenerCount("data"), 0);
  assert.equal(first.fake.stdout.listenerCount("resize"), 0);
  assert.equal(first.fake.proc.listenerCount("SIGINT"), 0);
  assert.equal(first.fake.proc.listenerCount("SIGTERM"), 0);
  assert.equal(first.fake.proc.listenerCount("uncaughtException"), 0);
  assert.equal(first.calls.length, 0, "q exits cleanly without forcing process.exit");
  assert.ok(first.fake.stdin.paused >= 1);

  const ctrlC = bootTui(t);
  await delay(20);
  ctrlC.fake.stdin.emit("data", "\x03");
  assert.equal(await ctrlC.running, 130);
  assert.deepEqual(ctrlC.calls, [130]);
  assert.equal(ctrlC.fake.stdout.writes.at(-1), "\x1b[0m\x1b[?25h\x1b[?1049l");
  assert.equal(ctrlC.fake.stdin.rawCalls.at(-1), false);

  for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143]]) {
    const run = bootTui(t);
    await delay(20);
    run.fake.proc.emit(signal);
    assert.equal(await run.running, code);
    assert.deepEqual(run.calls, [code]);
    assert.equal(run.fake.stdout.writes.at(-1), "\x1b[0m\x1b[?25h\x1b[?1049l");
    assert.equal(run.fake.stdin.rawCalls.at(-1), false);
  }

  const crash = bootTui(t);
  await delay(20);
  crash.fake.proc.emit("uncaughtException", new Error("boom"));
  assert.equal(await crash.running, 1);
  assert.deepEqual(crash.calls, [1]);
  assert.ok(crash.fake.stderr.writes.join("").includes("终端界面异常退出") && crash.fake.stderr.writes.join("").includes("boom"));
  assert.equal(crash.fake.stdout.writes.at(-1), "\x1b[0m\x1b[?25h\x1b[?1049l");
  assert.equal(crash.fake.stdin.rawCalls.at(-1), false);

  const broken = bootTui(t, { streams: fakeStreams({ throwColumns: true }) });
  assert.equal(await broken.running, 1);
  assert.deepEqual(broken.calls, [1]);
  assert.equal(broken.fake.stdout.writes.at(-1), "\x1b[0m\x1b[?25h\x1b[?1049l");
  assert.equal(broken.fake.stdin.rawCalls.at(-1), false);
  assert.equal(broken.fake.stdin.listenerCount("data"), 0);

  const helpStreams = fakeStreams();
  const helpCode = await runTui({ args: ["--help"], locale: "zh", stdin: helpStreams.stdin, stdout: helpStreams.stdout, stderr: helpStreams.stderr, tty: true });
  assert.equal(helpCode, 0);
  const helpOut = helpStreams.stdout.writes.join("");
  assert.ok(helpOut.includes("用法：bun cli.mjs tui"));
  assert.ok(helpOut.includes("Magpie 原生登录入口") && helpOut.includes("只读签到状态"));
  assert.equal(helpStreams.stdin.rawCalls.length, 0, "--help does not enter raw mode");

  const badStreams = fakeStreams();
  const badCode = await runTui({ args: ["--wat"], locale: "zh", stdin: badStreams.stdin, stdout: badStreams.stdout, stderr: badStreams.stderr, tty: true });
  assert.equal(badCode, 2);
  assert.ok(badStreams.stderr.writes.join("").includes("未知的 tui 参数"));

  const notTty = fakeStreams();
  const notTtyCode = await runTui({ locale: "zh", stdin: notTty.stdin, stdout: notTty.stdout, stderr: notTty.stderr, tty: false, service: fakeService() });
  assert.equal(notTtyCode, 1);
  assert.ok(notTty.stderr.writes.join("").includes("需要交互式终端"));
  assert.equal(notTty.stdin.rawCalls.length, 0);

  let polls = 0;
  const timerSvc = fakeService({ board: makeBoard([account()]), status: makeStatus([account()]) });
  const baseStatus = timerSvc.status;
  timerSvc.status = async () => { polls++; return baseStatus(); };
  const timed = bootTui(t, { service: timerSvc, refreshMs: 10 });
  await delay(45);
  timed.fake.stdin.emit("data", "q");
  assert.equal(await timed.running, 0);
  const afterQuit = polls;
  await delay(40);
  assert.equal(polls, afterQuit, "refresh timer stops after quit");
  timed.fake.stdin.emit("data", "q");
  await delay(10);
  assert.equal(polls, afterQuit, "keyboard input after quit is ignored");
  assert.equal(timed.fake.stdin.listenerCount("data"), 0, "keyboard input does not leak into the shell");
});

function spawnCli(args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cliPath, ...args], { env, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "", stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", chunk => { stdout += chunk; });
    child.stderr.on("data", chunk => { stderr += chunk; });
    const timer = setTimeout(() => { child.kill(); reject(new Error(`cli timed out: ${args.join(" ")}`)); }, 15000);
    child.on("error", error => { clearTimeout(timer); reject(error); });
    child.on("close", status => { clearTimeout(timer); resolve({ status, stdout, stderr }); });
  });
}

test("existing JSON CLI output is unchanged and tui help needs no service", async t => {
  const statusFixture = {
    version, magpieTimezone: "UTC",
    config: { enabled: true, intlEnabled: true, timezone: "UTC", magpieDir: "/tmp/fixture", proxy: "http://***@proxy.example:8080", intlProxy: "", pausedAccounts: [], disabledAccounts: [], schedules: {}, intlSchedules: {} },
    accounts: [{ id: "cn:u1", name: "Alice", realm: "cn", source: "magpie", enabled: true, paused: false, enterprise: false, expires: NOW + 86_400_000, reloginTarget: RELOGIN }],
    jobs: [makeJob({ logs: [{ at: new Date(NOW).toISOString(), account: "cn:u1", message: "开始连登活跃", msgId: "engine.startActivity", msgParams: {} }] })],
    daily: {}, slots: {}, intlSchedules: {}
  };
  const boardFixture = {
    version, magpieTimezone: "UTC", generated: new Date(NOW).toISOString(), at: NOW, balanceAt: NOW,
    enabled: true, intlEnabled: true,
    accounts: [{
      id: "cn:u1", name: "Alice", realm: "cn", enterprise: false, expires: NOW + 86_400_000,
      balance: { balance: 10, size: 20, packages: [] }, health: { state: "normal", failures: 0 },
      checkin: { outcome: "waiting" }
    }],
    jobs: [], today: { timezone: "UTC", slots: [] }, settings: { proxy: "http://***@proxy.example:8080" }
  };
  const requests = [];
  const server = createServer(async (request, response) => {
    let raw = "";
    for await (const chunk of request) raw += chunk;
    const body = raw ? JSON.parse(raw) : undefined;
    requests.push({ method: request.method, url: request.url, body });
    const send = (code, value) => {
      response.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify(value));
    };
    if (request.method === "GET" && request.url === "/api/status") return send(200, statusFixture);
    if (request.method === "GET" && request.url === "/api/board") return send(200, boardFixture);
    if (request.method === "POST" && request.url === "/api/run") {
      return send(202, { id: "job-run-1", actions: ["activity"], status: "queued", accounts: ["cn:u1"], logs: [{ message: "开始连登活跃", msgId: "engine.startActivity", msgParams: {} }], msgId: "runner.accepted" });
    }
    if (request.method === "POST" && request.url === "/api/config") return send(200, { ...statusFixture.config, ...body });
    if (request.method === "POST" && request.url === "/api/page-target") return send(200, { targets: [] });
    send(404, { error: "not found" });
  });
  await new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const port = server.address().port;
  const run = args => {
    const dir = mkdtempSync(join(tmpdir(), "wb-tui-cli-"));
    const env = { ...process.env, WORKBUDDY_PLUS_DIR: dir, WORKBUDDY_PLUS_PORT: String(port), LC_ALL: "zh_CN.UTF-8", LANG: "zh_CN.UTF-8", LANGUAGE: "" };
    return spawnCli(args, env).finally(() => rmSync(dir, { recursive: true, force: true }));
  };

  const statusRun = await run(["status"]);
  assert.equal(statusRun.status, 0, statusRun.stderr);
  const statusOut = JSON.parse(statusRun.stdout);
  assert.equal(statusOut.version, version);
  assert.equal(statusOut.accounts[0].id, "cn:u1");
  assert.equal(statusOut.accounts[0].expires, NOW + 86_400_000);
  assert.equal(statusOut.accounts[0].msgId, undefined);
  assert.equal(statusOut.jobs[0].logs[0].message, "开始连登活跃");
  assert.equal(statusOut.jobs[0].logs[0].msgId, undefined);
  assert.equal(statusOut.config.proxy, "http://***@proxy.example:8080");
  assert.ok(requests.some(item => item.method === "POST" && item.url === "/api/page-target"));

  const boardRun = await run(["board"]);
  assert.equal(boardRun.status, 0, boardRun.stderr);
  const boardOut = JSON.parse(boardRun.stdout);
  assert.equal(boardOut.accounts[0].balance.balance, 10);
  assert.equal(boardOut.accounts[0].name, "Alice");

  const runRun = await run(["run", "activity"]);
  assert.equal(runRun.status, 0, runRun.stderr);
  const runOut = JSON.parse(runRun.stdout);
  assert.deepEqual(runOut, {
    id: "job-run-1", actions: ["activity"], status: "queued", accounts: ["cn:u1"],
    logs: [{ message: "开始连登活跃" }]
  });
  assert.deepEqual(requests.filter(item => item.url === "/api/run").at(-1).body, { action: "activity" });

  const pauseRun = await run(["pause"]);
  assert.equal(pauseRun.status, 0, pauseRun.stderr);
  const pauseOut = JSON.parse(pauseRun.stdout);
  assert.equal(pauseOut.enabled, false);
  assert.equal(pauseOut.intlEnabled, false);
  assert.equal(pauseOut.timezone, "UTC");
  const configBody = requests.filter(item => item.url === "/api/config").at(-1).body;
  assert.deepEqual(configBody, { enabled: false, intlEnabled: false });

  const helpDir = mkdtempSync(join(tmpdir(), "wb-tui-help-"));
  const help = spawnSync(process.execPath, [cliPath, "tui", "--help"], {
    encoding: "utf8", timeout: 10000,
    env: { ...process.env, WORKBUDDY_PLUS_DIR: helpDir, LC_ALL: "zh_CN.UTF-8", LANG: "zh_CN.UTF-8" }
  });
  rmSync(helpDir, { recursive: true, force: true });
  assert.equal(help.status, 0, help.stderr);
  assert.ok(help.stdout.includes("用法：bun cli.mjs tui"));
  assert.ok(help.stdout.includes("Magpie 原生登录入口"));

  const unknown = spawnSync(process.execPath, [cliPath, "not-a-command"], {
    encoding: "utf8", timeout: 10000,
    env: { ...process.env, LC_ALL: "en_US.UTF-8", LANG: "en_US.UTF-8", LANGUAGE: "" }
  });
  assert.notEqual(unknown.status, 0);
  assert.match(unknown.stderr, /Usage: bun cli\.mjs status/);
  assert.match(unknown.stderr, /\| tui/);
});

// Magpie 把入口模块的所有导出函数都当成插件入口调用，TUI 用的本机请求助手
// 不能因此被宿主以非字符串参数触发网络请求。
test("index.mjs 只导出插件入口与既有函数，TUI 请求助手不是导出函数", async () => {
  const entries = await import("../index.mjs");
  const functions = Object.entries(entries).filter(([, value]) => typeof value === "function").map(([name]) => name).sort();
  assert.deepEqual(functions, ["WorkBuddyPlusPlugin", "describeFault", "handoff", "portOf"]);
  assert.equal(typeof entries.service.request, "function");
});
