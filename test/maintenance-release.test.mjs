import { test } from "node:test";
import assert from "node:assert/strict";
import { guardedRelease, hasUnreleasedRuntime, matchesTagPolicy, resolveTagCommit } from "../scripts/maintenance-release.mjs";

const base = "a".repeat(40), head = "b".repeat(40), merge = "c".repeat(40);
const actor = "wbplus-test[bot]", tag = "v0.8.32";
const receipt = { pr: 50, actor, base, head, version: tag.slice(1) };

function fixture() {
  const row = { pr: { number: receipt.pr, user: { login: actor }, merged_by: { login: actor }, merged: true,
    head: { sha: head }, base: { ref: "main" }, merge_commit_sha: merge }, commit: merge, main: merge,
  parent: base, sameTree: true, package: { name: "magpie-workbuddy-plus", version: receipt.version },
  zh: "**v0.8.32 变更**\n\n- 修复。\n\n**v0.8.31 变更**\n- 旧改动。",
  en: "**v0.8.32 changes**\n\n- Fixed.\n\n**v0.8.31 changes**\n- Older.",
  tag: null, release: null, priorReleaseKnown: true, pendingRuntime: false, tagLocked: true };
  const calls = [];
  const io = {
    snapshot: (n, v) => { assert.deepEqual([n, v], [receipt.pr, tag]); return structuredClone(row); },
    offlineTest: commit => { calls.push(["test", commit]); },
    assertMain: commit => { assert.equal(row.main, commit); },
    requireUnpublishedNpm: () => {},
    createTag: (v, commit) => { calls.push(["tag", v, commit]); row.tag = commit; },
    publish: (v, commit, body) => { calls.push(["publish", v, commit, body]); row.release = {
      tag_name: v, author: { login: actor }, body, draft: false, prerelease: false, html_url: "https://example.invalid/release",
    }; },
    verifyNpm: (v, commit) => { calls.push(["npm", v, commit]); return "pending"; },
  };
  return { row, calls, io };
}

test("checks the final squash, tests it, publishes on GitHub once and rechecks only the same npm version", async () => {
  const { calls, io } = fixture();
  const expected = [["test", merge], ["tag", tag, merge], ["publish", tag, merge, "- 修复。\n\n## English\n\n- Fixed."],
    ["npm", tag, merge]];
  assert.equal((await guardedRelease(receipt, actor, io)).npm, "pending");
  assert.deepEqual(calls, expected);
  assert.equal((await guardedRelease(receipt, actor, io)).tag, tag);
  assert.deepEqual(calls, [...expected, ["npm", tag, merge]]);
});

test("resume when the correct tag exists after a partial write; do not retag or skip final tests", async () => {
  const { row, calls, io } = fixture();
  row.tag = merge;
  await guardedRelease(receipt, actor, io);
  assert.deepEqual(calls.map(c => c[0]), ["test", "publish", "npm"]);
});

test("wrong base, changed tree, personal merge, pre-existing tag conflict and missing change notes never write", async () => {
  for (const modify of [ r => { r.parent = merge; }, r => { r.sameTree = false; },
    r => { r.pr.merged_by.login = "owner"; }, r => { r.tag = head; },
    r => { r.en = ""; }, r => { r.main = head; }, r => { r.pendingRuntime = true; },
    r => { r.priorReleaseKnown = false; }, r => { r.tagLocked = false; }]) {
    const { row, calls, io } = fixture();
    modify(row);
    await assert.rejects(guardedRelease(receipt, actor, io));
    assert.deepEqual(calls, []);
  }
});

test("a main move while testing or between tag and release cannot start a new write", async () => {
  for (const when of ["offlineTest", "createTag"]) {
    const { row, calls, io } = fixture();
    const original = io[when];
    io[when] = (...args) => { original(...args); row.main = head; };
    await assert.rejects(guardedRelease(receipt, actor, io), /changed/);
    assert.deepEqual(calls.map(c => c[0]), when === "offlineTest" ? ["test"] : ["test", "tag"]);
  }
});

