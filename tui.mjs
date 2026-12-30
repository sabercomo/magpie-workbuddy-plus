// Interactive terminal interface for WorkBuddy Plus.
//
// This is a presentation layer only: it reads the same public status/board
// views as the local panel and forwards side effects to the existing local
// HTTP endpoints after an explicit y/N confirmation. It never reads Magpie
// credential files, never imports tokens, and never renders credentials.
import { envLocale, localizeView, text } from "./i18n.mjs";
import { actions as ACTIONS } from "./engine.mjs";

const RETRYABLE = new Set(["failed", "partial", "deferred", "interrupted"]);
const REALMS = ["all", "cn", "intl"];
const STALE_MS = 25 * 60_000;
const SOON_MS = 24 * 60 * 60_000;
const MIN_COLS = 24;
const MIN_ROWS = 6;
const REFRESH_MS = 15_000;
const TASK_CODE = /^[A-Za-z0-9_.-]{1,80}$/;
const ESC_TIMEOUT_MS = 35;
const ENTER_SCREEN = "\x1b[?1049h\x1b[?25l\x1b[2J\x1b[H";
const RESTORE_SCREEN = "\x1b[0m\x1b[?25h\x1b[?1049l";
const WIDE_CHAR = /[\u1100-\u115f\u2329\u232a\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\ua000-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|[\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u;
const ZERO_WIDTH = /[\u0300-\u036f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufe00-\ufe0f]/u;

function charWidth(ch) {
  const code = ch.codePointAt(0);
  if (code === 0 || ZERO_WIDTH.test(ch)) return 0;
  return WIDE_CHAR.test(ch) ? 2 : 1;
}

export function displayWidth(value) {
  let width = 0;
  for (const ch of Array.from(String(value ?? ""))) width += charWidth(ch);
  return width;
}

export function sanitizeText(value) {
  return String(value ?? "")
    .replace(/\x1b(?:\[[0-9;?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\-_])/g, "")
    .replace(/[\r\n\t]/g, " ")
    .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "")
    .replace(ZERO_WIDTH, "")
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^/\s:@]+(?::[^/\s@]*)?@/gi, "$1***@")
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 ***")
    .replace(/((?:access|refresh)(?:[_-]?token)?|\btoken|api[_-]?key|authorization|cookie|password|passwd|secret)(\s*[=:]\s*)(?!(?:Bearer|Basic)\s+\*\*\*)[^\s&;,"']+/gi, "$1$2***");
}

export function fitLine(value, width) {
  const max = Math.max(0, Math.floor(Number(width) || 0));
  const clean = sanitizeText(value);
  if (!max) return "";
  if (displayWidth(clean) <= max) return clean;
  if (max === 1) return "…";
  let out = "", used = 0;
  for (const ch of Array.from(clean)) {
    const w = charWidth(ch);
    if (used + w > max - 1) break;
    out += ch;
    used += w;
  }
  return `${out}…`;
}

export function wrapLine(value, width) {
  const max = Math.max(1, Math.floor(Number(width) || 1));
  const clean = sanitizeText(value);
  if (displayWidth(clean) <= max) return [clean];
  const out = [];
  let current = "", used = 0;
  for (const ch of Array.from(clean)) {
    const w = charWidth(ch);
    if (used + w > max && current) {
      out.push(current);
      current = "";
      used = 0;
    }
    if (w > max) continue;
    current += ch;
    used += w;
  }
  if (current || !out.length) out.push(current);
  return out;
}

function wrapAll(lines, width) {
  return lines.flatMap(line => wrapLine(line, width));
}

function padEnd(value, width) {
  const fitted = fitLine(value, width);
  return fitted + " ".repeat(Math.max(0, width - displayWidth(fitted)));
}

function padStart(value, width) {
  const fitted = fitLine(value, width);
  return " ".repeat(Math.max(0, width - displayWidth(fitted))) + fitted;
}

function padHeight(lines, rows, width) {
  const out = [];
  for (let index = 0; index < rows; index++) out.push(fitLine(lines[index] ?? "", width));
  return out;
}

function padBody(lines, height, width) {
  const out = lines.slice(0, height).map(line => fitLine(line, width));
  while (out.length < height) out.push("");
  return out;
}

export function fmtNumber(value, locale = "zh") {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  try { return new Intl.NumberFormat(locale === "en" ? "en-US" : "zh-CN", { maximumFractionDigits: 2 }).format(number); }
  catch { return String(number); }
}

export function formatDateTime(ms, { timezone, locale = "zh", date = true, seconds = false } = {}) {
  const value = Number(ms);
  if (!Number.isFinite(value) || value <= 0) return "—";
  const at = new Date(value);
  const options = date
    ? { timeZone: timezone || undefined, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}) }
    : { timeZone: timezone || undefined, hourCycle: "h23", hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}) };
  try { return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "zh-CN", options).format(at); }
  catch {
    const iso = at.toISOString();
    return date ? iso.slice(0, 16).replace("T", " ") : iso.slice(11, seconds ? 19 : 16);
  }
}

function timezoneOf(data) {
  const zone = data?.board?.magpieTimezone || data?.status?.magpieTimezone || data?.board?.today?.timezone || data?.status?.config?.timezone;
  return typeof zone === "string" && zone && zone !== "magpie" ? zone : undefined;
}

function shortId(id) {
  const value = sanitizeText(id);
  return value ? value.slice(0, 8) : "—";
}

export function realmLabel(realm, locale, { short = false } = {}) {
  if (realm === "cn") return text(locale, short ? "label.realmCnShort" : "label.realmCn");
  if (realm === "intl") return text(locale, short ? "tui.realm.shortIntl" : "label.realmIntl");
  return text(locale, "tui.realm.all");
}

function realmTabs(realm, locale, short) {
  const labels = {
    all: text(locale, "tui.realm.all"),
    cn: realmLabel("cn", locale, { short }),
    intl: realmLabel("intl", locale, { short })
  };
  return REALMS.map(item => item === realm ? `[${labels[item]}]` : labels[item]).join(" ");
}

function accountKind(row, locale) {
  return row?.enterprise ? text(locale, "label.enterprisePlan") : realmLabel(row?.realm, locale, { short: true });
}

const HEALTH_FULL = {
  normal: "tui.health.normal", disabled: "tui.health.disabled", paused: "tui.health.paused",
  expired: "tui.health.expired", checking: "tui.health.checking", restricted: "tui.health.restricted",
  limited: "tui.health.limited", quota: "tui.health.quota", failed: "tui.health.failed", attention: "tui.health.attention"
};
const HEALTH_SHORT = {
  normal: "tui.healthShort.normal", disabled: "tui.healthShort.disabled", paused: "tui.healthShort.paused",
  expired: "tui.healthShort.expired", checking: "tui.healthShort.checking", restricted: "tui.healthShort.restricted",
  limited: "tui.healthShort.limited", quota: "tui.healthShort.quota", failed: "engine.outcomeFailed", attention: "tui.healthShort.attention"
};

export function accountHealthState(row, now) {
  if (row?.loginSync && row.enabled !== false && !row.paused && !["paused", "disabled"].includes(row.health?.state)) return "checking";
  return row?.health?.state || (row?.enabled === false ? "disabled" : row?.paused ? "paused" : row?.expires && row.expires <= now ? "expired" : "normal");
}

export function healthLabel(state, locale, short = false) {
  const map = short ? HEALTH_SHORT : HEALTH_FULL;
  if (map[state]) return text(locale, map[state]);
  return short ? text(locale, "board.unknownModel") : text(locale, "tui.health.unknown");
}

export function expiryState(expires, now) {
  const at = Number(expires);
  if (!Number.isFinite(at) || at <= 0) return { state: "none", at: 0 };
  if (at <= now) return { state: "expired", at };
  if (at - now <= SOON_MS) return { state: "soon", at };
  return { state: "ok", at };
}

export function expiryLabel(expires, now, locale, { short = false } = {}) {
  const state = expiryState(expires, now).state;
  if (short) return text(locale, state === "none" ? "tui.expiry.noneShort" : `tui.expiry.${state}Short`);
  return text(locale, state === "none" ? "tui.expiry.none" : `tui.expiry.${state}`);
}

export function remainingLabel(expires, now, locale) {
  const diff = Number(expires) - now;
  if (!(diff > 0)) return text(locale, "tui.expiry.expired");
  const minutes = Math.max(1, Math.ceil(diff / 60_000));
  if (minutes < 60) return text(locale, "tui.remaining.minutes", { minutes });
  const hours = Math.round(diff / 3_600_000);
  if (hours < 48) return text(locale, "tui.remaining.hours", { hours });
  return text(locale, "tui.remaining.days", { days: Math.round(diff / 86_400_000) });
}

export function packageLots(pkg) {
  return Array.isArray(pkg?.lots) && pkg.lots.length ? pkg.lots : [{ balance: pkg?.balance, expires: pkg?.expires }];
}

export function nextQuotaExpiry(balance, now) {
  let best = null;
  for (const pkg of balance?.packages || []) {
    for (const lot of packageLots(pkg)) {
      const at = Number(lot?.expires) || 0;
      const amount = Number(lot?.balance) || 0;
      if (at > 0 && amount > 0 && at > now && (!best || at < best.at)) best = { at, balance: amount, resets: !!pkg.resets };
    }
  }
  return best;
}

export function balanceText(row, locale, { compact = false } = {}) {
  if (row?.balancePending) return text(locale, "tui.balance.pending");
  if (row?.balance && typeof row.balance === "object") {
    const balance = Number(row.balance.balance);
    if (Number.isFinite(balance)) {
      const enterprise = row.enterprise && Number.isFinite(Number(row.balance.size));
      if (compact) return enterprise ? `${fmtNumber(balance, locale)}/${fmtNumber(row.balance.size, locale)}` : fmtNumber(balance, locale);
      if (enterprise) return text(locale, "tui.balance.of", { balance: fmtNumber(balance, locale), size: fmtNumber(row.balance.size, locale) });
      return text(locale, "tui.balance.credits", { balance: fmtNumber(balance, locale) });
    }
  }
  if (row?.errors?.balance) return text(locale, "tui.balance.error");
  return "—";
}

