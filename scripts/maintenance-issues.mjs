import { createHash } from "node:crypto";
import { maintenanceRepo as repo } from "./maintenance-auth.mjs";
import { readJSON, writeJSON } from "../storage.mjs";

const web = "https://github.com/" + repo;
const positive = n => Number.isSafeInteger(n) && n > 0;
const sha = /^[a-f0-9]{40}$/;
const questions = {
  steps: "能否补充复现步骤？请从最初打开的页面写起，并标明在哪一步出现了异常。",
  environment: "能否说明是在本机还是容器里运行、使用的系统以及安装方式？",
  versions: "方便补充一下操作系统、Magpie 和 WorkBuddy Plus 的版本，以及安装方式吗？",
  result: "能否说明预期看到什么、实际看到什么？如有报错，只需提供脱敏后的错误提示。",
  reproduce: "暂时没能稳定复现。能否补充最短复现步骤、插件版本，以及问题是否每次都会出现？",
  host: "隔离测试已通过，但还需要在实际运行环境中核对。请补充系统、Magpie 和插件版本，方便我们对照验证。",
};

// GitHub can close an issue at merge time, before a release even exists.
export function checkClosingLinks(pr, count, messages) {
  const closes = /\b(?:clos(?:e|es|ed)|fix(?:es|ed)?|resolv(?:e|es|ed)):?\s+(?:(?:[\w.-]+\/[\w.-]+)?#|https?:\/\/github\.com\/[^/]+\/[^/]+\/issues\/)\d+/i;
  if (count !== 0 || [pr.title, pr.body, messages].some(s => closes.test(s))) {
    throw new Error("closing links need Owner review; use Refs instead");
  }
}

export function reviewProof(thread, review, { failedOnBase, sidebar }) {
  const { issue, comments, fingerprint } = thread;
  const texts = [issue.title, issue.body, ...issue.labels.map(l => l.name), ...comments.map(c => c.body)];
  const device = sidebar || review.verification === "device" || texts.some(s =>
    /实机|真机|真号|真实账号|需现场|待用户验证|needs?[- ](?:device|hardware|manual)|real[- ](?:device|account)/i.test(s));
  const verified = review.verdict === "approve" && review.verification === "verified" && positive(failedOnBase);
  return { number: issue.number, fingerprint, failedOnBase: failedOnBase ?? 0, verification: device ? "device" : verified ? "verified" : "unknown" };
}

function openIssue(issue, n) {
  return positive(n) && issue?.number === n && issue.html_url === web + "/issues/" + n && !issue.pull_request
    && issue.state === "open" && issue.locked === false && issue.user?.type === "User";
}

// The caller supplies the scoped App and holds the exclusive writing session.
// Persist intent before a write. A crash or ambiguous response is not permission
// to duplicate a comment or to close an issue the reporter has since reopened.
export function issueReplies(file, actor, io) {
  let state;
  try { state = readJSON(file); }
  catch (e) { if (e.code !== "ENOENT") throw e; state = { sent: {}, own: {} }; }

  function read(n) {
    if (!positive(n)) throw new Error("invalid Issue number");
    const issue = io.issue(n);
    if (issue?.number !== n || issue.html_url !== web + "/issues/" + n || issue.pull_request) throw new Error("wrong Issue");
    const rows = issue.comments === 0 ? [] : io.comments(n);
    if (!Array.isArray(rows) || rows.length !== issue.comments || !positive(issue.id)
      || !Array.isArray(issue.labels) || !rows.every(c => positive(c.id) && typeof c.body === "string" && c.user?.login)
      || new Set(rows.map(c => c.id)).size !== rows.length) throw new Error("incomplete Issue history");
    const own = c => c.user.login === actor && c.user.type === "Bot" && c.body.startsWith("<!-- wbplus:");
    const comments = rows.filter(c => !own(c));
    const fingerprint = createHash("sha256").update(JSON.stringify([issue.id, issue.title, issue.body,
      issue.user?.login, issue.state_reason, issue.labels.map(l => l.name).sort(),
      comments.map(c => [c.id, c.user.login, c.updated_at, c.body])])).digest("hex");
    return { issue, comments, fingerprint, notices: rows.filter(own) };
  }

  function send(n, kind, message, expected, close = false) {
    const key = n + ":" + kind, marker = "<!-- wbplus:" + kind + " -->";
    if (state.sent[key]) return state.sent[key] === "closed" ? "already-posted" : state.sent[key];
    const before = read(n), { issue } = before;
    if (!openIssue(issue, n) || issue.updated_at !== expected) return "stale";
    if (before.notices.some(c => c.body.startsWith(marker))) return "already-posted";
    state.sent[key] = "reconcile";
    writeJSON(file, state);
    const body = marker + "\n" + message;
    const sent = io.post(n, body);
    const after = read(n);
    if (!positive(sent?.id) || !after.notices.some(c => c.id === sent.id && c.body === body)
      || after.issue.comments !== issue.comments + 1 || before.fingerprint !== after.fingerprint
      || !openIssue(after.issue, n)) return "reconcile";
    // Suppress only a continuous sequence of our notices since a known scan.
    // A reporter intervening between two replies must still wake triage.
    state.origin ??= {};
    const prev = state.own[n];
    if (kind !== "ack" && (!state.origin[n] || prev?.[0] !== issue.updated_at || prev[1] !== issue.comments)) {
      state.origin[n] = [issue.updated_at, issue.comments];
    }
    state.own[n] = [after.issue.updated_at, after.issue.comments];
    if (close && after.fingerprint === close && after.issue.state_reason !== "reopened") {
      const { issue: current, fingerprint } = read(n);
      if (!openIssue(current, n) || fingerprint !== close || current.comments !== after.issue.comments
        || current.updated_at !== after.issue.updated_at || current.state_reason === "reopened") return "reconcile";
      const closed = io.close(n);
      if (![closed, io.issue(n)].every(r => r?.number === n && r.id === issue.id && !r.pull_request
        && r.state === "closed" && r.state_reason === "completed")) return "reconcile";
      state.sent[key] = "closed";
    } else state.sent[key] = "posted";
    writeJSON(file, state);
    return state.sent[key];
  }

  function acknowledge(since) {
    const outcomes = [];
    for (const issue of io.list(since)) {
      if (!openIssue(issue, issue.number) || !(Date.parse(issue.created_at) >= Date.parse(since))
        || state.sent[issue.number + ":ack"]) continue;
      outcomes.push(send(issue.number, "ack", "感谢反馈，已收到。机器人正在排查，后续进展会回复在这里。", issue.updated_at));
    }
    return outcomes;
  }
  function ask({ number, kind, at }, since) {
    if (!positive(number) || !Object.hasOwn(questions, kind) || !(Date.parse(at) >= Date.parse(since))) return "ignored";
    return send(number, "ask-" + kind, questions[kind] + " 请不要贴令牌、账号配置或对话原文。", at);
  }
  function progress(job) {
    if (job?.phase !== "ci" || !positive(job.issue) || !positive(job.pr) || !sha.test(job.head)
      || job.branch !== "codex/maintenance-issue-" + job.issue) return "ignored";
    const pr = io.pull(job.pr);
    if (pr.number !== job.pr || pr.state !== "open" || pr.draft !== false || pr.user?.login !== actor
      || pr.head?.ref !== job.branch || pr.head.sha !== job.head || pr.head.repo?.full_name !== repo
      || pr.base?.ref !== "main" || pr.base.repo?.full_name !== repo) return "ignored";
    const text = "已在隔离环境复现这个问题，修复后的回归测试已通过。[修复 PR #" + job.pr + "](" + web
      + "/pull/" + job.pr + ") 已提交，正在等待 CI 和独立复审，尚未发版。";
    const item = io.issue(job.issue);
    if (!openIssue(item, job.issue)) return "inactive";
    return send(job.issue, "progress-" + job.pr, text, item.updated_at);
  }
  function released(job, receipt, result, original) {
    const n = job?.issue, source = job?.followup ?? job, proof = receipt.issueProof;
    if (!positive(n) || !positive(job.pr) || job.phase !== "reply" || result.npm !== "verified"
      || !sha.test(result.commit) || job.releaseSha !== result.commit || receipt.actor !== actor
      || receipt.pr !== source.pr || receipt.head !== source.head || receipt.version !== job.version
      || !/^\d+\.\d+\.\d+$/.test(job.version) || result.tag !== "v" + job.version
      || result.release !== web + "/releases/tag/" + result.tag || receipt.needsReleasePr || proof?.number !== n) return "unverified";
    const proofs = [proof];
    if (job.followup) {
      if (receipt.originalPr !== job.pr || receipt.base !== source.base || original?.pr !== job.pr
        || original.head !== job.head || original.actor !== actor || original.version !== job.version
        || !original.needsReleasePr || original.issueProof?.number !== n) return "unverified";
      proofs.push(original.issueProof);
    }
    if (!openIssue(io.issue(n), n)) return "inactive";
    const current = read(n);
    const device = proofs.some(p => p.verification === "device");
    const unchanged = proofs.every(p => p.fingerprint === current.fingerprint);
    const close = unchanged && current.issue.state_reason !== "reopened"
      && proofs.every(p => p.verification === "verified" && positive(p.failedOnBase));
    const text = "关联的 [PR #" + job.pr + "](" + web + "/pull/" + job.pr + ") 已随 [WorkBuddy Plus " + result.tag
      + "](" + result.release + ") 发布，GitHub 和 npm 均已核验。\n\n可在 Magpie「扩展 → 插件 → 已安装」更新 WorkBuddy Plus，再重新打开侧栏。\n\n"
      + (close ? "针对这个问题的回归验证已通过。如果升级后仍能复现，请重新打开此 Issue 并补充复现步骤。"
        : device ? "还需要实机验证，先保留这个 Issue。请升级后按原步骤重试，告诉我们结果。"
          : "仍有待确认的情况，先保留这个 Issue。请升级后反馈原问题是否还会出现。");
    const status = send(n, "released-" + result.tag, text, current.issue.updated_at, close && current.fingerprint);
    return status === "posted" ? (device ? "device" : "verification-needed") : status;
  }
  return { read, acknowledge, ask, progress, released };
}
