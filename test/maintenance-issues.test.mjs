import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { maintenanceRepo } from "../scripts/maintenance-auth.mjs";
import { issueReplies, reviewProof, checkClosingLinks } from "../scripts/maintenance-issues.mjs";

const bot = "fixture[bot]", number = 42, pr = 55, version = "0.8.60";
const head = "a".repeat(40), commit = "b".repeat(40);
const url = "https://github.com/" + maintenanceRepo;
const since = "2026-12-01T00:00:00Z", updated = "2026-12-03T00:00:00Z";
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "issue-replies-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "receipts.json");
  const issue = { number, id: 101, html_url: url + "/issues/42", state: "open", locked: false,
    user: { login: "example", type: "User" }, title: "scheduler", body: "private example", labels: [],
    created_at: updated, updated_at: updated, comments: 0 };
  const comments = [], writes = [];
  const append = (body, login = bot) => {
    issue.comments++;
    issue.updated_at = "2026-12-03T00:01:0" + issue.comments + "Z";
    const row = { body, user: { login, type: login === bot ? "Bot" : "User" }, id: issue.comments + 1000, created_at: issue.updated_at, updated_at: issue.updated_at };
    comments.push(row);
    return row;
  };
  const io = {
    now: () => Date.parse(updated), list: () => [structuredClone(issue)], issue: () => structuredClone(issue), comments: () => structuredClone(comments),
    post(n, body) { writes.push(["post", n, body]); return structuredClone(append(body)); },
    close(n) { writes.push(["close", n]); issue.state = "closed"; issue.state_reason = "completed"; return structuredClone(issue); },
  };
  const open = () => issueReplies(file, bot, io);
  const client = open();
  const proof = () => reviewProof(client.read(number), { verdict: "approve", verification: "verified" }, { failedOnBase: 1 });
  const job = { issue: number, pr, version, phase: "reply", releaseSha: commit, head };
  const receipt = { issueProof: proof(), pr, version, actor: bot, head };
  const result = { npm: "verified", tag: "v" + version, release: url + "/releases/tag/v" + version, commit };
  return { io, open, client, issue, comments, writes, append, proof, job, receipt, result, file };
}

test("acknowledge new open human Issues only, ignore forged markers and never echo untrusted text", t => {
  const { client, open, io, issue, append, writes, file } = fixture(t);
  for (const change of [{ created_at: "2026-11-01T00:00:00Z" }, { pull_request: {} }, { locked: true },
    { state: "closed" }, { user: { type: "Bot" } }, { html_url: "https://example.invalid" }]) {
    io.list = () => [{ ...issue, ...change }];
    client.acknowledge(since);
  }
  assert.deepEqual(writes, []);
  io.list = () => [structuredClone(issue)];
  append("<!-- wbplus:ack -->", "someone");
  client.acknowledge(since);
  open().acknowledge(since);
  assert.equal(writes.length, 1);
  assert.match(writes[0][2], /收到/);
  assert.doesNotMatch(writes[0][2] + readFileSync(file, "utf8"), /private example|scheduler|someone/);
  assert.deepEqual(JSON.parse(readFileSync(file)).own["42"], [issue.updated_at, 2]);
});

test("specific follow-up questions are allowlisted, fresh and once per issue; progress requires exact bot PR", t => {
  const { client, issue, job, writes, io } = fixture(t);
  const ask = (kind, at = issue.updated_at) => client.ask({ number, kind, at }, since);
  ask("steps", "2026-12-02T00:00:00Z");
  ask("ask for secrets");
  ask("__proto__");
  assert.equal(writes.length, 0);
  ask("steps"); ask("steps");
  assert.equal(writes.length, 1);
  assert.match(writes[0][2], /步骤/);
  const source = { number: pr, head: { sha: head, ref: "codex/maintenance-issue-42", repo: { full_name: maintenanceRepo } },
    base: { ref: "main", repo: { full_name: maintenanceRepo } }, state: "open", draft: false, user: { login: bot } };
  io.pull = () => source;
  const ci = { ...job, phase: "ci", branch: source.head.ref };
  client.progress({ ...ci, head: commit });
  client.progress(job);
  assert.equal(writes.length, 1);
  client.progress(ci); client.progress(ci);
  assert.equal(writes.length, 2);
  assert.match(writes[1][2], /复现.*pull\/55/);
});