export function checkinInfo(row, locale) {
  if (row?.enterprise) return { label: text(locale, "tui.checkin.enterprise"), short: "—", outcome: "enterprise", streak: 0, credit: 0, note: "" };
  const c = row?.checkin;
  if (!c || typeof c !== "object") return { label: text(locale, "tui.checkin.unknown"), short: "—", outcome: "unknown", streak: 0, credit: 0, note: "" };
  const credit = Number(c.credit) || 0;
  const streak = Number(c.streak) || 0;
  const base = { outcome: String(c.outcome || ""), streak, credit, note: "" };
  switch (c.outcome) {
    case "claimed":
    case "done":
      return { ...base, label: credit > 0 ? text(locale, "tui.checkin.claimedCredit", { credit: fmtNumber(credit, locale) }) : text(locale, "tui.checkin.claimed"), short: text(locale, "tui.checkin.short.claimed") };
    case "pending":
      return { ...base, label: text(locale, "tui.checkin.pending"), short: text(locale, "tui.checkin.short.other") };
    case "waiting":
      return { ...base, label: text(locale, "tui.checkin.waiting"), short: text(locale, "tui.checkin.short.waiting") };
    case "closed":
      return { ...base, label: text(locale, "tui.checkin.closed"), short: text(locale, "tui.checkin.short.closed") };
    case "off":
      return { ...base, label: text(locale, "tui.checkin.off"), short: text(locale, "tui.checkin.short.off"), note: text(locale, "tui.jobs.checkinOffNote") };
    case "excluded":
      return { ...base, label: text(locale, "tui.checkin.excluded"), short: text(locale, "tui.checkin.short.off"), note: text(locale, "tui.jobs.checkinOffNote") };
    case "inactive":
      return { ...base, label: text(locale, "tui.checkin.inactive"), short: text(locale, "tui.checkin.short.other") };
    case "ineligible":
      return { ...base, label: text(locale, "tui.checkin.ineligible"), short: text(locale, "tui.checkin.short.other") };
    default:
      return { ...base, label: text(locale, "tui.checkin.failed"), short: text(locale, "engine.outcomeFailed") };
  }
}

const SECRET_KEYS = /^(?:auth|access|refresh|access_?token|refresh_?token|token|api_?key|authorization|cookie|password|passwd|secret|proxy|intlProxy)$/i;

// Defensive scrub for view data kept in memory. The service never sends
// credentials, but the TUI also drops anything credential-shaped before it
// can reach a renderer, and removes the sign-in URL that Magpie already shows.
function scrubSecrets(value, depth = 0) {
  if (depth > 8 || value == null) return value;
  if (Array.isArray(value)) return value.map(item => scrubSecrets(item, depth + 1));
  if (typeof value !== "object") return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (SECRET_KEYS.test(key)) continue;
    out[key] = scrubSecrets(item, depth + 1);
  }
  return out;
}

function scrubView(view) {
  if (!view || typeof view !== "object") return view;
  const copy = scrubSecrets({ ...view });
  if (copy.signin && typeof copy.signin === "object") {
    delete copy.signin.url;
    delete copy.signin.noOpen;
  }
  return copy;
}

export function validStatus(view) {
  return !!view && typeof view === "object" && !Array.isArray(view) && Array.isArray(view.jobs) && !!view.config && typeof view.config === "object";
}

export function validBoard(view) {
  return !!view && typeof view === "object" && !Array.isArray(view) && Array.isArray(view.accounts);
}

export function mergeAccounts(data) {
  const boardRows = Array.isArray(data?.board?.accounts) ? data.board.accounts.filter(row => row && typeof row === "object") : [];
  if (boardRows.length) return boardRows;
  const statusRows = Array.isArray(data?.status?.accounts) ? data.status.accounts : [];
  return statusRows
    .filter(row => row && typeof row === "object" && row.enabled !== false && row.magpieOff !== true)
    .map(row => ({ ...row, balancePending: true }));
}

export function realmAccounts(data, realm) {
  const rows = mergeAccounts(data);
  return realm === "all" ? rows : rows.filter(row => row.realm === realm);
}

export function jobsOf(data) {
  const jobs = Array.isArray(data?.status?.jobs) ? data.status.jobs.filter(job => job && typeof job === "object") : [];
  return [...jobs].sort((a, b) => {
    const left = Date.parse(a.created || a.started || a.finished || "") || 0;
    const right = Date.parse(b.created || b.started || b.finished || "") || 0;
    return right - left;
  });
}

export function isRetryable(job) {
  return RETRYABLE.has(job?.status);
}

export function accountName(data, id, locale) {
  const found = mergeAccounts(data).find(row => row.id === id);
  if (found) return sanitizeText(found.name || found.id);
  const statusRow = (data?.status?.accounts || []).find(row => row?.id === id);
  if (statusRow) return sanitizeText(statusRow.name || statusRow.id);
  return text(locale, "tui.label.unknownAccount");
}

export function actionLabel(code, locale) {
  return ACTIONS.includes(code) ? text(locale, `action.${code}`) : sanitizeText(code) || text(locale, "tui.label.unknownAction");
}

function actionLabels(list, locale) {
  if (!Array.isArray(list) || !list.length) return text(locale, "tui.label.unknownAction");
  return list.map(code => actionLabel(code, locale)).join(", ");
}

export function triggerLabel(trigger, locale) {
  const value = String(trigger || "");
  if (value === "manual") return text(locale, "tui.trigger.manual");
  if (value === "page") return text(locale, "tui.trigger.page");
  if (value.startsWith("schedule:")) return `${text(locale, "tui.trigger.schedule")}:${sanitizeText(value.slice(9))}`;
  return value ? sanitizeText(value) : text(locale, "tui.trigger.other");
}

export function jobStatusLabel(status, locale) {
  switch (status) {
    case "queued": return text(locale, "tui.status.queued");
    case "running": return text(locale, "tui.status.running");
    case "succeeded": return text(locale, "tui.status.succeeded");
    case "partial": return text(locale, "engine.outcomePartial");
    case "failed": return text(locale, "engine.outcomeFailed");
    case "deferred": return text(locale, "tui.status.deferred");
    case "interrupted": return text(locale, "tui.status.interrupted");
    case "cancelled": return text(locale, "tui.status.cancelled");
    case "skipped": return text(locale, "tui.status.skipped");
    case "upcoming": return text(locale, "tui.status.upcoming");
    case "pending": return text(locale, "tui.status.pending");
    case "missed": return text(locale, "tui.status.missed");
    case "paused": return text(locale, "tui.status.paused");
    default: return sanitizeText(status) || text(locale, "tui.health.unknown");
  }
}

function slotKindLabel(kind, locale) {
  switch (kind) {
    case "daily": return text(locale, "tui.slot.daily");
    case "tasks": return text(locale, "action.tasks");
    case "sweep": return text(locale, "tui.slot.sweep");
    case "night": return text(locale, "action.night");
    case "intl-daily": return text(locale, "tui.slot.intlDaily");
    case "intl-web": return text(locale, "action.web");
    default: return sanitizeText(kind);
  }
}

function actionNote(action, locale) {
  if (action === "all") return text(locale, "tui.actionNote.all");
  if (action === "buddy") return text(locale, "tui.actionNote.buddy");
  if (action === "web") return text(locale, "tui.actionNote.web");
  if (action === "task") return text(locale, "tui.actionNote.task");
  return text(locale, "tui.actionNote.generic");
}

function headerLines(state, width, locale, now) {
  const version = state.data?.status?.version || state.data?.board?.version;
  const title = `${text(locale, "tui.title")}${version ? ` v${version}` : ""}`;
  const accounts = realmAccounts(state.data, state.realm);
  const position = accounts.length ? `${Math.min(state.cursor + 1, accounts.length)}/${accounts.length}` : "0/0";
  const selected = state.selected?.size ? text(locale, "tui.list.selected", { count: state.selected.size }) : "";
  const board = state.data?.board, status = state.data?.status;
  const cnOn = board && typeof board.enabled === "boolean" ? board.enabled : status?.config?.enabled === true;
  const intlOn = board && typeof board.intlEnabled === "boolean" ? board.intlEnabled : status?.config?.intlEnabled === true;
  const schedule = state.data
    ? text(locale, "tui.header.schedule", { cn: text(locale, cnOn ? "tui.header.on" : "tui.header.off"), intl: text(locale, intlOn ? "tui.header.on" : "tui.header.off") })
    : "";
  const updatedAt = board?.balanceAt || board?.at || state.data?.fetchedAt;
  const refresh = state.loading || state.refreshing
    ? text(locale, "tui.header.refreshing")
    : updatedAt ? text(locale, "tui.header.updated", { time: formatDateTime(updatedAt, { timezone: timezoneOf(state.data), locale, date: false, seconds: true }) }) : "";
  if (width >= 64) {
    const left = [`${title}`, realmTabs(state.realm, locale, false), position, selected].filter(Boolean).join(" | ");
    const right = [schedule, refresh].filter(Boolean).join(" | ");
    const leftWidth = displayWidth(left), rightWidth = displayWidth(right);
    if (right && leftWidth + 1 + rightWidth <= width) return [left + " ".repeat(width - leftWidth - rightWidth) + right];
    return [left, right].filter(Boolean);
  }
  const line1 = title;
  const tabLine = [realmTabs(state.realm, locale, true), position, selected, ...(width >= 48 ? [schedule] : [])].filter(Boolean).join(" ");
  return [line1, tabLine];
}

function noticeLines(state, width, locale, now) {
  const raw = [];
  if (state.data && (state.loading || state.refreshing)) raw.push(text(locale, "tui.notice.refreshing"));
  if (state.data && state.loadError) raw.push(text(locale, "tui.notice.refreshFailed", { message: state.loadError }));
  if (state.data && state.partialError) raw.push(text(locale, "tui.notice.partial", { what: state.partialError.what, message: state.partialError.message }));
  const board = state.data?.board;
  if (board) {
    if (!board.at && mergeAccounts(state.data).length) raw.push(text(locale, "tui.notice.boardPending"));
    if (board.at && now - Number(board.at) > STALE_MS) raw.push(text(locale, "tui.notice.stale"));
    if (board.networkPaused && typeof board.networkPaused === "object") {
      raw.push(text(locale, "tui.notice.networkPaused", {
        time: formatDateTime(board.networkPaused.until, { timezone: timezoneOf(state.data), locale }),
        message: sanitizeText(board.networkPaused.message || "—")
      }));
    }
    const signin = board.signin;
    if (signin && typeof signin === "object" && signin.realm) {
      const realm = realmLabel(signin.realm, locale, { short: true });
      if (signin.status === "waiting") raw.push(text(locale, "tui.notice.signinWaiting", { realm }));
      else if (signin.status === "done") raw.push(text(locale, "tui.notice.signinDone", { realm }));
      else if (signin.status === "failed") raw.push(text(locale, "tui.notice.signinFailed", { realm, reason: sanitizeText(signin.message || "—") }));
    }
  }
  if (state.message?.text) raw.push(state.message.text);
  const wrapped = [];
  for (const line of raw) {
    for (const part of wrapLine(line, width)) {
      wrapped.push(part);
      if (wrapped.length >= 3) return wrapped;
    }
  }
  return wrapped;
}

