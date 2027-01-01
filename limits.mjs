// 模型限额: besides credits, a model can have its own token allowance per
// account, and the window is not the same for every model: WorkBuddy AI's
// deepseek-v4.1-flash resets about every 24 hours, kimi-k3.2-flash every 5.
// WorkBuddy doesn't say how much is left; it answers a request on a spent
// model with HTTP 429, code 6004, and names when the window resets:
//   cn   「您的使用量已超出频率限制，将在 2026-11-09 00:14:03 UTC+8 重置…」
//   intl "... your usage will reset at 2026-09-19 18:29:03 UTC+8 ..."
// The stamp is in the offset the body names (UTC+8, UTC+05:30, GMT-5). A
// body that names no readable offset cannot be placed and is not taken as a
// reset, rather than guessing +8 and being hours off.
// A model short of capacity answers HTTP 429 too, code 6020, with a queue:
//   {"msg":"queue.waiting.title","data":{"queue_position":907,"queue_size":908,
//    "retry_after":40,"estimated_wait":4535}}   (seconds; a long queue's size is "999+")
// That stops an enterprise account as well, however much allowance it has.
//
// We don't ask: no "Hi" probe is sent. A real chat request that WorkBuddy
// refuses with 6004 or 6020 is recorded instead, and the board only reads
// those observations.

const MINUTE = 60_000, HOUR = 60 * MINUTE;

// The UTC offset a refusal spells out right after its reset stamp, in
// minutes: "UTC+8", "UTC+05:30", "GMT-5". An offset elsewhere in the message
// is not this stamp's, and a malformed one ("UTC+05:xx", "UTC+05:",
// "UTC+05:300") is not read as UTC+05. null when none can be read, which is
// not the same as +08:00.
function windowOffset(rest) {
  const m = /^(?:\s*[,，])?\s*(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::(\d{2}))?(?![\w:+-]|\.\d)/i.exec(String(rest ?? ""));
  if (!m) return null;
  const hours = Number(m[2]), minutes = Number(m[3] ?? 0);
  if (hours > 14 || minutes > 59 || hours * 60 + minutes > 14 * 60) return null;
  const min = hours * 60 + minutes;
  return m[1] === "-" ? -min : min;
}

// The instant a refusal names, or null when it names none, names no UTC/GMT
// offset right after the stamp, or names a date or time that doesn't exist.
// WorkBuddy AI says "reset at …" and the China build "将在 … 重置", both with
// the same stamp followed by the offset.
export function parseReset(text) {
  const s = String(text ?? "");
  const at = /reset at (\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s)
    || /将在\s*(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s);
  if (!at) return null;
  const offset = windowOffset(s.slice(at.index + at[0].length));
  if (offset === null) return null;
  const [y, mo, d, h, mi, se] = at.slice(1).map(Number);
  if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || se > 59) return null;
  const stamp = Date.UTC(y, mo - 1, d, h, mi, se);
  const date = new Date(stamp);
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d
    || date.getUTCHours() !== h || date.getUTCMinutes() !== mi || date.getUTCSeconds() !== se) return null;
  return stamp - offset * MINUTE;
}

// Record a real refusal: a spent model (6004, with its reset time when the
// body names one) or a queued one (6020). A 6004 without a readable reset
// still says the model is limited, so that much is kept — never a made-up
// 24-hour reset; a later real success clears it. A plain 429 is a rate limit
// on the request, not a model limit, and is left alone.
export function note(memory, model, payload, now = Date.now()) {
  if (!memory || !model || !payload || typeof payload !== "object") return false;
  const code = Number(payload.code), msg = payload.msg || payload.message || "";
  if (code === 6020 || /queue\.waiting/.test(msg)) {
    const q = payload.data || {};
    memory[model] = { checked: now, queued: { position: Number(q.queue_position) || 0, size: /^\d+$/.test(String(q.queue_size ?? "")) ? Number(q.queue_size) : String(q.queue_size ?? ""), wait: (Number(q.estimated_wait) || 0) * 1000 } };
    return true;
  }
  const resets = parseReset(msg);
  if (code === 6004 || resets) {
    // Keep a reset already known to be ahead when the new refusal names none.
    const known = memory[model]?.resets > now ? memory[model].resets : 0;
    memory[model] = resets ? { checked: now, resets } : known ? { checked: now, resets: known } : { checked: now, limited: true };
    return true;
  }
  return false;
}

