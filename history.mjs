// Credit history (积分流水): the account's grants, each named by what gave it.
// WorkBuddy keeps every grant as its own package row (see summarize), with
// when it was made and how much. Use its grant reason when available, then
// match a credited amount and time in the run log or Magpie's check-in.
const round = n => Math.round(n * 100) / 100;
const near = 5 * 60_000;
const beijingDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" });
const modules = new Map([
  ["每日签到", "checkin"], ["Buddy 加油站签到", "checkin"], ["成长任务", "growth"],
  ["运营活动", "campaign"], ["活动发放", "campaign"], ["官方活动发放", "campaign"],
  ["猫猫旅行", "travel"], ["连登福利", "streak"], ["连登奖励", "streak"], ["每日活跃奖励", "active"]
]);
const genericActivityReasons = new Set(["活动发放", "Campaign gift"]);

const sources = [
  [/^猫猫归来：已领取/, "猫猫旅行"],
  [/：已领奖，/, "成长任务"],
  [/签到：\+/, "每日签到"],
  [/^新手礼包：已领取/, "新手礼包"],
  [/^(官方|活动)补偿：已领取/, "活动补偿"],
  [/^成长抽奖 \d+\/\d+：(?:\{"prize_name":")?\+?\d+(?:\.\d+)?\s*积分(?:"|$)/, "成长抽奖"]
];
const amountOf = message => { const m = String(message).match(/([\d.]+)\s*积分/); return m ? Number(m[1]) : null; };

export function sourceOf(grant, logs, signed) {
  let best = null;
  for (const log of logs) {
    const t = Date.parse(log.at), gap = Math.min(Math.abs(t - grant.at), grant.start ? Math.abs(t - grant.start) : Infinity);
    if (!(gap <= near)) continue;
    const hit = sources.find(([pattern]) => pattern.test(log.message));
    if (!hit || amountOf(log.message) !== grant.credit) continue;
    if (!best || gap < best.gap) best = { gap, label: hit[1] };
  }
  if (best) return best.label;
  if (signed?.credit === grant.credit && Math.abs(signed.at - grant.at) <= near) return "每日签到";
  return "";
}

// The board's share: the grants of the last seven calendar days (Beijing's,
// today included: the same days the usage total covers), newest first, what
// each came from, their total by source, and what was used meanwhile.
// A reasonless 30/50 Bonus Pack is the existing WorkBuddy AI daily-reward
// heuristic. The two generic campaign labels also keep the compatibility
// marker used by the status panel, but a known module takes precedence.
export const reward = (g, realm) => realm === "intl" && /^Bonus Pack$/i.test(String(g.name || "").trim()) && [30, 50].includes(g.credit);

export function ledger(balance, usage, logs, signed, now = Date.now(), days = 7, realm = "cn") {
  const midnight = t => Date.parse(`${beijingDay.format(t)}T00:00:00+08:00`);
  const since = midnight(now - (days - 1) * 86400_000), start = midnight(now);
  const earned = { day: beijingDay.format(now), total: 0, modules: {} };
  const entries = (balance?.grants || []).filter(g => g.at >= since).map(({ grantReason, ...grant }) => {
    const recorded = sourceOf(grant, logs, signed);
    const activityReward = !recorded && (!grantReason || genericActivityReasons.has(grantReason)) && reward(grant, realm);
    const source = grantReason || recorded || (activityReward ? "每日活跃奖励" : "来源未确认");
    if (grant.at >= start && grant.at <= now) {
      // The growth program covers multiple modules; only those with matched
      // task or travel logs can be split out of Other. Keep the ledger label.
      const matchedGrowth = grantReason === "成长计划奖励" && (recorded === "成长任务" || recorded === "猫猫旅行");
      const group = modules.get(matchedGrowth ? recorded : source) || (activityReward ? "active" : "other");
      earned.total = round(earned.total + grant.credit);
      earned.modules[group] = round((earned.modules[group] || 0) + grant.credit);
    }
    return { ...grant, source, ...(grantReason && activityReward ? { activityReward } : {}) };
  });
  const bySource = new Map();
  for (const e of entries) bySource.set(e.source, round((bySource.get(e.source) || 0) + e.credit));
  return {
    gained: round(entries.reduce((s, e) => s + e.credit, 0)), used: round(usage?.credit || 0),
    sources: [...bySource].sort((a, b) => b[1] - a[1]), entries: entries.slice(0, 40), earned
  };
}