function footerLines(state, width, locale) {
  if (state.modal) return [];
  if (state.screen === "detail") return [text(locale, width < 52 ? "tui.footer.compactDetail" : "tui.footer.detail")];
  if (state.screen === "jobs") return [text(locale, width < 52 ? "tui.footer.compactJobs" : "tui.footer.jobs")];
  if (state.screen === "job") return [text(locale, width < 52 ? "tui.footer.compactJob" : "tui.footer.job")];
  if (width < 52) return [text(locale, "tui.footer.compactList")];
  return [width >= 76 ? text(locale, "tui.footer.list") : text(locale, "tui.footer.compactList")];
}

export function layoutMetrics(state, cols, rows, locale = "zh", now = Date.now()) {
  const safeCols = Math.max(MIN_COLS, Math.floor(Number(cols) || MIN_COLS));
  const safeRows = Math.max(MIN_ROWS, Math.floor(Number(rows) || MIN_ROWS));
  const width = Math.max(1, safeCols - 1);
  const header = headerLines(state, width, locale, now).length;
  const notices = state.modal ? 0 : noticeLines(state, width, locale, now).length;
  const footer = footerLines(state, width, locale).length;
  const bodyHeight = Math.max(1, safeRows - header - notices - footer);
  return { cols: safeCols, rows: safeRows, width, header, notices, footer, bodyHeight };
}

function listLayout(width) {
  if (width >= 84) {
    const statusW = 8, realmW = 5, balanceW = 9, expiryW = 8, checkinW = 8;
    const nameW = Math.max(8, width - 5 - statusW - realmW - balanceW - expiryW - checkinW - 5);
    return { kind: "wide", statusW, nameW, realmW, balanceW, expiryW, checkinW };
  }
  if (width >= 52) {
    const statusW = 7, balanceW = 9, expiryW = 8;
    const nameW = Math.max(6, width - 5 - statusW - balanceW - expiryW - 3);
    return { kind: "medium", statusW, nameW, balanceW, expiryW };
  }
  if (width >= 32) {
    const statusW = 6, balanceW = 9, expiryW = 8;
    const nameW = Math.max(4, width - 5 - statusW - balanceW - expiryW - 3);
    return { kind: "compact", statusW, nameW, balanceW, expiryW };
  }
  const statusW = 4, balanceW = 6;
  const nameW = Math.max(2, width - 5 - statusW - balanceW - 2);
  return { kind: "tiny", statusW, nameW, balanceW };
}

function listHeaderLine(layout, locale) {
  const cells = [
    " ".repeat(5) + padEnd(text(locale, "tui.col.state"), layout.statusW),
    padEnd(text(locale, "tui.col.name"), layout.nameW)
  ];
  if (layout.kind === "wide") cells.push(padEnd(text(locale, "tui.col.realm"), layout.realmW));
  cells.push(padStart(text(locale, "tui.col.balance"), layout.balanceW));
  if (layout.kind !== "tiny") cells.push(padEnd(text(locale, "tui.col.expiry"), layout.expiryW));
  if (layout.kind === "wide") cells.push(padEnd(text(locale, "tui.col.checkin"), layout.checkinW));
  return cells.join(" ");
}

function accountRowLine(row, { cursor, selected, layout, locale, now }) {
  const prefix = `${cursor ? ">" : " "}${selected ? "[x]" : "[ ]"} `;
  const status = healthLabel(accountHealthState(row, now), locale, true);
  const name = sanitizeText(row.name || row.id);
  const balance = balanceText(row, locale, { compact: true });
  const expiry = expiryLabel(row.expires, now, locale, { short: true });
  if (layout.kind === "wide") {
    const realm = accountKind(row, locale);
    const checkin = checkinInfo(row, locale).short;
    return `${prefix}${padEnd(status, layout.statusW)} ${padEnd(name, layout.nameW)} ${padEnd(realm, layout.realmW)} ${padStart(balance, layout.balanceW)} ${padEnd(expiry, layout.expiryW)} ${padEnd(checkin, layout.checkinW)}`;
  }
  if (layout.kind === "medium") {
    return `${prefix}${padEnd(status, layout.statusW)} ${padEnd(name, layout.nameW)} ${padStart(balance, layout.balanceW)} ${padEnd(expiry, layout.expiryW)}`;
  }
  if (layout.kind === "compact") {
    return `${prefix}${padEnd(status, layout.statusW)} ${padEnd(name, layout.nameW)} ${padStart(balance, layout.balanceW)} ${padEnd(expiry, layout.expiryW)}`;
  }
  return `${prefix}${padEnd(status, layout.statusW)} ${padEnd(name, layout.nameW)} ${padStart(balance, layout.balanceW)}`;
}

function listBodyLines(state, width, bodyHeight, locale, now) {
  const accounts = realmAccounts(state.data, state.realm);
  if (!accounts.length) {
    const total = mergeAccounts(state.data).length;
    const lines = total === 0
      ? [text(locale, "tui.list.emptyAll"), ...wrapLine(text(locale, "tui.list.emptyAllHint"), width)]
      : [text(locale, "tui.list.emptyFilter"), ...wrapLine(text(locale, "tui.list.emptyFilterHint"), width)];
    return padBody(["", ...lines], bodyHeight, width);
  }
  const layout = listLayout(width);
  const out = [];
  let rowsLeft = bodyHeight;
  if (layout.kind === "wide" || layout.kind === "medium") {
    out.push(fitLine(listHeaderLine(layout, locale), width));
    rowsLeft = Math.max(1, bodyHeight - 1);
  }
  const offset = Math.min(Math.max(0, state.cursor - rowsLeft + 1), Math.max(0, accounts.length - rowsLeft));
  for (let index = offset; index < Math.min(accounts.length, offset + rowsLeft); index++) {
    out.push(accountRowLine(accounts[index], {
      cursor: index === state.cursor,
      selected: state.selected.has(accounts[index].id),
      layout, locale, now
    }));
  }
  return padBody(out, bodyHeight, width);
}

function loadingBodyLines(state, width, locale) {
  if (state.status === "error" && state.error) {
    return ["", ...wrapAll([text(locale, "tui.notice.loadFailed", { message: state.error }), text(locale, "tui.notice.loadFailedHint")], width)];
  }
  return ["", ...wrapAll([text(locale, "tui.notice.loading"), text(locale, "tui.notice.loadingHint")], width)];
}

export function detailLines(state, width, locale, now) {
  const row = mergeAccounts(state.data).find(item => item.id === state.detailId);
  if (!row) return wrapLine(text(locale, "tui.detail.missing"), width);
  const tz = timezoneOf(state.data);
  const lines = [text(locale, "tui.detail.title", { name: sanitizeText(row.name || row.id) })];
  if (row.enterprise) lines.push(text(locale, "tui.detail.enterprise"));
  lines.push(text(locale, "tui.detail.kind", { realm: realmLabel(row.realm, locale), kind: row.enterprise ? text(locale, "label.enterprisePlan") : text(locale, "tui.detail.personal") }));
  lines.push(text(locale, "tui.detail.id", { id: sanitizeText(row.id) }));
  let stateDetail = "";
  if (Number(row.health?.failures) > 0) stateDetail += text(locale, "tui.detail.failures", { count: row.health.failures });
  if (row.health?.cooldownUntil > now) stateDetail += text(locale, "tui.detail.cooldown", { time: formatDateTime(row.health.cooldownUntil, { timezone: tz, locale }) });
  if (row.health?.next) stateDetail += text(locale, "tui.detail.next", { time: formatDateTime(row.health.next, { timezone: tz, locale }) });
  lines.push(text(locale, "tui.detail.state", { state: healthLabel(accountHealthState(row, now), locale), detail: stateDetail }));
  if (row.loginSync) lines.push(text(locale, "tui.detail.sync", { note: text(locale, row.loginSync === "unverified" ? "tui.sync.unverified" : "tui.sync.checking") }));
  if (row.renewalIssue && ["server_rejected", "network_failed", "save_failed"].includes(row.renewalIssue)) {
    lines.push(text(locale, "tui.detail.renewal", { note: text(locale, `tui.renewal.${row.renewalIssue}`) }));
  }
  const expiry = expiryState(row.expires, now);
  if (expiry.state === "none") lines.push(text(locale, "tui.detail.expiryUnknown"));
  else lines.push(text(locale, "tui.detail.expiry", {
    time: formatDateTime(row.expires, { timezone: tz, locale }),
    state: expiryLabel(row.expires, now, locale),
    remaining: remainingLabel(row.expires, now, locale)
  }));
  lines.push(text(locale, "tui.detail.credits", { balance: balanceText(row, locale) }));
  for (const pkg of row.balance?.packages || []) {
    const name = sanitizeText(pkg?.name || "—");
    const amount = fmtNumber(pkg?.balance, locale);
    const at = Number(pkg?.expires) || 0;
    let expiryText;
    if (!at) expiryText = text(locale, "tui.balance.long");
    else if (pkg.resets) expiryText = text(locale, "tui.balance.resets", { time: formatDateTime(at, { timezone: tz, locale }) });
    else {
      const stateLabel = expiryState(at, now).state;
      const suffix = stateLabel === "ok" ? "" : ` · ${expiryLabel(at, now, locale)}`;
      expiryText = text(locale, "tui.balance.expires", { time: `${formatDateTime(at, { timezone: tz, locale })}${suffix}` });
    }
    lines.push(`  · ${text(locale, "tui.balance.packageLine", { name, balance: amount, expiry: expiryText })}`);
  }
  const next = nextQuotaExpiry(row.balance, now);
  if (next) lines.push(text(locale, "tui.balance.next", { time: formatDateTime(next.at, { timezone: tz, locale }), remaining: remainingLabel(next.at, now, locale), balance: fmtNumber(next.balance, locale) }));
  else if (!row.enterprise) lines.push(text(locale, "tui.balance.noNext"));
  if (!row.enterprise) {
    const checkin = checkinInfo(row, locale);
    let label = checkin.label;
    if (checkin.streak > 0) label += text(locale, "tui.detail.checkinStreak", { days: checkin.streak });
    lines.push(text(locale, "tui.detail.signin", { label }));
    if (checkin.note) lines.push(`  ${checkin.note}`);
    if (row.tasks && typeof row.tasks === "object") {
      lines.push(text(locale, "tui.detail.tasks", {
        summary: text(locale, "tui.tasks.summary", {
          total: Number(row.tasks.total) || 0,
          claimed: Number(row.tasks.claimed) || 0,
          open: Array.isArray(row.tasks.open) ? row.tasks.open.length : 0,
          credit: fmtNumber(row.tasks.credit || 0, locale)
        })
      }));
      for (const task of (row.tasks.open || []).slice(0, 20)) {
        const stateId = ["claimable", "auto", "manual", "locked"].includes(task?.state) ? `tui.task.state.${task.state}` : null;
        const taskState = stateId ? text(locale, stateId) : sanitizeText(task?.state || "");
        const ends = task?.ends ? text(locale, "tui.detail.taskEnds", { time: formatDateTime(task.ends, { timezone: tz, locale }) }) : "";
        lines.push(text(locale, "tui.detail.taskLine", {
          title: sanitizeText(task?.title || task?.code || "—"),
          code: sanitizeText(task?.code || "—"),
          state: taskState,
          credit: fmtNumber(task?.credit || 0, locale),
          ends
        }));
      }
      if ((row.tasks.open || []).length > 20) lines.push(`  … +${row.tasks.open.length - 20}`);
    }
  }
  if (!row.enterprise && row.streak) {
    lines.push(text(locale, "tui.detail.streak", { days: Number(row.streak.days) || 0, active: text(locale, row.streak.active ? "tui.yes" : "tui.no") }));
  }
  if (!row.enterprise && row.realm !== "intl" && row.travel && typeof row.travel === "object") {
    const id = { none: "tui.travel.none", idle: "tui.travel.idle", traveling: "tui.travel.traveling", arrived: "tui.travel.arrived" }[row.travel.state] || "tui.travel.unknown";
    lines.push(text(locale, "tui.detail.travel", { state: text(locale, id) }));
  }
  if (row.errors && typeof row.errors === "object" && Object.keys(row.errors).length) {
    lines.push(text(locale, "tui.detail.errors"));
    for (const [part, message] of Object.entries(row.errors)) {
      lines.push(text(locale, "tui.detail.errorLine", { part: sanitizeText(part), message: sanitizeText(message) }));
    }
  }
  const recent = jobsOf(state.data).find(job => Array.isArray(job.accounts) && job.accounts.includes(row.id));
  if (recent) {
    lines.push(text(locale, "tui.detail.recentJob", {
      status: jobStatusLabel(recent.status, locale),
      actions: actionLabels(recent.actions, locale),
      time: formatDateTime(Date.parse(recent.created || recent.started || ""), { timezone: tz, locale })
    }));
  } else lines.push(text(locale, "tui.detail.noJobs"));
  return wrapAll(lines, width);
}

