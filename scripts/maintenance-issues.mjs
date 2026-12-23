import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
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

function fingerprintOf(issue, comments) {
  return createHash("sha256").update(JSON.stringify([issue.id, issue.title, issue.body,
    issue.user?.login, issue.user?.id, issue.state_reason, issue.labels.map(l => l.name).sort(),
    comments.map(c => [c.id, c.user.login, c.user.id, c.user.type, c.created_at, c.updated_at, c.body])])).digest("hex");
}

// Match a whole, unqualified answer, never a positive substring in a report,
// quote, question, command or mixed outcome. Unknown wording is not consent.
function deviceAnswer(body, version) {
  if (body.length > 240) return "investigate";
  const text = body.normalize("NFKC").trim().toLowerCase().replace(/[!。.,\s]+$/u, "");
  const match = /^(?:升级|更新)(?:到|至)\s*v?(\d+\.\d+\.\d+)\s*后\s*/u.exec(text);
  if (match && match[1] !== version) return "investigate";
  const answer = text.slice(match?.[0].length ?? 0).replace(/[,。!\s]*(?:谢谢(?:了)?|感谢|thanks|thank you)$/u, "").trim();
  const resolved = /^(?:(?:升级后|更新后|实测|实机验证|确认)[,\s]*)?(?:原?问题)?(?:(?:已经|已)(?:完全|彻底)?(?:解决|修复)|(?:已经|已)?(?:完全|彻底)?(?:解决了|修复了|恢复正常了?|正常了)|没问题了|可以正常使用了)$/u;
  if (resolved.test(answer) || /^(?:(?:it['’]s|it is|issue is|confirmed) )?(?:fixed|resolved|working now|works now)$/u.test(answer)) return "confirmed";
  if (/部分|还[是有会没]|仍|但|不行|未解决|没解决|失败|报错|异常|其他问题|不正常|复现|不[要能]关|\b(?:not|still|but|partial\w*|fails?|broken)\b/i.test(text)) return "investigate";
  return "clarify";
}

const retests = {
  sidebar: "想向最初反馈问题的朋友确认一下：现在 Windows 上的本机面板和 Magpie 侧栏都能打开了吗？还会卡在“等待 Magpie 重载插件”吗？"
    + "后来遇到“页面请求已过期”的朋友也欢迎补充近况。只需看已有的执行记录，不用为了验证重复提交任务。",
  "legacy-lock": "想确认一下，按上面的恢复说明处理旧锁后，Docker 里的 Magpie 侧栏能正常打开、原来的执行记录还在吗？"
    + "单纯升级不会自动移走旧锁。如果不确定其他后台是否已停，请先保留旧锁，不要删除配置或数据卷。",
};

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
    const fingerprint = fingerprintOf(issue, comments);
    return { issue, comments, fingerprint, notices: rows.filter(own) };
  }

  function send(n, kind, message, expected, canClose, release) {
    const key = n + ":" + kind, marker = "<!-- wbplus:" + kind + " -->";
    if (state.sent[key]) return state.sent[key] === "closed" ? "already-posted" : state.sent[key];
    const before = read(n), { issue } = before;
    if (!openIssue(issue, n) || issue.updated_at !== expected) return "stale";
    if (release?.history && (before.notices.length || before.fingerprint !== release.fingerprint)) return "stale";
    if (canClose && !canClose(before)) return "stale";
    if (before.notices.some(c => c.body.startsWith(marker))) return "already-posted";
    if (release && state.device) delete state.device[n];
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
    if (release?.device) {
      state.device ??= {};
      const source = release.history ? { history: true, commit: release.commit } : { pr: release.pr };
      state.device[n] = { ...source, version: release.version, notice: sent.id, report: after.fingerprint,
        digest: createHash("sha256").update(body).digest("hex") };
    }
    if (canClose) {
      const latest = read(n), current = latest.issue;
      if (!openIssue(current, n) || !canClose(latest) || current.comments !== after.issue.comments
        || current.updated_at !== after.issue.updated_at || current.state_reason === "reopened") return "reconcile";
      const closed = io.close(n);
      if (![closed, io.issue(n)].every(r => r?.number === n && r.id === issue.id && !r.pull_request
        && r.state === "closed" && r.state_reason === "completed")) return "reconcile";
      state.sent[key] = "closed";
      if (state.device) delete state.device[n];
    } else state.sent[key] = "posted";
    writeJSON(file, state);
    return state.sent[key];
  }

  // Enrollment comes from a reviewed local receipt, never from a comment or observer payload.
  async function history(n, since) {
    const key = "history-" + n;
    if (!positive(n) || state.device?.[n] || Object.keys(state.sent).some(k => k.startsWith(n + ":"))) return "ignored";
    const row = io.followUp(key);
    if (row.state !== "ready" || row.issue !== n || !Object.hasOwn(retests, row.topic)
      || ![row.prior, row.version].every(v => /^\d+\.\d+\.\d+$/.test(v))
      || !sha.test(row.commit) || !sha.test(row.fix)) return "ignored";
    const { issue, comments, notices, fingerprint } = read(n);
    if (!openIssue(issue, n) || issue.state_reason === "reopened" || notices.length || fingerprint !== row.fingerprint
      || !(Date.parse(issue.created_at) < Date.parse(since) && Date.parse(issue.updated_at) < Date.parse(since))) return "stale";
    const last = comments.at(-1), owner = io.owner();
    if (owner.type !== "User" || !positive(owner.id) || last?.user.type !== "User" || last.user.id !== owner.id || last.user.login !== owner.login
      || owner.login !== repo.split("/")[0] || !last.body.includes("](" + web + "/releases/tag/v" + row.prior + ")")
      || !await io.published(row)) return "unverified";
    if (!isDeepStrictEqual(row, io.followUp(key))) return "stale";
    const tag = "v" + row.version;
    const text = retests[row.topic] + "\n\n当前正式版是 [WorkBuddy Plus " + tag + "](" + web + "/releases/tag/" + tag
      + ")。如果原问题已完全解决，请原作者回复“已解决”，我会关闭这个 Issue；如果仍有问题，请说明当前版本和卡在哪一步。"
      + "暂时没空验证也没关系，Issue 会保持开放。";
    const result = send(n, "history", text, issue.updated_at, null, { history: true, device: true, version: row.version, commit: row.commit, fingerprint });
    if (result === "posted") io.waiting(key, row);
    return result;
  }

  function checkDevice(n, hold) {
    const thread = read(n);
    const { issue, comments, fingerprint } = thread;
    const historical = hold.history === true;
    if (!openIssue(issue, n) || issue.state_reason === "reopened"
      || !(historical ? sha.test(hold.commit) : positive(hold.pr))) return "inactive";
    const tag = "v" + hold.version;
    function validNotice({ notices }) {
      const notice = notices.findLast(c => /^<!-- wbplus:(?:released-|history -->)/.test(c.body));
      const kind = historical ? "history" : "released-" + tag;
      if (notice?.id !== hold.notice || !notice.body.startsWith("<!-- wbplus:" + kind + " -->")
        || createHash("sha256").update(notice.body).digest("hex") !== hold.digest) return null;
      return notice;
    }
    const notice = validNotice(thread);
    if (!notice || fingerprintOf(issue, comments.filter(c => c.id < hold.notice)) !== hold.report) return "stale";
    const last = comments.at(-1);
    if (!last || last.id <= notice.id || last.user.type !== "User" || !positive(last.user.id)
      || !(Date.parse(last.created_at) > Date.parse(notice.created_at))
      || comments.some(c => Date.parse(c.updated_at) > Date.parse(last.updated_at))) return "ignored";
    const matches = user => user?.type === "User" && user.id === last.user.id && user.login === last.user.login;
    if (!matches(issue.user) && !(last.user.login === repo.split("/")[0] && matches(io.owner()))) return "ignored";
    const key = historical ? "history-" + n : hold.pr;
    const follow = io.followUp(key);
    const pending = row => row.issue === n && row.version === hold.version && row.state === "device"
      && (historical ? row.commit === hold.commit && row.fingerprint === hold.report : row.pr === hold.pr);
    if (!pending(follow)) return "stale";
    const decision = deviceAnswer(last.body, hold.version);
    if (decision === "investigate") {
      if (hold.retryAt !== issue.updated_at) {
        hold.retryAt = issue.updated_at;
        writeJSON(file, state);
      }
      return "investigate";
    }
    if (decision === "clarify") {
      return send(n, "clarify-" + tag, "请确认一下：更新到 " + tag + " 后，原问题是否已完全解决？"
        + "如果已解决，请直接回复“已解决”；如果仍有异常，请告诉我们卡在哪一步。", issue.updated_at);
    }
    const status = send(n, "confirmed-" + tag, "感谢实机验证，已收到问题解决的确认！"
      + "如果问题再次出现，可以重新打开这个 Issue 并补充复现步骤。", issue.updated_at,
    latest => latest.fingerprint === fingerprint && validNotice(latest) && pending(io.followUp(key)));
    if (status === "closed") io.confirmed(key, follow);
    return status;
  }

  function acknowledge(since) {
    const outcomes = [];
    for (const issue of io.list(since)) {
      if (!openIssue(issue, issue.number)) continue;
      const hold = state.device?.[issue.number];
      if (hold) {
        const own = state.own[issue.number];
        if (issue.updated_at !== own?.[0] || issue.comments !== own?.[1]) outcomes.push(checkDevice(issue.number, hold));
        continue;
      }
      if (!(Date.parse(issue.created_at) >= Date.parse(since)) || state.sent[issue.number + ":ack"]
        || Object.keys(state.sent).some(k => k.startsWith(issue.number + ":released-"))) continue;
      outcomes.push(send(issue.number, "ack", "感谢反馈，已收到。机器人正在排查，后续进展会回复在这里。", issue.updated_at));
    }
    return outcomes;
  }
  function ask({ number, kind, at }, since) {
    if (!positive(number) || !Object.hasOwn(questions, kind) || !(Date.parse(at) >= Date.parse(since))) return "ignored";
    if (state.device?.[number] && state.own[number]?.[0] === at) return "ignored";
    return send(number, "ask-" + kind, questions[kind] + " 请不要贴令牌、账号配置或对话原文。", at);
  }
  function progress(job) {
    if (job?.phase !== "ci" || !positive(job.issue) || !positive(job.pr) || !sha.test(job.head)
      || !(new RegExp("^codex/maintenance-issue-" + job.issue + "(?:-after-[1-9]\\d*)?$")).test(job.branch)) return "ignored";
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
    const status = send(n, "released-" + result.tag, text, current.issue.updated_at,
      close && (latest => latest.fingerprint === current.fingerprint), { device, pr: source.pr, version: job.version });
    return status === "posted" ? (device ? "device" : "verification-needed") : status;
  }
  return { read, acknowledge, history, ask, progress, released };
}