test("governance-only CI changes since the prior release do not strand a reviewed patch", () => {
  assert.equal(hasUnreleasedRuntime([".github/workflows/test.yml", "docs/maintenance.md", "scripts/maintenance-gate.mjs"]), false);
  for (const p of ["engine.mjs", "public/app.js", "sync/index.mjs", "package.json", ".github/workflows/publish-npm.yml"]) {
    assert.equal(hasUnreleasedRuntime([p]), true);
  }
  assert.equal(hasUnreleasedRuntime(null), true);
});

test("final test failure writes neither a tag nor a release", async () => {
  const { io, calls } = fixture();
  io.offlineTest = () => { calls.push(["test", merge]); throw new Error("failed offline tests"); };
  await assert.rejects(guardedRelease(receipt, actor, io), /failed offline tests/);
  assert.deepEqual(calls, [["test", merge]]);
});

test("retry after an ambiguous successful write never duplicates a tag or Release", async () => {
  for (const step of ["createTag", "publish"]) {
    const { io, calls } = fixture();
    const write = io[step];
    io[step] = (...args) => { write(...args); throw new Error("lost response"); };
    await assert.rejects(guardedRelease(receipt, actor, io), /lost response/);
    io[step] = write;
    await guardedRelease(receipt, actor, io);
    assert.equal(calls.filter(c => c[0] === "tag").length, 1);
    assert.equal(calls.filter(c => c[0] === "publish").length, 1);
    assert.deepEqual(calls.at(-1), ["npm", tag, merge]);
  }
});

test("the read-only App must see the same version of a previously audited tag rule", () => {
  const id = 1, updated_at = "2026-12-06T03:00:00Z";
  const approval = { id, updated_at };
  const rule = { ...approval, target: "tag", enforcement: "active",
    conditions: { ref_name: { include: ["refs/tags/v*"], exclude: [] } },
    rules: [{ type: "update" }, { type: "deletion" }] };
  assert.equal(matchesTagPolicy(rule, { id, updated_at: "2026-12-06T11:00:00+08:00" }), true);
  assert.equal(matchesTagPolicy({ ...rule, bypass_actors: [] }, approval), true);
  assert.equal(matchesTagPolicy(rule, null), false);
  assert.equal(matchesTagPolicy({ ...rule, updated_at: "2026-12-06T04:00:00Z" }, approval), false);
  assert.equal(matchesTagPolicy({ ...rule, bypass_actors: [{ actor_id: 42 }] }, approval), false);
  assert.equal(matchesTagPolicy({ ...rule, rules: [{ type: "deletion" }] }, approval), false);
});

test("an occupied npm version or GitHub Release with unexpected notes cannot publish", async () => {
  let { io, calls } = fixture();
  io.requireUnpublishedNpm = () => { throw new Error("occupied"); };
  await assert.rejects(guardedRelease(receipt, actor, io), /occupied/);
  assert.deepEqual(calls, []);
  const setup = fixture();
  setup.io.createTag(tag, merge);
  setup.io.publish(tag, merge, "wrong notes");
  await assert.rejects(guardedRelease(receipt, actor, setup.io), /not the expected final bot release/);
  assert.deepEqual(setup.calls.map(c => c[0]), ["tag", "publish"]);
});

test("a missing prior release at the final write check cannot create the Release", async () => {
  const { row, io, calls } = fixture();
  const tagWrite = io.createTag;
  io.createTag = (...args) => { tagWrite(...args); row.priorReleaseKnown = false; };
  await assert.rejects(guardedRelease(receipt, actor, io), /changed/);
  assert.deepEqual(calls.map(c => c[0]), ["test", "tag"]);
});

test("resolve the remote baseline without requiring a local tag checkout", async () => {
  assert.equal(await resolveTagCommit({ type: "commit", sha: base }, () => assert.fail("unexpected lookup")), base);
  assert.equal(await resolveTagCommit({ type: "tag", sha: head }, async sha => ({ sha, object: { type: "commit", sha: base } })), base);
  await assert.rejects(resolveTagCommit({ type: "tag", sha: head }, async () => ({ sha: merge })), /different/);
  await assert.rejects(resolveTagCommit({ type: "tag", sha: head }, async sha => ({ sha, object: { type: "tag", sha } })), /does not resolve/);
});