test("only a verified matching publication can post upgrade steps and close in that order", t => {
  const { client, open, job, receipt, result, writes, issue } = fixture(t);
  for (const bad of [{ npm: "pending" }, { commit: head }, { tag: "v0.8.62" }, { release: "https://example.invalid" }]) {
    client.released(job, receipt, { ...result, ...bad });
  }
  for (const change of [{ phase: "ci" }, { issue: 22 }, { head: commit }, { pr: 33 }]) {
    client.released({ ...job, ...change }, receipt, result);
  }
  assert.equal(writes.length, 0);
  assert.equal(client.released(job, receipt, result), "closed");
  assert.deepEqual(writes.map(x => x.slice(0, 2)), [["post", 42], ["close", 42]]);
  assert.match(writes[0][2], /releases\/tag\/v0\.8\.60/);
  assert.match(writes[0][2], /已安装/);
  assert.equal(issue.state, "closed");
  issue.state = "open"; issue.state_reason = "reopened";
  open().released(job, receipt, result);
  assert.equal(writes.length, 2);
});

test("device or uncertain verification, absent regression and late human replies keep the issue open", t => {
  for (const mode of ["device", "unknown", "missing", "red", "sidebar", "changed", "label", "reopened", "during"]) {
    const { client, issue, io, append, receipt, result, job, writes } = fixture(t);
    if (mode === "label") issue.labels = [{ name: "需实机验证" }];
    if (mode === "reopened") issue.state_reason = "reopened";
    const review = { verdict: "approve", verification: mode === "missing" ? undefined :
      ["device", "unknown"].includes(mode) ? mode : "verified" };
    receipt.issueProof = reviewProof(client.read(number), review, { failedOnBase: mode === "red" ? 0 : 1, sidebar: mode === "sidebar" });
    if (mode === "changed") append("still broken", "someone");
    if (mode === "during") {
      const post = io.post;
      io.post = (...a) => { const sent = post(...a); append("new report", "someone"); return sent; };
    }
    client.released(job, receipt, result);
    assert.equal(issue.state, "open", mode);
    assert.equal(writes.filter(x => x[0] === "close").length, 0, mode);
    if (mode === "device") assert.match(writes[0][2], /实机/);
  }
});

test("split release requires proof for the same issue from both reviews; device hold survives metadata PR", t => {
  for (const device of [true, false]) {
    const { client, job, receipt, result, writes } = fixture(t);
    const followup = { pr: 56, head: "c".repeat(40), base: "d".repeat(40) };
    job.followup = followup;
    const original = { ...receipt, needsReleasePr: true };
    if (device) original.issueProof = { ...original.issueProof, verification: "device" };
    const meta = { ...receipt, ...followup, originalPr: pr };
    client.released(job, meta, result, { ...original, pr: 1 });
    assert.equal(writes.length, 0);
    assert.equal(client.released(job, meta, result, original), device ? "device" : "closed");
    assert.equal(writes.length, device ? 1 : 2);
  }
});

test("ambiguous write cannot replay, incomplete evidence and non-Issues never receive comments", t => {
  const { client, open, io, issue, job, receipt, result, writes } = fixture(t);
  issue.comments++;
  assert.throws(() => client.read(number));
  issue.comments--;
  issue.pull_request = {};
  client.released(job, receipt, result);
  assert.equal(writes.length, 0);
  delete issue.pull_request;
  io.post = () => { writes.push("ambiguous"); throw Error("transport"); };
  assert.throws(() => client.acknowledge(since));
  open().acknowledge(since);
  assert.deepEqual(writes, ["ambiguous"]);
});

test("GitHub closing links and closing keywords cannot preempt release verification", () => {
  const row = { number: 55, title: "Fix scheduling", body: "Refs #42" };
  assert.doesNotThrow(() => checkClosingLinks(row, 0, "Fix a regression"));
  for (const value of [1, undefined, null]) assert.throws(() => checkClosingLinks(row, value, ""));
  for (const message of ["Closes #42", "Resolves: #42", "fixes sabercomo/magpie-workbuddy-plus#42", "fixed https://github.com/org/repo/issues/42"]) {
    assert.throws(() => checkClosingLinks({ ...row, body: message }, 0, ""));
    assert.throws(() => checkClosingLinks(row, 0, message));
  }
});

test("only an explicit complete proof may close; edits and new feedback after approval stay open", t => {
  for (const changed of ["missing-red", "title", "body", "labels", "comment", "actor", "unknown-actor"]) {
    const { issue, client, receipt, job, result, writes, append } = fixture(t);
    if (changed === "missing-red") delete receipt.issueProof.failedOnBase;
    if (changed === "title") issue.title = "another problem";
    if (changed === "body") issue.body += "new information";
    if (changed === "labels") issue.labels.push({ name: "manual check" });
    if (changed === "comment") append("<!-- wbplus:ack --> still broken", "reader");
    if (changed === "actor") receipt.actor = "someone-else";
    if (changed === "unknown-actor") issue.user.type = "Bot";
    client.released(job, receipt, result);
    assert.equal(issue.state, "open", changed);
    if (["actor", "unknown-actor"].includes(changed)) assert.deepEqual(writes, []);
  }
});