function jobLayout(width) {
  if (width >= 88) return { kind: "wide", statusW: 7, actionsW: 14, accountsW: 18, timeW: 11, idW: 8, triggerW: 8 };
  if (width >= 64) return { kind: "medium", statusW: 7, actionsW: 12, accountsW: 14, timeW: 5, idW: 8 };
  if (width >= 40) return { kind: "compact", statusW: 6, actionsW: 10, timeW: 5, idW: 8 };
  return { kind: "tiny", statusW: 4, actionsW: 6, timeW: 5 };
}

function jobHeaderLine(layout, locale) {
  const cells = [
    "   " + padEnd(text(locale, "tui.col.state"), layout.statusW),
    padEnd(text(locale, "tui.col.actions"), layout.actionsW)
  ];
  if (layout.kind === "wide" || layout.kind === "medium") cells.push(padEnd(text(locale, "tui.col.accounts"), layout.accountsW));
  cells.push(padEnd(text(locale, "tui.col.time"), layout.timeW));
  if (layout.kind !== "tiny") cells.push(padEnd(text(locale, "tui.col.id"), layout.idW));
  if (layout.kind === "wide") cells.push(padEnd(text(locale, "tui.col.trigger"), layout.triggerW));
  return cells.join(" ");
}

function jobRowLine(job, cursor, layout, data, locale, now) {
  const retry = isRetryable(job) ? "↻" : " ";
  const status = jobStatusLabel(job.status, locale);
  const actions = actionLabels(job.actions, locale);
  const names = (job.accounts || []).map(id => accountName(data, id, locale)).join(", ");
  const created = Date.parse(job.created || job.started || job.finished || "") || 0;
  const time = formatDateTime(created, { timezone: timezoneOf(data), locale, date: layout.kind === "wide", seconds: false });
  const id = shortId(job.id);
  const trigger = triggerLabel(job.trigger, locale);
  const prefix = `${cursor ? ">" : " "}${retry} `;
  if (layout.kind === "wide") {
    return `${prefix}${padEnd(status, layout.statusW)} ${padEnd(actions, layout.actionsW)} ${padEnd(names, layout.accountsW)} ${padEnd(time, layout.timeW)} ${padEnd(id, layout.idW)} ${padEnd(trigger, layout.triggerW)}`;
  }
  if (layout.kind === "medium") {
    return `${prefix}${padEnd(status, layout.statusW)} ${padEnd(actions, layout.actionsW)} ${padEnd(names, layout.accountsW)} ${padEnd(time, layout.timeW)} ${padEnd(id, layout.idW)}`;
  }
  if (layout.kind === "compact") {
    return `${prefix}${padEnd(status, layout.statusW)} ${padEnd(actions, layout.actionsW)} ${padEnd(time, layout.timeW)} ${padEnd(id, layout.idW)}`;
  }
  return `${prefix}${padEnd(status, layout.statusW)} ${padEnd(actions, layout.actionsW)} ${padEnd(time, layout.timeW)}`;
}

function jobsBodyLines(state, width, bodyHeight, locale, now) {
  const data = state.data;
  const accounts = mergeAccounts(data).filter(row => !row.enterprise);
  const checkinItems = accounts.map(row => text(locale, "tui.jobs.checkinLine", { name: sanitizeText(row.name || row.id), label: checkinInfo(row, locale).label }));
  const slots = Array.isArray(data?.board?.today?.slots) ? data.board.today.slots : [];
  const slotItems = slots.map(slot => text(locale, "tui.jobs.slotLine", {
    time: sanitizeText(slot?.at || "—"),
    kind: slotKindLabel(slot?.kind, locale),
    status: slot?.paused ? text(locale, "tui.status.paused") : jobStatusLabel(slot?.status, locale)
  }));
  const separator = locale === "en" ? "; " : "；";
  const checkinHeading = text(locale, width < 60 ? "tui.jobs.checkinSectionShort" : "tui.jobs.checkinSection");
  let summary = wrapAll([
    text(locale, "tui.jobs.title"),
    `${checkinHeading}: ${checkinItems.length ? checkinItems.join(separator) : text(locale, "tui.jobs.noPersonal")}`,
    `${text(locale, "tui.jobs.slotsSection")}: ${slotItems.length ? slotItems.join(separator) : text(locale, "tui.jobs.noSlots")}`,
    text(locale, "tui.jobs.historySection")
  ], width);
  const cap = Math.max(2, bodyHeight - 2);
  if (summary.length > cap) summary = [...summary.slice(0, cap - 1), fitLine("…", width)];
  const remaining = Math.max(0, bodyHeight - summary.length);
  if (!remaining) return padBody(summary, bodyHeight, width);
  const jobs = jobsOf(data);
  if (!jobs.length) return padBody([...summary, fitLine(text(locale, "tui.jobs.noJobs"), width)], bodyHeight, width);
  const layout = jobLayout(width);
  const out = [...summary];
  let rowsLeft = remaining;
  if (layout.kind === "wide" || layout.kind === "medium") {
    out.push(fitLine(jobHeaderLine(layout, locale), width));
    rowsLeft = Math.max(1, remaining - 1);
  }
  const offset = Math.min(Math.max(0, state.jobsCursor - rowsLeft + 1), Math.max(0, jobs.length - rowsLeft));
  for (let index = offset; index < Math.min(jobs.length, offset + rowsLeft); index++) {
    out.push(jobRowLine(jobs[index], index === state.jobsCursor, layout, data, locale, now));
  }
  return padBody(out, bodyHeight, width);
}

export function jobDetailLines(state, width, locale, now) {
  const job = jobsOf(state.data).find(item => item.id === state.jobId);
  if (!job) return wrapLine(text(locale, "tui.jobs.missing"), width);
  const tz = timezoneOf(state.data);
  const lines = [text(locale, "tui.job.title", { id: sanitizeText(job.id) })];
  lines.push(text(locale, "tui.job.meta", { status: jobStatusLabel(job.status, locale), trigger: triggerLabel(job.trigger, locale), actions: actionLabels(job.actions, locale) }));
  if (job.task) lines.push(text(locale, "tui.job.taskCode", { code: sanitizeText(job.task) }));
  lines.push(text(locale, "tui.job.accounts", { accounts: (job.accounts || []).map(id => accountName(state.data, id, locale)).join(", ") || text(locale, "tui.label.noAccount") }));
  lines.push(text(locale, "tui.job.time", {
    created: formatDateTime(Date.parse(job.created || ""), { timezone: tz, locale }),
    started: formatDateTime(Date.parse(job.started || ""), { timezone: tz, locale }),
    finished: formatDateTime(Date.parse(job.finished || ""), { timezone: tz, locale })
  }));
  if (job.counts && typeof job.counts === "object") {
    lines.push(text(locale, "tui.job.counts", {
      succeeded: Number(job.counts.succeeded) || 0,
      failed: Number(job.counts.failed) || 0,
      limited: Number(job.counts.limited) || 0,
      total: Number(job.counts.total) || 0
    }));
  }
  if (job.retryOf) lines.push(text(locale, "tui.job.retryOf"));
  if (job.attempt) lines.push(text(locale, "tui.job.attemptHint", { attempt: job.attempt }));
  if (Array.isArray(job.results) && job.results.length) {
    lines.push("", text(locale, "tui.job.results"));
    for (const result of job.results) {
      const outcome = result.skipped ? text(locale, "tui.job.skipped") : result.ok ? text(locale, "tui.job.ok") : text(locale, "engine.outcomeFailed");
      const error = result.error ? `: ${sanitizeText(result.error)}` : "";
      lines.push(text(locale, "tui.job.resultLine", {
        account: accountName(state.data, result.account, locale),
        action: actionLabel(result.action, locale),
        outcome,
        error
      }));
    }
  }
  if (Array.isArray(job.retries) && job.retries.length) {
    lines.push("", text(locale, "tui.job.retryTitle"));
    for (const entry of job.retries) {
      const kind = entry.attempt === 1 ? text(locale, "tui.job.retryFirst") : text(locale, "tui.job.retryN", { n: Math.max(1, Number(entry.attempt) - 1) });
      const detail = entry.waitMs
        ? text(locale, "tui.job.retryWait", { seconds: Math.round(Number(entry.waitMs) / 1000) })
        : entry.error ? text(locale, "tui.job.retryStop") : text(locale, "tui.job.retryRecovered");
      lines.push(text(locale, "tui.job.retryLine", {
        account: accountName(state.data, entry.account, locale),
        action: actionLabel(entry.action, locale),
        kind,
        status: sanitizeText(entry.status ?? "—"),
        detail
      }));
    }
  }
  lines.push("", text(locale, "tui.job.logs"));
  if (Array.isArray(job.logs) && job.logs.length) {
    for (const entry of job.logs) {
      const at = formatDateTime(Date.parse(entry?.at || ""), { timezone: tz, locale, date: false, seconds: true });
      const who = entry?.account ? accountName(state.data, entry.account, locale) : text(locale, "tui.label.system");
      lines.push(`[${at}] ${who}: ${sanitizeText(entry?.message || "")}`);
    }
  } else {
    lines.push(job.status === "queued" ? text(locale, "tui.job.queuedHint") : text(locale, "tui.job.noLogs"));
  }
  return wrapAll(lines, width);
}

