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

const week = 7 * 86400_000;
const infoPolicy = "追问后 7 天内未收到补充信息会暂时关闭，不代表问题已解决。之后在这里补充信息，机器人会重新打开并继续排查。";
const policy = "回访后 7 天内未收到反馈会暂时关闭，不代表已验证解决。如果问题仍在，请在这里补充情况，机器人会重新打开并继续排查。";
const digest = body => createHash("sha256").update(body).digest("hex");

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
    if (release?.history && before.notices.length || release?.wait && before.fingerprint !== release.fingerprint) return "stale";
    if (canClose && !canClose(before)) return "stale";
    if (before.notices.some(c => c.body.startsWith(marker))) return "already-posted";
    if (release && state.device) delete state.device[n];
    if (state.info && (release || kind.startsWith("progress-"))) delete state.info[n];
    state.sent[key] = "reconcile";
    writeJSON(file, state);
    const body = marker + "\n" + message;
    const sent = io.post(n, body);
    const after = read(n);
    const notice = after.notices.find(c => c.id === sent?.id && c.body === body);
    if (!positive(sent?.id) || !notice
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
    if (release?.question) {
      if (Date.parse(notice.created_at) > Date.parse(after.issue.updated_at)) state.own[n][0] = notice.created_at;
      state.info ??= {};
      state.info[n] = { question: release.question, notice: notice.id, digest: digest(body),
        report: after.fingerprint, due: Date.parse(notice.created_at) + week };
    } else if (release?.device) {
      state.device ??= {};
      const source = release.history ? { history: true, commit: release.commit } : { pr: release.pr };
      state.device[n] = { ...source, version: release.version, notice: sent.id, report: after.fingerprint,
        digest: digest(body), due: release.wait && Date.parse(notice.created_at) ? Date.parse(notice.created_at) + week : 0 };
    }
    if (canClose) {
      const latest = read(n), current = latest.issue;
      if (!openIssue(current, n) || !canClose(latest) || current.comments !== after.issue.comments
        || current.updated_at !== after.issue.updated_at || current.state_reason === "reopened") return "reconcile";
      const timeout = kind.startsWith("timeout-");
      const reason = timeout ? "not_planned" : "completed";
      const closed = io.close(n, reason), checked = io.issue(n);
      if (![closed, checked].every(r => r?.number === n && r.id === issue.id && !r.pull_request
        && r.state === "closed" && r.state_reason === reason)) return "reconcile";
      if (timeout) {
        if (checked.closed_by?.login !== actor || checked.closed_by.type !== "Bot" || !Date.parse(checked.closed_at)) return "reconcile";
        const hold = state.info?.[n] ?? state.device[n];
        hold.due = 0;
        hold.timeout = { at: checked.closed_at, id: checked.id, notice: notice.id, digest: digest(body) };
        state.own[n] = [checked.updated_at, current.comments];
      } else if (state.device) delete state.device[n];
      state.sent[key] = "closed";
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
      + policy;
    const result = send(n, "history", text, issue.updated_at, null,
      { history: true, device: true, wait: true, version: row.version, commit: row.commit, fingerprint });
    if (result === "posted") io.waiting(key, row);
    return result;
  }

  function followKey(n, hold) {
    return hold.history ? "history-" + n : hold.pr;
  }

  function matchesHold(n, hold, row, status) {
    return row.issue === n && row.version === hold.version && row.state === status
      && (hold.history ? row.commit === hold.commit && row.fingerprint === hold.report : positive(hold.pr) && row.pr === hold.pr);
  }

  // The original historical invitations promised an unlimited wait. Amend only
  // our exact, unanswered invitation, preserving its original GitHub clock.
  function updatePolicy(n, hold, thread, notice) {
    const old = "暂时没空验证也没关系，Issue 会保持开放。";
    const key = n + ":policy-" + hold.notice;
    if (!hold.history || !notice.body.endsWith(old) || !Date.parse(notice.created_at) || state.sent[key]) return "ignored";
    const body = notice.body.slice(0, -old.length) + policy;
    state.sent[key] = "reconcile";
    writeJSON(file, state);
    const edited = io.edit(notice.id, body);
    const after = read(n);
    if (edited?.id !== notice.id || !openIssue(after.issue, n) || after.fingerprint !== hold.report
      || after.issue.comments !== thread.issue.comments || !after.notices.some(c => c.id === notice.id
        && c.created_at === notice.created_at && c.body === body)) return "reconcile";
    hold.digest = digest(body);
    hold.due = Date.parse(notice.created_at) + week;
    state.own[n] = [after.issue.updated_at, after.issue.comments];
    state.sent[key] = "updated";
    writeJSON(file, state);
    return "updated";
  }

  function checkDevice(n, hold) {
    const thread = read(n);
    const { issue, comments, fingerprint } = thread;
    if (!openIssue(issue, n)) return "inactive";
    const tag = "v" + hold.version;
    function validNotice({ notices }) {
      const notice = notices.findLast(c => /^<!-- wbplus:(?:released-|history -->)/.test(c.body));
      const kind = hold.history ? "history" : "released-" + tag;
      if (notice?.id !== hold.notice || !notice.body.startsWith("<!-- wbplus:" + kind + " -->")
        || digest(notice.body) !== hold.digest) return null;
      return notice;
    }
    const key = followKey(n, hold);
    const follow = io.followUp(key);
    const pending = row => matchesHold(n, hold, row, "device");
    if (!pending(follow)) return "stale";
    // An expired invitation must never close a new investigation.
    if (hold.resumed) {
      if (comments.at(-1)?.user.type === "User" && hold.retryAt !== issue.updated_at) {
        hold.retryAt = issue.updated_at;
        writeJSON(file, state);
      }
      return "investigate";
    }
    if (issue.state_reason === "reopened") return "inactive";
    const notice = validNotice(thread);
    if (!notice || fingerprintOf(issue, comments.filter(c => c.id < hold.notice)) !== hold.report) return "stale";
    const last = comments.at(-1);
    if (fingerprint === hold.report && !hold.resumed && !hold.retryAt) {
      if (hold.due === undefined) return updatePolicy(n, hold, thread, notice);
      // GitHub may advance the Issue timestamp only after the edit was read back.
      const own = state.own[n];
      if (!hold.due && hold.history && state.sent[n + ":policy-" + notice.id] === "updated"
        && own[0] === notice.created_at && own[1] === issue.comments && notice.updated_at === issue.updated_at
        && Date.parse(notice.updated_at) > Date.parse(notice.created_at) && notice.body.endsWith(policy)) {
        hold.due = Date.parse(notice.created_at) + week;
        state.own[n] = [issue.updated_at, issue.comments];
        writeJSON(file, state);
      }
      if (!hold.due || hold.due !== Date.parse(notice.created_at) + week || io.now() < hold.due) return "ignored";
      const unchanged = latest => latest.fingerprint === hold.report && validNotice(latest)
        && pending(io.followUp(key)) && !io.inFlight(n);
      const status = send(n, "timeout-" + tag, "回访已满 7 天，未收到进一步反馈，先暂时关闭。这不代表已确认解决。"
        + "如果问题仍在，请直接在这里补充症状或复现步骤，机器人会重新打开并继续排查。", issue.updated_at, unchanged);
      if (status === "closed") io.transition(key, follow, "timed-out");
      return status;
    }
    if (!last || last.id <= notice.id || last.user.type !== "User" || !positive(last.user.id)
      || !(Date.parse(last.created_at) > Date.parse(notice.created_at))
      || comments.some(c => Date.parse(c.updated_at) > Date.parse(last.updated_at))) return "ignored";
    const matches = user => user?.type === "User" && user.id === last.user.id && user.login === last.user.login;
    if (!matches(issue.user) && !(last.user.login === repo.split("/")[0] && matches(io.owner()))) return "ignored";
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

  function checkInfo(n, hold, current) {
    const unchanged = ({ issue, fingerprint, notices }) => {
      const notice = notices.findLast(c => !c.body.startsWith("<!-- wbplus:timeout-info-" + hold.notice + " -->"));
      return fingerprint === hold.report && issue.state_reason !== "reopened" && notice?.id === hold.notice
        && digest(notice.body) === hold.digest && hold.due === Date.parse(notice.created_at) + week
        && !issue.labels.some(l => /confirmed|in.progress|已确认|已复现|修复中/i.test(l.name)) && !io.inFlight(n);
    };
    return send(n, "timeout-info-" + hold.notice, "追问已满 7 天，未收到补充信息，先暂时关闭，并不表示问题已解决。"
      + "之后在这里补充版本、复现步骤或脱敏截图等信息，机器人会重新打开并继续排查。", current.updated_at, unchanged);
  }

  function reopen(n, hold) {
    const key = hold.question ? null : followKey(n, hold), timed = hold.timeout;
    const action = n + ":reopen-" + timed.notice;
    if (state.sent[action]) return "ignored";
    const follow = key === null ? null : io.followUp(key);
    if (key !== null && !matchesHold(n, hold, follow, "timed-out")) return "stale";
    const eligible = ({ issue, notices }) => issue.id === timed.id && issue.state === "closed" && issue.locked === false
      && issue.state_reason === "not_planned" && issue.closed_at === timed.at
      && issue.closed_by?.login === actor && issue.closed_by.type === "Bot"
      && notices.some(c => c.id === timed.notice && digest(c.body) === timed.digest)
      && (key === null ? notices.some(c => c.id === hold.notice && digest(c.body) === hold.digest)
        : matchesHold(n, hold, io.followUp(key), "timed-out"));
    const thread = read(n);
    if (openIssue(thread.issue, n) && thread.issue.id === timed.id) {
      // A human already reopened it. Resume triage without a second PATCH.
      return resume(thread.issue);
    }
    if (!eligible(thread)) return "stale";
    const last = thread.comments.findLast(c => c.user.type === "User" && positive(c.user.id) && c.id > timed.notice
      && Date.parse(c.created_at) > Date.parse(timed.at));
    const text = last?.body.trim() ?? "";
    const answer = deviceAnswer(text, hold.version);
    const report = answer === "investigate" || /问题|打不开|卡住|不对|无法|出错|崩溃|闪退|超时|故障|卡在|重开|截图|同样|一样|重现|再现|<img|!\[|\b(?:crash|error|reopen|same|again|issue|problem|fails|timeout)\b/iu.test(text);
    const details = hold.question && /\d+\.\d+|windows|linux|macos|docker|magpie|日志|截图|步骤|版本|<img|!\[|\bE[A-Z]{4,}\b/iu.test(text);
    if (!text || answer === "confirmed" || !report && !details && (last.user.id !== thread.issue.user.id
      || /^(?:谢谢|感谢|收到|好|辛苦|ok|thanks|thank you|👍|🙏|❤|>|\/)/iu.test(text))) {
      hold.checked = [thread.issue.updated_at, thread.issue.comments];
      writeJSON(file, state);
      return "ignored";
    }
    const latest = read(n);
    if (!eligible(latest) || latest.fingerprint !== thread.fingerprint || latest.issue.updated_at !== thread.issue.updated_at) return "stale";
    state.sent[action] = "reconcile";
    writeJSON(file, state);
    const opened = io.reopen(n), checked = io.issue(n);
    if (![opened, checked].every(r => openIssue(r, n) && r.id === timed.id && r.state_reason === "reopened")) return "reconcile";
    return resume(checked);

    function resume(current) {
      if (key === null) delete state.info[n];
      else {
        io.transition(key, follow, "device");
        delete hold.timeout;
        delete hold.checked;
        hold.resumed = true;
        hold.retryAt = current.updated_at;
      }
      state.sent[action] = "reopened";
      writeJSON(file, state);
      return "reopened";
    }
  }

  function acknowledge(since) {
    const outcomes = [];
    const expired = [state.info, state.device].some(rows => Object.values(rows ?? {}).some(h => h.timeout));
    for (const issue of io.list(since, expired)) {
      const n = issue.number, hold = state.info?.[n] ?? state.device?.[n];
      if (hold?.timeout) {
        const known = hold.checked ?? state.own[n];
        if (openIssue(issue, n) || issue.state === "closed" && (issue.updated_at !== known[0] || issue.comments !== known[1])) {
          outcomes.push(reopen(n, hold));
        }
        continue;
      }
      if (!openIssue(issue, n)) continue;
      if (hold) {
        const own = state.own[n];
        const changed = issue.updated_at !== own?.[0] || issue.comments !== own?.[1];
        if (hold.question) {
          if (changed || issue.state_reason === "reopened") {
            delete state.info[n];
            writeJSON(file, state);
          } else if (io.now() >= hold.due) outcomes.push(checkInfo(n, hold, issue));
          continue;
        }
        // Any activity interrupts silent expiry, even a later-deleted reply.
        if (changed && hold.due) {
          hold.due = 0;
          writeJSON(file, state);
        }
        if (changed || hold.due === undefined || hold.due && io.now() >= hold.due) outcomes.push(checkDevice(n, hold));
        continue;
      }
      if (issue.state_reason === "reopened" || !(Date.parse(issue.created_at) >= Date.parse(since)) || state.sent[issue.number + ":ack"]
        || Object.keys(state.sent).some(k => k.startsWith(n + ":released-") || k.startsWith(n + ":ask-"))) continue;
      outcomes.push(send(issue.number, "ack", "感谢反馈，已收到。机器人正在排查，后续进展会回复在这里。", issue.updated_at));
    }
    return outcomes;
  }
  function ask({ number, kind, at }, since) {
    if (!positive(number) || !Object.hasOwn(questions, kind) || !(Date.parse(at) >= Date.parse(since))) return "ignored";
    if (state.device?.[number] && state.own[number]?.[0] === at) return "ignored";
    const wait = kind !== "host" && !state.device?.[number] && !state.info?.[number]
      && !Object.keys(state.sent).some(k => k.startsWith(number + ":progress-"));
    return send(number, "ask-" + kind, questions[kind] + " 请不要贴令牌、账号配置或对话原文。"
      + (wait ? infoPolicy : ""), at, null, wait ? { question: kind } : null);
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
    const wait = device && unchanged && current.issue.state_reason !== "reopened";
    const text = "关联的 [PR #" + job.pr + "](" + web + "/pull/" + job.pr + ") 已随 [WorkBuddy Plus " + result.tag
      + "](" + result.release + ") 发布，GitHub 和 npm 均已核验。\n\n可在 Magpie「扩展 → 插件 → 已安装」更新 WorkBuddy Plus，再重新打开侧栏。\n\n"
      + (close ? "针对这个问题的回归验证已通过。如果升级后仍能复现，请重新打开此 Issue 并补充复现步骤。"
        : device ? "还需要实机验证，先保留这个 Issue。请升级后按原步骤重试，告诉我们结果。" + (wait ? policy : "")
          : "仍有待确认的情况，先保留这个 Issue。请升级后反馈原问题是否还会出现。");
    const status = send(n, "released-" + result.tag, text, current.issue.updated_at,
      close && (latest => latest.fingerprint === current.fingerprint), { device, wait, pr: source.pr, version: job.version, fingerprint: current.fingerprint });
    return status === "posted" ? (device ? "device" : "verification-needed") : status;
  }
  return { read, acknowledge, history, ask, progress, released };
}