test("approved follow-up prompts have fixed wording and never publish the model's free text", t => {
  for (const kind of ["environment", "reproduce", "host", "versions", "result"]) {
    const { client, writes } = fixture(t);
    client.ask({ number, kind, at: updated, text: "private input" }, since);
    assert.equal(writes.length, 1, kind);
    assert.doesNotMatch(writes[0][2], /private input/);
  }
});

test("a failed close cannot be blindly retried on resume", t => {
  const { client, open, job, receipt, result, io, writes } = fixture(t);
  io.close = () => { writes.push(["close"]); throw Error("unconfirmed"); };
  assert.throws(() => client.released(job, receipt, result));
  assert.equal(open().released(job, receipt, result), "reconcile");
  assert.deepEqual(writes.map(r => r[0]), ["post", "close"]);
});

test("self-notice suppression covers consecutive replies but not intervening user feedback", t => {
  const { client, issue, file, append } = fixture(t);
  client.acknowledge(since);
  const start = [issue.updated_at, issue.comments];
  const ask = kind => client.ask({ number, kind, at: issue.updated_at }, since);
  ask("versions");
  ask("result");
  const receipts = () => JSON.parse(readFileSync(file, "utf8"));
  assert.deepEqual(receipts().origin["42"], start);
  append("a new failure", "reader");
  const human = [issue.updated_at, issue.comments];
  ask("steps");
  assert.deepEqual(receipts().origin["42"], human);
  assert.deepEqual(receipts().own["42"], [issue.updated_at, issue.comments]);
});

test("an edit at the last read cannot hide behind a same-second timestamp", t => {
  const { client, job, receipt, result, io, writes } = fixture(t);
  let posted = false, reads = 0;
  const post = io.post, original = io.issue;
  io.post = (...args) => { posted = true; return post(...args); };
  io.issue = () => {
    const current = original();
    if (posted && ++reads === 2) current.body += " different report";
    return current;
  };
  client.released(job, receipt, result);
  assert.deepEqual(writes.map(r => r[0]), ["post"]);
});

const reporter = { type: "User", login: "example", id: 201 };
const owner = { type: "User", login: maintenanceRepo.split("/")[0], id: 202 };

function awaitingDevice(t, mode = "device") {
  const f = fixture(t);
  f.issue.user = { ...reporter };
  f.issue.created_at = "2026-11-01T00:00:00Z";
  f.io.owner = () => ({ ...owner });
  const { receipt, job, result, client } = f;
  receipt.issueProof = reviewProof(client.read(number), { verdict: "approve", verification: mode }, { failedOnBase: 1 });
  const followUp = { pr, issue: number, version, state: mode };
  f.io.followUp = () => followUp;
  f.io.confirmed = n => {
    assert.equal(n, pr);
    assert.equal(f.issue.state, "closed");
    followUp.state = "confirmed";
  };
  function feedback(body, user = reporter) {
    const row = f.append(body, user.login);
    row.created_at = row.updated_at;
    row.user = { ...user };
    return row;
  }
  assert.equal(client.released(job, receipt, result), mode === "device" ? "device" : "verification-needed");
  f.comments[0].created_at = f.comments[0].updated_at;
  f.writes.length = 0;
  return { ...f, feedback, followUp, scan: () => f.open().acknowledge(since) };
}

test("a later explicit reporter or Owner confirmation thanks first, closes once and verifies completion", t => {
  for (const [body, author] of [
    ["已解决", reporter], ["已经解决了，谢谢！", reporter], ["更新后正常了", owner],
    ["升级到 v0.8.60 后正常了。", reporter], ["问题已经修复了", owner], ["Fixed, thanks!", reporter],
  ]) {
    const f = awaitingDevice(t);
    f.feedback(body, author);
    f.scan();
    assert.deepEqual(f.writes.map(r => r[0]), ["post", "close"], body);
    assert.match(f.writes[0][2], /感谢.*确认/);
    assert.equal(f.followUp.state, "confirmed");
    f.issue.state = "open";
    f.issue.state_reason = "reopened";
    f.scan();
    assert.equal(f.writes.length, 2);
  }
});

test("silence, partial fixes and negative reports stay open for the existing repair queue", t => {
  for (const body of ["", "还是不行", "依然报错", "部分解决", "已解决，但还有其他问题", "没解决", "更新后正常了，重启又不行了", "not fixed", "fixed but still fails"]) {
    const f = awaitingDevice(t);
    if (body) f.feedback(body);
    f.scan(); f.scan();
    assert.equal(f.issue.state, "open", body);
    assert.deepEqual(f.writes, [], body);
  }
});

