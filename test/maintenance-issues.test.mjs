import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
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
    const row = { body, user: { login, type: login === bot ? "Bot" : "User" }, id: issue.comments + 1000, updated_at: issue.updated_at };
    comments.push(row);
    return row;
  };
  const io = {
    list: () => [structuredClone(issue)], issue: () => structuredClone(issue), comments: () => structuredClone(comments),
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
