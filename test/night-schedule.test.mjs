import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defaults, initialize, writeJSON } from "../storage.mjs";
import { Runner } from "../runner.mjs";
import { perform } from "../engine.mjs";
import { WorkBuddyClient } from "../client.mjs";

const ok = data => Response.json({ code: 0, data });

function fixture(t, { timezone = "Asia/Shanghai", night = ["01:01"], spread = 0, realRun = false, serve } = {}) {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-21T15:00:20Z") }); // Beijing 2026-12-21 23:00:20
  const dir = mkdtempSync(join(tmpdir(), "wb-plus-night-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  initialize(dir);
  const magpieDir = join(dir, "magpie");
  writeJSON(join(magpieDir, "plugin-auth.json"), {
    "workbuddy#u1": { type: "oauth", uid: "u1", accountId: "fixture@example.test", access: "access", refresh: "refresh", expires: Date.now() + 86400_000 }
  });
  const config = {
    ...defaults, enabled: true, spread, timezone, magpieDir, tasksCacheTtl: 0,
    schedules: { daily: [], tasks: [], sweep: [], night },
    intlSchedules: { daily: [], web: [] }
  };
  writeJSON(join(dir, "config.json"), config);
  const fetcher = serve || (async () => { throw new Error("unexpected upstream call"); });
  const runner = new Runner(dir, { gap: 0, fetcher, wait: async () => {} });
  if (!realRun) {
    runner.run = async (job, _list, slotKey) => {
      job.status = "succeeded";
      job.finished = new Date(Date.now()).toISOString();
      const slot = runner.state.slots[slotKey];
      if (slot?.job === job.id) { slot.status = "succeeded"; slot.finished = job.finished; }
      runner.save();
    };
  }
  return { dir, config, runner };
}

async function settled(runner) {
  for (let i = 0; i < 100; i++) {
    if (runner.state.jobs.every(j => !["running", "queued"].includes(j.status))) return;
    await new Promise(r => setTimeout(r, 5));
  }
  throw new Error("night job did not settle");
}

const catTask = current => ({ task_code: "black_cat", title: "夜猫子", task_type: "single", accept_status: "accepted", progress: { current, target: 3 } });

test("a morning night slot runs on that Beijing morning, never at 23:00 on the preceding evening", async t => {
  const p = fixture(t);
  p.runner.tick(new Date("2026-12-21T15:00:20Z")); // Beijing Dec 21 23:00:20
  assert.equal(p.runner.state.jobs.length, 0, "23:00 evening must not pre-run today's 01:01 morning slot");
  assert.deepEqual(p.runner.today(p.config, new Date()).slots.map(s => s.status), ["missed"]);

  t.mock.timers.setTime(Date.parse("2026-12-21T17:01:00Z")); // Beijing Dec 22 01:01
  p.runner.tick(); await settled(p.runner);
  assert.equal(p.runner.state.jobs.length, 1);
  const key = "2026-12-22:night:01:01";
  assert.equal(p.runner.state.slots[key]?.status, "succeeded");
  assert.equal(p.runner.state.jobs[0].day, "2026-12-22");
  assert.equal(p.runner.state.jobs[0].trigger, "schedule:night:01:01");
});

test("night slots follow the configured task timezone (Los Angeles) for both window and slot date", async t => {
  const p = fixture(t, { timezone: "America/Los_Angeles" });
  // Los Angeles 01:01 on Dec 20 (UTC 09:01) is inside LA's morning night window.
  t.mock.timers.setTime(Date.parse("2026-12-20T09:01:00Z"));
  p.runner.tick(); await settled(p.runner);
  assert.equal(p.runner.state.jobs.length, 1, "01:01 in the configured Los Angeles timezone runs");
  assert.ok(p.runner.state.slots["2026-12-20:night:01:01"]);

  // Los Angeles 23:00:20 on Dec 21 (UTC Dec 22 07:00:20) must not pre-run Dec 21's morning slot.
  t.mock.timers.setTime(Date.parse("2026-12-22T07:00:20Z"));
  p.runner.tick();
  assert.equal(p.runner.state.jobs.length, 1, "LA 23:00 must not pre-run LA 01:01");

  // Los Angeles 01:01 on Dec 22 (UTC 09:01) runs under Dec 22's local key.
  t.mock.timers.setTime(Date.parse("2026-12-22T09:01:00Z"));
  p.runner.tick(); await settled(p.runner);
  assert.equal(p.runner.state.jobs.length, 2);
  assert.ok(p.runner.state.slots["2026-12-22:night:01:01"], "night slot key uses the configured timezone date");
});

for (const [name, iso, expected] of [
  ["engine night hour guard uses the configured timezone: no report at 16:00 Los Angeles", "2026-12-22T00:00:00Z", 0],
  ["engine night hour guard uses the configured timezone: report at 01:30 Los Angeles", "2026-12-22T09:30:00Z", 1]
]) {
  test(name, async t => {
    const at = Date.parse(iso);
    t.mock.timers.enable({ apis: ["Date"], now: at });
    const sent = [], logs = [];
    const account = { id: "cn:u1", realm: "cn", auth: { uid: "u1", access: "access", expires: at + 86400_000 } };
    const config = { ...defaults, timezone: "America/Los_Angeles" };
    const client = new WorkBuddyClient(account, config, {
      gap: 0,
      fetcher: async url => {
        const path = new URL(url).pathname;
        if (path === "/v2/report") { sent.push(path); return ok({}); }
        if (path.endsWith("/claim")) return ok({ credit: 0 });
        if (path.endsWith("/tasks")) return ok({ tasks: [{ ...catTask(2), progress: { current: 2 + sent.length, target: 3 } }] });
        throw new Error("unexpected " + path);
      }
    });
    await perform("night", client, { account, config, state: { daily: {}, reports: {} }, log: m => logs.push(m), checkpoint() {} });
    assert.equal(sent.length, expected);
    if (!expected) assert.ok(logs.some(m => m.includes("等待 23:00–08:00")));
  });
}

test("an unissued black_cat night slot is marked for retry and can succeed later in the same night window", async t => {
  let issued = false, reports = 0;
  const p = fixture(t, {
    realRun: true,
    serve: async url => {
      const path = new URL(url).pathname;
      if (path.endsWith("/tasks")) return ok({ tasks: issued ? [catTask(reports ? 3 : 0)] : [] });
      if (path === "/v2/report") { reports++; return ok({}); }
      if (path.endsWith("/claim")) return ok({ credit: 0 });
      throw new Error("unexpected " + path);
    }
  });
  const firstAt = Date.parse("2026-12-21T17:01:00Z"); // Beijing 2026-12-22 01:01
  t.mock.timers.setTime(firstAt);
  p.runner.tick(); await settled(p.runner);
  assert.equal(p.runner.state.jobs.length, 1);
  const key = "2026-12-22:night:01:01";
  assert.equal(p.runner.state.slots[key].inactive, true, "an empty upstream task list is not completion");
  assert.equal(p.runner.today(p.config, new Date()).slots[0].status, "pending");

  // Before cooldown: no retry yet.
  t.mock.timers.tick(5 * 60_000);
  p.runner.tick(); await settled(p.runner);
  assert.equal(p.runner.state.jobs.length, 1);

  // After the 15-minute cooldown, it retries and now black_cat is issued.
  issued = true;
  t.mock.timers.tick(10 * 60_000);
  p.runner.tick(); await settled(p.runner);
  assert.equal(p.runner.state.jobs.length, 2);
  assert.equal(p.runner.state.slots[key].attempts, 2);
  assert.equal(p.runner.state.slots[key].inactive, undefined);
  assert.equal(reports, 1, "night report sent once it became available");
  assert.equal(p.runner.today(p.config, new Date()).slots[0].status, "succeeded");

  // Once genuinely succeeded, it is not re-run during the same slot's day.
  t.mock.timers.tick(20 * 60_000);
  p.runner.tick(); await settled(p.runner);
  assert.equal(p.runner.state.jobs.length, 2);
});

test("an inactive night run never dedupes the next morning via the 22-hour recentSlot guard", async t => {
  const p = fixture(t, {
    realRun: true,
    serve: async url => {
      const path = new URL(url).pathname;
      if (path.endsWith("/tasks")) return ok({ tasks: [] });
      throw new Error("unexpected " + path);
    }
  });
  // Morning slot catches up at 07:00 on Dec 22 (upstream not issuing yet), Asia/Shanghai schedule timezone.
  t.mock.timers.setTime(Date.parse("2026-12-21T23:00:00Z"));
  p.runner.tick(); await settled(p.runner);
  assert.equal(p.runner.state.jobs.length, 1);
  assert.equal(p.runner.state.slots["2026-12-22:night:01:01"]?.inactive, true);

  // Exhaust its retry budget on that morning.
  t.mock.timers.tick(15 * 60_000);
  p.runner.tick(); await settled(p.runner);
  t.mock.timers.tick(15 * 60_000);
  p.runner.tick(); await settled(p.runner);
  assert.equal(p.runner.state.slots["2026-12-22:night:01:01"].attempts, 3);
  const attemptsBefore = p.runner.state.jobs.length;

  // Next local morning 01:01 is ~18h after the first catch-up (inside 22h), and still runs under its own key.
  p.runner.run = async (job, _list, slotKey) => {
    job.status = "succeeded"; job.finished = new Date(Date.now()).toISOString();
    const slot = p.runner.state.slots[slotKey];
    if (slot?.job === job.id) { slot.status = "succeeded"; slot.finished = job.finished; }
    p.runner.save();
  };
  t.mock.timers.setTime(Date.parse("2026-12-22T17:01:00Z")); // Beijing 2026-12-23 01:01
  p.runner.tick(); await settled(p.runner);
  assert.equal(p.runner.state.slots["2026-12-23:night:01:01"]?.status, "succeeded");
  assert.ok(p.runner.state.jobs.length > attemptsBefore);
});

test("an evening night slot (23:30) runs in its evening window and not outside it", async t => {
  const p = fixture(t, { night: ["23:30"] });
  assert.equal(p.runner.today(p.config, new Date("2026-12-21T04:00:00Z")).slots[0].status, "upcoming", "an evening slot remains upcoming before the evening window");
  p.runner.tick(new Date("2026-12-21T15:00:20Z")); // Beijing 23:00:20
  assert.equal(p.runner.state.jobs.length, 0);
  p.runner.tick(new Date("2026-12-21T15:30:00Z")); // Beijing 23:30:00
  await settled(p.runner);
  assert.equal(p.runner.state.jobs.length, 1);
  assert.equal(p.runner.state.slots["2026-12-21:night:23:30"]?.status, "succeeded");
  p.runner.tick(new Date("2026-12-21T17:00:00Z")); // Beijing next morning 01:00 -> evening slot is not due again
  assert.equal(p.runner.state.jobs.length, 1);
});