// A model that just answered is not limited; drop an older refusal.
export function forget(memory, model) {
  if (memory && model) delete memory[model];
}

// routingRefusals reads one of Magpie's routing trace lines: a 429 quota rest
// whose time is the vendor's own ("by":"resets") names the account and model
// the official plugin was refused for, and a later 200 from that account
// clears it. A rate/cooldown rest, or a rest Magpie guessed or took from a
// window estimate, is not the vendor's word and is left alone.
export function routingRefusals(event) {
  const provider = event?.provider;
  if (provider !== "workbuddy" && provider !== "workbuddy-ai") return [];
  const named = new Map();
  const ambiguous = new Set();
  for (const o of [...(Array.isArray(event?.order) ? event.order : []), ...(Array.isArray(event?.left) ? event.left : [])]) {
    if (o?.provider !== undefined && o.provider !== provider) continue;
    if (typeof o?.id !== "string" || typeof o?.who !== "string") continue;
    if (ambiguous.has(o.id)) continue;
    const was = named.get(o.id);
    if (was === undefined) named.set(o.id, o.who);
    else if (was.toLowerCase() !== o.who.toLowerCase()) { named.delete(o.id); ambiguous.add(o.id); }
  }
  const out = [];
  for (const t of Array.isArray(event?.tries) ? event.tries : []) {
    if (!t || (t.provider && t.provider !== provider)) continue;
    const model = typeof t.model === "string" ? t.model : "";
    if (!model) continue;
    const rest = t.rest && typeof t.rest === "object" ? t.rest : null;
    const key = typeof rest?.key === "string" ? rest.key : "";
    const prefix = `${provider}@`, slash = key.lastIndexOf("/");
    const keyed = key.startsWith(prefix) && slash > prefix.length ? key.slice(prefix.length, slash) : "";
    const ordered = named.get(t.id);
    if (ordered && keyed && ordered.toLowerCase() !== keyed.toLowerCase()) continue;
    const account = ordered || keyed;
    if (!account) continue;
    const time = Date.parse(t.start ?? event?.time) || 0;
    if (Number(t.status) === 200) { out.push({ provider, account, model, ok: true, at: time }); continue; }
    if (Number(t.status) !== 429 || rest?.why !== "quota" || rest?.by !== "resets") continue;
    const until = Date.parse(typeof rest.until === "string" ? rest.until : "");
    if (!(until > 0)) continue;
    out.push({ provider, account, model, until, at: time });
  }
  return out;
}

// memory: { [model]: { checked, resets?, limited?, queued? } }, filled by
// note() from real refusals and kept between board refreshes. Returns the
// models spent right now, { model, resets }, then those known to be limited
// without a readable reset, { model, limited: true }, then those found
// queued, { model, queued: { position, size, at, until } }, shown until the
// wait they were told is up. Entries whose reset and queue have passed are
// dropped as they are read; a limited entry with no reset is kept until a
// real success clears it.
const MIN_QUEUE = 10 * 60_000;
const until = m => m.checked + Math.max(m.queued.wait || 0, MIN_QUEUE);
export function limits(memory = {}, now = Date.now()) {
  for (const [model, m] of Object.entries(memory)) if (!(m.resets > now) && !(m.queued && until(m) > now) && !m.limited) delete memory[model];
  const spent = Object.entries(memory).filter(([, m]) => m.resets > now).map(([model, m]) => ({ model, resets: m.resets })).sort((a, b) => a.resets - b.resets);
  const limited = Object.entries(memory).filter(([, m]) => m.limited && !(m.resets > now) && !m.queued).map(([model]) => ({ model, limited: true })).sort((a, b) => a.model.localeCompare(b.model));
  const queued = Object.entries(memory).filter(([, m]) => m.queued && until(m) > now)
    .map(([model, m]) => ({ model, queued: { position: m.queued.position, size: m.queued.size, at: m.checked, until: until(m) } })).sort((a, b) => a.queued.until - b.queued.until);
  return [...spent, ...limited, ...queued];
}