test("uncertain replies ask once and only a subsequent explicit answer resolves the hold", t => {
  for (const reply of ["好像好了", "谢谢", "已经解决了吗？", "可能解决了", "OK", "应该没事了"]) {
    const f = awaitingDevice(t);
    f.feedback(reply);
    f.scan(); f.scan();
    assert.equal(f.issue.state, "open");
    assert.equal(f.writes.length, 1, reply);
    assert.match(f.writes[0][2], /是否.*解决/);
    f.feedback("已经解决了");
    f.scan();
    assert.deepEqual(f.writes.map(r => r[0]), ["post", "post", "close"]);
  }
});

test("display names, author associations, spoofed markers, bots and stale or edited confirmations cannot close", t => {
  for (const change of [
    f => { f.feedback("已解决", { ...reporter, id: 903 }).author_association = "OWNER"; },
    f => { f.feedback("已解决", { ...owner, login: "other" }); },
    f => { f.feedback("已解决", { ...owner, id: 998 }); },
    f => { f.feedback("已解决", { ...reporter, type: "Bot" }); },
    f => { f.feedback("已解决", { ...reporter, login: "someone" }); },
    f => { f.feedback("已解决").created_at = updated; },
    f => { f.feedback("已解决"); f.feedback("仍有问题"); },
    f => { f.feedback("已解决"); f.feedback("没有修好", { ...reporter, login: "other", id: 911 }); },
    f => { f.feedback("已解决"); f.issue.state_reason = "reopened"; },
    f => { f.feedback("已解决"); f.issue.locked = true; },
    f => { f.feedback("已解决"); f.issue.body += "extra bug"; },
    f => { f.feedback("已解决"); f.comments[0].body += "edited"; },
    f => { f.feedback("已解决"); f.comments[0].user.login = "impostor"; },
    f => { f.feedback("已解决"); f.followUp.state = "reconcile"; },
    f => { f.feedback("已解决"); f.followUp.version = "0.8.59"; },
    f => { f.feedback("已解决"); f.followUp.issue++; },
  ]) {
    const f = awaitingDevice(t);
    change(f); f.scan();
    assert.deepEqual(f.writes, [], String(change));
    assert.equal(f.issue.state, "open");
  }
});

test("unrelated, quoted, mixed or wrong-version statements are never sufficient confirmation", t => {
  for (const text of ["> 已解决", "别人说已经解决了", "更新到 v0.8.59 后正常了", "已解决？", "已解决\n\n还有一个问题", "`已解决`", "如果已解决就关闭", "可能已解决，谢谢"]) {
    const f = awaitingDevice(t);
    f.feedback(text); f.scan();
    assert.equal(f.issue.state, "open", text);
    assert.ok(!f.writes.some(r => r[0] === "close"));
  }
  const f = awaitingDevice(t, "unknown");
  f.feedback("已解决"); f.scan();
  assert.deepEqual(f.writes, []);
});

test("new evidence during the thank-you prevents closure and cannot duplicate the reply", t => {
  const f = awaitingDevice(t);
  f.feedback("已解决");
  const post = f.io.post;
  f.io.post = (...args) => {
    const response = post(...args);
    f.feedback("还是不行");
    return response;
  };
  f.scan(); f.scan();
  assert.deepEqual(f.writes.map(r => r[0]), ["post"]);
  assert.equal(f.issue.state, "open");
});

test("a newer release supersedes an older device receipt, even if the new one is inconclusive", t => {
  const f = awaitingDevice(t);
  const next = "0.8.61";
  const issueProof = reviewProof(f.client.read(number), { verdict: "approve", verification: "unknown" }, {});
  f.client.released({ ...f.job, version: next }, { ...f.receipt, version: next, issueProof },
    { ...f.result, tag: "v" + next, release: url + "/releases/tag/v" + next });
  f.feedback("已解决");
  f.scan();
  assert.equal(f.issue.state, "open");
  assert.equal(f.writes.length, 1);
});

test("negative feedback permits a follow-up candidate only for that revision and its pinned release", t => {
  const f = awaitingDevice(t);
  f.feedback("更新后还是不行");
  f.scan();
  const hold = () => JSON.parse(readFileSync(f.file, "utf8")).device[number];
  assert.equal(hold().retryAt, f.issue.updated_at);
  assert.equal(hold().pr, pr);
  assert.doesNotMatch(readFileSync(f.file, "utf8"), /更新后还是不行|private example/);
  f.feedback("可能好了");
  f.scan();
  assert.notEqual(hold().retryAt, f.issue.updated_at);
  const ci = { ...f.job, pr: 61, phase: "ci", branch: "codex/maintenance-issue-42-after-55" };
  f.io.pull = () => ({ number: ci.pr, head: { sha: head, ref: ci.branch, repo: { full_name: maintenanceRepo } },
    base: { ref: "main", repo: { full_name: maintenanceRepo } }, state: "open", draft: false, user: { login: bot } });
  assert.equal(f.open().progress(ci), "posted");
});