function modalContentLines(state, width, locale, now) {
  const modal = state.modal;
  if (!modal) return [];
  if (modal.type === "help") {
    return wrapAll([
      text(locale, "tui.help.title"),
      text(locale, "tui.help.usage"),
      "",
      text(locale, "tui.help.note"),
      "",
      text(locale, "tui.help.keysTitle"),
      `  ${text(locale, "tui.key.moves")}`,
      `  ${text(locale, "tui.key.select")}`,
      `  ${text(locale, "tui.key.detail")}`,
      `  ${text(locale, "tui.key.back")}`,
      `  ${text(locale, "tui.key.realm")}`,
      `  ${text(locale, "tui.key.run")}`,
      `  ${text(locale, "tui.key.pause")}`,
      `  ${text(locale, "tui.key.schedule")}`,
      `  ${text(locale, "tui.key.jobs")}`,
      `  ${text(locale, "tui.key.retry")}`,
      `  ${text(locale, "tui.key.login")}`,
      `  ${text(locale, "tui.key.refresh")}`,
      `  ${text(locale, "tui.key.help")}`,
      `  ${text(locale, "tui.key.quit")}`,
      `  ${text(locale, "tui.key.confirm")}`,
      `  ${text(locale, "tui.key.scroll")}`,
      `  ${text(locale, "tui.key.taskCode")}`,
      "",
      text(locale, "tui.help.close")
    ], width);
  }
  if (modal.type === "confirm") {
    const lines = [text(locale, "tui.confirm.title"), "", text(locale, "tui.confirm.action", { action: modal.actionText })];
    if (modal.realm) lines.push(text(locale, "tui.confirm.realmTarget", { realm: modal.realm }));
    if (Array.isArray(modal.targets) && modal.targets.length) {
      lines.push(text(locale, "tui.confirm.targets"));
      for (const row of modal.targets) {
        lines.push(text(locale, "tui.confirm.targetLine", {
          name: sanitizeText(row?.name || row?.id || "—"),
          kind: accountKind(row, locale),
          id: sanitizeText(row?.id || "—")
        }));
      }
    }
    if (modal.note) lines.push("", text(locale, "tui.confirm.note", { note: modal.note }));
    return wrapAll(lines, width);
  }
  if (modal.type === "actionMenu") {
    const targets = (modal.targets || []).map(id => accountName(state.data, id, locale)).join(", ");
    const lines = [text(locale, "tui.actionMenu.title", { targets: targets || text(locale, "tui.label.noAccount") })];
    for (let index = 0; index < ACTIONS.length; index++) {
      const action = ACTIONS[index];
      lines.push(`${index === modal.cursor ? ">" : " "} ${actionLabel(action, locale)} (${action})`);
    }
    const current = ACTIONS[modal.cursor];
    if (current) lines.push("", actionNote(current, locale));
    lines.push("", text(locale, "tui.actionMenu.hint"));
    return lines;
  }
  if (modal.type === "taskInput") {
    const targets = (modal.targets || []).map(id => accountName(state.data, id, locale)).join(", ");
    const lines = [
      text(locale, "tui.taskInput.title", { targets: targets || text(locale, "tui.label.noAccount") }),
      "",
      `> ${modal.value}`,
      "",
      text(locale, "tui.taskInput.hint")
    ];
    if (modal.error) lines.push("", modal.error);
    return wrapAll(lines, width);
  }
  if (modal.type === "loginPick") {
    const options = ["cn", "intl"];
    const lines = [text(locale, "tui.loginPick.title"), ""];
    for (let index = 0; index < options.length; index++) {
      lines.push(`${index === modal.cursor ? ">" : " "} ${realmLabel(options[index], locale)}`);
    }
    lines.push("", text(locale, "tui.loginPick.hint"));
    return wrapAll(lines, width);
  }
  return [];
}

function actionMenuBodyLines(state, width, bodyHeight, locale) {
  const modal = state.modal;
  const targets = (modal.targets || []).map(id => accountName(state.data, id, locale)).join(", ");
  const title = wrapLine(text(locale, "tui.actionMenu.title", { targets: targets || text(locale, "tui.label.noAccount") }), width);
  const hint = wrapLine(text(locale, "tui.actionMenu.hint"), width);
  const current = ACTIONS[modal.cursor];
  let note = current ? wrapLine(actionNote(current, locale), width) : [];
  let listHeight = bodyHeight - title.length - hint.length - 1;
  if (listHeight >= 4) listHeight -= note.length ? note.length + 1 : 1;
  if (listHeight < 4) note = [];
  listHeight = Math.max(1, listHeight);
  const maxScroll = Math.max(0, ACTIONS.length - listHeight);
  const offset = Math.min(maxScroll, Math.max(0, modal.cursor - listHeight + 1));
  const out = [...title, ""];
  for (let index = offset; index < Math.min(ACTIONS.length, offset + listHeight); index++) {
    out.push(fitLine(`${index === modal.cursor ? ">" : " "} ${actionLabel(ACTIONS[index], locale)} (${ACTIONS[index]})`, width));
  }
  if (note.length && out.length + note.length + 1 <= bodyHeight - hint.length) out.push("", ...note);
  while (out.length + hint.length < bodyHeight) out.push("");
  out.push(...hint);
  return padBody(out, bodyHeight, width);
}

function modalBodyLines(state, width, bodyHeight, locale, now) {
  const modal = state.modal;
  if (modal.type === "actionMenu") return actionMenuBodyLines(state, width, bodyHeight, locale);
  const content = modalContentLines(state, width, locale, now);
  if (modal.type === "confirm") {
    const avail = Math.max(1, bodyHeight - 1);
    const maxScroll = Math.max(0, content.length - avail);
    const scroll = Math.min(Math.max(0, Number(modal.scroll) || 0), maxScroll);
    const body = content.slice(scroll, scroll + avail).map(line => fitLine(line, width));
    while (body.length < avail) body.push("");
    body.push(fitLine(modal.running ? text(locale, "tui.confirm.running") : text(locale, "tui.confirm.prompt"), width));
    return body.slice(-bodyHeight);
  }
  if (content.length > bodyHeight) {
    const height = Math.max(1, bodyHeight - 1);
    const scroll = Math.min(Math.max(0, Number(modal.scroll) || 0), Math.max(0, content.length - height));
    const body = content.slice(scroll, scroll + height).map(line => fitLine(line, width));
    while (body.length < height) body.push("");
    body.push(fitLine(text(locale, "tui.detail.position", { first: scroll + 1, last: Math.min(content.length, scroll + height), total: content.length }), width));
    return body.slice(0, bodyHeight);
  }
  const out = content.map(line => fitLine(line, width));
  while (out.length < bodyHeight) out.push("");
  return out;
}

function windowDetail(content, rawScroll, bodyHeight, width, locale, positionId, footer) {
  if (content.length > bodyHeight) {
    const height = Math.max(1, bodyHeight - 1);
    const scroll = Math.min(Math.max(0, Math.floor(Number(rawScroll) || 0)), Math.max(0, content.length - height));
    const position = text(locale, positionId, { first: scroll + 1, last: Math.min(content.length, scroll + height), total: content.length });
    const body = content.slice(scroll, scroll + height).map(line => fitLine(line, width));
    while (body.length < height) body.push("");
    return { body, footer: [...footer, fitLine(position, width)] };
  }
  const body = content.slice(0, bodyHeight).map(line => fitLine(line, width));
  while (body.length < bodyHeight) body.push("");
  return { body, footer };
}

export function renderScreen(state, { cols = 100, rows = 30, locale = "zh", now = Date.now() } = {}) {
  const safeCols = Math.max(1, Math.floor(Number(cols) || 0));
  const safeRows = Math.max(1, Math.floor(Number(rows) || 0));
  if (safeCols < MIN_COLS || safeRows < MIN_ROWS) {
    const message = text(locale, "tui.narrow.tooSmall", { cols: safeCols, rows: safeRows });
    return padHeight(wrapLine(message, Math.max(1, safeCols - 1)), safeRows, Math.max(1, safeCols - 1));
  }
  const width = Math.max(1, safeCols - 1);
  const header = headerLines(state, width, locale, now);
  const notices = state.modal ? [] : noticeLines(state, width, locale, now);
  const footer = footerLines(state, width, locale);
  let bodyHeight = Math.max(1, safeRows - header.length - notices.length - footer.length);
  let body;
  if (state.modal) {
    body = modalBodyLines(state, width, bodyHeight, locale, now);
  } else if (!state.data) {
    body = padBody(loadingBodyLines(state, width, locale), bodyHeight, width);
  } else if (state.screen === "detail") {
    const content = detailLines(state, width, locale, now);
    const view = windowDetail(content, state.detailScroll, bodyHeight, width, locale, "tui.detail.position", footer);
    body = view.body;
    return padHeight([...header, ...notices, ...body, ...view.footer], safeRows, width);
  } else if (state.screen === "jobs") {
    body = jobsBodyLines(state, width, bodyHeight, locale, now);
  } else if (state.screen === "job") {
    const content = jobDetailLines(state, width, locale, now);
    const view = windowDetail(content, state.jobScroll, bodyHeight, width, locale, "tui.job.position", footer);
    body = view.body;
    return padHeight([...header, ...notices, ...body, ...view.footer], safeRows, width);
  } else {
    body = listBodyLines(state, width, bodyHeight, locale, now);
  }
  return padHeight([...header, ...notices, ...body, ...footer], safeRows, width);
}

