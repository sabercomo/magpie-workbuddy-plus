import { test } from "node:test";
import assert from "node:assert/strict";
import { guardedRelease } from "../scripts/maintenance-release.mjs";

const base = "a".repeat(40), head = "b".repeat(40), merge = "c".repeat(40);
const actor = "wbplus-test[bot]", tag = "v0.8.32";
const receipt = { pr: 50, actor, base, head, version: tag.slice(1) };

function fixture() {
  const row = { pr: { number: receipt.pr, user: { login: actor }, merged_by: { login: actor }, merged: true,
    head: { sha: head }, base: { ref: "main" }, merge_commit_sha: merge }, commit: merge, main: merge,
  parent: base, sameTree: true, package: { name: "magpie-workbuddy-plus", version: receipt.version },
  zh: "**v0.8.32 变更**\n\n- 修复。\n\n**v0.8.31 变更**\n- 旧改动。",
  en: "**v0.8.32 changes**\n\n- Fixed.\n\n**v0.8.31 changes**\n- Older.",
  tag: null, release: null, priorReleaseKnown: true, pendingRuntime: false };
  const calls = [];
  const io = {
    snapshot: (n, v) => { assert.deepEqual([n, v], [receipt.pr, tag]); return structuredClone(row); },
    offlineTest: commit => { calls.push(["test", commit]); },
    createTag: (v, commit) => { calls.push(["tag", v, commit]); row.tag = commit; },
    publish: (v, commit, body) => { calls.push(["publish", v, commit, body]); row.release = {
      tag_name: v, author: { login: actor }, draft: false, prerelease: false, html_url: "https://example.invalid/release",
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
    r => { r.priorReleaseKnown = false; }]) {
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