test("only a clear assertion, not a request to fix or a quotation, can resolve a device report", t => {
  for (const body of ["解决", "修复", "请修复", "请确认已解决", "如果正常了", "已解决？", "“已解决”", "已解决一部分", "not resolved yet"]) {
    const f = awaitingDevice(t);
    f.feedback(body); f.scan();
    assert.equal(f.issue.state, "open", body);
  }
});

test("lost release notice or changed authorization while acknowledging is never enough to close", t => {
  for (const edit of [f => { f.comments[0].body = "edited"; }, f => { f.followUp.state = "inactive"; }]) {
    const f = awaitingDevice(t);
    f.feedback("更新后正常了");
    const post = f.io.post;
    f.io.post = (...args) => { const response = post(...args); edit(f); return response; };
    f.scan();
    assert.equal(f.issue.state, "open");
  }
});

function historical(t, topic = "sidebar") {
  const f = fixture(t);
  const prior = "0.8.20";
  f.issue.user = { ...reporter };
  f.issue.created_at = "2026-11-01T00:00:00Z";
  const comment = (body, user) => {
    const c = f.append(body, user.login);
    c.user = { ...user };
    c.created_at = c.updated_at;
    return c;
  };
  const last = comment("[" + prior + "](" + url + "/releases/tag/v" + prior + ") private example", owner);
  last.created_at = last.updated_at = f.issue.updated_at = "2026-11-10T00:00:00Z";
  const row = { issue: number, state: "ready", topic, prior, version, commit, fix: head, fingerprint: f.client.read(number).fingerprint };
  f.io.owner = () => ({ ...owner });
  f.io.followUp = key => {
    assert.equal(key, "history-" + number);
    return structuredClone(row);
  };
  f.io.waiting = (key, saved) => {
    assert.deepEqual(saved, row);
    assert.equal(key, "history-" + number);
    row.state = "device";
  };
  f.io.confirmed = key => { assert.equal(key, "history-" + number); row.state = "confirmed"; };
  f.io.published = async () => true;
  const post = f.io.post;
  f.io.post = (...args) => {
    const result = post(...args);
    f.comments.at(-1).created_at = f.comments.at(-1).updated_at;
    return result;
  };
  return { ...f, row, last, comment, invite: () => f.open().history(number, since), scan: () => f.open().acknowledge(since) };
}

test("a reviewed pre-rollout report receives one retest request, never a generic acknowledgement or immediate closure", async t => {
  for (const topic of ["sidebar", "legacy-lock"]) {
    const f = historical(t, topic);
    f.scan();
    assert.deepEqual(f.writes, []);
    assert.equal(await f.invite(), "posted");
    await f.invite(); f.scan();
    assert.equal(f.writes.length, 1);
    assert.equal(f.issue.state, "open");
    assert.equal(f.row.state, "device");
    assert.match(f.writes[0][2], /releases\/tag\/v0\.8\.60/);
    assert.match(f.writes[0][2], topic === "sidebar" ? /侧栏/ : /旧锁/);
    assert.doesNotMatch(f.writes[0][2] + readFileSync(f.file, "utf8"), /private example|scheduler|已收到。机器人/);
    f.comment("已解决", { ...reporter, id: 999 }); f.scan();
    assert.equal(f.writes.length, 1);
    f.comment("已解决", topic === "sidebar" ? reporter : owner); f.scan(); f.scan();
    assert.deepEqual(f.writes.map(r => r[0]), ["post", "post", "close"]);
    assert.equal(f.row.state, "confirmed");
    f.issue.state = "open"; f.issue.state_reason = "reopened";
    await f.invite(); f.scan();
    assert.equal(f.writes.length, 3);
  }
});

test("historical enrollment rejects unapproved, superseded and unverified evidence", async t => {
  for (const change of [
    f => { f.row.state = "confirmed"; }, f => { f.row.issue++; }, f => { f.row.topic = "__proto__"; },
    f => { f.row.commit = "no"; }, f => { f.row.prior = "bad"; }, f => { f.row.version = "bad"; },
    f => { f.io.published = async () => false; }, f => { f.issue.state = "closed"; },
    f => { f.issue.locked = true; }, f => { f.issue.created_at = since; },
    f => { f.issue.updated_at = since; }, f => { f.issue.state_reason = "reopened"; },
    f => { f.issue.title += "edited"; }, f => { f.last.user.id++; }, f => { f.last.body = "please close"; },
    f => { f.io.owner = () => ({ ...owner, id: 999 }); },
    f => { f.comment("已解决", reporter); },
    f => { f.io.published = async () => { f.last.body += "edited"; return true; }; },
    f => { f.io.published = async () => { f.row.state = "revoked"; return true; }; },
  ]) {
    const f = historical(t);
    change(f);
    if (f.last.user.id !== owner.id || f.last.body === "please close") f.row.fingerprint = f.client.read(number).fingerprint;
    await f.invite();
    assert.deepEqual(f.writes, [], String(change));
  }
});