export function tuiHelpLines(locale = "zh") {
  return [
    text(locale, "tui.help.title"),
    text(locale, "tui.help.usage"),
    "",
    text(locale, "tui.help.note"),
    "",
    text(locale, "tui.help.keysTitle"),
    `  ${text(locale, "tui.key.moves")}`,
    `  ${text(locale, "tui.key.select")}`,
    `  ${text(locale, "tui.key.detail")}`,
    `  ${text(locale, "tui.key.back")}`,
    `  ${text(locale, "tui.key.realm")}`,
    `  ${text(locale, "tui.key.run")}`,
    `  ${text(locale, "tui.key.pause")}`,
    `  ${text(locale, "tui.key.schedule")}`,
    `  ${text(locale, "tui.key.jobs")}`,
    `  ${text(locale, "tui.key.retry")}`,
    `  ${text(locale, "tui.key.login")}`,
    `  ${text(locale, "tui.key.refresh")}`,
    `  ${text(locale, "tui.key.help")}`,
    `  ${text(locale, "tui.key.quit")}`,
    `  ${text(locale, "tui.key.confirm")}`,
    `  ${text(locale, "tui.key.scroll")}`,
    `  ${text(locale, "tui.key.taskCode")}`,
    "",
    text(locale, "tui.help.close")
  ];
}

function initialState() {
  return {
    screen: "list",
    modal: null,
    realm: "all",
    cursor: 0,
    selected: new Set(),
    detailId: null,
    detailScroll: 0,
    jobsCursor: 0,
    jobId: null,
    jobScroll: 0,
    data: null,
    status: "loading",
    loading: false,
    refreshing: false,
    error: null,
    loadError: null,
    partialError: null,
    message: null
  };
}

export class TuiController {
  constructor({ service, locale = "zh", now = Date.now, size = () => ({ cols: 100, rows: 30 }), timeoutMs = 8000, onRender = () => {} } = {}) {
    this.service = service;
    this.locale = locale;
    this.now = now;
    this.size = size;
    this.timeoutMs = timeoutMs;
    this.onRender = onRender;
    this.state = initialState();
    this.loadPromise = null;
    this.loadQueued = false;
    this.actionPromise = null;
    this.busy = false;
    this.disposed = false;
  }

  frame() {
    const { cols, rows } = this.size();
    return renderScreen(this.state, { cols, rows, locale: this.locale, now: this.now() });
  }

  render() {
    if (!this.disposed) this.onRender(this.frame());
  }

  errorText(error) {
    const message = sanitizeText(error?.message || error || "");
    return message || text(this.locale, "tui.notice.emptyResponse");
  }

  setMessage(value, tone = "info") {
    if (!value) return;
    this.state.message = { text: sanitizeText(value), tone };
  }

  layout() {
    const { cols, rows } = this.size();
    return layoutMetrics(this.state, cols, rows, this.locale, this.now());
  }

  maxScroll(screen, metrics = null) {
    const m = metrics || this.layout();
    const contentLen = screen === "detail"
      ? detailLines(this.state, m.width, this.locale, this.now()).length
      : jobDetailLines(this.state, m.width, this.locale, this.now()).length;
    const height = contentLen > m.bodyHeight ? Math.max(1, m.bodyHeight - 1) : m.bodyHeight;
    return Math.max(0, contentLen - height);
  }

  modalMaxScroll(metrics = null) {
    const modal = this.state.modal;
    if (!modal || !["help", "confirm"].includes(modal.type)) return 0;
    const m = metrics || this.layout();
    const content = modalContentLines(this.state, m.width, this.locale, this.now());
    const avail = modal.type === "confirm" ? Math.max(1, m.bodyHeight - 1) : m.bodyHeight;
    return Math.max(0, content.length - avail);
  }

  clampAll() {
    const metrics = this.layout();
    const accounts = realmAccounts(this.state.data, this.state.realm);
    this.state.cursor = Math.max(0, Math.min(this.state.cursor, Math.max(0, accounts.length - 1)));
    const jobs = jobsOf(this.state.data);
    this.state.jobsCursor = Math.max(0, Math.min(this.state.jobsCursor, Math.max(0, jobs.length - 1)));
    if (this.state.screen === "detail") this.state.detailScroll = Math.min(Math.max(0, this.state.detailScroll), this.maxScroll("detail", metrics));
    if (this.state.screen === "job") this.state.jobScroll = Math.min(Math.max(0, this.state.jobScroll), this.maxScroll("job", metrics));
    if (this.state.modal && typeof this.state.modal.scroll === "number") {
      this.state.modal.scroll = Math.min(Math.max(0, this.state.modal.scroll), this.modalMaxScroll(metrics));
    }
  }

  async whenIdle() {
    for (let attempt = 0; attempt < 40; attempt++) {
      const pending = [this.actionPromise, this.loadPromise].filter(Boolean);
      if (!pending.length) return;
      await Promise.allSettled(pending);
    }
  }

  load() {
    if (this.loadPromise) {
      this.loadQueued = true;
      return this.loadPromise;
    }
    const hadData = !!this.state.data;
    this.state.loading = true;
    this.state.refreshing = hadData;
    this.render();
    const run = async () => {
      const timeoutError = () => new Error(text(this.locale, "tui.error.timeout"));
      const [statusResult, boardResult] = await Promise.allSettled([
        withTimeout(Promise.resolve().then(() => this.service.status()), this.timeoutMs, timeoutError),
        withTimeout(Promise.resolve().then(() => this.service.board()), this.timeoutMs, timeoutError)
      ]);
      const failures = [];
      let statusView = null, boardView = null;
      if (statusResult.status === "fulfilled") {
        try {
          if (!validStatus(statusResult.value)) throw new Error(text(this.locale, "tui.notice.emptyResponse"));
          statusView = scrubView(localizeView(this.locale, statusResult.value, { stripMetadata: true }));
        } catch (error) {
          failures.push({ what: text(this.locale, "tui.label.statusData"), message: this.errorText(error) });
        }
      } else {
        failures.push({ what: text(this.locale, "tui.label.statusData"), message: this.errorText(statusResult.reason) });
      }
      if (boardResult.status === "fulfilled") {
        try {
          if (!validBoard(boardResult.value)) throw new Error(text(this.locale, "tui.notice.emptyResponse"));
          boardView = scrubView(localizeView(this.locale, boardResult.value, { stripMetadata: true }));
        } catch (error) {
          failures.push({ what: text(this.locale, "tui.label.boardData"), message: this.errorText(error) });
        }
      } else {
        failures.push({ what: text(this.locale, "tui.label.boardData"), message: this.errorText(boardResult.reason) });
      }
      const previous = this.state.data;
      const nextStatus = statusView || previous?.status || null;
      const nextBoard = boardView || previous?.board || null;
      if (!nextStatus && !nextBoard) {
        this.state.data = null;
        this.state.status = "error";
        this.state.error = failures.map(item => item.message).join("; ");
        this.state.loadError = null;
        this.state.partialError = null;
        return;
      }
      this.state.data = { status: nextStatus, board: nextBoard, fetchedAt: statusView && boardView ? this.now() : (previous?.fetchedAt ?? this.now()) };
      this.state.status = "ready";
      this.state.error = null;
      if (!statusView && !boardView) {
        this.state.loadError = failures.map(item => item.message).join("; ");
        this.state.partialError = null;
      } else if (failures.length) {
        this.state.loadError = null;
        this.state.partialError = failures[0];
      } else {
        this.state.loadError = null;
        this.state.partialError = null;
      }
    };
    this.loadPromise = run().catch(error => {
      this.state.loadError = this.errorText(error);
      if (!this.state.data) {
        this.state.status = "error";
        this.state.error = this.state.loadError;
      }
    }).finally(() => {
      this.loadPromise = null;
      this.state.loading = false;
      this.state.refreshing = false;
      this.clampAll();
      this.render();
      if (this.loadQueued) {
        this.loadQueued = false;
        this.load();
      }
    });
    return this.loadPromise;
  }

  requireBackend() {
    const status = this.state.data?.status;
    if (!status) {
      this.setMessage(text(this.locale, "tui.error.notReady"), "error");
      return false;
    }
    const [major, minor] = String(status.version || "").split(".").map(Number);
    if (!(major > 0 || (major === 0 && minor >= 8))) {
      this.setMessage(text(this.locale, "tui.error.oldBackend"), "error");
      return false;
    }
    return true;
  }

  targetsForList() {
    const all = mergeAccounts(this.state.data);
    if (this.state.selected.size) {
      const selected = all.filter(row => this.state.selected.has(row.id));
      if (selected.length) return selected;
    }
    const current = realmAccounts(this.state.data, this.state.realm)[this.state.cursor];
    if (current) return [current];
    this.setMessage(text(this.locale, "tui.error.noTargets"), "error");
    return null;
  }

  openActionMenu(targets) {
    if (!this.requireBackend()) return;
    if (!targets || !targets.length) {
      this.setMessage(text(this.locale, "tui.error.noTargets"), "error");
      return;
    }
    this.state.modal = { type: "actionMenu", targets: targets.map(row => row.id), cursor: 0 };
  }

  runConfirm(targets, action, task) {
    const label = action === "task" ? `${actionLabel("task", this.locale)} (${task})` : actionLabel(action, this.locale);
    return {
      type: "confirm",
      actionText: text(this.locale, "tui.confirm.runAction", { action: `${label} [${action}]` }),
      targets,
      note: actionNote(action, this.locale),
      scroll: 0,
      run: async () => {
        const job = await this.service.run([action], targets.map(row => row.id), task || undefined);
        return { message: text(this.locale, "tui.result.runSubmitted", { action: label, count: targets.length, id: shortId(job?.id) }) };
      }
    };
  }

  openRetryConfirm(job) {
    if (!isRetryable(job)) {
      this.setMessage(text(this.locale, "tui.jobs.notRetryable"), "warn");
      return;
    }
    if (!this.requireBackend()) return;
    const all = mergeAccounts(this.state.data);
    const targets = (job.accounts || []).map(id => all.find(row => row.id === id) || {
      id,
      name: text(this.locale, "tui.label.unknownAccount"),
      realm: String(id).startsWith("intl:") ? "intl" : "cn",
      enterprise: false
    });
    this.state.modal = {
      type: "confirm",
      actionText: text(this.locale, "tui.confirm.retryAction", { id: shortId(job.id), actions: actionLabels(job.actions, this.locale) }),
      targets,
      note: text(this.locale, "tui.confirm.retryNote"),
      scroll: 0,
      run: async () => {
        const next = await this.service.retry(job.id);
        return { message: text(this.locale, "tui.result.retrySubmitted", { id: shortId(next?.id ?? "") }) };
      }
    };
  }

