import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { candidate, checkContributorDiff, completeReview, regressionEvidence, testEvidence } from "../scripts/maintenance-gate.mjs";
import { releaseActiveWork, releaseCommit } from "../scripts/maintenance-release.mjs";
import { activeWork } from "../scripts/maintenance-work.mjs";

const base = "a".repeat(40), head = "b".repeat(40), merge = "c".repeat(40);
const login = "maintenance[bot]", version = "0.8.32", branch = "codex/maintenance-contributor-pr-50";
const owner = { login: "sabercomo", id: 101 };
const repo = { full_name: owner.login + "/magpie-workbuddy-plus", id: 1001, owner };
const contributor = { author: "visitor", authorId: 202, repo: "visitor/plus", repoId: 2002, baseId: repo.id, ref: "main" };
function fixture(same = false) {
  const src = same ? repo : { id: contributor.repoId, full_name: contributor.repo, fork: true };
  const ref = same ? "fix/scheduling" : contributor.ref;
  const pr = { number: 50, state: "open", draft: false, mergeable: true, changed_files: 5,
    user: { login: contributor.author, id: contributor.authorId, type: "User" },
    head: { sha: head, ref, repo: src }, base: { sha: base, ref: "main", repo } };
  const run = { id: 13, run_attempt: 2, head_sha: head, head_branch: ref, event: "pull_request",
    head_repository: { ...src }, repository: { ...repo }, status: "completed", conclusion: "success" };
  return structuredClone({ login, base, forkPoint: base, pr, runs: [run],
    files: ["runner.mjs", "test/night.test.mjs", "package.json", "README.md", "README.en.md"]
      .map(filename => ({ filename, status: "modified" })),
    basePackage: { name: "magpie-workbuddy-plus", version: "0.8.31" },
    headPackage: { name: "magpie-workbuddy-plus", version }, latestTag: "v0.8.31" });
}

test("fork main and same-repo contributors are admitted under their own identities only", () => {
  assert.deepEqual(candidate(fixture()), { head, base, version, contributor });
  assert.deepEqual(candidate(fixture(true)).contributor, { ...contributor, repo: repo.full_name, repoId: repo.id, ref: "fix/scheduling" });
  for (const change of [
    x => { x.pr.draft = true; }, x => { x.pr.user.type = "Bot"; }, x => { x.pr.user.id = owner.id; },
    x => { x.pr.user.login = owner.login; }, x => { x.pr.head.repo = null; },
    x => { x.pr.head.repo.fork = false; }, x => { x.pr.base.repo.owner.login = "other"; },
    x => { x.pr.head.ref = x.runs[0].head_branch = "codex/maintenance-issue-7"; },
    x => { x.pr.base.sha = merge; }, x => { x.forkPoint = merge; }, x => { x.pr.changed_files++; },
    x => { x.runs[0].head_repository.id++; }, x => { x.runs[0].repository.id++; },
    x => { x.runs[0].conclusion = "failure"; }, x => { x.runs[0].status = "waiting"; },
    x => { x.runs[0].head_repository.full_name = "other/fork"; }, x => { x.pr.base.ref = "other"; },
    x => { x.files[1].filename = "README.md"; }, x => { x.headPackage.scripts = {}; },
    x => { x.files[0].filename = "page/app.js"; }, x => { x.files[0].filename = "index.mjs"; },
    x => { x.files[0].filename = "page/board.css"; }, x => { x.files[0].filename = "sync/index.mjs"; },
    x => { x.files[0].filename = "storage.mjs"; }, x => { x.files[0].filename = "client.mjs"; },
    x => { x.files[0].filename = ".github/workflows/test.yml"; }, x => { x.files[0].filename = "scripts/maintenance-gate.mjs"; },
    x => { x.files = [{ filename: "README.md", status: "modified" }]; x.pr.changed_files = 1; x.headPackage = x.basePackage; },
  ]) {
    const x = fixture();
    change(x);
    assert.throws(() => candidate(x), String(change));
  }
});

test("contributor evidence and final review reject changed attempts, identities and unverified tests", () => {
  const t = { ...candidate(fixture()), ci: { id: 13, attempt: 2 } };
  const jobs = ["linux", "windows", "test"].map(name => ({
    name, status: "completed", conclusion: "success", run_id: 13, run_attempt: 2, head_sha: head,
  }));
  const log = "# tests 4\n# pass 4\n# fail 0\n# skipped 0";
  assert.equal(testEvidence(t, jobs, log).offlineNode22.pass, 4);
  for (const edit of [{ run_attempt: 1 }, { conclusion: "skipped" }]) {
    assert.throws(() => testEvidence(t, [jobs[0], { ...jobs[1], ...edit }, jobs[2]], log));
  }
  const result = { head, base, verdict: "approve", findings: [] };
  const writes = [];
  for (const change of [{ contributor: { ...contributor, authorId: 303 } }, { ci: { id: 13, attempt: 3 } }, { head: merge }]) {
    assert.throws(() => completeReview(50, t, result, null, {
      getCurrent: () => ({ ...t, ...change }), merge: () => writes.push(50),
    }), /moved/);
  }
  assert.deepEqual(writes, []);
});