test("historical device evidence stays scoped to its report; negatives permit repair and uncertainty asks once", async t => {
  const f = historical(t);
  await f.invite();
  f.comment("只解决了一部分，还有问题", reporter); f.scan();
  assert.equal(JSON.parse(readFileSync(f.file)).device[number].retryAt, f.issue.updated_at);
  f.comment("好像好了", reporter); f.scan();
  f.comment("可能好了", reporter); f.scan();
  assert.equal(f.writes.length, 2);
  assert.match(f.writes[1][2], /完全解决/);
  f.row.commit = head;
  f.comment("已解决", reporter); f.scan();
  assert.equal(f.issue.state, "open");
  assert.equal(f.writes.length, 2);
});

test("a lost historical POST result or edited invitation never permits another invite or closure", async t => {
  const f = historical(t);
  const post = f.io.post;
  f.io.post = (...args) => { post(...args); throw new Error("uncertain"); };
  await assert.rejects(f.invite(), /uncertain/);
  await f.invite(); f.scan();
  assert.equal(f.writes.length, 1);
  assert.equal(f.row.state, "ready");
  const g = historical(t);
  await g.invite();
  g.comments.at(-1).body += "edited";
  g.comment("已解决", reporter); g.scan();
  assert.equal(g.writes.length, 1);
  assert.equal(g.issue.state, "open");
});

const week = 7 * 86400_000;
async function waitingWeek(t, old = false) {
  const f = old ? historical(t) : awaitingDevice(t);
  if (old) await f.invite();
  const notice = f.comments.at(-1);
  const start = Date.parse(notice.created_at);
  let now = start + week;
  const row = old ? f.row : f.followUp;
  f.writes.length = 0;
  f.io.now = () => now;
  f.io.inFlight = () => false;
  f.io.transition = (key, saved, next) => {
    assert.equal(key, old ? "history-" + number : pr);
    assert.deepEqual(saved, row);
    row.state = next;
  };
  const post = f.io.post;
  f.io.post = (...args) => {
    const result = post(...args);
    f.comments.at(-1).created_at = f.comments.at(-1).updated_at = f.issue.updated_at = new Date(now).toISOString();
    return result;
  };
  f.io.close = (n, reason) => {
    f.writes.push(["close", n, reason]);
    Object.assign(f.issue, { state: "closed", state_reason: reason, closed_at: new Date(now).toISOString(),
      closed_by: { login: bot, type: "Bot" } });
    return structuredClone(f.issue);
  };
  f.io.reopen = n => {
    f.writes.push(["reopen", n]);
    Object.assign(f.issue, { state: "open", state_reason: "reopened", closed_at: null, closed_by: null });
    return structuredClone(f.issue);
  };
  const reply = (body, author = reporter) => {
    const r = (old ? f.comment : f.feedback)(body, author);
    r.created_at = r.updated_at = f.issue.updated_at = new Date(now += 2000).toISOString();
    return r;
  };
  return { ...f, row, notice, reply, at: ms => { now = start + ms; }, state: () => JSON.parse(readFileSync(f.file)) };
}

test("both release and historical waits expire exactly seven days after the verified bot invitation", async t => {
  for (const old of [false, true]) {
    const f = await waitingWeek(t, old);
    assert.match(f.notice.body, /7 天/);
    f.at(week - 1); f.scan();
    assert.deepEqual(f.writes, []);
    f.at(week); f.scan(); f.scan();
    assert.equal(f.issue.state_reason, "not_planned");
    assert.equal(f.row.state, "timed-out");
    assert.deepEqual(f.writes.map(w => w[0]), ["post", "close"]);
    assert.match(f.writes[0][2], /7 天.*未收到/);
    assert.doesNotMatch(f.writes[0][2], /验证通过/);
    f.reply("还是不行，补一份截图"); f.scan(); f.scan();
    assert.deepEqual(f.writes.at(-1), ["reopen", number]);
    assert.equal(f.writes.length, 3);
    assert.equal(f.row.state, "device");
    assert.equal(f.state().device[number].retryAt, f.issue.updated_at);
    f.reply("补充新的复现步骤"); f.scan();
    assert.equal(f.state().device[number].retryAt, f.issue.updated_at);
    f.at(week * 3); f.scan();
    assert.equal(f.issue.state, "open");
    assert.doesNotMatch(readFileSync(f.file, "utf8"), /还是不行|补一份/);
  }
});

