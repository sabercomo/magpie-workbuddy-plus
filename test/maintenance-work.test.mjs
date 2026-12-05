import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { activeWork } from "../scripts/maintenance-work.mjs";

const job = { branch: "codex/maintenance-issue-42", issue: 42, phase: "repair" };
const head = "a".repeat(40);
function files(t) {
  const dir = mkdtempSync(join(tmpdir(), "wbplus-work-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { dir, file: join(dir, "active-work.json") };
}

test("one job is claimable before dispatch and survives separately from scan cursors", t => {
  const { dir, file } = files(t);
  assert.equal(activeWork(file, "read"), null);
  const scans = join(dir, "checkpoint.json");
  writeFileSync(scans, '{"issues":{}}');
  activeWork(file, "claim", job);
  if (process.platform !== "win32") assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.throws(() => activeWork(file, "claim", { ...job, branch: "codex/maintenance-issue-5" }), /resume/);
  assert.deepEqual(activeWork(file, "read"), job);
  assert.equal(readFileSync(scans, "utf8"), '{"issues":{}}');
});

test("resume the same PR after CI or review and never replace the release with a new version", t => {
  const { file } = files(t);
  activeWork(file, "claim", job);
  let current = activeWork(file, "save", { ...job, phase: "ci", pr: 43, head });
  assert.deepEqual(activeWork(file, "read"), current);
  assert.throws(() => activeWork(file, "save", { ...current, pr: 44 }), /replace/);
  current = activeWork(file, "save", { ...current, head: "b".repeat(40) });
  current = activeWork(file, "save", { ...current, phase: "release", version: "0.8.32" });
  assert.deepEqual(activeWork(file, "read"), current);
  assert.throws(() => activeWork(file, "save", { ...current, version: "0.8.33" }), /replace/);
  assert.throws(() => activeWork(file, "save", { ...current, head }), /replace/);
  activeWork(file, "save", { ...current, phase: "reply" });
  assert.throws(() => activeWork(file, "clear", "codex/maintenance-other"), /matching/);
  assert.equal(activeWork(file, "clear", job.branch), null);
  assert.equal(activeWork(file, "read"), null);
});

test("invalid or partially written state is not treated as an empty queue", t => {
  const { file } = files(t);
  assert.throws(() => activeWork(file, "claim", { ...job, report: "unexpected free text" }), /invalid/);
  assert.throws(() => activeWork(file, "claim", { ...job, phase: "ci" }), /exact PR/);
  assert.throws(() => activeWork(file, "claim", { ...job, phase: "release", pr: 43, head }), /original version/);
  writeFileSync(file, "{");
  assert.throws(() => activeWork(file, "read"), SyntaxError);
  assert.throws(() => activeWork(file, "claim", job), /resume/);
  assert.equal(readFileSync(file, "utf8"), "{");
});
