import { readFileSync, mkdirSync, mkdtempSync, linkSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { readJSON, writeJSON } from "../storage.mjs";

const keys = ["branch", "phase", "issue", "pr", "head", "version"];
const branchPattern = /^codex\/maintenance-[a-z0-9-]+$/;
const shaPattern = /^[a-f0-9]{40}$/;
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const phases = ["repair", "ci", "release", "reply"];

function need(ok, reason) {
  if (!ok) throw new Error(reason);
}

function number(n) {
  return Number.isSafeInteger(n) && n > 0;
}

function validate(job) {
  need(job && typeof job === "object" && !Array.isArray(job)
    && Object.keys(job).every(k => keys.includes(k))
    && typeof job.branch === "string" && job.branch.length <= 100 && branchPattern.test(job.branch)
    && phases.includes(job.phase)
    && (job.issue === undefined || number(job.issue))
    && (job.pr === undefined || number(job.pr))
    && (job.head === undefined || (typeof job.head === "string" && shaPattern.test(job.head)))
    && (job.version === undefined || (typeof job.version === "string" && versionPattern.test(job.version))),
  "invalid maintenance checkpoint");
  need(job.phase === "repair" || (job.pr && job.head), "this phase requires an exact PR and head");
  need(job.phase !== "release" || job.version, "release requires the original version");
  return job;
}

// The heartbeat's parent is the only writer after claiming. This file is kept
// apart from scan cursors so saving a scan cannot discard an in-flight job.
export function activeWork(file, action, input) {
  if (action === "claim") {
    const job = validate(input);
    const dir = dirname(file);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const temp = mkdtempSync(join(dir, ".wbplus-work-"));
    try {
      const complete = join(temp, "job.json");
      writeJSON(complete, job);
      try {
        linkSync(complete, file);
      } catch (e) {
        if (e.code === "EEXIST") throw new Error("an active job already exists; resume it first");
        throw e;
      }
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
    return job;
  }

  let prior;
  try {
    prior = validate(readJSON(file));
  } catch (e) {
    if (e.code === "ENOENT" && action === "read") return null;
    throw e;
  }
  if (action === "read") return prior;
  if (action === "save") {
    const job = validate(input);
    need(job.branch === prior.branch && job.issue === prior.issue && (!prior.pr || prior.pr === job.pr),
      "cannot replace an active job or its PR");
    need(!["release", "reply"].includes(prior.phase)
      || (job.head === prior.head && job.version === prior.version && job.phase !== "repair" && job.phase !== "ci"),
    "cannot replace a merged or published candidate");
    writeJSON(file, job);
    return job;
  }
  need(action === "clear" && input === prior.branch, "only the matching active job can be cleared");
  rmSync(file);
  return null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [action, branch, ...extra] = process.argv.slice(2);
    need(!extra.length && (action === "clear" ? branchPattern.test(branch ?? "")
      : !branch && ["read", "claim", "save"].includes(action)),
    "usage: maintenance-work.mjs read | claim < job.json | save < job.json | clear BRANCH");
    const input = ["claim", "save"].includes(action) ? JSON.parse(readFileSync(0, "utf8")) : branch;
    const file = join(homedir(), "Library", "Application Support", "WorkBuddyPlusAutomation", "active-work.json");
    console.log(JSON.stringify(activeWork(file, action, input)));
  } catch (e) {
    console.error(e instanceof SyntaxError ? "maintenance checkpoint is not valid JSON" : e.message);
    process.exitCode = 1;
  }
}
