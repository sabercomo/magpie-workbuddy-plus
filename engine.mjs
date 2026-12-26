import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { calendar } from "./storage.mjs";
import { specs, unreachable, buildEvent, buildEvents, growthTasks, miniProgram, dynamicExpert } from "./events.mjs";
import { subscribeStatusPath, UpstreamError } from "./client.mjs";
import { dropped } from "./network.mjs";
import { fallback, pickModel, webActivity } from "./webagent.mjs";
import { campaign } from "./campaign.mjs";
import { createSkillShare, skillShareEvents } from "./skills.mjs";
import { error as i18nError, legacy, cleanParams, ref, text } from "./i18n.mjs";

export const actions = ["all", "activity", "tasks", "sweep", "task", "travel", "buddy", "bonus", "compensation", "night", "web", "inspect"];

const finderFollow = "wb_finder_follow";

// A round whose every failure was a rate limit is deferred, not failed.
function roundError(message, errors, counts, info) {
  const e = new Error(message);
  if (info) { e.msgId = info.msgId; e.msgParams = cleanParams(info.msgParams); }
  e.limited = errors.length > 0 && errors.every(x => x.limited);
  if (counts?.succeeded && counts.failed) {
    e.partial = true;
    e.counts = counts;
  }
  return e;
}

// Whole days between two YYYY-MM-DD stamps, for a failure streak that spans days.
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export async function perform(action, client, context) {
  const { account, config, state, log, checkpoint } = context;
  const say = (id, params, level = "info") => {
    const msgParams = cleanParams(params);
    const message = text("zh", id, msgParams);
    log(message, level, { msgId: id, msgParams });
    return message;
  };
  const outcomeOf = e => e.partial ? ref("engine.outcomePartial") : e.limited ? ref("engine.outcomeLimited") : ref("engine.outcomeFailed");
  const WHY_KEY = { "设置指定": "setting", "当前免费": "free", "没有免费模型": "noFree", "备用": "fallback" };
  const actionRef = name => ["all", "activity", "tasks", "sweep", "task", "travel", "buddy", "compensation", "bonus", "night", "web", "inspect"].includes(name) ? ref(`action.${name}`) : name;
  const runCampaign = options => campaign(client, {
    poll: context.campaignPoll ?? 3000, sleep: context.campaignSleep ?? delay, observe: context.observeCampaign, ...options
  });
  const today = () => calendar(new Date(), config.timezone).day;
  const reportKey = code => `${account.id}:${code}:${today()}`;
  const daily = async (name, run) => {
    const key = `${account.id}:${name}`;
    if (state.daily[key] === today()) { say("engine.dailyDone", { name: name === "activity" ? ref("action.activity") : name === "web" ? ref("label.webSession") : name }); return { skipped: true }; }
    const result = await run();
    state.daily[key] = today();
    checkpoint();
    return result;
  };
  const intl = account.realm === "intl";
  if (account.enterprise) { say("engine.enterpriseNoGrowth"); return { skipped: true, reason: "enterprise" }; }
  // The mini program's own tasks are listed, accepted and claimed only as
  // a mini-program client; `mp` asks that way.
  const as = mp => mp ? { extra: miniProgram } : {};
  // Like the official Growth Plan, verify WeChat subscriptions before reading
  // the list. This can advance upstream progress: never run on read-only views.
  const verifySubscription = async () => {
    if (account.realm !== "cn") return;
    try { await client.request(subscribeStatusPath, as(true)); }
    catch (e) {
      if (e.restricted || e.limited || dropped(e) || context.signal?.aborted) throw e;
      say("engine.followCheckFailed");
    }
  };
  const tasks = async mp => {
    const result = await client.request("/v2/activity/growth/tasks", as(mp));
    if (!Array.isArray(result?.tasks)) throw i18nError("board.growthMissingTasks");
    return growthTasks(result.tasks).map(t => mp ? { ...t, mp: true } : t);
  };
  const claim = async task => {
    const path = `/activity/growth/tasks/${encodeURIComponent(task.task_code)}/claim`;
    let got;
    try { got = await client.request(path, { body: {}, ...as(task.mp) }); }
    // Some mini-program tasks are claimed the ordinary way instead.
    catch (e) { if (!task.mp || e.status !== 400) throw e; got = await client.request(path, { body: {} }); }
    say("engine.rewardClaimed", { title: task.title || task.task_code, credit: got?.credit ?? 0, energy: got?.energy ?? 0 });
    return got;
  };
  const completed = task => task.accept_status === "completed" || (task.progress?.target > 0 && task.progress.current >= task.progress.target);
  // Sharing a skill is counted only after a real share channel exists. Keep
  // that channel for the day so a retry reports the same receipt, not a new channel.
  const shareSkill = async task => {
    const key = `${account.id}:skill_share:${today()}`;
    let share = state.shares?.[key];
    if (!share?.channelId) {
      share = await createSkillShare(client, account);
      state.shares ||= {};
      state.shares[key] = share;
      checkpoint();
      say("engine.shareWaiting");
    }
    await client.report(skillShareEvents(share), "desktop");
    for (let attempt = 0; attempt < 4; attempt++) {
      await delay(context.pollDelay ?? 3000, undefined, { signal: context.signal });
      const updated = (await tasks()).find(t => t.task_code === "skill_share");
      if (!updated) throw i18nError("engine.shareDisappeared");
      if (updated.accept_status === "claimed") {
        delete state.shares[key];
        checkpoint();
        return "done";
      }
      if (completed(updated)) {
        await claim(updated);
        delete state.shares[key];
        checkpoint();
        return "claimed";
      }
    }
    say("engine.shareNotCredited");
    return "open";
  };
  const progress = async task => {
    const code = task.task_code;
    if (task.accept_status === "claimed") return "done";
    if (completed(task)) return claim(task).then(() => "claimed");
    // What only a person can do (a donation, following an account, WorkBuddy
    // AI's client-only tasks) is left alone and not listed; it is still
    // claimed above once its progress is there. A task not known yet is
    // listed for a person, as before.
    if (task.intl || task.locked === true || unreachable.has(code)) return "skip";
    if (code === finderFollow) return "open";
    if (code === "skill_share" && config.skillShare === false && action !== "task") {
      say("engine.shareOff");
      return "skip";
    }
    let spec = specs[code];
    if (!spec) {
      // A new expert task names its real id in jump_url; use it instead of
      // waiting for this build's static table to catch up.
      const expert = dynamicExpert(task);
      if (expert) {
        spec = { kind: "expert", expert };
        say("engine.expertRecognized", { title: task.title || code });
      }
    }
    if (!spec) { say("engine.unsupportedTask", { title: task.title || code, url: task.jump_url || "" }); return "manual"; }
    if (spec.night) {
      const hour = calendar(new Date(), config.timezone).hour;
      if (hour >= 8 && hour < 23) { say("engine.nightWait"); return "open"; }
    }
    if (task.accept_status === "not_accepted" && task.task_type !== "auto") {
      let accepted;
      try { accepted = await client.request("/v2/activity/growth/tasks/accept", { body: { task_codes: [code] }, ...as(task.mp) }); }
      // The mini program's tasks open one after another, a day apart.
      catch (e) { if (!task.mp || e.limited || dropped(e)) throw e; say("engine.notAcceptable", { title: task.title || code, detail: legacy(e.message) }); return "open"; }
      const result = accepted?.results?.find(r => r.task_code === code);
      if (task.mp) {
        // An accept can answer OK without taking: read the task back.
        task = (await tasks(true)).find(t => t.task_code === code) || task;
        if (task.accept_status === "not_accepted") { say("engine.notAcceptable", { title: task.title || code, detail: result?.message ? legacy(result.message) : "" }); return "open"; }
        if (task.accept_status === "claimed") return "done";
        if (completed(task)) return claim(task).then(() => "claimed");
      }
      else if (!["accepted", "already_accepted"].includes(result?.status)) throw i18nError("engine.acceptFailed", { code, detail: result?.message || result?.status || ref("engine.missingAcceptReceipt") });
    }
    if (code === "skill_share") return shareSkill(task);
    // A mini-program task not yet counted has no progress to read; its own target stands in.
    const had = task.progress?.target > 0 ? task.progress : spec.target ? { current: 0, target: spec.target } : null;
    if (!had) throw i18nError("engine.missingProgress", { code });
    const key = reportKey(code);
    const amount = spec.night ? 1 : Math.max(0, had.target - had.current);
    const reporting = state.reports[key] || { sent: 0, total: amount, base: had.current };
    if (reporting.sent) say("engine.reportedToday", { title: task.title || code, count: reporting.sent });
    if (spec.pace && reporting.sent < reporting.total) say("engine.paceWait", { title: task.title || code, minutes: Math.ceil((reporting.total - reporting.sent) * (context.pace ?? spec.pace + 5000) / 60_000) });
    for (let i = reporting.sent; i < reporting.total; i++) {
      // Reports sent in a burst are counted, then rolled back: wait before each, the first too.
      if (spec.pace) await delay(context.pace ?? spec.pace + Math.random() * 10_000, undefined, { signal: context.signal });
      await client.report(buildEvents(account, spec, reporting.base + i), spec.via);
      reporting.sent = i + 1;
      state.reports[key] = reporting;
      checkpoint();
    }
    say("engine.reportedTotal", { title: task.title || code, count: reporting.sent });
    for (let attempt = 0; attempt < 3; attempt++) {
      const updated = (await tasks(task.mp)).find(t => t.task_code === code);
      if (!updated) throw i18nError("engine.progressDisappeared", { code });
      if (updated.accept_status === "claimed") return "done";
      if (completed(updated)) return claim(updated).then(() => "claimed");
      if (attempt < 2) await delay(context.pollDelay ?? 1500, undefined, { signal: context.signal });
      else say("engine.progressPending", { title: task.title || code, current: updated.progress?.current ?? 0, target: updated.progress?.target ?? had.target });
    }
    return "open";
  };

  const runTasks = async onlyNight => {
    const failures = [], errors = [];
    if (!onlyNight) await verifySubscription();
    const list = await tasks();
    // The mini program's tasks come only in its own list; each is done after the one before it.
    if (!intl && !onlyNight) {
      try { list.push(...(await tasks(true)).filter(t => !list.some(x => x.task_code === t.task_code)).sort((a, b) => String(a.task_code).localeCompare(String(b.task_code)))); }
      catch (e) { if (e.limited || dropped(e)) throw e; say("engine.miniListFailed", { detail: legacy(e.message) }); }
    }
    if (onlyNight && !list.some(t => t.task_code === "black_cat")) {
      say("engine.noNightTask");
      return { checked: 0, inactive: true };
    }
    // first_buddy unlocks acceptance of the other tasks and supplies the pet.
    list.sort((a, b) => Number(b.task_code === "first_buddy") - Number(a.task_code === "first_buddy"));
    const outcome = { claimed: 0, open: 0, manual: [], stopped: 0 };
    const stops = state.taskStops ||= {};
    for (const task of list) {
      if (onlyNight && task.task_code !== "black_cat") continue;
      const key = `${account.id}:${task.task_code}`, stop = stops[key];
      // A report the server keeps rejecting for its format is paused after
      // three days; a manual run still tries it.
      if (!onlyNight && context.trigger !== "manual" && stop?.days >= 3 && stop.last && daysBetween(stop.last, today()) <= 1) {
        say("engine.reportPaused", { title: task.title || task.task_code, days: stop.days });
        outcome.stopped++;
        continue;
      }
      try {
        const got = await progress(task);
        if (stop) { delete stops[key]; checkpoint(); }
        if (got === "manual") outcome.manual.push(task.title || task.task_code);
        else if (got in outcome) outcome[got]++;
      }
      catch (e) {
        if (e.restricted || dropped(e)) throw e;
        const failure = say("engine.taskFailed", { code: task.task_code, detail: legacy(e.message) }); failures.push(failure); errors.push(e);
        // Only a report format rejection counts; a network blip or a rate
        // limit must not pause a task for days.
        if (e.status === 400 && /\/v2\/report/.test(e.message)) {
          const day = today(), days = stop?.last === day ? stop.days : stop?.last && daysBetween(stop.last, day) === 1 ? stop.days + 1 : 1;
          stops[key] = { days, last: day, error: e.message.slice(0, 160) };
          checkpoint();
        }
      }
    }
    // Campaign tasks use their own portal contract; run what a mini-program
    // client can report, then claim whatever is ready.
    if (!intl && !onlyNight) {
      try {
        const got = await runCampaign({ includeApp: config.campaignApp === true });
        if (!got.tasks && !got.errors.length) say("engine.campaignNone");
        else {
          const items = [ref("engine.campaignDone", { count: got.ready }), ref("engine.campaignClaimed", { count: got.claimed, earned: got.earned })];
          if (got.pending) items.push(ref("engine.campaignPending", { count: got.pending }));
          if (got.manual) items.push(ref("engine.campaignManual", { count: got.manual }));
          if (got.appSkipped) items.push(ref("engine.campaignAppSkipped", { count: got.appSkipped }));
          say("engine.campaignSummary", { items });
        }
        for (const e of got.errors || []) say("engine.campaignError", { detail: legacy(e) });
      } catch (e) {
        if (e.restricted || dropped(e)) throw e;
        say("engine.campaignReadFailed", { detail: legacy(e.message) });
      }
    }
    if (failures.length) {
      const items = failures.map(item => legacy(item));
      throw roundError(text("zh", "engine.roundPartial", { items }), errors, {
        succeeded: list.length - failures.length,
        failed: failures.length,
        limited: errors.filter(e => e.limited).length,
        total: list.length
      }, { msgId: "engine.roundPartial", msgParams: { items } });
    }
    // The job row shows the last line, so it says what this run left undone.
    if (!onlyNight) {
      const items = [ref("engine.claimSummaryHead", { count: outcome.claimed })];
      if (outcome.open) items.push(ref("engine.claimOpen", { count: outcome.open }));
      if (outcome.manual.length) items.push(ref("engine.claimManual", { count: outcome.manual.length, items: outcome.manual }));
      if (outcome.stopped) items.push(ref("engine.claimStopped", { count: outcome.stopped }));
      say("engine.claimSummary", { items });
    }
    return { checked: list.length };
  };

  // One task picked from the board's task center: the same accept, report and
  // claim path as a full round, without touching the account's other tasks.
  const oneTask = async code => {
    if (!code) throw i18nError("engine.missingTaskCode");
    if (code === finderFollow || code === "wb_wechat_oa_subscribe_task") await verifySubscription();
    let task = (await tasks()).find(t => t.task_code === code);
    if (!task && !intl) {
      try { task = (await tasks(true)).find(t => t.task_code === code); }
      catch (e) { if (e.limited || dropped(e)) throw e; }
    }
    if (!task) throw i18nError("engine.taskNotInList", { code });
    const got = await progress(task);
    say("engine.singleStatus", { title: task.title || code, status: got === "claimed" ? ref("engine.singleClaimed") : got === "done" ? ref("engine.singleDone") : got === "manual" ? ref("engine.singleManual") : got === "skip" ? ref("engine.singleSkip") : ref("engine.singleOpen") });
    return { task: code, outcome: got };
  };

  // Claim-only sweep: accept pending tasks and claim what is already reached,
  // without sending any task's behavior reports or running its actions.
  const sweep = async () => {
    if (intl) { say("engine.intlNoSweep"); return { skipped: true, reason: "intl" }; }
    await verifySubscription();
    const merged = new Map();
    for (const task of await tasks()) merged.set(task.task_code, task);
    try {
      for (const task of await tasks(true)) if (!merged.has(task.task_code)) merged.set(task.task_code, task);
    } catch (e) {
      if (e.limited || dropped(e)) throw e;
      say("engine.miniListFailed", { detail: legacy(e.message) });
    }
    let accepted = 0, claimed = 0, credit = 0, energy = 0;
    const failures = [];
    for (const task of merged.values()) {
      if (task.locked === true || task.accept_status === "claimed") continue;
      try {
        if (task.accept_status === "not_accepted" && task.task_type !== "auto") {
          await client.request("/v2/activity/growth/tasks/accept", { body: { task_codes: [task.task_code] }, ...as(task.mp) });
          accepted++;
        }
        if (completed(task)) {
          const got = await claim(task);
          claimed++;
          credit += Number(got?.credit) || 0;
          energy += Number(got?.energy) || 0;
        }
      } catch (e) {
        if (e.restricted || dropped(e)) throw e;
        failures.push(text("zh", "engine.taskFailed", { code: task.task_code, detail: legacy(e.message) }));
        say("engine.sweepTaskFailed", { code: task.task_code, detail: legacy(e.message) });
      }
    }
    let campaigns;
    try {
      campaigns = await runCampaign({ execute: false });
      for (const e of campaigns.errors || []) {
        failures.push(text("zh", "engine.campaignFailure", { detail: legacy(e) }));
        say("engine.campaignSweepFailed", { detail: legacy(e) });
      }
    } catch (e) {
      if (e.restricted || dropped(e)) throw e;
      failures.push(text("zh", "engine.campaignFailure", { detail: legacy(e.message) }));
      say("engine.campaignSweepFailed", { detail: legacy(e.message) });
    }
    const campaignClaimed = campaigns?.claimed || 0, campaignCredit = campaigns?.earned || 0;
    {
      const items = [ref("engine.sweepAccepted", { accepted }), ref("engine.sweepClaimed", { count: claimed + campaignClaimed, credit: credit + campaignCredit, energy })];
      if (failures.length) items.push(ref("engine.sweepFailed", { count: failures.length }));
      say("engine.sweepSummary", { items });
    }
    if (failures.length) {
      const items = failures.map(item => legacy(item));
      throw roundError(text("zh", "engine.sweepHadFailures", { items }), [], {
        succeeded: accepted + claimed + campaignClaimed, failed: failures.length, limited: 0, total: accepted + claimed + campaignClaimed + failures.length
      }, { msgId: "engine.sweepHadFailures", msgParams: { items } });
    }
    return { accepted, claimed: claimed + campaignClaimed, credit: credit + campaignCredit, energy };
  };

  // WorkBuddy AI counts a chat to one of its own models.
  const report = () => daily("activity", async () => {
    await client.request("/v2/report", { body: [buildEvent(account.auth.uid, { kind: "chat", ...(intl ? { model: ["deepseek-v4.1-flash-sg", "Deepseek-V4.1-Flash"] } : {}) })] });
    const got = await client.request("/activity/growth/streak");
    if (!(got?.streak?.days > 0)) throw i18nError("engine.streakNotConfirmed");
    say("engine.activityEffective", { where: intl ? ref("label.realmIntl") : ref("label.realmCnShort"), days: got.streak.days });
    return got.streak;
  });
  const activity = report;
  // That lights WorkBuddy AI's streak but not its daily reward (30/50
  // credits), which takes a finished conversation on its web app: one a day,
  // in its own slot, on a model free right now when there is one. If that
  // model turns it down (its free allowance spent, say), DeepSeek-V4.1-Flash
  // runs it instead.
  const web = async () => {
    if (!intl) return { skipped: true, reason: "cn" };
    if (config.intlWeb === false) { say("engine.webOff"); return { skipped: true, reason: "off" }; }
    const paused = state.webPaused?.[account.id];
    if (paused?.day === today() && context.trigger !== "manual") {
      say("engine.webPaused", { detail: legacy(paused.message) });
      return { skipped: true, reason: "paused" };
    }
    return daily("web", async () => {
      const chosen = pickModel(context.models, config.intlWebModel);
      const reportCleanup = cleanup => {
        if (!cleanup) return;
        const missing = [!cleanup.stop && ref("engine.webCleanupStop"), cleanup.delete === false && ref("engine.webCleanupDelete")].filter(Boolean);
        if (missing.length) say("engine.webCleanupUnconfirmed", { missing });
      };
      const attempt = async model => {
        try {
          const got = await webActivity(client, { ...context.web, model });
          reportCleanup(got.cleanup);
          return got;
        } catch (e) {
          reportCleanup(e.webCleanup);
          if (e.code === 10034) {
            state.webPaused ||= {};
            state.webPaused[account.id] = { day: today(), at: new Date().toISOString(), message: e.message.slice(0, 240), ...(e.msgId ? { msgId: e.msgId, msgParams: e.msgParams } : {}) };
            checkpoint();
            say("engine.webMissingKey");
          }
          throw e;
        }
      };
      let got;
      try { got = await attempt(chosen.id); }
      catch (e) {
        if (!e.modelRefused || chosen.id === fallback) throw e;
        say("engine.webFallback", { model: chosen.id, detail: legacy(e.message), fallback });
        got = await attempt(fallback);
      }
      if (state.webPaused?.[account.id]) {
        delete state.webPaused[account.id];
        checkpoint();
      }
      const why = got.model === chosen.id ? chosen.why : "备用";
      say("engine.webDone", { model: got.model, why: why ? ref(`webagent.why.${WHY_KEY[why] || "fallback"}`) : "", seconds: Math.round(got.ms / 1000) });
      return got;
    });
  };
  // Growth energy opens Buddy blind boxes. It spends energy, so it only runs
  // when the board asks for it or the travel auto setting is on.
  const travelBase = "/activity/growth/buddy/travel";
  const safeToOpen = async status => {
    const travelState = status?.state;
    if (travelState === "idle") return true;
    // First-time opening can create a Buddy. A missing travel state alone
    // does not establish that there is no trip to protect.
    if (travelState == null || travelState === "") {
      const pet = (await client.request("/activity/growth/buddy/info"))?.buddy;
      if (pet === null || (typeof pet === "object" && !Array.isArray(pet) && Object.keys(pet).length === 0)) return true;
    }
    const reason = travelState === "traveling" ? ref("engine.traveling") : travelState === "arrived" ? ref("engine.travelArrived") : ref("engine.travelUnknown");
    say("engine.buddySkipped", { reason });
    return false;
  };
  const buddy = async (travelStatus) => {
    if (intl) return { skipped: true, reason: "intl" };
    const status = travelStatus === undefined ? await client.request(travelBase + "/status") : travelStatus;
    if (!await safeToOpen(status)) return { skipped: true, opened: 0 };
    const quota = await client.request("/v2/activity/growth/buddy/quota");
    const affordable = Math.max(0, Number(quota?.affordable) || 0);
    const maxOpen = Math.max(1, Number(quota?.max_open_count) || 1);
    if (affordable <= 0) { say("engine.buddyNoEnergy"); return { opened: 0 }; }
    const count = Math.min(affordable, maxOpen);
    // Quota is another round trip. Recheck the trip before spending energy.
    // The upstream open endpoint must still enforce its own atomic guard.
    if (!await safeToOpen(await client.request(travelBase + "/status"))) return { skipped: true, opened: 0 };
    const got = await client.request("/v2/activity/growth/buddy/open", { body: { count, client_token: randomUUID() } });
    const raw = got?.buddy || got?.name || got?.buddies || "新 Buddy";
    const name = (Array.isArray(raw) ? raw : [raw]).map(value => typeof value === "object" ? value.name || value.nickname || "新 Buddy" : String(value)).join("、");
    say("engine.buddyOpened", { count, names: name.split("、").map(item => item === "新 Buddy" ? ref("engine.newBuddy") : item) });
    return { opened: count, name };
  };
  const travel = async () => {
    // WorkBuddy AI has no Buddy travel: nothing is asked and nothing logged.
    if (intl) return { skipped: true, reason: "intl" };
    let status = await client.request(travelBase + "/status"), opened = false;
    if (!status?.state && config.buddyAuto === true) {
      const result = await buddy(status);
      if (result.skipped) return result;
      opened = result.opened > 0;
      if (opened) status = await client.request(travelBase + "/status");
    }
    if (!status?.state) { say("engine.noTravelBuddy"); return { skipped: true }; }
    if (status.state === "arrived") {
      const claimPath = travelBase + "/claim";
      let reward;
      try { reward = await client.request(claimPath, { body: {} }); }
      catch (e) {
        if (!(e instanceof UpstreamError) || e.code !== 403 || e.message !== `${claimPath}: HTTP 403，no unclaimed travel`) throw e;
        say("engine.noTravelReward");
        return { skipped: true };
      }
      say("engine.travelClaimed", { credit: reward?.reward_credit ?? 0 });
      status = await client.request(travelBase + "/status");
    }
    if (status.state === "traveling") { say("engine.traveling"); return status; }
    if (status.state !== "idle") throw i18nError("engine.unknownTravelState", { state: status.state });
    if (status.daily_limit_reached) { say("engine.travelDoneToday"); return status; }
    if (config.buddyAuto === true && !opened) {
      await buddy(status);
      status = await client.request(travelBase + "/status");
      if (status.state !== "idle" || status.daily_limit_reached) return status;
    }
    const configuration = await client.request(travelBase + "/config");
    const location = configuration?.locations?.[0];
    if (location?.id === undefined) throw i18nError("engine.travelNoDestination");
    const first = (await tasks()).find(t => t.task_code === "first_buddy");
    if (first && first.accept_status !== "claimed") await progress(first);
    const departed = await client.request(travelBase + "/depart", { body: { location_id: location.id } });
    say("engine.travelStarted", { location: location.name || location.id });
    return departed;
  };
  // Query the limited-time compensation before claiming it. active=false is
  // "no campaign", claimed=true is "already took it"; a failed query stays an
  // error and is not mistaken for either.
  const compensation = async () => {
    if (intl) return { skipped: true, reason: "intl" };
    const status = await client.request("/billing/meter/compensation-status", { billing: true, body: {} });
    const active = status?.active === true, claimed = status?.claimed === true;
    const credit = Math.max(0, Number(status?.credit_num) || 0);
    if (!active) { say("engine.compNone"); return { active: false }; }
    if (claimed) { say("engine.compClaimed"); return { active: true, claimed: true }; }
    if (credit <= 0) { say("engine.compZero"); return { active: true, credit: 0 }; }
    const got = await client.request("/billing/meter/claim-compensation", { billing: true, body: {} });
    say("engine.compClaimedAmount", { credit: got?.credit ?? credit });
    return { active: true, claimed: true, credit: got?.credit ?? credit };
  };
  const bonus = async () => {
    const heatmap = await client.request("/activity/growth/heatmap");
    let streak = await client.request("/activity/growth/streak");
    const yesterday = calendar(new Date(Date.now() - 86400_000), config.timezone).day;
    const cell = heatmap?.cells?.find(c => c.date === yesterday);
    if (cell && cell.score === 0 && streak.makeup_cards?.balance > 0) {
      await client.request("/activity/growth/makeup-cards/use", { body: { target_date: yesterday } });
      say("engine.makeupSigned", { date: yesterday });
      streak = await client.request("/activity/growth/streak");
    }
    const redemption = streak.redemption_status;
    for (const tier of redemption?.tiers || []) {
      const status = redemption[`tier_${tier.tier}_status`];
      if (["available", "claimable", "unlocked", "ready"].includes(status)) {
        await client.request("/activity/growth/redeem", { body: { tier: tier.tier, client_token: randomUUID() } });
        say("engine.streakRedeemed", { tier: tier.tier });
      }
    }
    const lottery = await client.request("/activity/growth/lottery/summary");
    const drawPath = "/activity/growth/lottery/draw";
    let draws = 0;
    for (; draws < lottery.chances; draws++) {
      let result;
      try {
        result = await client.request(drawPath, { body: { client_token: randomUUID() } });
      } catch (e) {
        if (!(e instanceof UpstreamError) || e.message !== `${drawPath}: HTTP 400，lottery disabled`) throw e;
        say("engine.lotteryClosed");
        break;
      }
      const prize = [result?.prize_name, result?.prize?.name, result?.prize, result?.name]
        .find(name => typeof name === "string" && name.trim())?.trim();
      const physical = result?.prize_type === "physical" || result?.need_address === true || result?.require_address === true;
      say("engine.lotteryDraw", { draw: draws + 1, total: lottery.chances, prize: prize || ref("engine.prizeFallback"), physical });
    }
    // The starter gift and compensation are China's billing; WorkBuddy AI has neither.
    for (const [path, title] of intl ? [] : [["claim-gift", "新手礼包"]]) {
      const key = `${account.id}:${path}`;
      if (state.daily[key] === "settled") continue;
      try {
        const gift = await client.request(`/billing/meter/${path}`, { billing: true, body: {} });
        say("engine.giftClaimed", { title: ref("label.giftNewcomer"), credit: gift?.credit ?? 0 });
        state.daily[key] = "settled";
      } catch (e) {
        if (!(e instanceof UpstreamError) || !/已领取|限领一次|无.*活动|活动.*结束|未开启|已过期|不符合|未满足/.test(e.message)) throw e;
        say("engine.giftClaimError", { title: ref("label.giftNewcomer"), detail: legacy(e.message) });
        if (/已领取|限领一次/.test(e.message)) state.daily[key] = "settled";
      }
      checkpoint();
    }
    if (!intl) await compensation();
    say("engine.lotteryChecked");
    return { days: streak.streak?.days, draws };
  };
  if (action === "inspect") return {
    tasks: await tasks(), ...(intl ? {} : { travel: await client.request("/activity/growth/buddy/travel/status") }),
    streak: await client.request("/activity/growth/streak"), energy: await client.request("/v2/activity/growth/energy")
  };
  if (action === "task") return oneTask(context.task);
  if (action === "sweep") return sweep();
  const handlers = { activity, tasks: () => runTasks(false), travel, buddy, bonus, compensation, night: () => runTasks(true), web };
  if (action !== "all") return handlers[action]();
  if (intl) delete handlers.travel;
  else delete handlers.web;
  const results = {}, failures = [], errors = [], counts = { succeeded: 0, failed: 0, limited: 0, total: 0 };
  for (const [name, run] of Object.entries(handlers)) {
    // Compensation runs inside bonus; buddy is manual or travel-gated.
    if (name === "night" || name === "buddy" || name === "compensation") continue;
    try {
      results[name] = await run();
      counts.succeeded++;
      counts.total++;
    } catch (e) {
      if (e.restricted || dropped(e)) throw e;
      results[name] = { error: e.message };
      failures.push(name);
      errors.push(e);
      const add = e.partial ? e.counts : { succeeded: 0, failed: 1, limited: e.limited ? 1 : 0, total: 1 };
      for (const key of Object.keys(counts)) counts[key] += add[key] || 0;
      say("engine.actionOutcome", { name, label: actionRef(name), outcome: outcomeOf(e), detail: legacy(e.message) });
    }
  }
  if (failures.length) {
    const limited = counts.limited === counts.failed, partial = !!counts.succeeded;
    const id = limited ? "engine.roundLimited" : "engine.roundFailed";
    const items = failures.map(name => actionRef(name));
    throw roundError(text("zh", id, { partial, items }), errors, counts, { msgId: id, msgParams: { partial, items } });
  }
  return results;
}