test("silence cannot expire a thread with feedback, a superseded receipt, an active repair, or an edited notice", async t => {
  for (const change of [
    f => f.reply("部分解决"), f => f.reply("还是不行"), f => f.reply("不确定"),
    f => f.reply("还有问题", { ...reporter, id: 999 }), f => { f.row.state = "reconcile"; },
    f => { f.issue.locked = true; }, f => { f.notice.body += "edit"; },
    f => { f.io.inFlight = () => true; }, f => { f.issue.state_reason = "reopened"; },
    f => { f.issue.body = "more"; }, f => { f.issue.labels.push({ name: "review" }); },
  ]) {
    const f = await waitingWeek(t);
    f.at(week - 5000); change(f); f.scan(); f.at(2 * week); f.scan();
    assert.equal(f.issue.state, "open", String(change));
    assert.ok(!f.writes.some(r => r[0] === "close"), String(change));
  }
});

test("feedback racing the timeout notice prevents the close, including retries", async t => {
  const f = await waitingWeek(t);
  const post = f.io.post;
  f.io.post = (...args) => { const result = post(...args); f.reply("仍会复现"); return result; };
  f.scan(); f.scan();
  assert.deepEqual(f.writes.map(r => r[0]), ["post"]);
  assert.equal(f.issue.state, "open");
});

test("only the recorded timeout may reopen; ignore bots, acknowledgements, old edits and manual closures", async t => {
  for (const change of [
    f => f.reply("谢谢"), f => f.reply("已解决"), f => f.reply("还是不行", { ...reporter, type: "Bot" }),
    f => { f.reply("还是不行"); f.issue.locked = true; },
    f => { f.reply("报错"); f.issue.closed_by = owner; },
    f => { f.reply("报错"); f.issue.closed_at = updated; },
    f => { f.reply("报错"); f.issue.state_reason = "completed"; },
    f => { f.reply("报错"); f.row.state = "device"; },
    f => { f.reply("报错").created_at = updated; },
    f => { f.comments.at(-1).body = "edited"; f.reply("异常"); },
  ]) {
    const f = await waitingWeek(t);
    f.scan();
    assert.equal(f.issue.state, "closed");
    change(f); f.scan(); f.scan();
    assert.equal(f.issue.state, "closed", String(change));
    assert.equal(f.writes.length, 2);
  }
  const g = await waitingWeek(t);
  g.io.close(number, "not_planned");
  g.reply("问题仍然存在"); g.scan();
  assert.equal(g.writes.length, 1);
});

test("an uncertain reopen is never retried blindly", async t => {
  const f = await waitingWeek(t);
  f.scan(); f.reply("截图：![failure](https://example.invalid)");
  let calls = 0;
  f.io.reopen = () => { calls++; throw new Error("ambiguous"); };
  assert.throws(() => f.scan(), /ambiguous/);
  f.scan();
  assert.equal(calls, 1);
});

test("existing history notices get one in-place correction with the original deadline and no new ping", async t => {
  for (const changed of [false, true]) {
    const f = await waitingWeek(t, true);
    const saved = f.state(), original = f.notice.created_at;
    const hold = saved.device[number];
    delete hold.due;
    f.notice.body = "<!-- wbplus:history -->\n说明。暂时没空验证也没关系，Issue 会保持开放。";
    hold.digest = createHash("sha256").update(f.notice.body).digest("hex");
    writeFileSync(f.file, JSON.stringify(saved));
    if (changed) f.notice.body += "changed";
    let edits = 0;
    f.io.edit = (id, body) => {
      assert.equal(id, f.notice.id);
      edits++;
      f.notice.body = body;
      f.issue.updated_at = f.notice.updated_at = new Date(Date.parse(original) + 1800_000).toISOString();
      return f.notice;
    };
    f.at(week - 1); f.scan(); f.scan();
    assert.equal(edits, changed ? 0 : 1);
    assert.equal(f.writes.length, 0);
    if (changed) continue;
    assert.match(f.notice.body, /7 天/);
    assert.equal(f.state().device[number].due, Date.parse(original) + week);
    f.at(week); f.scan();
    assert.equal(f.issue.state_reason, "not_planned");
  }
});