  openPauseConfirm(targets) {
    if (!this.requireBackend()) return;
    if (!targets || !targets.length) {
      this.setMessage(text(this.locale, "tui.error.noTargets"), "error");
      return;
    }
    const paused = Array.isArray(this.state.data.status.config.pausedAccounts) ? this.state.data.status.config.pausedAccounts : [];
    const allPaused = targets.every(row => row.paused === true || paused.includes(row.id));
    const names = targets.map(row => sanitizeText(row.name || row.id)).join(", ");
    this.state.modal = {
      type: "confirm",
      actionText: text(this.locale, allPaused ? "tui.confirm.resumeAction" : "tui.confirm.pauseAction", { names }),
      targets,
      note: text(this.locale, "tui.confirm.pauseNote"),
      scroll: 0,
      run: async () => {
        const current = Array.isArray(this.state.data?.status?.config?.pausedAccounts) ? this.state.data.status.config.pausedAccounts : [];
        const ids = targets.map(row => row.id);
        const next = allPaused ? current.filter(id => !ids.includes(id)) : [...new Set([...current, ...ids])];
        await this.service.config({ pausedAccounts: next });
        return { message: text(this.locale, allPaused ? "tui.result.resumed" : "tui.result.paused", { count: ids.length }) };
      }
    };
  }

  openScheduleConfirm() {
    if (!this.requireBackend()) return;
    const config = this.state.data.status.config || {};
    const pause = config.enabled === true || config.intlEnabled === true;
    this.state.modal = {
      type: "confirm",
      actionText: text(this.locale, pause ? "tui.confirm.schedulePause" : "tui.confirm.scheduleResume"),
      targets: [],
      note: text(this.locale, "tui.confirm.scheduleNote"),
      scroll: 0,
      run: async () => {
        await this.service.config(pause ? { enabled: false, intlEnabled: false } : { enabled: true, intlEnabled: true });
        return { message: text(this.locale, pause ? "tui.result.schedulePaused" : "tui.result.scheduleResumed") };
      }
    };
  }

  loginConfirm(realm) {
    return {
      type: "confirm",
      actionText: text(this.locale, "tui.confirm.loginAction", { realm: realmLabel(realm, this.locale) }),
      realm: realmLabel(realm, this.locale),
      targets: [],
      note: text(this.locale, "tui.confirm.loginBrowser"),
      scroll: 0,
      run: async () => {
        await this.service.login(realm);
        return { message: text(this.locale, "tui.result.loginSubmitted", { realm: realmLabel(realm, this.locale) }) };
      }
    };
  }

  openReloginConfirm(row) {
    if (!this.requireBackend()) return;
    const target = row.reloginTarget;
    if (typeof target !== "string" || !/^[a-f0-9]{64}$/.test(target)) {
      this.state.modal = this.loginConfirm(row.realm === "intl" ? "intl" : "cn");
      return;
    }
    const name = sanitizeText(row.name || row.id);
    this.state.modal = {
      type: "confirm",
      actionText: text(this.locale, "tui.confirm.reloginAction", { name }),
      targets: [row],
      note: text(this.locale, "tui.confirm.loginBrowser"),
      scroll: 0,
      run: async () => {
        await this.service.relogin(row.realm, target, false);
        return { message: text(this.locale, "tui.result.reloginSubmitted", { name }) };
      }
    };
  }

  executeConfirm() {
    const modal = this.state.modal;
    if (!modal || modal.type !== "confirm" || modal.running || this.busy) return;
    modal.running = true;
    this.busy = true;
    this.render();
    const task = (async () => {
      try {
        const result = await modal.run();
        this.state.modal = null;
        this.setMessage(result?.message || "", result?.tone || "ok");
      } catch (error) {
        this.state.modal = null;
        this.setMessage(text(this.locale, "tui.error.actionFailed", { message: this.errorText(error) }), "error");
      }
      await this.load();
    })();
    this.actionPromise = task.finally(() => {
      this.busy = false;
      this.actionPromise = null;
      this.clampAll();
      this.render();
    });
  }

  moveCursor(delta) {
    const accounts = realmAccounts(this.state.data, this.state.realm);
    if (!accounts.length) {
      this.state.cursor = 0;
      return;
    }
    this.state.cursor = Math.min(accounts.length - 1, Math.max(0, this.state.cursor + delta));
  }

  moveJobs(delta) {
    const jobs = jobsOf(this.state.data);
    if (!jobs.length) {
      this.state.jobsCursor = 0;
      return;
    }
    this.state.jobsCursor = Math.min(jobs.length - 1, Math.max(0, this.state.jobsCursor + delta));
  }

  scrollBy(field, delta) {
    const screen = field === "detailScroll" ? "detail" : "job";
    const max = this.maxScroll(screen);
    this.state[field] = Math.min(max, Math.max(0, (Number(this.state[field]) || 0) + delta));
  }

  scrollModal(delta) {
    const max = this.modalMaxScroll();
    const modal = this.state.modal;
    if (!modal) return;
    modal.scroll = Math.min(max, Math.max(0, (Number(modal.scroll) || 0) + delta));
  }

  cycleRealm(step) {
    const index = REALMS.indexOf(this.state.realm);
    this.state.realm = REALMS[(index + step + REALMS.length) % REALMS.length];
    this.state.cursor = 0;
  }

  move(key, char) {
    const delta = key === "up" || char === "k" ? -1
      : key === "down" || char === "j" ? 1
      : key === "pageup" ? -5
      : key === "pagedown" ? 5
      : key === "home" ? -100000
      : key === "end" ? 100000 : 0;
    if (!delta) return;
    if (this.state.screen === "list") this.moveCursor(delta);
    else if (this.state.screen === "detail") this.scrollBy("detailScroll", delta);
    else if (this.state.screen === "jobs") this.moveJobs(delta);
    else if (this.state.screen === "job") this.scrollBy("jobScroll", delta);
  }

  handleListKey(key, char) {
    const accounts = realmAccounts(this.state.data, this.state.realm);
    const current = accounts[this.state.cursor];
    if (char === " ") {
      if (current) {
        if (this.state.selected.has(current.id)) this.state.selected.delete(current.id);
        else this.state.selected.add(current.id);
      }
      return {};
    }
    if (key === "enter") {
      if (current) {
        this.state.detailId = current.id;
        this.state.detailScroll = 0;
        this.state.screen = "detail";
      }
      return {};
    }
    if (char === "x") {
      this.openActionMenu(this.targetsForList());
      return {};
    }
    if (char === "p") {
      this.openPauseConfirm(this.targetsForList());
      return {};
    }
    if (char === "s") {
      this.openScheduleConfirm();
      return {};
    }
    if (char === "t") {
      this.state.jobsCursor = 0;
      this.state.screen = "jobs";
      return {};
    }
    if (char === "l") {
      if (this.requireBackend()) this.state.modal = { type: "loginPick", cursor: 0 };
      return {};
    }
    return {};
  }

  handleDetailKey(key, char) {
    const row = mergeAccounts(this.state.data).find(item => item.id === this.state.detailId);
    if (key === "escape" || key === "backspace" || char === "b") {
      this.state.screen = "list";
      return {};
    }
    if (char === "l" && row) {
      this.openReloginConfirm(row);
      return {};
    }
    if (char === "x" && row) {
      this.openActionMenu([row]);
      return {};
    }
    if (char === "p" && row) {
      this.openPauseConfirm([row]);
      return {};
    }
    if (char === "t") {
      this.state.jobsCursor = 0;
      this.state.screen = "jobs";
      return {};
    }
    return {};
  }

  handleJobsKey(key, char) {
    const jobs = jobsOf(this.state.data);
    const job = jobs[this.state.jobsCursor];
    if (key === "escape" || key === "backspace" || char === "b") {
      this.state.screen = "list";
      return {};
    }
    if (key === "enter" && job) {
      this.state.jobId = job.id;
      this.state.jobScroll = 0;
      this.state.screen = "job";
      return {};
    }
    if (char === "m" && job) {
      this.openRetryConfirm(job);
      return {};
    }
    return {};
  }

  handleJobKey(key, char) {
    const job = jobsOf(this.state.data).find(item => item.id === this.state.jobId);
    if (key === "escape" || key === "backspace" || char === "b") {
      this.state.screen = "jobs";
      return {};
    }
    if (char === "m" && job) {
      this.openRetryConfirm(job);
      return {};
    }
    return {};
  }

  handleScreenKey(key, char) {
    if (this.state.screen === "list") return this.handleListKey(key, char);
    if (this.state.screen === "detail") return this.handleDetailKey(key, char);
    if (this.state.screen === "jobs") return this.handleJobsKey(key, char);
    if (this.state.screen === "job") return this.handleJobKey(key, char);
    return {};
  }

  handleModalKey(key, char) {
    const modal = this.state.modal;
    if (!modal) return {};
    if (char === "q" && modal.type !== "confirm" && modal.type !== "taskInput") return { quit: true, code: 0 };
    if (modal.type === "confirm") {
      if (modal.running || this.busy) return {};
      if (char === "y" || char === "Y") {
        this.executeConfirm();
        return {};
      }
      this.state.modal = null;
      this.setMessage(text(this.locale, "tui.confirm.cancelled"), "warn");
      return {};
    }
    if (modal.type === "help") {
      if (key === "escape" || key === "enter" || char === "?") {
        this.state.modal = null;
        return {};
      }
      if (["up", "down", "pageup", "pagedown", "home", "end"].includes(key) || char === "k" || char === "j") {
        const delta = key === "up" || char === "k" ? -1 : key === "down" || char === "j" ? 1 : key === "pageup" ? -5 : key === "pagedown" ? 5 : key === "home" ? -100000 : 100000;
        this.scrollModal(delta);
      }
      return {};
    }
    if (modal.type === "actionMenu") {
      if (key === "escape") {
        this.state.modal = null;
        return {};
      }
      if (key === "up" || char === "k") modal.cursor = Math.max(0, modal.cursor - 1);
      else if (key === "down" || char === "j") modal.cursor = Math.min(ACTIONS.length - 1, modal.cursor + 1);
      else if (key === "enter") {
        const action = ACTIONS[modal.cursor];
        const all = mergeAccounts(this.state.data);
        const rows = modal.targets.map(id => all.find(row => row.id === id) || { id, name: text(this.locale, "tui.label.unknownAccount"), realm: "cn" });
        if (action === "task") this.state.modal = { type: "taskInput", targets: rows.map(row => row.id), value: "", error: null };
        else this.state.modal = this.runConfirm(rows, action, null);
      }
      return {};
    }
    if (modal.type === "taskInput") {
      if (key === "escape") {
        this.state.modal = null;
        return {};
      }
      if (key === "enter") {
        if (!modal.value) modal.error = text(this.locale, "tui.taskInput.empty");
        else if (!TASK_CODE.test(modal.value)) modal.error = text(this.locale, "tui.taskInput.invalid");
        else {
          const all = mergeAccounts(this.state.data);
          const rows = modal.targets.map(id => all.find(row => row.id === id) || { id, name: text(this.locale, "tui.label.unknownAccount"), realm: "cn" });
          this.state.modal = this.runConfirm(rows, "task", modal.value);
        }
        return {};
      }
      if (key === "backspace") {
        modal.value = modal.value.slice(0, -1);
        modal.error = null;
        return {};
      }
      if (char !== null && /^[A-Za-z0-9_.-]$/.test(char) && modal.value.length < 80) {
        modal.value += char;
        modal.error = null;
      }
      return {};
    }
    if (modal.type === "loginPick") {
      if (key === "escape") {
        this.state.modal = null;
        return {};
      }
      if (key === "up" || char === "k") modal.cursor = 0;
      else if (key === "down" || char === "j") modal.cursor = 1;
      else if (key === "enter") this.state.modal = this.loginConfirm(modal.cursor === 0 ? "cn" : "intl");
      return {};
    }
    return {};
  }