test("a contributor handoff cannot replace identity, head, PR number or Owner slot; only the reviewed App squash can release", async t => {
  const dir = mkdtempSync(join(tmpdir(), "wbplus-contributor-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "active-work.json"), lock = file + ".session-lock";
  mkdirSync(lock);
  writeFileSync(join(lock, "owner.json"), JSON.stringify({ session: "fixture" }));
  const prior = process.env.WBPLUS_MAINTENANCE_SESSION;
  process.env.WBPLUS_MAINTENANCE_SESSION = "fixture";
  t.after(() => {
    if (prior == null) delete process.env.WBPLUS_MAINTENANCE_SESSION;
    else process.env.WBPLUS_MAINTENANCE_SESSION = prior;
  });
  const input = { branch, head, contributor, phase: "ci", pr: 50, version };
  for (const edit of [{ ownerRef: "topic" }, { pr: 51 }, { version: undefined }, { contributor: undefined },
    { branch: "codex/maintenance-owner-pr-50" }, { contributor: { ...contributor, repoId: 0 } }]) {
    assert.throws(() => activeWork(file, "claim", { ...input, ...edit }, true));
  }
  const job = activeWork(file, "claim", input, true);
  for (const edit of [{ head: merge }, { contributor: { ...contributor, ref: "topic" } }]) {
    assert.throws(() => activeWork(file, "save", { ...job, ...edit }, true));
  }
  const receipt = { pr: 50, actor: login, base, head, version, contributor };
  const { pr, headPackage } = fixture();
  Object.assign(pr, { merged: true, merged_by: { login }, merge_commit_sha: merge, state: "closed" });
  const row = { pr, parent: base, commit: merge, sameTree: true, package: headPackage, main: merge,
    zh: "**v0.8.32 变更**\n- 修复", en: "**v0.8.32 changes**\n- Fixed", tagLocked: true,
    priorReleaseKnown: true, pendingRuntime: false };
  assert.equal(releaseCommit(receipt, row, login), merge);
  for (const edit of [
    r => { r.pr.user.id++; }, r => { r.pr.head.repo.id++; }, r => { r.pr.head.ref = "new"; },
    r => { r.pr.merged_by.login = "visitor"; }, r => { r.sameTree = false; }, r => { r.pr.head.sha = merge; },
  ]) {
    const bad = structuredClone(row);
    edit(bad);
    assert.throws(() => releaseCommit(receipt, bad, login));
  }
  const calls = [];
  const io = {
    snapshot: () => structuredClone(row), requireUnpublishedNpm() {}, assertMain() {},
    offlineTest: () => calls.push("test"),
    createTag(tag) { row.tag = merge; calls.push(tag); },
    publish(tag, commit, body) {
      row.release = { tag_name: tag, author: { login }, draft: false, prerelease: false, body };
      calls.push("release");
    },
    verifyNpm: () => "verified",
  };
  await assert.rejects(releaseActiveWork(file, { ...receipt, contributor: { ...contributor, authorId: 303 } }, login, io));
  assert.equal((await releaseActiveWork(file, receipt, login, io)).npm, "verified");
  assert.equal(activeWork(file, "read").phase, "reply");
  assert.deepEqual(calls, ["test", "v0.8.32", "release"]);
});

test("contributor review checks exact local paths and a real failing assertion before the green run", () => {
  const { files } = fixture();
  const paths = files.map(f => "M\t" + f.filename).join("\n");
  const diff = "@@ -1 +1 @@\n-return time;\n+return localTime;";
  assert.doesNotThrow(() => checkContributorDiff(files, paths, diff));
  for (const extra of ["+fetch(url)", "-const access = account.access;", "+import fs from 'node:fs';", "+process.env.A"]) {
    assert.throws(() => checkContributorDiff(files, paths, diff + "\n" + extra));
  }
  for (const wrong of [paths.replace("runner.mjs", "storage.mjs"), paths + "\nM\t.gitattributes", paths.replace("M", "A")]) {
    assert.throws(() => checkContributorDiff(files, wrong, diff));
  }
  const failure = { status: 1, stdout: "not ok 1 - slot\n  code: 'ERR_ASSERTION'\n# fail 1\n# cancelled 0" };
  assert.equal(regressionEvidence(failure), 1);
  for (const other of [{ status: 0 }, { status: 124 }, { stdout: failure.stdout.replace("ASSERTION", "MODULE_NOT_FOUND") },
    { stdout: failure.stdout.replace("cancelled 0", "cancelled 1") }]) {
    assert.throws(() => regressionEvidence({ ...failure, ...other }));
  }
});

test("a tested unversioned contributor fix reserves the next patch, never a direct release", () => {
  const x = fixture();
  x.files.splice(2, 1);
  x.pr.changed_files--;
  x.headPackage = x.basePackage;
  assert.deepEqual(candidate(x), { head, base, contributor, version, needsReleasePr: true });
  for (const change of [
    y => { y.files.splice(1, 1); y.pr.changed_files--; },
    y => { y.latestTag = "v0.8.30"; },
    y => { y.headPackage = { ...y.basePackage, version: "0.8.99" }; },
    y => { y.files.push({ filename: "package.json", status: "modified" }); y.pr.changed_files++; },
  ]) {
    const y = structuredClone(x);
    change(y);
    assert.throws(() => candidate(y));
  }
});

test("release-only PR requires an exact pinned bot branch, CI, and only three metadata changes", () => {
  const x = fixture();
  x.pr.user = { login, type: "Bot" };
  x.pr.number = 55;
  x.pr.head.repo = x.runs[0].head_repository = repo;
  x.pr.head.ref = x.runs[0].head_branch = "codex/maintenance-release-pr-50";
  x.files.splice(0, 2);
  x.pr.changed_files = 3;
  x.job = { pr: 50, head: merge, branch, phase: "ci", contributor, needsReleasePr: true,
    version, followup: { pr: 55, base, head } };
  assert.deepEqual(candidate(x), { head, base, version, originalPr: 50 });
  for (const change of [
    y => { delete y.job; }, y => { y.job.followup.head = merge; }, y => { y.job.followup.base = merge; },
    y => { y.job.followup.pr++; }, y => { y.job.version = "0.8.99"; }, y => { y.job.phase = "reply"; },
    y => { y.pr.user.login = "somebody"; }, y => { y.runs[0].head_repository.id++; },
    y => { y.files[0].filename = "runner.mjs"; }, y => { y.runs[0].conclusion = "failure"; },
    y => { y.files.push({ filename: "test/other.test.mjs", status: "added" }); y.pr.changed_files++; },
  ]) {
    const y = structuredClone(x);
    change(y);
    assert.throws(() => candidate(y), String(change));
  }
});

test("split release keeps the original checkpoint, pins the follow-up, and resumes npm only", async t => {
  const dir = mkdtempSync(join(tmpdir(), "wbplus-split-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "active-work.json");
  mkdirSync(file + ".session-lock");
  writeFileSync(join(file + ".session-lock", "owner.json"), JSON.stringify({ session: "split" }));
  const prior = process.env.WBPLUS_MAINTENANCE_SESSION;
  process.env.WBPLUS_MAINTENANCE_SESSION = "split";
  t.after(() => {
    if (prior == null) delete process.env.WBPLUS_MAINTENANCE_SESSION;
    else process.env.WBPLUS_MAINTENANCE_SESSION = prior;
  });
  const extra = "d".repeat(40), final = "e".repeat(40);
  const input = { branch, head, contributor, phase: "ci", pr: 50, version, needsReleasePr: true };
  const followup = { pr: 55, base: merge, head: extra };
  assert.throws(() => activeWork(file, "claim", { ...input, followup }));
  let job = activeWork(file, "claim", input);
  assert.throws(() => activeWork(file, "save", { ...job, phase: "release", releaseSha: merge }));
  assert.throws(() => activeWork(file, "save", { ...job, needsReleasePr: undefined }));
  job = activeWork(file, "save", { ...job, followup });
  for (const edit of [undefined, { ...followup, head }, { ...followup, pr: 56 }, { ...followup, base }]) {
    assert.throws(() => activeWork(file, "save", { ...job, followup: edit }));
  }
  const receipt = { ...followup, originalPr: 50, actor: login, version };
  const pr = { number: 55, user: { login }, merged_by: { login }, merged: true, merge_commit_sha: final,
    base: { ref: "main", repo }, head: { ref: "codex/maintenance-release-pr-50", repo, sha: extra } };
  const row = { pr, parent: merge, commit: final, sameTree: true, package: fixture().headPackage, main: final,
    zh: "**v0.8.32 变更**\n- 修复", en: "**v0.8.32 changes**\n- Fixed", tagLocked: true,
    priorReleaseKnown: true, pendingRuntime: false };
  const calls = [];
  const io = {
    snapshot: () => structuredClone(row), requireUnpublishedNpm() {}, assertMain() {},
    offlineTest: () => calls.push("test"),
    createTag(tag) { row.tag = final; calls.push(tag); },
    publish(tag, commit, body) {
      row.release = { tag_name: tag, author: { login }, draft: false, prerelease: false, body };
      calls.push("release");
    },
    verifyNpm: () => "pending",
  };
  for (const edit of [{ originalPr: 51 }, { originalPr: undefined }, { base }, { head }]) {
    await assert.rejects(releaseActiveWork(file, { ...receipt, ...edit }, login, io));
  }
  assert.deepEqual(calls, []);
  assert.equal((await releaseActiveWork(file, receipt, login, io)).npm, "pending");
  assert.equal(activeWork(file, "read").releaseSha, final);
  io.verifyNpm = () => "verified";
  await releaseActiveWork(file, receipt, login, io);
  assert.equal(activeWork(file, "read").pr, 50);
  assert.equal(activeWork(file, "read").phase, "reply");
  assert.deepEqual(calls, ["test", "v0.8.32", "release"]);
});