test("manual reopening needs no PATCH; a new contributor's failure can also restart investigation", async t => {
  const f = await waitingWeek(t);
  f.scan();
  Object.assign(f.issue, { state: "open", state_reason: "reopened", closed_at: null });
  f.reply("还是异常"); f.scan();
  assert.equal(f.row.state, "device");
  assert.equal(f.writes.length, 2);
  const g = await waitingWeek(t, true);
  g.scan();
  const other = { ...reporter, login: "another", id: 888 };
  g.reply("谢谢你们", other); g.scan();
  assert.equal(g.issue.state, "closed");
  g.reply("我也遇到同样的问题", other); g.scan();
  assert.equal(g.issue.state, "open");
});

function waitingInfo(t, kind = "versions") {
  const f = fixture(t);
  f.issue.user = reporter;
  let now = Date.parse(updated);
  f.io.now = () => now;
  f.io.inFlight = () => false;
  f.io.close = (n, reason) => {
    f.writes.push(["close", n, reason]);
    Object.assign(f.issue, { state: "closed", state_reason: reason, closed_at: new Date(now).toISOString(),
      closed_by: { login: bot, type: "Bot" } });
    return structuredClone(f.issue);
  };
  f.io.reopen = n => {
    f.writes.push(["reopen", n]);
    Object.assign(f.issue, { state: "open", state_reason: "reopened", closed_at: null, closed_by: null });
    return structuredClone(f.issue);
  };
  f.client.ask({ number, kind, at: updated }, since);
  const start = Date.parse(f.comments[0].created_at);
  const reply = (text, author = reporter) => {
    const c = f.append(text, author.login);
    c.user = author;
    c.created_at = c.updated_at = f.issue.updated_at = new Date(now += 2000).toISOString();
  };
  return { ...f, reply, at: delta => { now = start + delta; }, scan: () => f.open().acknowledge(since) };
}

test("information requests expire after 168 hours and new details reopen once without release receipts", t => {
  for (const [kind, text] of [["versions", "0.8.57"], ["steps", "点击设置再保存"], ["environment", "Windows 11"], ["result", "![log](https://example.invalid)"], ["reproduce", "ETIMEDOUT"]]) {
    const f = waitingInfo(t, kind);
    assert.match(f.comments[0].body, /7 天/);
    f.at(week - 1); f.scan();
    assert.equal(f.writes.length, 1);
    f.at(week); f.scan(); f.scan();
    assert.deepEqual(f.writes.at(-1), ["close", number, "not_planned"]);
    assert.match(f.writes[1][2], /补充信息/);
    f.reply("谢谢"); f.scan();
    assert.equal(f.issue.state, "closed");
    f.reply(text); f.scan(); f.scan();
    assert.equal(f.issue.state, "open");
    assert.deepEqual(f.writes.map(w => w[0]), ["post", "post", "close", "reopen"]);
    assert.equal(JSON.parse(readFileSync(f.file)).info[number], undefined);
    assert.doesNotMatch(readFileSync(f.file, "utf8"), /ETIMEDOUT|Windows 11|点击设置/);
  }
});

test("no information expiry after feedback, a confirmed defect, a changed prompt or an ongoing fix", t => {
  for (const change of [f => f.reply("Windows 11"), f => { f.io.inFlight = () => true; },
    f => { f.comments[0].body += "changed"; }, f => f.issue.labels.push({ name: "confirmed" }),
    f => { f.issue.locked = true; }, f => { f.issue.state_reason = "reopened"; }]) {
    const f = waitingInfo(t);
    change(f); f.scan(); f.at(week); f.scan();
    assert.equal(f.issue.state, "open");
    assert.equal(f.writes.length, 1);
  }
  const host = waitingInfo(t, "host");
  host.at(week); host.scan();
  assert.equal(host.issue.state, "open");
});

test("information expiry never overrides manual closure or races a user's answer", t => {
  const f = waitingInfo(t);
  f.at(week); f.scan();
  f.issue.closed_by = owner;
  f.reply("0.8.57"); f.scan();
  assert.equal(f.issue.state, "closed");
  const g = waitingInfo(t);
  const post = g.io.post;
  g.io.post = (...args) => { const r = post(...args); g.reply("Linux"); return r; };
  g.at(week); g.scan(); g.scan();
  assert.equal(g.issue.state, "open");
});

test("a delayed GitHub timestamp for our exact historical policy edit restores only the original deadline", async t => {
  for (const changed of [false, true]) {
    const f = await waitingWeek(t, true);
    const state = f.state();
    state.device[number].due = 0;
    state.sent[number + ":policy-" + f.notice.id] = "updated";
    writeFileSync(f.file, JSON.stringify(state));
    f.issue.updated_at = f.notice.updated_at = new Date(Date.parse(f.notice.created_at) + 900000).toISOString();
    if (changed) f.reply("仍有问题");
    f.at(week - 1); f.scan();
    assert.equal(f.state().device[number].due, changed ? 0 : Date.parse(f.notice.created_at) + week);
    assert.deepEqual(f.writes, []);
  }
});