  handleKey(rawKey) {
    if (this.disposed) return {};
    const key = normalizeKey(rawKey);
    if (key === "ctrl-c") return { quit: true, code: 130 };
    const char = key.startsWith("char:") ? key.slice(5) : null;
    this.state.message = null;
    if (this.state.modal) {
      const result = this.handleModalKey(key, char);
      if (!result.quit) {
        this.clampAll();
        this.render();
      }
      return result;
    }
    let result = {};
    if (char === "q") result = { quit: true, code: 0 };
    else if (char === "?") {
      this.state.modal = { type: "help", scroll: 0 };
    } else if (char === "r") {
      this.load();
    } else if (["up", "down", "pageup", "pagedown", "home", "end"].includes(key) || char === "k" || char === "j") {
      this.move(key, char);
    } else if (key === "tab") this.cycleRealm(1);
    else if (key === "shift-tab") this.cycleRealm(-1);
    else result = this.handleScreenKey(key, char);
    if (!result.quit) {
      this.clampAll();
      this.render();
    }
    return result;
  }
}

function normalizeKey(rawKey) {
  const value = String(rawKey ?? "");
  if (value === "space" || value === " ") return "char: ";
  if (value.length === 1 && value >= " " && value !== "\x7f") return `char:${value}`;
  return value;
}

function withTimeout(promise, ms, onTimeout) {
  if (!ms || ms <= 0) return Promise.resolve(promise);
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(onTimeout()), ms);
  });
  return Promise.race([Promise.resolve(promise).finally(() => clearTimeout(timer)), timeout]);
}

export async function createLiveService(locale = envLocale()) {
  const { serviceRequest } = await import("./index.mjs");
  const call = (path, body) => serviceRequest(path, body, locale);
  return {
    status: () => call("/api/status"),
    board: () => call("/api/board"),
    run: (actions, accounts, task) => call("/api/run", {
      actions,
      ...(Array.isArray(accounts) && accounts.length ? { accounts } : {}),
      ...(task ? { task } : {})
    }),
    retry: id => call("/api/retry", { id }),
    login: realm => call("/api/login", { realm }),
    relogin: (realm, account, noOpen) => call("/api/relogin", { realm, account, noOpen }),
    config: changes => call("/api/config", changes)
  };
}

export async function runTui({
  args = [],
  locale = envLocale(),
  stdin = process.stdin,
  stdout = process.stdout,
  stderr = process.stderr,
  service = null,
  refreshMs = REFRESH_MS,
  timeoutMs = 8000,
  now = Date.now,
  proc = process,
  exit = code => process.exit(code),
  tty = null
} = {}) {
  const list = Array.isArray(args) ? args : [];
  if (list.includes("--help") || list.includes("-h")) {
    stdout.write(`${tuiHelpLines(locale).join("\n")}\n`);
    return 0;
  }
  if (list.length) {
    stderr.write(`${text(locale, "tui.usage.badArg", { arg: sanitizeText(list[0]) })}\n`);
    return 2;
  }
  const interactive = tty === null ? Boolean(stdin.isTTY && stdout.isTTY) : Boolean(tty);
  if (!interactive) {
    stderr.write(`${text(locale, "tui.terminal.required")}\n`);
    return 1;
  }
  let live = service;
  if (!live) {
    try { live = await createLiveService(locale); }
    catch (error) {
      stderr.write(`${text(locale, "tui.error.actionFailed", { message: sanitizeText(error?.message || error) })}\n`);
      return 1;
    }
  }

  let restored = false;
  let finished = false;
  let resolveDone;
  const done = new Promise(resolve => { resolveDone = resolve; });
  let refreshTimer = null;
  let escTimer = null;
  let pending = "";
  const cleanup = [];

  const getSize = () => ({ cols: Number(stdout.columns) || 80, rows: Number(stdout.rows) || 24 });
  const controller = new TuiController({
    service: live,
    locale,
    now,
    size: getSize,
    timeoutMs,
    onRender: lines => { stdout.write(`\x1b[H${lines.join("\r\n")}\x1b[0J`); }
  });

  const restore = () => {
    if (restored) return;
    restored = true;
    if (escTimer) { clearTimeout(escTimer); escTimer = null; }
    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
    for (const off of cleanup.splice(0)) { try { off(); } catch {} }
    try { stdin.removeListener("data", onData); } catch {}
    try { stdin.removeListener("end", onEnd); } catch {}
    try { stdout.removeListener("resize", onResize); } catch {}
    try { stdin.setRawMode?.(false); } catch {}
    try { stdin.pause?.(); } catch {}
    try { stdout.write(RESTORE_SCREEN); } catch {}
  };

  const finish = (code, { force = false } = {}) => {
    if (finished) return;
    finished = true;
    restore();
    resolveDone(code);
    if (force) { try { exit(code); } catch {} }
  };

  const crash = error => {
    if (finished) return;
    try { stderr.write(`${text(locale, "tui.error.crash", { message: sanitizeText(error?.message || error) })}\n`); } catch {}
    finish(1, { force: true });
  };

  const emit = key => {
    if (finished) return;
    try {
      const result = controller.handleKey(key);
      if (result?.quit) finish(result.code ?? 0, { force: (result.code ?? 0) !== 0 });
    } catch (error) {
      crash(error);
    }
  };

  const drain = () => {
    while (pending.length) {
      if (pending[0] === "\x1b") {
        if (pending.length === 1) {
          if (!escTimer) {
            const snapshot = pending;
            escTimer = setTimeout(() => { escTimer = null; if (pending === snapshot) { pending = ""; emit("escape"); } }, ESC_TIMEOUT_MS);
          }
          return;
        }
        if (!["[", "O"].includes(pending[1])) {
          pending = pending.slice(1);
          emit("escape");
          continue;
        }
        const sequences = [
          ["[A", "up"], ["[B", "down"], ["[C", "right"], ["[D", "left"],
          ["OA", "up"], ["OB", "down"], ["OC", "right"], ["OD", "left"],
          ["[Z", "shift-tab"], ["[5~", "pageup"], ["[6~", "pagedown"],
          ["[H", "home"], ["[F", "end"], ["[1~", "home"], ["[4~", "end"], ["[7~", "home"], ["[8~", "end"]
        ];
        let matched = null;
        for (const [sequence, name] of sequences) if (pending.slice(1).startsWith(sequence)) { matched = { sequence, name }; break; }
        if (matched) {
          pending = pending.slice(1 + matched.sequence.length);
          emit(matched.name);
          continue;
        }
        const csi = /^\x1b\[[0-9;?]*[ -/]*[@-~]/.exec(pending);
        if (csi) { pending = pending.slice(csi[0].length); continue; }
        if (pending.length < 8) {
          if (!escTimer) {
            const snapshot = pending;
            escTimer = setTimeout(() => { escTimer = null; if (pending === snapshot) { pending = ""; emit("escape"); } }, ESC_TIMEOUT_MS);
          }
          return;
        }
        pending = pending.slice(1);
        emit("escape");
        continue;
      }
      if (pending[0] === "\x03") { pending = pending.slice(1); emit("ctrl-c"); continue; }
      if (pending[0] === "\r") { pending = pending.slice(1); if (pending[0] === "\n") pending = pending.slice(1); emit("enter"); continue; }
      if (pending[0] === "\n") { pending = pending.slice(1); emit("enter"); continue; }
      if (pending[0] === "\t") { pending = pending.slice(1); emit("tab"); continue; }
      if (pending[0] === "\x7f" || pending[0] === "\b") { pending = pending.slice(1); emit("backspace"); continue; }
      const code = pending.codePointAt(0);
      const chr = String.fromCodePoint(code);
      pending = pending.slice(chr.length);
      if (code >= 32) emit(`char:${chr}`);
    }
  };

  const onData = chunk => {
    if (finished) return;
    if (escTimer) { clearTimeout(escTimer); escTimer = null; }
    pending += typeof chunk === "string" ? chunk : String(chunk);
    try { drain(); } catch (error) { crash(error); }
  };
  const onEnd = () => finish(0);
  const onResize = () => {
    try { controller.clampAll(); controller.render(); } catch (error) { crash(error); }
  };
  const onSigint = () => finish(130, { force: true });
  const onSigterm = () => finish(143, { force: true });
  const onUncaught = error => crash(error);
  const onUnhandled = reason => crash(reason);
  const onExit = () => { if (!restored) restore(); };

  try {
    proc.on("SIGINT", onSigint);
    proc.on("SIGTERM", onSigterm);
    proc.on("uncaughtException", onUncaught);
    proc.on("unhandledRejection", onUnhandled);
    proc.on("exit", onExit);
    cleanup.push(() => proc.removeListener("SIGINT", onSigint));
    cleanup.push(() => proc.removeListener("SIGTERM", onSigterm));
    cleanup.push(() => proc.removeListener("uncaughtException", onUncaught));
    cleanup.push(() => proc.removeListener("unhandledRejection", onUnhandled));
    cleanup.push(() => proc.removeListener("exit", onExit));
    if (typeof stdin.setRawMode === "function") stdin.setRawMode(true);
    stdin.resume?.();
    stdin.setEncoding?.("utf8");
    stdin.on("data", onData);
    stdin.on("end", onEnd);
    if (typeof stdout.on === "function") stdout.on("resize", onResize);
    else {
      proc.on("SIGWINCH", onResize);
      cleanup.push(() => proc.removeListener("SIGWINCH", onResize));
    }
    stdout.write(ENTER_SCREEN);
    onResize();
    controller.load().catch(crash);
    if (refreshMs > 0) {
      refreshTimer = setInterval(() => {
        if (!finished && !controller.loadPromise) controller.load().catch(crash);
      }, refreshMs);
      refreshTimer.unref?.();
    }
  } catch (error) {
    crash(error);
  }
  return done;
}
