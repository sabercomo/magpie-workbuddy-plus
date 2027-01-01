// Account board shared by the local panel and Magpie's page.
// Primary navigation separates functional modules (board / accounts / tasks /
// schedule / models) from the board's three display modes (list / rings / widgets).
// The nav is horizontal by default and can fold into a left sidebar (wb-nav).
// Package merging and the travel states follow zseeu1/wbkit's page (MIT).
(() => {
  const DAY = 86400_000, NS = "http://www.w3.org/2000/svg";
  const el = (tag, className, text) => { const n = document.createElement(tag); if (className) n.className = className; if (text !== undefined) n.textContent = text; return n; };
  const svg = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
  const t = (source, vars) => globalThis.WBI18n ? globalThis.WBI18n.t(source, vars) : String(source).replace(/\{(\w+)\}/g, (match, key) => vars && Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match);
  const uiLocale = () => globalThis.WBI18n?.locale || "zh";
  const sourceText = value => globalThis.WBI18n?.localizeSource ? globalThis.WBI18n.localizeSource(uiLocale(), value) : value;
  const intlLocale = () => globalThis.WBI18n?.intl?.() || "zh-CN";
  const listSep = items => globalThis.WBI18n?.list ? globalThis.WBI18n.list(items) : items.join("、");
  const clauseSep = items => globalThis.WBI18n?.clauses ? globalThis.WBI18n.clauses(items) : items.join("，");
  const semiSep = items => items.join(uiLocale() === "zh" ? "；" : "; ");
  const num = n => n == null ? "—" : Number(n).toLocaleString(intlLocale(), { maximumFractionDigits: 0 });
  const fine = n => Number(n).toLocaleString(intlLocale(), { maximumFractionDigits: 2 });
  const pad = n => String(n).padStart(2, "0");
  const when = ms => { if (!ms) return "—"; const d = new Date(ms); return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function showVersion(node, version) {
    const label = typeof version === "string" && /^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/.test(version) ? `v${version}` : "";
    node.textContent = label;
    node.hidden = !label;
  }
  function balanceStatus(view) {
    const at = view.balanceAt ?? view.at;
    return at ? t("余额更新于 {time}", { time: when(at) }) : view.balanceAt === 0 ? t("余额待手动刷新") : "";
  }
  // What the status line says about the service. It states the condition the
  // page can see; the only cause it names is the one the plugin wrote.
  // `hold` is true only when there is no service to act on: the header controls
  // cannot be used then. An older service that will not step aside is still a
  // service, and Settings is how one changes the port, so it is not held.
  function serviceStatus(view) {
    if (view?.fault) {
      const fault = uiLocale() === "en" && globalThis.WBI18n ? globalThis.WBI18n.localizeFault("en", view.fault) : view.fault;
      const { state, notice, blocked } = fault;
      return { state, notice, blocked, hold: true, hint: false };
    }
    if (!view) return { state: t("后台还没有启动"), blocked: t("后台还没有启动，暂时不能操作"), hold: true };
    if (view.handoff === "old") return { state: t("后台尚未完成升级"), hold: false };
    const offline = Date.now() - Date.parse(view.generated) > 25 * 60_000;
    return { state: `${view.refreshing ? t("正在刷新…") : balanceStatus(view)}${offline ? t(" · 后台服务可能未运行") : ""}`, hold: false };
  }
  // The empty board under the status line. It must not say "reading" under a line saying the service is down.
  function boardPlaceholder(view) {
    if (view?.fault) return t("后台不可用，暂时读不到账号和余额。");
    return view?.at ? t("没有国内账号。请先在 Magpie 登录 WorkBuddy 国内版。") : t("正在读取余额与旅行状态…");
  }
  function keepHeaderMenusInBounds(menus) {
    if (!menus.length) return;
    const header = menus[0].closest("header");
    const fit = menu => {
      if (!menu.open) return;
      const bounds = header.getBoundingClientRect(), anchor = menu.getBoundingClientRect();
      const popup = menu.querySelector(".menu");
      popup.style.maxWidth = `${bounds.width}px`;
      const width = popup.offsetWidth;
      // Right-align to the trigger where possible; wrapping can move it to the left edge.
      const left = Math.max(bounds.left, Math.min(anchor.right, bounds.right) - width);
      popup.style.right = `${anchor.right - left - width}px`;
    };
    for (const menu of menus) menu.addEventListener("toggle", () => fit(menu));
    new ResizeObserver(() => menus.forEach(fit)).observe(header);
  }
  const date = ms => { const d = new Date(ms); return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`; };
  const clock = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const days = (ms, now) => Math.round((new Date(ms).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
  const queueNote = q => t("{when} 查到这个模型算力不足在排队：第 {position} 位{queue}，预计 {until} 排到。企业账号也一样，可以先换别的模型", { when: when(q.at), position: q.position, queue: q.size ? t("（队列 {size}）", { size: q.size }) : "", until: when(q.until) });
  const left = (ms, now) => { const d = days(ms, now); return d <= 0 ? t("今天 {time}", { time: clock(ms) }) : d === 1 ? t("明天 {time}", { time: clock(ms) }) : t("{days} 天后", { days: d }); };
  // A model can be limited on several accounts: some name a reset, others
  // have none. Keep the known recoveries apart from the unknown ones so one
  // known time never speaks for every account.
  function limitRecovery(resets, known, unknown, now) {
    const reset = resets.length ? Math.min(...resets) : 0;
    const parts = [];
    if (reset) {
      const spread = Math.max(...resets) > reset, time = left(reset, now);
      if (!unknown.length) parts.push(spread ? t("{when} 起陆续恢复", { when: time }) : t("{when} 恢复", { when: time }));
      else parts.push(spread
        ? t("{when} 起陆续恢复（{names}）", { when: time, names: listSep(known) })
        : t("{when} 恢复（{names}）", { when: time, names: listSep(known) }));
    }
    if (unknown.length) parts.push(reset ? t("重置时间未知（{names}）", { names: listSep(unknown) }) : t("重置时间未知"));
    return parts.join(" · ");
  }
  const tone = (ms, now) => { if (!ms) return "long"; const d = (ms - now) / DAY; return d <= 2 ? "urgent" : d <= 10 ? "soon" : ""; };
  const short = name => String(name).replace(/^CodeBuddy\s*/i, "").replace(/^个人版(?=.)/, "") || name;
  const lapse = p => t(p.resets ? "重置" : "作废");
  const line = (...children) => { const n = el("div", "wb-line"); n.append(...children); return n; };
  const parts = { balance: "积分", usage: "用量", travel: "猫猫旅行", streak: "连登", tasks: "成长任务", campaigns: "活动", growth: "能量与 Buddy", checkin: "签到", compensation: "官方补偿", buddy: "Buddy 盲盒", checkinUpstream: "官方签到" };

  const store = key => ({ get() { try { return localStorage.getItem(key); } catch { return null; } }, set(v) { try { localStorage.setItem(key, v); } catch {} } });
  const savedTab = store("wb-tab"), savedView = store("wb-view"), orderSaved = store("wb-order"), remembered = store("wb-realm"), navSaved = store("wb-nav");
  const signinDismissedStore = store("wb-signin-dismissed");
  let dismissedSignin = signinDismissedStore.get();
  const taskCardsSaved = store("wb-task-cards"), taskAccountsSaved = store("wb-task-accounts");
  let navSide = navSaved.get() === "side", layout;

  const tabs = [["board", "看板"], ["usage", "用量"], ["accounts", "账号与健康"], ["tasks", "任务"], ["schedule", "定时与记录"], ["models", "模型"]];
  const boardViews = [["list", "列表"], ["rings", "圆环"], ["widgets", "小组件"]];
  const abroad = a => a.realm === "intl";
  let order = orderSaved.get() === "intl" ? "intl" : "cn", both = false;
  // Personal logins first, enterprise last inside each realm; the chosen realm leads.
  const rank = a => (abroad(a) === (order === "intl") ? 0 : 2) + (a.enterprise ? 1 : 0);
  const ordered = list => [...list].sort((a, b) => rank(a) - rank(b));

  // Migrate legacy wb-view values ("tasks" / "models") cleanly into wb-tab.
  const initRawView = savedView.get(), initRawTab = savedTab.get();
  let tab = tabs.some(([k]) => k === initRawTab) ? initRawTab : (["tasks", "models"].includes(initRawView) ? initRawView : "board");
  let mode = boardViews.some(([k]) => k === initRawView) ? initRawView : "list";
  let realmFilter = "all", focus = null, last = null, switched = false;
  let alertDisclosure, taskFilter = "all", taskGroup = "account";
  let realm = ["intl", "ent"].includes(remembered.get()) ? remembered.get() : "cn", byRate = false, onlyPromo = false, modelSearch = "", lockedOpen = true;
  const expanded = new Set(), unfolded = new Set(), grown = new Set();
  const earnedFilter = new Map(), earnedFolded = new Set();
  const earnedDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" });
  const earnedModules = [["checkin", "每日签到"], ["growth", "成长任务"], ["campaign", "运营活动"],
    ["travel", "猫猫旅行"], ["streak", "连登福利"], ["active", "每日活跃奖励"], ["other", "其他"]];
  const earnedLabel = new Map(earnedModules);
  const seenCharges = new Map(), firstPaint = new Set();
  const chargeKey = e => `${e.at}|${e.credit}|${e.model}|${e.client || ""}`;
  let hooks = {};

  const icon = (path, size = 13) => {
    const s = svg("svg", { width: size, height: size, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" });
    s.innerHTML = path;
    return s;
  };
  const copyIcon = '<rect x="5" y="5" width="8.5" height="8.5" rx="2"/><path d="M10.5 5V3.5a1.5 1.5 0 0 0-1.5-1.5H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5H5"/>';
  const tabIcons = {
    board: '<rect x="2" y="2.5" width="5" height="5" rx="1.2"/><rect x="9" y="2.5" width="5" height="5" rx="1.2"/><rect x="2" y="9.5" width="5" height="4" rx="1.2"/><rect x="9" y="9.5" width="5" height="4" rx="1.2"/>',
    usage: '<path d="M2 13.5h12M4.5 10.5v-3m3.5 3V3m3.5 7.5V5.5"/>',
    accounts: '<circle cx="6" cy="5.5" r="2.3"/><path d="M2 13c0-2.2 1.8-4 4-4s4 1.8 4 4"/><path d="M10.5 7.5a2 2 0 1 0 0-4"/><path d="M12 13c0-1.6-.6-3-1.7-3.8"/>',
    tasks: '<path d="M2.5 4.5h11M2.5 8h6M2.5 11.5h5"/><path d="M10.2 10.5l1.5 1.5 2.8-3"/>',
    schedule: '<circle cx="8" cy="8.2" r="5.5"/><path d="M8 5.2v3.2l2.1 1.2"/>',
    models: '<path d="M8 2l5.2 3v6L8 14l-5.2-3V5L8 2z"/><path d="M2.8 5L8 8l5.2-3M8 8v6"/>'
  };
  const viewIcons = {
    list: '<path d="M3 4h10M3 8h10M3 12h10"/>',
    rings: '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2.4"/>',
    widgets: '<rect x="2.2" y="2.2" width="5" height="5" rx="1"/><rect x="8.8" y="2.2" width="5" height="5" rx="1"/><rect x="2.2" y="8.8" width="11.6" height="5" rx="1"/>'
  };

  function trip(state, now, a) {
    if (!state || a?.realm === "intl") return null;
    if (state.state === "none") return { label: t("还没有猫"), note: t("执行成长任务时会领养首只猫"), tone: "", done: 0 };
    if (state.state === "arrived" || (state.state === "traveling" && state.arriveAt && now >= state.arriveAt)) return { label: t("已归来，待领奖"), note: t("{location}结束，下一次「猫猫旅行」会领取{reward}", { location: state.location || t("旅行"), reward: state.reward ? t(" {reward} 积分", { reward: state.reward }) : t("奖励") }), tone: "warn", done: 1, arrived: true };
    if (state.state === "traveling") {
      const span = state.arriveAt - state.departAt, done = span > 0 ? Math.min(1, Math.max(0, (now - state.departAt) / span)) : 0;
      return { label: t("在{location}", { location: state.location || t("路上") }), note: t("约 {time} 归来", { time: clock(state.arriveAt) }), tone: "go", done, progress: done };
    }
    if (state.state === "idle") return state.limitReached ? { label: t("今日已旅行"), note: t("明天的第一次定时会再出发"), tone: "ok", done: 1 } : { label: t("在家"), note: t("下一次「猫猫旅行」会派出"), tone: "", done: 0 };
    return { label: state.state ? t(state.state) : t("未知"), note: "", tone: "", done: 0 };
  }

  function checked(a) {
    const c = a.checkin;
    if (!c || a.enterprise) return null;
    const intl = a.realm === "intl";
    if (intl && (c.outcome === "closed" || c.outcome === "inactive")) return null;
    const streak = c.streak ? t(intl ? "连续签到 {days} 天" : "加油站连签 {days} 天", { days: c.streak }) : "";
    const plugin = t(intl ? "Magpie 官方插件" : "Magpie 官方 WorkBuddy 插件");
    const setting = t(intl ? "WorkBuddy AI · 每日签到" : "每日签到");
    if (c.outcome === "claimed" || c.outcome === "done") {
      const via = c.source === "upstream" ? t("来自上游签到") : c.at ? t("{time} 由 Magpie 签到", { time: clock(c.at) }) : "";
      return { label: t("已签到{credit}", { credit: c.credit ? ` +${num(c.credit)}` : "" }), tone: "ok", note: [via, streak].filter(Boolean).join(" · ") };
    }
    return {
      pending: { label: t("签到中"), tone: "go", note: "" },
      waiting: { label: t("未签到"), tone: "", note: t("Magpie 开着时会在当天自动签到") },
      closed: { label: t("活动未开放"), tone: "", note: t("Buddy 加油站当前没有签到活动") },
      off: { label: t("自动签到未开启"), tone: "warn", note: t("请在 {plugin}中开启「{setting}」。", { plugin, setting }) },
      excluded: { label: t("自动签到未开启"), tone: "warn", note: t("请在 {plugin}的「{setting}」中开启此账号。", { plugin, setting }) },
      inactive: { label: t("今天没签上"), tone: "warn", note: t("签到时账号今天还没活跃，Magpie 今天不会再试") },
      ineligible: { label: t("需在客户端签到"), tone: "warn", note: t("WorkBuddy 不接受从 Magpie 给这个账号签到") }
    }[c.outcome] || { label: t("签到失败"), tone: "urgent", note: c.message || t("请在 {plugin}中查看原因。", { plugin }) };
  }

  function earned(a, now) {
    const got = (a.ledger?.entries || []).filter(e => e.activityReward || e.source === "每日活跃奖励").sort((x, y) => y.at - x.at)[0];
    if (got && days(got.at, now) === 0) return { label: t("今日到账 +{credit}", { credit: num(got.credit) }), tone: "ok", note: t("{time} 到账；奖励在活跃后的次日凌晨发放", { time: clock(got.at) }) };
    const why = last?.[1]?.intlEnabled === false ? t("国际版定时已暂停") : last?.[1]?.intl?.web === false ? t("网页会话已关闭，需要在 workbuddy.ai 网页端自己完成一次对话") : t("奖励在活跃后的次日凌晨发放，通常 02:00 到 07:00 到账");
    return { label: t("今日未到账"), tone: "", note: `${why}${got ? t("；上次 {time} +{credit}", { time: when(got.at), credit: num(got.credit) }) : ""}` };
  }

  const doable = task => task ? task.total - task.open.filter(o => o.state === "manual" || o.state === "locked").length : 0;
  const today = (a, now) => a.enterprise ? null : { active: a.streak?.active ? 1 : 0, trip: a.realm === "intl" ? null : trip(a.travel, now, a)?.done || 0, tasks: doable(a.tasks) ? Math.min(1, a.tasks.claimed / doable(a.tasks)) : 1 };
  const goals = r => [r.active, r.trip, r.tasks].filter(v => v !== null);
  const closed = r => r && goals(r).every(v => v >= 1);

  function rings(r, big) {
    const [box, radii] = big ? [132, [58, 43, 28]] : [32, [13.5, 9, 4.5]], c = box / 2;
    const s = svg("svg", { viewBox: `0 0 ${box} ${box}`, class: big ? "wb-rings wb-rings-big" : "wb-rings", "aria-hidden": "true" });
    const shown = [[r.active, "a"], [r.trip, "b"], [r.tasks, "c"]].filter(([v]) => v !== null);
    for (const [[value, k], radius] of shown.map((x, i) => [x, radii[i]])) {
      s.append(svg("circle", { cx: c, cy: c, r: radius, class: "wb-ring-track" }));
      if (value > 0) s.append(svg("circle", { cx: c, cy: c, r: radius, class: `wb-ring wb-ring-${k}`, pathLength: 100, "stroke-dasharray": `${Math.round(value * 100)} 100`, transform: `rotate(-90 ${c} ${c})` }));
    }
    return s;
  }

  function bars(u) {
    const top = Math.max(...u.days.map(d => d.credit), 0), chart = el("div", "wb-chart");
    for (const d of u.days) {
      const col = el("div", "wb-col"), fill = el("span");
      fill.style.height = `${top ? Math.max(3, d.credit / top * 100) : 3}%`;
      col.title = t("{date}：{credit} 积分，{count} 次", { date: d.date, credit: num(d.credit), count: d.count });
      col.append(fill, el("small", undefined, d.date.slice(8)));
      chart.append(col);
    }
    return chart;
  }

  const lotsOf = p => p.lots?.length ? p.lots : [{ balance: p.balance, expires: p.expires }];
  function lapsing(rows) {
    const groups = new Map();
    for (const a of rows) for (const p of a.balance?.packages || []) for (const l of lotsOf(p)) {
      if (!l.expires || !(l.balance > 0)) continue;
      const key = `${short(p.name)}|${date(l.expires)}`, g = groups.get(key) || { name: short(p.name), expires: l.expires, resets: !!p.resets, balance: 0, accounts: new Set() };
      g.balance += l.balance; g.accounts.add(a.id); if (l.expires < g.expires) g.expires = l.expires; groups.set(key, g);
    }
    return [...groups.values()].map(g => ({ ...g, count: g.accounts.size })).sort((x, y) => x.expires - y.expires);
  }

  function segs(options, current, pick, label, withIcon, dataAttr) {
    const box = el("div", "wb-segs");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", label);
    for (const [key, text] of options) {
      const b = el("button", key === current ? "wb-seg-btn on" : "wb-seg-btn");
      b.type = "button";
      b.setAttribute("aria-pressed", String(key === current));
      if (dataAttr) b.dataset[dataAttr] = key;
      if (withIcon?.[key]) b.append(icon(withIcon[key], 13));
      b.append(text);
      b.onclick = () => { if (key !== current) pick(key); };
      box.append(b);
    }
    return box;
  }

  const again = () => { if (last) { switched = true; render(last[0], last[1]); } };
  const goTab = next => {
    if (!tabs.some(([key]) => key === next)) return;
    if (next !== tab) reloginChoice = "";
    if (next !== "board") { boardMenu = ""; boardDateDays = false; }
    if (next !== "schedule") prizeRecord = null;
    tab = next; savedTab.set(next); hooks.onTabChange?.(next); switched = true; again();
  };
  const setMode = next => { mode = next; savedView.set(next); if (next !== "rings") focus = null; again(); };

  const kinds = { daily: "活跃 · 旅行 · 福利", tasks: "成长任务", sweep: "补领清扫", night: "夜猫子", "intl-daily": "活跃 · 福利", "intl-web": "网页会话" };
  const slotName = kind => kinds[kind] ? t(kinds[kind]) : kind;
  const slotStates = { succeeded: ["完成", "ok"], partial: ["部分失败", "warn"], failed: ["失败", "urgent"], deferred: ["稍后重试", "warn"], running: ["执行中", "go"], queued: ["排队中", "go"], interrupted: ["中断", "warn"], cancelled: ["已停止", ""], skipped: ["已跳过", ""], upcoming: ["待执行", ""], pending: ["等待补跑", "warn"], missed: ["已错过", ""] };
  const slotState = status => slotStates[status] ? [t(slotStates[status][0]), slotStates[status][1]] : [status, ""];

  function scheduleSwitch(name, intl, on, pausedBySync) {
    const shown = t(name), b = el("button", "wb-switch"), state = el("span", "wb-switch-state", on ? t("运行中") : t("已暂停"));
    b.type = "button";
    b.setAttribute("role", "switch");
    b.setAttribute("aria-checked", String(on));
    b.setAttribute("aria-label", t("{name}定时", { name: shown }));
    b.title = on ? t("暂停{name}的定时，手动执行不受影响", { name: shown }) : t("开启{name}的定时", { name: shown });
    if (pausedBySync) { b.disabled = true; b.title = pausedBySync; }
    b.append(state, el("span", "wb-knob"));
    b.onclick = () => {
      const next = b.getAttribute("aria-checked") !== "true";
      b.setAttribute("aria-checked", String(next));
      state.textContent = next ? t("运行中") : t("已暂停");
      hooks.onSchedule?.(intl, next);
    };
    return b;
  }

  function schedule(view) {
    const today = view?.today;
    if (!today?.slots) return null;
    const box = el("section", "wb-sched"), next = today.next;
    const isIntl = s => s.kind.startsWith("intl-"), groups = [["国内版", today.slots.filter(s => !isIntl(s))], ["国际版", today.slots.filter(isIntl)]].filter(([, list]) => list.length);
    const kind = k => `${groups.length > 1 ? `${t(k.startsWith("intl-") ? "国际版" : "国内版")} ` : ""}${slotName(k)}`;
    box.setAttribute("aria-label", t("今日定时"));
    const headRight = el("span", "wb-sched-head-r");
    const pausedBySync = view.sync?.paused ? t(view.sync.role === "follower" ? "从机不运行定时" : "账号同步未确认主机，定时已暂停") : "";
    headRight.append(el("span", "wb-sub", pausedBySync || (today.slots.length && today.slots.every(s => s.paused) ? t("定时已暂停") : next ? t("下一次 {time} {kind}", { time: next.runAt || next.at, kind: kind(next.kind) }) : t("今天的时段都已过"))));
    if (hooks.onOpenSettings) {
      const adj = el("button", "wb-link-btn", t("调整时段与错开"));
      adj.type = "button";
      adj.onclick = () => hooks.onOpenSettings();
      headRight.append(adj);
    }
    box.append(line(el("span", "wb-label", t("今日定时 · 每天 {count} 次", { count: today.slots.length })), headRight));
    for (const [name, list] of groups) {
      const intl = name === "国际版", on = intl ? view.intlEnabled !== false : view.enabled !== false;
      if (groups.length > 1 || hooks.onSchedule) box.append(line(el("span", "wb-sched-realm", t(name)), hooks.onSchedule ? scheduleSwitch(name, intl, on, pausedBySync) : el("span", "wb-sub", on ? "" : t("定时已暂停"))));
      const row = el("div", on ? "wb-slots" : "wb-slots wb-paused");
      const mine = list.find(s => s.status === "upcoming" && !s.paused);
      for (const s of list) {
        let [label, cls] = slotState(s.status);
        if (s.paused && ["pending", "upcoming"].includes(s.status)) [label, cls] = [t("已暂停"), ""];
        const isNext = s === mine, chip = el("div", isNext ? "wb-slot next" : "wb-slot");
        const badge = el("span", `wb-pill ${cls}`, isNext ? t("下一次") : label);
        if (["partial", "failed"].includes(s.status) && s.attempts) badge.title = t("本时段已执行 {count} 次，最多 3 次（含首次）", { count: s.attempts });
        if (s.runAt && s.runAt !== s.at) chip.title = t("设定 {set}，今天 {run} 执行", { set: s.at, run: s.runAt });
        chip.append(line(el("strong", undefined, s.runAt || s.at), badge), el("span", "wb-sub", slotName(s.kind)));
        row.append(chip);
      }
      box.append(row);
    }
    box.append(el("div", "wb-sub", t("时段在「设置」里调整，每类最多 24 个；{spread}电脑睡眠时不执行，唤醒后补跑当天已到点的时段。", { spread: today.spread ? t("每个时段在设定时间前后 {minutes} 分钟内随机执行，每天不同；", { minutes: today.spread }) : "" })));
    return box;
  }

  const actionNames = { all: "全部任务", activity: "连登活跃", tasks: "成长任务", sweep: "补领奖励", task: "单项任务", travel: "猫猫旅行", buddy: "Buddy 盲盒", compensation: "官方补偿", bonus: "连登福利", night: "夜猫子", web: "网页会话", inspect: "状态查询" };
  const channelNames = [["all", "全部"], ["task", "任务"], ["chat", "对话"], ["system", "系统"]];
  const actionChannel = action => action === "web" ? "chat" : action === "inspect" ? "system" : "task";
  const badJob = job => ["failed", "partial", "deferred", "interrupted"].includes(job.status);
  const jobChannels = job => [...new Set((job.actions || []).map(actionChannel))];
  const actionName = action => actionNames[action] ? t(actionNames[action]) : action;
  const jobLabel = job => job.actions.map(actionName).join(" · ");
  const logFailed = entry => entry.level === "error" || entry.logFailed === true || (!entry.level && /失败|限流|中断|错误|HTTP [45]/.test(entry.message));
  let workTab = "queue", recordChannel = "all", logsChannel = "all", recordsFailed = false, logsFailed = false, cacheDraft = null;
  let prizeRecord = null;
  const recordsOpen = new Set();

  function workButton(label, run, status) {
    const button = el("button", "wb-work-button", label);
    button.type = "button";
    button.onclick = async () => {
      button.disabled = true;
      status.textContent = t("正在提交…");
      status.classList.remove("urgent");
      try { status.textContent = await run() || t("已提交"); }
      catch (e) { status.textContent = e.message; status.classList.add("urgent"); }
      finally { button.disabled = false; }
    };
    return button;
  }
  function workStatus() {
    const node = el("p", "wb-sub wb-work-status");
    node.setAttribute("role", "status");
    return node;
  }
  function taskSettings(view) {
    const box = el("aside", "wb-work-card wb-task-settings"), settings = view.settings || {}, feedback = workStatus();
    box.setAttribute("aria-label", t("任务设置"));
    box.append(el("h2", "wb-work-title", t("任务设置")));
    const concurrency = el("div", "wb-work-setting"), label = el("div");
    label.append(el("strong", undefined, t("账号并发")), el("div", "wb-sub", t("同时处理几个账号，默认 1")));
    const choices = segs([[1, "1"], [2, "2"], [3, "3"]], settings.concurrency || 1, async value => {
      feedback.textContent = t("正在保存…"); feedback.classList.remove("urgent");
      for (const b of choices.children) b.disabled = true;
      try { feedback.textContent = await hooks.onConfig({ concurrency: value }) || t("已保存"); }
      catch (e) { feedback.textContent = e.message; feedback.classList.add("urgent"); }
      finally { for (const b of choices.children) b.disabled = false; }
    }, t("账号并发"));
    concurrency.append(label, choices); box.append(concurrency);
    const auto = el("label", "wb-work-setting"), autoLabel = el("span"), input = el("input");
    autoLabel.append(el("strong", undefined, t("旅行后自动开盲盒")), el("div", "wb-sub", t("消耗成长能量，默认关闭")));
    input.type = "checkbox"; input.checked = settings.buddyAuto === true;
    input.className = "wb-pill-switch"; input.setAttribute("role", "switch");
    input.onchange = async () => {
      input.disabled = true; feedback.textContent = t("正在保存…"); feedback.classList.remove("urgent");
      try { feedback.textContent = await hooks.onConfig({ buddyAuto: input.checked }) || t("已保存"); }
      catch (e) { input.checked = !input.checked; feedback.textContent = e.message; feedback.classList.add("urgent"); }
      finally { input.disabled = false; }
    };
    auto.append(autoLabel, input); box.append(auto);
    const policy = el("div", "wb-work-setting"), policyLabel = el("div");
    policyLabel.append(el("strong", undefined, t("补偿先查后领")), el("div", "wb-sub", t("查询失败单独提示，剩 48 小时标红")));
    policy.append(policyLabel, el("span", "wb-work-check", "✓")); box.append(policy);
    const cache = el("details", "wb-work-cache"), summary = el("summary"), form = el("form");
    summary.append(el("strong", undefined, t("缓存")), el("span", "wb-sub", t("列表 {seconds} 秒 · 展示进度 {hours} 小时", { seconds: settings.tasksCacheTtl ?? 20, hours: settings.progressCacheHours ?? 6 })));
    const values = cacheDraft || { tasksCacheTtl: settings.tasksCacheTtl ?? 20, progressCacheHours: settings.progressCacheHours ?? 6 }, inputs = {};
    for (const [key, title, max] of [["tasksCacheTtl", "任务列表（秒）", 120], ["progressCacheHours", "展示进度（小时）", 24]]) {
      const row = el("label", "wb-work-setting", t(title)), field = el("input");
      field.type = "number"; field.min = "0"; field.max = String(max); field.step = "1"; field.required = true; field.value = values[key];
      inputs[key] = field;
      field.oninput = () => { cacheDraft = Object.fromEntries(Object.entries(inputs).map(([k, n]) => [k, n.value])); };
      row.append(field); form.append(row);
    }
    form.onsubmit = e => e.preventDefault();
    form.append(el("p", "wb-sub", t("读取失败时展示缓存进度并标记时间；执行任务仍查询实时进度。设为 0 关闭。")));
    form.append(workButton(t("保存缓存设置"), async () => {
      if (!form.reportValidity()) throw new Error(t("请检查缓存时长"));
      const message = await hooks.onConfig(Object.fromEntries(Object.entries(inputs).map(([k,n]) => [k, Number(n.value)])));
      cacheDraft = null; return message || t("已保存");
    }, feedback));
    cache.append(summary, form); box.append(cache, feedback);
    if (!hooks.onConfig) for (const control of [input, ...choices.children]) control.disabled = true;
    return box;
  }
  function executionRecord(job, view, showActions = true) {
    const detail = el("details", "wb-execution-record"), summary = el("summary"), body = el("div", "wb-record-body"), content = el("div", "wb-record-detail");
    detail.dataset.job = job.id;
    summary.id = `wb-record-${job.id}`;
    detail.open = recordsOpen.has(job.id) || job.status === "running";
    detail.ontoggle = () => detail.open ? recordsOpen.add(job.id) : recordsOpen.delete(job.id);
    const [state, tone] = slotState(job.status), channels = jobChannels(job);
    const channel = channels.length === 1 ? t(channelNames.find(([k]) => k === channels[0])[1]) : t("混合");
    const counts = job.counts?.total ? t("成功 {ok} / 失败 {failed}{skipped}", { ok: job.counts.succeeded, failed: job.counts.failed, skipped: job.counts.skipped ? t(" / 跳过 {count}", { count: job.counts.skipped }) : "" }) : t("{count} 个账号", { count: job.accounts?.length || 0 });
    body.append(el("span", "wb-record-channel", channel), el("strong", undefined, jobLabel(job)), el("span", "wb-sub", counts));
    summary.append(el("span", `wb-record-state ${tone}`, state), body, el("time", "wb-record-time", when(Date.parse(job.finished || job.started || job.created))));
    if (job.retryOf || job.attempt) content.append(el("p", "wb-sub", job.attempt ? t("定时第 {attempt}/3 次执行 · 失败后至少等待 15 分钟补跑", { attempt: job.attempt }) : t("本次由失败记录手动重试")));
    const retries = job.retries || [];
    if (retries.length) {
      content.append(el("strong", "wb-sub", t("请求重试明细")));
      const chain = el("ol", "wb-retry-chain");
      for (const entry of retries) {
        const step = el("li", entry.error ? "urgent" : "ok"), name = view.accounts.find(a => a.id === entry.account)?.name || t("账号");
        step.append(el("strong", undefined, t("{name} · {kind}", { name, kind: entry.attempt === 1 ? t("首次请求") : t("重试 {n}/2", { n: entry.attempt - 1 }) })), el("span", undefined, `HTTP ${entry.status}`), el("time", "wb-record-time", new Date(entry.at).toLocaleTimeString(intlLocale(), { hour12: false })), el("div", "wb-sub", `${actionNames[entry.action] ? actionName(entry.action) : t("任务请求")}${entry.waitMs ? t(" · 等待 {seconds} 秒后重试", { seconds: entry.waitMs / 1000 }) : entry.error ? t(" · 本次请求停止重试") : t(" · 请求已恢复")}`));
        chain.append(step);
      }
      content.append(chain);
    }
    const logs = (job.logs || []).filter(entry => recordChannel === "all" || (entry.channel || jobChannels(job)[0]) === recordChannel);
    if (!logs.length && !retries.length) content.append(el("p", "wb-sub", job.status === "queued" ? t("等待空闲账号槽位…") : t("暂无执行明细")));
    for (const entry of logs) content.append(logLine(entry, view, job));
    if (showActions) {
      const controls = el("div", "wb-record-actions"), feedback = workStatus();
      if (badJob(job) && hooks.onRetry) controls.append(workButton(t("现在重试"), () => hooks.onRetry(job.id), feedback));
      if (["queued", "running"].includes(job.status) && hooks.onCancel) controls.append(workButton(t("停止执行"), () => hooks.onCancel(job.id), feedback));
      for (const id of job.accounts || []) {
        const account = view.accounts.find(a => a.id === id);
        if (account && badJob(job) && hooks.onPauseAccount) controls.append(workButton(t("{action} {name} 任务", { action: t(account.paused ? "恢复" : "暂停"), name: account.name }), () => hooks.onPauseAccount(id, !account.paused), feedback));
      }
      if (controls.children.length) content.append(controls, feedback);
    }
    detail.append(summary, content); return detail;
  }
  function logLine(entry, view, job) {
    const row = el("div", `wb-channel-log${logFailed(entry) ? " urgent" : ""}`);
    row.append(el("time", "wb-record-time", new Date(entry.at).toLocaleTimeString(intlLocale(), { hour12: false })), el("strong", undefined, view.accounts.find(a => a.id === entry.account)?.name || t("系统")), el("span", "wb-log-message", entry.message));
    return row;
  }
  function queuePanel(view, now) {
    const panel = el("section", "wb-work-card"), jobs = view.jobs || [], grid = el("div", "wb-queue-grid"), latest = new Map();
    panel.append(line(el("h2", "wb-work-title", t("任务队列进度")), el("span", "wb-sub", t("并发上限 {count}", { count: view.settings?.concurrency || 1 }))));
    for (const job of jobs) for (const row of job.queue || []) if (!latest.has(row.account)) latest.set(row.account, row);
    let waiting = 0;
    for (const account of view.accounts) {
      const row = latest.get(account.id), state = account.paused ? "paused" : row?.status || "idle";
      const labels = { ...Object.fromEntries(Object.entries(slotStates).map(([k,[v]]) => [k, t(v)])), idle: t(account.enterprise ? "只读看板" : "空闲"), paused: t("已暂停"), skipped: t("已跳过") };
      const card = el("div", "wb-account-progress"), label = el("span", "wb-account-state"), name = el("strong", undefined, account.name);
      label.dataset.state = state; label.append(el("i", "wb-state-dot"), labels[state] || state);
      const waitSeconds = row?.retryAt > now ? Math.ceil((row.retryAt - now) / 1000) : 0;
      const message = account.paused ? t("任务暂停，看板继续更新") : waitSeconds ? t("请求退避 · {seconds} 秒后重试", { seconds: waitSeconds }) : state === "queued" ? t("等待槽位 #{position}", { position: ++waiting }) : row?.message || t("等待下一次执行");
      card.append(name, label, el("div", "wb-sub", message));
      if (row && state === "running") {
        const progress = el("progress"); progress.max = row.total; progress.value = row.completed;
        progress.setAttribute("aria-label", t("{name} 本轮动作 {done}/{total}", { name: account.name, done: row.completed, total: row.total }));
        card.append(el("span", "wb-sub", t("本轮动作 {done}/{total}", { done: row.completed, total: row.total })), progress);
      }
      if (account.paused && hooks.onPauseAccount) { const feedback = workStatus(); card.append(workButton(t("恢复任务"), () => hooks.onPauseAccount(account.id, false), feedback), feedback); }
      grid.append(card);
    }
    panel.append(grid);
    if (!view.accounts.length) panel.append(el("p", "wb-calm", t("还没有读取到账号")));
    const failures = jobs.filter(job => badJob(job) && !jobs.some(next => next.retryOf === job.id));
    const attention = el("div", "wb-queue-records");
    attention.append(el("h2", "wb-work-title", t("需要关注的失败")));
    for (const job of failures) attention.append(executionRecord(job, view));
    if (!failures.length) attention.append(el("p", "wb-sub", t("当前没有待处理的失败")));
    panel.append(attention); return panel;
  }
  function workRecords(view, logsOnly) {
    const panel = el("section", "wb-work-card"), toolbar = el("div", "wb-records-toolbar");
    const selected = logsOnly ? logsChannel : recordChannel, failed = logsOnly ? logsFailed : recordsFailed;
    toolbar.append(segs(channelNames.map(([k, v]) => [k, t(v)]), selected, value => { if (logsOnly) logsChannel = value; else recordChannel = value; again(); }, t("日志频道")));
    const label = el("label", "wb-record-filter"), check = el("input");
    check.type = "checkbox"; check.checked = failed;
    check.onchange = () => { if (logsOnly) logsFailed = check.checked; else recordsFailed = check.checked; again(); };
    label.append(check, t("仅看失败")); toolbar.append(label); panel.append(toolbar);
    let count = 0;
    if (logsOnly) {
      const entries = (view.jobs || []).flatMap(job => (job.logs || []).map(entry => ({ entry, job }))).sort((a,b) => Date.parse(b.entry.at) - Date.parse(a.entry.at));
      for (const { entry, job } of entries) {
        if (selected !== "all" && (entry.channel || jobChannels(job)[0]) !== selected || failed && !logFailed(entry)) continue;
        panel.append(logLine(entry, view, job)); count++;
      }
    } else {
      const jobs = view.jobs || [];
      const prior = prizeRecord && !jobs.some(job => job.id === prizeRecord) && view.pastPrizeJobs?.find(job => job.id === prizeRecord);
      for (const job of prior ? [prior, ...jobs] : jobs) {
        if (selected !== "all" && !jobChannels(job).includes(selected) || failed && !badJob(job)) continue;
        panel.append(executionRecord(job, view, job !== prior)); count++;
      }
    }
    if (!count) panel.append(el("p", "wb-calm", failed ? t("没有符合条件的失败记录") : t("暂无记录")));
    return panel;
  }
  function scheduleWorkbench(view, now) {
    const root = el("div", "wb-schedule-workspace"), top = schedule(view);
    if (top) root.append(top);
    root.append(segs([["queue", t("队列")], ["runs", t("执行记录")], ["logs", t("日志")]], workTab, value => { workTab = value; again(); }, t("定时与记录视图"), null, "workTab"));
    const columns = el("div", "wb-workbench");
    columns.append(workTab === "queue" ? queuePanel(view, now) : workRecords(view, workTab === "logs"), taskSettings(view));
    root.append(columns); return root;
  }

  // Compact bottom summary strip on Board linking to Schedule & Logs tab.
  function scheduleBridge(view) {
    const today = view?.today;
    if (!today?.slots) return null;
    const bar = el("div", "wb-bridge"), leftBox = el("div", "wb-bridge-info");
    leftBox.append(el("span", "wb-label", t("今日定时")));
    const cnOn = view.enabled !== false, hasIntl = today.slots.some(s => s.kind.startsWith("intl-"));
    const next = today.next;
    leftBox.append(el("span", `wb-pill ${cnOn ? "ok" : ""}`, t(cnOn ? "国内版运行中" : "国内版已暂停")));
    if (hasIntl) {
      const intlOn = view.intlEnabled !== false;
      leftBox.append(el("span", `wb-pill ${intlOn ? "ok" : ""}`, t(intlOn ? "国际版运行中" : "国际版已暂停")));
    }
    leftBox.append(el("span", "wb-sub", next ? t("下一次 {time} {kind}", { time: next.runAt || next.at, kind: slotName(next.kind) }) : t("今日时段已执行完")));
    const go = el("button", "wb-link-btn", t("查看全部 {count} 个时段与执行记录 →", { count: today.slots.length }));
    go.type = "button";
    go.onclick = () => goTab("schedule");
    bar.append(leftBox, go);
    return bar;
  }

  function signin(view, now) {
    const s = view?.signin;
    if (!s || (s.status !== "waiting" && now - Date.parse(s.finished) > 10 * 60_000)) return null;
    const target = s.account && view.accounts?.find(a => a.reloginTarget === s.account);
    const recovered = s.recovered === true && target?.balance && !target.errors?.balance && !target.loginSync && !(target.expires > 0 && target.expires <= now)
      && (target.errorStatus ? !Object.values(target.errorStatus).includes(401) : !Object.values(target.errors || {}).some(message => /^(?:[^:\n]+: )?HTTP 401(?:[，,]|$)/.test(String(message))));
    if (s.status === "failed" && recovered) return null;
    const identity = [s.realm || "", s.account || "", s.status || "", s.started || "", s.finished || "", s.sync || ""].join("|");
    if (dismissedSignin === identity) return null;
    const box = el("div", `wb-signin ${s.status}`);
    if (s.status !== "waiting") {
      const close = el("button", "wb-signin-close", "✕");
      close.type = "button";
      close.setAttribute("aria-label", t("关闭登录提示"));
      close.title = t("关闭登录提示");
      close.onclick = () => {
        dismissedSignin = identity;
        signinDismissedStore.set(identity);
        layout?.notice?.replaceChildren();
      };
      box.append(close);
    }

    if (s.account) {
      const kind = t(s.enterprise ? "企业账号" : s.realm === "intl" ? "国际个人" : "国内个人");
      const target = t("{name}（{kind}）", { name: s.accountName || t("所选账号"), kind });
      if (s.status === "waiting") {
        box.append(el("div", undefined, t("正在等待 {target} 重新登录。{hint}", { target, hint: s.noOpen ? t("请将登录地址复制到对应账号的浏览器或无痕窗口。") : t("请在 Magpie 打开的浏览器中完成登录。") })));
        if (s.url) box.append(el("div", "wb-sub wb-url", t("登录地址：{url}", { url: s.url })));
      } else {
        const sync = { checking: "已确认新的登录凭据，正在更新看板。", unverified: "已保存新凭据，但登录状态尚未确认，请刷新看板。", verified: "登录状态已恢复，看板已更新。", rejected: "新凭据仍显示登录失效，请重新登录或检查 Magpie 供应商页。" };
        box.append(el("div", undefined, s.status === "done" ? t("{target}：{note}", { target, note: t(sync[s.sync] || sync.checking) }) : t("{target}：重新登录未完成：{reason}", { target, reason: s.message || t("未知原因") })));
      }
      return box;
    }
    if (s.status === "waiting") {
      box.append(el("div", undefined, t("正在等待{service} 登录：请在打开的浏览器页面里完成登录，10 分钟内有效。登录由 Magpie 的 WorkBuddy 插件完成并保存。", { service: t(s.realm === "intl" ? "国际版 WorkBuddy AI" : "国内版 WorkBuddy") })));
      if (s.url) box.append(el("div", "wb-sub wb-url", t("没有自动打开的话，把这个地址复制到浏览器：{url}", { url: s.url })));
    } else box.append(el("div", undefined, s.status === "done" ? t("登录完成，账号会在看板刷新后出现；同一账号重新登录会替换原来的登录。") : t("登录没有完成：{reason}", { reason: s.message || t("未知原因") })));
    return box;
  }

  function spark(u) {
    const s = svg("svg", { viewBox: "0 0 56 20", class: "wb-spark", "aria-hidden": "true" });
    if (!u?.days.length) return s;
    const top = Math.max(...u.days.map(d => d.credit), 1), step = 52 / Math.max(1, u.days.length - 1);
    s.append(svg("polyline", { points: u.days.map((d, i) => `${2 + i * step},${18 - d.credit / top * 16}`).join(" ") }));
    return s;
  }

  function meter(b, now) {
    const m = el("div", "wb-meter");
    for (const p of b.packages) {
      const parts = [];
      for (const l of lotsOf(p)) { const k = l.expires ? tone(l.expires, now) : "long", tail = parts.at(-1); if (tail?.k === k) tail.balance += l.balance; else parts.push({ k, balance: l.balance, expires: l.expires }); }
      for (const part of parts) { const seg = el("span", `wb-seg ${part.k}`); seg.style.width = `${part.balance / b.size * 100}%`; seg.title = t("{name} {credits} 积分 · {expiry}", { name: short(p.name), credits: num(part.balance), expiry: part.expires ? t("{time} 起{action}", { time: when(part.expires), action: lapse(p) }) : t("长期有效") }); m.append(seg); }
    }
    return m;
  }

  function attention(rows, now) {
    const items = [], manual = new Map();
    const network = last?.[1]?.networkPaused;
    const webEnabled = last?.[1]?.intl?.web !== false;
    if (network) items.push({ tone: "urgent", text: t("网络/代理连续失败，自动任务暂停至 {time}", { time: when(network.until) }), aside: network.message || t("自动重试已暂停，手动执行仍可用"), title: t("连续网络错误后暂停定时任务，避免整轮卡在超时；修好代理或网络后可以手动执行确认恢复"), order: -3 });
    for (const { account, prize, at, job } of last[1].prizeReminders || []) {
      const name = rows.find(a => a.id === account)?.name;
      if (name) items.push({ kind: "prize", tone: "urgent", text: t("{name} 获得实物奖「{prize}」", { name, prize }), at, job, order: -1.5 });
    }
    for (const a of rows) {
      if (a.restricted) items.push({ tone: "urgent", text: t("{name}：账号被上游限制，自动任务今天已暂停", { name: a.name }), aside: a.restricted.message || t("请先在官方客户端确认账号状态"), title: t("识别到上游限制后，本插件今天不再自动执行这个账号，避免继续触发风控"), order: -2 });
      if (a.webPaused && webEnabled) items.push({ tone: "urgent", text: t("{name}：国际版网页会话今天已暂停", { name: a.name }), aside: t("缺 CODEBUDDY_API_KEY，免费账号无法提供；不想看到可在设置关掉「每天跑一次网页会话」"), title: t("{reason}；修好 Key 或代理后可在「立即执行」里手动重试", { reason: a.webPaused.message || t("缺少 CODEBUDDY_API_KEY") }), order: -1 });
      for (const task of a.realm === "intl" ? [] : a.tasks?.open || []) {
        if (task.state === "manual") {
          const e = manual.get(task.title) || { ...task, count: 0 };
          e.count++; e.ends = Math.min(e.ends || Infinity, task.ends || Infinity);
          manual.set(task.title, e);
        } else if (task.ends && task.ends > now && task.ends - now <= 7 * DAY) {
          items.push({ tone: tone(task.ends, now), text: t("{name}：任务「{title}」{when}截止", { name: a.name, title: task.title, when: left(task.ends, now) }), aside: task.credit ? t("+{credits} 积分", { credits: num(task.credit) }) : "", title: task.note, order: task.ends });
        }
      }
      const compensation = a.compensation;
      if (compensation?.active && !compensation.claimed && compensation.credit > 0) items.push({ tone: compensationEnd(compensation) - now <= 48 * 3600_000 ? "urgent" : "soon", text: t("{name}：官方补偿 {credits} 积分待领", { name: a.name, credits: num(compensation.credit) }), aside: compensationLeft(compensation, now), order: -1 });
      for (const c of a.campaigns || []) {
        // Campaign manual tasks stay in the Tasks tab; they are not things this
        // plugin can do, so they do not raise reminders here.
        if (c.error) items.push({ tone: "soon", text: t("{name}：{label}读取失败", { name: a.name, label: c.label }), aside: c.error, order: 0.5 });
      }
      for (const [part, message] of Object.entries(a.errors || {})) {
        if (a.loginSync && loginUnauthorized(message, a, part)) continue;
        items.push({ tone: "urgent", text: t("{name}：{part}读取失败", { name: a.name, part: parts[part] ? t(parts[part]) : part }), aside: message, order: 0 });
      }
      if (a.loginSync) items.push({ tone: "soon", text: t("{name}：{note}", { name: a.name, note: loginSyncNote(a) }), order: 0 });
      else if (a.expires && a.expires <= now) items.push({ tone: "urgent", text: t("{name} 的登录已过期", { name: a.name }), aside: t("请在 Magpie「供应商」确认登录状态"), order: 0 });
    }
    const unsigned = rows.map(a => [a, checked(a)]).filter(([, c]) => c && ["warn", "urgent"].includes(c.tone));
    for (const intl of [false, true]) {
      const off = unsigned.find(([a]) => (a.realm === "intl") === intl && a.checkin.outcome === "off")?.[1];
      if (off) items.push({ tone: "soon", text: t("{realm}{label}", { realm: t(intl ? "国际版" : "国内版"), label: off.label }), aside: off.note, order: 1 });
    }
    for (const [a, c] of unsigned.filter(([a]) => a.checkin.outcome !== "off")) items.push({ tone: c.tone === "urgent" ? "urgent" : "soon", text: t("{name}：{label}", { name: a.name, label: c.label }), aside: c.note, order: 1 });
    const spent = new Map();
    for (const a of rows) for (const l of (a.limits || []).filter(l => !l.queued)) {
      const s = spent.get(l.model) || { names: [], known: [], unknown: [], resets: [] };
      s.names.push(a.name);
      if (l.resets) { s.known.push(a.name); s.resets.push(l.resets); } else s.unknown.push(a.name);
      spent.set(l.model, s);
    }
    for (const [model, s] of spent) items.push({ kind: "limit", tone: "soon", text: t("{model} 额度已用完（{names}）", { model, names: listSep(s.names) }), aside: limitRecovery(s.resets, s.known, s.unknown, now), title: t("这个模型的额度用完了，到点前可以换别的模型"), order: 2 });
    const queued = new Map();
    for (const a of rows) for (const l of (a.limits || []).filter(l => l.queued)) { const q = queued.get(l.model); if (q) { q.names.push(a.name); if (l.queued.at > q.at) Object.assign(q, l.queued); } else queued.set(l.model, { names: [a.name], ...l.queued }); }
    for (const [model, q] of queued) items.push({ kind: "limit", queued: true, tone: "soon", text: t("{model} 排队中（{names}）", { model, names: listSep(q.names) }), aside: t("预计 {when} 排到", { when: left(q.until, now) }), title: queueNote(q), order: 2.5 });
    const soon = new Map();
    for (const e of lapsing(rows).filter(g => g.expires - now <= 10 * DAY)) { const s = soon.get(e.name); if (s) { s.balance += e.balance; s.days++; } else soon.set(e.name, { ...e, first: e.balance, days: 1 }); }
    for (const e of soon.values()) items.push({ tone: tone(e.expires, now), text: e.resets ? t("{name}还剩 {credits} 积分，用不完会清零", { name: e.name, credits: num(e.balance) }) : e.days > 1 ? t("{credits} 积分（{name}）10 天内分 {days} 天作废", { credits: num(e.balance), name: e.name, days: e.days }) : t("{credits} 积分（{name}）将作废", { credits: num(e.balance), name: `${e.name}${e.count > 1 ? ` ×${e.count}` : ""}` }), aside: e.days > 1 ? t("最早 {time} · {credits} 积分", { time: when(e.expires), credits: num(e.first) }) : `${when(e.expires)}${e.resets ? t(" 重置") : ""} · ${left(e.expires, now)}`, order: e.expires });
    for (const e of manual.values()) items.push({ tone: "soon", text: t("「{title}」{kind}", { title: e.title, kind: `${e.intl ? t("需在国际版客户端完成") : t("需手动完成")}${e.count > 1 ? ` ×${e.count}` : ""}` }), aside: [e.credit ? t("+{credits} 积分", { credits: num(e.credit * e.count) }) : "", e.ends !== Infinity && e.ends ? t("{date} 截止", { date: date(e.ends) }) : ""].filter(Boolean).join(" · "), title: e.note, order: Infinity });
    return items.sort((x, y) => x.order - y.order);
  }

  let noting = false;
  function alerts(items) {
    if (!items.length) return el("div", "wb-calm", t("没有需要你处理的事"));
    const group = el("div", "wb-alert-group");
    const row = (i, plain) => {
      const r = el("div", `wb-alert-row ${plain ? "plain" : i.tone || "plain"}`), text = el("span", "wb-alert-text"), aside = el("span", "wb-alert-aside");
      if (i.kind === "prize") {
        r.className += " wb-alert-prize";
        text.append(el("strong", undefined, i.text), el("span", "wb-sub", t("请到成长中心填写收件信息")));
        const time = el("time", undefined, when(Date.parse(i.at))), button = el("button", "wb-alert-toggle", t("查看执行记录"));
        time.dateTime = i.at;
        button.type = "button";
        button.onclick = () => {
          prizeRecord = i.job;
          workTab = "runs";
          recordChannel = "all";
          recordsFailed = false;
          recordsOpen.add(i.job);
          goTab("schedule");
          const summary = document.getElementById(`wb-record-${i.job}`);
          summary.focus({ preventScroll: true });
          summary.scrollIntoView({ block: "nearest" });
        };
        aside.append(time, button);
      } else {
        text.textContent = i.text;
        aside.textContent = i.aside || "";
      }
      if (i.title) r.title = i.title;
      r.append(text, aside);
      return r;
    };
    const box = (list, head, cls) => { const b = el("section", `wb-alert-section${cls ? ` ${cls}` : ""}`); b.setAttribute("aria-label", head); b.append(el("div", "wb-alert-section-head", head), ...list.map(i => row(i))); return b; };
    const limited = items.filter(i => i.kind === "limit"), urgent = items.filter(i => i.kind !== "limit" && i.tone === "urgent"), rest = items.filter(i => i.kind !== "limit" && i.tone !== "urgent");
    if (limited.length) {
      const spent = limited.filter(i => !i.queued).length, queued = limited.length - spent;
      group.append(box(limited, [spent && t("模型额度用完 {count} 个", { count: spent }), queued && t("排队中 {count} 个", { count: queued })].filter(Boolean).join(" · "), ""));
    }
    if (urgent.length) group.append(box(urgent, t("需要你处理"), "urgent"));
    if (rest.length) {
      const fold = el("details", "wb-alert-more"), head = el("summary", "wb-alert-more-head");
      head.append(el("span", undefined, t("其他提醒")), el("span", "wb-alert-more-count", t("{count} 件", { count: rest.length })));
      fold.open = noting;
      fold.ontoggle = () => { noting = fold.open; };
      const body = el("div", "wb-alert-more-body");
      body.append(...rest.map(i => row(i, true)));
      fold.append(head, body);
      group.append(fold);
    }
    return group;
  }

  // Board reminders share the quota card's full-width disclosure row.
  function alertFooter(rows, now, skipLimits) {
    let items = attention(rows, now);
    if (skipLimits) items = items.filter(i => i.kind !== "limit");
    if (!items.length) return skipLimits ? null : el("p", "wb-alert-empty", t("没有需要你处理的事"));
    const limited = items.filter(i => i.kind === "limit"), urgent = items.filter(i => i.kind !== "limit" && i.tone === "urgent"), rest = items.filter(i => i.kind !== "limit" && i.tone !== "urgent");
    const strip = el("details", `wb-alert-footer${urgent.length ? " has-urgent" : limited.length ? " has-warn" : ""}`);
    const bar = el("summary", "wb-alert-bar"), chips = el("span", "wb-alert-chips");
    const headline = urgent.length ? t("需处理 {count} 件", { count: urgent.length }) : limited.length ? t("限额/排队 {count} 项", { count: limited.length }) : t("提醒 {count} 件", { count: rest.length });
    const preview = [...urgent, ...limited, ...rest].slice(0, urgent[0]?.kind === "prize" ? 1 : 2);
    chips.append(el("span", "wb-label", t("待处理事件")), el("span", "wb-alert-mark", headline), el("span", "wb-alert-preview", preview.map(i => i.aside ? `${i.text} · ${i.aside}` : i.text).join(" · ")));
    const expand = t("展开全部 {count} 条", { count: items.length });
    strip.open = alertDisclosure?.open ?? false;
    alertDisclosure = strip;
    const label = el("span", "wb-alert-control", strip.open ? t("收起") : expand);
    strip.ontoggle = () => {
      label.textContent = strip.open ? t("收起") : expand;
    };
    const body = el("div", "wb-alert-drawer");
    body.append(alerts(items));
    const caret = el("span", "wb-chevron", "›");
    caret.setAttribute("aria-hidden", "true");
    bar.append(chips, label, caret);
    strip.append(bar, body);
    return strip;
  }

  // Read-only quota summary with expandable refusal and queue records.
  function quotaCard(rows, now) {
    const models = new Map();
    for (const a of rows) for (const l of (a.limits || [])) {
      const m = models.get(l.model) || { model: l.model, names: new Set(), resets: [], queued: [], known: new Set(), limited: new Set() };
      m.names.add(a.name);
      if (l.queued) m.queued.push(l.queued); else if (l.resets) { m.resets.push(l.resets); m.known.add(a.name); } else m.limited.add(a.name);
      models.set(l.model, m);
    }
    const card = el("section", "wb-quota"), head = el("div", "wb-quota-head");
    head.append(el("h2", "wb-quota-title", t("模型额度")), el("span", models.size ? "wb-quota-state-summary warn" : "wb-quota-state-summary", models.size ? t("{count} 个模型有额度或排队记录", { count: models.size }) : t("未记录到额度耗尽或排队")));
    const details = el("details", "wb-quota-details"), summary = el("summary", "wb-quota-summary");
    const caret = el("span", "wb-chevron", "›");
    caret.setAttribute("aria-hidden", "true");
    summary.append(head, el("span", "wb-quota-toggle", models.size ? t("查看记录") : t("监测说明")), caret);
    details.append(summary);
    for (const m of models.values()) {
      const row = el("div", "wb-quota-row"), q = m.queued[0], states = [];
      if (q) states.push(t("第 {position} 位 · 预计 {when} 排到", { position: q.position, when: left(q.until, now) }));
      if (m.resets.length || m.limited.size) states.push(limitRecovery(m.resets, [...m.known], [...m.limited], now));
      row.append(el("span", "wb-quota-model", m.model), el("span", "wb-quota-desc", t("{names} · {state}", { names: listSep([...m.names]), state: t(q ? "排队中" : "额度已用完") })), el("span", "wb-quota-state", states.join(" · ") || t("额度受限")));
      details.append(row);
    }
    details.append(el("p", "wb-sub", t("依据真实请求拒绝和 Magpie 路由日志记录；未发现异常不代表已探测所有模型。")));
    card.append(details);
    return card;
  }

  // Accounts: a health and task matrix. Login renewal stays in Magpie.
  const accountSelection = new Set(), accountExpanded = new Set();
  const accountScopes = {
    all: ["全部账号", "全部", "暂无账号"],
    domestic: ["国内个人", "国内", "暂无国内个人账号"],
    international: ["国际个人", "国际", "暂无国际个人账号"],
    enterprise: ["企业", "企业", "暂无企业账号"],
    abnormal: ["仅看异常", "异常", "暂无异常账号"]
  };
  let accountScope = "all";
  const accountHealthLabels = { normal: "正常", disabled: "已停用", paused: "任务已暂停", expired: "登录已过期", checking: "登录待核验", restricted: "账号受限", limited: "请求退避", quota: "模型额度用完", failed: "连续失败", attention: "执行失败" };
  const renewalNotes = new Map([
    ["server_rejected", "服务器拒绝续期，请到 Magpie官方插件重新登录"],
    ["network_failed", "网络失败"],
    ["save_failed", "续期成功，但新登录未保存，请检查 Magpie"]
  ]);
  const loginUnauthorized = (message, account, key) => account?.errorStatus && key && key in account.errorStatus ? account.errorStatus[key] === 401 : /^(?:[^:\n]+: )?HTTP 401(?:[，,]|$)/.test(String(message));
  const loginSyncNote = a => a.loginSync === "checking" ? t("新凭据已保存，正在同步") : a.loginSync === "unverified" ? t("登录状态待确认，请刷新看板") : null;
  const renewalNote = (a, entries = []) => loginSyncNote(a) ?? (renewalNotes.has(a.renewalIssue) ? t(renewalNotes.get(a.renewalIssue)) : null)
    ?? (entries.some(([key, message]) => loginUnauthorized(message, a, key)) ? t("登录可能已失效，请到 Magpie官方插件检查") : null);
  const accountHealthGroup = state => state === "normal" ? "normal" : ["paused", "disabled"].includes(state) ? "paused" : state === "failed" ? "failed" : "attention";
  const accountHealthTone = state => state === "normal" ? "ok" : ["failed", "expired"].includes(state) ? "urgent" : ["paused", "disabled"].includes(state) ? "neutral" : "warn";
  const accountState = (a, now) => a.loginSync && a.enabled !== false && !a.paused && !["paused", "disabled"].includes(a.health?.state) ? "checking" : a.health?.state || (a.enabled === false ? "disabled" : a.paused ? "paused" : a.expires && a.expires <= now ? "expired" : "normal");
  const accountKind = a => a.enterprise ? "enterprise" : abroad(a) ? "international" : "domestic";

  function accountNextExpiry(a, now) {
    const lots = [];
    for (const p of a.balance?.packages || []) for (const l of lotsOf(p)) if (l.balance > 0 && l.expires && l.expires > now) lots.push({ ...l, resets: p.resets });
    const next = lots.sort((x, y) => x.expires - y.expires)[0];
    return next ? t("最近一笔积分 {time} {action}", { time: when(next.expires), action: lapse(next) }) : t("暂无可计算的积分到期日");
  }

  function accountFailedJob(view, a) {
    return (view.jobs || []).find(job => {
      if (!badJob(job) || !job.accounts?.includes(a.id)) return false;
      if ((view.jobs || []).some(next => next.retryOf === job.id)) return false;
      const queued = job.queue?.find(row => row.account === a.id);
      return !queued || !["succeeded", "paused", "skipped"].includes(queued.status);
    });
  }

  // Select a backend-issued identity, not a nickname or display ID.
  let reloginChoice = "", reloginSending = false, reloginNotice = "", reloginBad = false;
  let reloginPopup, reloginListeners = false;
  function fitReloginPopup() {
    if (!reloginPopup?.pick.isConnected) return;
    const { button, pick } = reloginPopup;
    const { left, right } = button.getBoundingClientRect(), width = pick.offsetWidth;
    const limit = document.documentElement.clientWidth - 12;
    const preferred = left + width <= limit ? left : right - width;
    pick.style.left = `${Math.max(12, Math.min(preferred, limit - width)) - left}px`;
  }
  function closeReloginPopup(focus = false) {
    if (!reloginPopup) return;
    const { button, pick } = reloginPopup;
    reloginChoice = ""; reloginPopup = undefined;
    pick.remove();
    button.setAttribute("aria-expanded", "false");
    if (focus) button.focus({ preventScroll: true });
  }
  function reloginControl(a, view, now) {
    const signedOut = (a.expires > 0 && a.expires <= now) || (!a.balance && loginUnauthorized(a.errors?.balance, a, "balance"));
    if ((!signedOut && !a.loginSync) || !hooks.onRelogin || !/^[a-f0-9]{64}$/.test(a.reloginTarget || "")) return null;
    const target = a.reloginTarget;
    const disabled = () => !!a.loginSync || reloginSending || view.signin?.status === "waiting" || hooks.requestLocked?.() === true;
    const wrap = el("div", "wb-relogin"), button = el("button", "wb-account-detail-action wb-relogin-open", t(a.loginSync === "checking" ? "正在同步…" : a.loginSync === "unverified" ? "待核验" : "重新登录"));
    if (a.loginSync) button.title = loginSyncNote(a);
    button.type = "button"; button.disabled = disabled();
    button.setAttribute("aria-label", t("重新登录 {name}（{kind}）", { name: a.name, kind: t(a.enterprise ? "企业账号" : a.realm === "intl" ? "国际个人" : "国内个人") }));
    const open = () => {
      reloginChoice = target;
      reloginNotice = ""; reloginBad = false; again();
    };
    const menuId = "wb-relogin-" + target;
    button.setAttribute("aria-expanded", String(!disabled() && reloginChoice === target));
    button.setAttribute("aria-controls", menuId);
    button.dataset.usageControl = "relogin:" + target;
    button.append(icon(downIcon, 10));
    button.onclick = () => {
      if (disabled()) return;
      if (reloginChoice === target) closeReloginPopup();
      else open();
    };
    wrap.onkeydown = event => {
      if (event.key === "Escape" && reloginChoice === target) {
        event.preventDefault(); event.stopPropagation(); closeReloginPopup(true);
      } else if (["ArrowDown", "ArrowUp"].includes(event.key) && !disabled()) {
        event.preventDefault();
        if (reloginChoice !== target) open();
        const choices = reloginPopup?.pick.children;
        if (!choices?.length) return;
        const i = Array.prototype.indexOf.call(choices, document.activeElement);
        const next = event.key === "ArrowDown" ? i + 1 : i < 0 ? choices.length - 1 : i - 1;
        choices[(next + choices.length) % choices.length].focus();
      }
    };
    wrap.append(button);
    if (reloginChoice === target && !disabled()) {
      const pick = el("div", "wb-relogin-choices");
      pick.id = menuId;
      pick.setAttribute("role", "group"); pick.setAttribute("aria-label", t("选择重新登录方式"));
      for (const [noOpen, label] of [[false, "通过 WorkBuddy 插件登录"], [true, "手动打开登录地址"]]) {
        const option = el("button", "wb-relogin-option", t(label));
        if (!noOpen) option.append(el("span", "wb-relogin-recommended", t("推荐")));
        option.type = "button";
        option.onclick = async () => {
          if (disabled() || reloginChoice !== target) return;
          reloginSending = true; reloginChoice = "";
          reloginNotice = "正在提交重新登录…"; reloginBad = false; again();
          try {
            await hooks.onRelogin(a.realm, target, noOpen);
            reloginNotice = "已提交重新登录，请查看登录状态。";
          } catch (error) {
            reloginNotice = error.message || "未能确认登录请求，请检查 Magpie 供应商页。"; reloginBad = true;
          } finally { reloginSending = false; again(); }
        };
        pick.append(option);
      }
      wrap.append(pick);
      reloginPopup = { wrap, button, pick };
    }
    return wrap;
  }

  function reloginFeedback() {
    if (!reloginNotice) return null;
    const feedback = el("p", `wb-sub wb-relogin-feedback${reloginBad ? " urgent" : ""}`, t(reloginNotice));
    feedback.setAttribute("role", "status");
    return feedback;
  }

  function accountsView(rows, view, now) {
    const box = el("div", "wb-accounts"), intro = el("div", "wb-accounts-intro"), introText = el("div");
    introText.append(el("h2", undefined, t("账号与健康")), el("p", "wb-sub", t("查看各号的健康状态与下一次定时。停用后只暂停任务，看板继续更新。")));
    intro.append(introText);

    const byScope = { all: rows, domestic: [], international: [], enterprise: [], abnormal: [] };
    const healthCounts = { normal: 0, attention: 0, failed: 0, paused: 0 };
    for (const a of rows) {
      const group = accountHealthGroup(accountState(a, now));
      healthCounts[group]++;
      byScope[accountKind(a)].push(a);
      if (group !== "normal") byScope.abnormal.push(a);
    }
    const summary = el("div", "wb-account-summary");
    for (const [key, label] of [["normal", "正常"], ["attention", "需留意"], ["failed", "连续失败"], ["paused", "已暂停"]]) {
      const count = healthCounts[key], item = el("span", `wb-account-summary-item ${key === "normal" ? "ok" : key === "failed" ? "urgent" : key === "paused" ? "neutral" : "warn"}`);
      item.dataset.count = String(count);
      item.append(el("i", "wb-account-status-dot"), t(label), el("strong", undefined, String(count)));
      summary.append(item);
    }
    const scopes = el("div", "wb-segs wb-account-scopes");
    scopes.setAttribute("role", "radiogroup");
    scopes.setAttribute("aria-label", t("账号范围"));
    for (const [key, [full, short]] of Object.entries(accountScopes)) {
      const option = el("label"), input = el("input", "wb-account-scope-input"), face = el("span", "wb-seg-btn");
      const count = byScope[key].length;
      input.type = "radio";
      input.name = "wb-account-scope";
      input.id = `wb-account-scope-${key}`;
      input.dataset.accountScope = key;
      input.checked = key === accountScope;
      input.setAttribute("aria-label", t("{scope} {count} 个账号", { scope: t(full), count }));
      input.setAttribute("aria-controls", "wb-account-results");
      input.onchange = () => { accountScope = key; render(layout.host, view); };
      face.setAttribute("aria-hidden", "true");
      face.append(el("span", "wb-account-scope-full", t(full)), el("span", "wb-account-scope-short", t(short, { compact: true })), el("span", "wb-account-scope-count", String(count)));
      option.append(input, face);
      scopes.append(option);
    }
    const toolbar = el("div", "wb-account-toolbar");
    toolbar.append(summary, scopes);
    box.append(intro, toolbar);
    const reloginStatus = reloginFeedback();
    if (reloginStatus) box.append(reloginStatus);

    const selectedIds = [...accountSelection].filter(id => rows.some(a => a.id === id && a.enabled !== false));
    for (const id of [...accountSelection]) if (!rows.some(a => a.id === id && a.enabled !== false)) accountSelection.delete(id);
    const selectedCount = el("p", "wb-account-selection-count", t("已选 {count} 个账号", { count: selectedIds.length }));
    selectedCount.setAttribute("role", "status");
    selectedCount.hidden = selectedIds.length === 0;
    box.append(selectedCount);

    const wrap = el("div", "wb-account-table-wrap"), table = el("table", "wb-account-table"), head = el("thead"), body = el("tbody"), headRow = el("tr");
    table.setAttribute("aria-label", t("账号健康表"));
    const selectHead = el("th"), selectAll = el("input");
    selectAll.type = "checkbox";
    selectAll.setAttribute("aria-label", t("选择当前筛选的全部账号"));
    selectHead.append(selectAll); headRow.append(selectHead);
    for (const title of ["账号", "健康状态 · 下次定时", "停用账号"]) headRow.append(el("th", undefined, t(title)));
    head.append(headRow);

    const visibleRows = byScope[accountScope];
    selectAll.checked = visibleRows.length > 0 && visibleRows.every(a => accountSelection.has(a.id));
    selectAll.indeterminate = visibleRows.some(a => accountSelection.has(a.id)) && !selectAll.checked;
    selectAll.onchange = () => { for (const a of visibleRows) selectAll.checked ? accountSelection.add(a.id) : accountSelection.delete(a.id); again(); };

    const feedback = workStatus();
    for (const a of visibleRows) {
      const health = a.health || {}, state = accountState(a, now);
      const healthTone = accountHealthTone(state), detailId = `account-detail-${String(a.id).replace(/[^A-Za-z0-9_-]/g, "-")}`;
      const failedJob = accountFailedJob(view, a);
      const row = el("tr", `wb-account-main-row${accountSelection.has(a.id) ? " selected" : ""}`);
      row.dataset.account = a.id;

      const pick = el("td", "wb-account-pick"), select = el("input");
      select.type = "checkbox"; select.checked = accountSelection.has(a.id); select.disabled = a.enabled === false;
      select.setAttribute("aria-label", t("选择 {name}", { name: a.name }));
      select.onchange = () => { select.checked ? accountSelection.add(a.id) : accountSelection.delete(a.id); again(); };
      pick.append(select);

      const who = el("td"), account = el("div", "wb-account-identity"), avatar = el("span", "wb-account-avatar", String(a.name || "?").trim().slice(0, 1).toUpperCase());
      const info = el("div", "wb-account-info"), toggle = el("button", "wb-account-toggle");
      toggle.type = "button";
      toggle.setAttribute("aria-expanded", String(accountExpanded.has(a.id)));
      toggle.setAttribute("aria-controls", detailId);
      toggle.append(el("span", "wb-account-name", a.name), el("i", undefined, "›"));
      toggle.onclick = () => { accountExpanded.has(a.id) ? accountExpanded.delete(a.id) : accountExpanded.add(a.id); again(); };
      info.append(toggle, el("span", "wb-account-cell-meta", t(a.enterprise ? "企业账号" : accountScopes[accountKind(a)][0])));
      account.append(avatar, info); who.append(account);

      const healthCell = el("td", "wb-account-health-cell"), status = el("span", `wb-account-status ${healthTone}`);
      const healthText = state === "limited" && health.cooldownUntil > now ? t("{label} · {seconds} 秒", { label: t(accountHealthLabels[state]), seconds: Math.ceil((health.cooldownUntil - now) / 1000) }) : state === "failed" ? t("{label} · {count} 次", { label: t(accountHealthLabels[state]), count: health.failures || 0 }) : accountHealthLabels[state] ? t(accountHealthLabels[state]) : state;
      status.append(el("i", "wb-account-status-dot"), healthText);
      const lastSuccess = health.lastSuccess ? (days(Date.parse(health.lastSuccess), now) === 0 ? clock(Date.parse(health.lastSuccess)) : when(Date.parse(health.lastSuccess))) : t("暂无");
      const cooldown = health.cooldownUntil > now ? t("冷却 {seconds} 秒 · ", { seconds: Math.ceil((health.cooldownUntil - now) / 1000) }) : "";
      const next = health.next ? t("下次 {time}", { time: health.next }) : a.enterprise ? t("仅刷新看板") : ["paused", "disabled"].includes(state) ? t("暂停期间不执行") : t("等待下一次定时");
      const healthTop = el("div", "wb-account-health-top");
      healthTop.append(status, el("span", "wb-account-cell-meta", `${cooldown}${next}`));
      const healthNote = renewalNote(a, Object.entries(a.errors || {})) ?? t("最近成功 {time}{failures}", { time: lastSuccess, failures: health.failures ? t(" · 失败 {count} 次", { count: health.failures }) : "" });
      healthCell.append(healthTop, el("div", "wb-account-cell-meta", healthNote));

      const actionCell = el("td", "wb-account-pause-cell");
      if (a.enterprise || a.enabled === false) actionCell.append(el("span", "wb-account-readonly", t("只读")));
      else if (hooks.onPauseAccount) {
        const pause = workButton(t(a.paused ? "恢复账号" : "停用账号"), () => hooks.onPauseAccount(a.id, !a.paused), feedback);
        pause.className = `wb-account-pause${a.paused ? " paused" : ""}`;
        actionCell.append(pause);
      }

      const relogin = reloginControl(a, view, now);
      if (relogin) actionCell.append(relogin);
      row.append(pick, who, healthCell, actionCell);
      body.append(row);

      const detailRow = el("tr", "wb-account-detail-row"), detailCell = el("td"), disclosure = el("div", accountExpanded.has(a.id) ? "wb-account-disclosure open" : "wb-account-disclosure"), inner = el("div", "wb-account-disclosure-inner"), diagnostic = el("div", "wb-account-diagnostic");
      detailCell.colSpan = 4;
      disclosure.id = detailId;
      if (!accountExpanded.has(a.id)) { disclosure.inert = true; disclosure.setAttribute("aria-hidden", "true"); }
      const detailHead = el("div", "wb-account-detail-head"), heading = el("div"), balance = a.balance ? t("{amount} 积分", { amount: `${num(a.balance.balance)}${a.balance.size ? ` / ${num(a.balance.size)}` : ""}` }) : a.errors?.balance ? t("积分读取失败") : t("余额待手动刷新");
      heading.append(el("strong", undefined, t("{name} · 诊断与积分", { name: a.name })), el("p", "wb-account-cell-meta", t("{balance} · 连续失败 {count} 次 · {expiry}", { balance, count: health.failures || 0, expiry: accountNextExpiry(a, now) })));
      detailHead.append(heading);
      if (failedJob && hooks.onRetry) {
        const retry = workButton(t("重试失败操作"), () => hooks.onRetry(failedJob.id), feedback);
        retry.className = "wb-account-detail-action";
        detailHead.append(retry);
      }
      diagnostic.append(detailHead);
      const retries = (failedJob?.retries || []).filter(entry => entry.account === a.id);
      if (retries.length) {
        diagnostic.append(el("strong", "wb-account-chain-title", t("请求重试明细")));
        const chain = el("ol", "wb-account-retry-chain");
        for (const entry of retries) {
          const step = el("li", entry.error ? "urgent" : "ok");
          step.append(
            el("strong", undefined, entry.attempt === 1 ? t("首次请求") : t("重试 {n}/2", { n: entry.attempt - 1 })),
            el("span", undefined, `HTTP ${entry.status}`),
            el("time", undefined, new Date(entry.at).toLocaleTimeString(intlLocale(), { hour12: false })),
            el("div", "wb-account-cell-meta", `${actionNames[entry.action] ? actionName(entry.action) : t("任务请求")}${entry.waitMs ? t(" · 等待 {seconds} 秒后重试", { seconds: entry.waitMs / 1000 }) : entry.error ? t(" · 本次请求停止重试") : t(" · 请求已恢复")}`)
          );
          chain.append(step);
        }
        diagnostic.append(chain);
      } else {
        const errorLog = [...(failedJob?.logs || [])].reverse().find(entry => entry.account === a.id && logFailed(entry));
        if (errorLog) diagnostic.append(el("p", "wb-account-recent-error", `${when(Date.parse(errorLog.at))} · ${errorLog.message}`));
        else diagnostic.append(el("p", "wb-account-cell-meta", t("近期没有记录到失败重试。")));
      }
      inner.append(diagnostic); disclosure.append(inner); detailCell.append(disclosure); detailRow.append(detailCell); body.append(detailRow);
    }
    const results = el("div");
    results.id = "wb-account-results";
    if (visibleRows.length) {
      table.append(head, body); wrap.append(table);
      results.append(wrap, el("p", "wb-account-hint", t("点击账号名称展开诊断与最近失败重试链；勾选后批量操作。")));
    } else {
      results.append(el("p", "wb-account-empty", t(accountScopes[accountScope][2])));
    }
    box.append(results, feedback);

    const batch = el("div", "wb-account-batch"), refreshBatch = workButton(t("刷新余额"), () => {
      if (!hooks.onRunAction) throw new Error(t("当前页面不支持刷新余额"));
      return hooks.onRunAction("refresh", selectedIds);
    }, feedback), pauseBatch = workButton(t("暂停账号任务"), () => {
      const ids = selectedIds.filter(id => { const a = rows.find(row => row.id === id); return a && !a.enterprise && a.enabled !== false; });
      if (!ids.length) throw new Error(t("所选账号没有可暂停的个人任务"));
      return hooks.onPauseAccounts(ids, true);
    }, feedback), clear = el("button", "wb-account-batch-button", t("取消选择"));
    refreshBatch.className = pauseBatch.className = "wb-account-batch-button";
    refreshBatch.disabled = !selectedIds.length || !hooks.onRunAction;
    pauseBatch.disabled = !selectedIds.some(id => { const a = rows.find(row => row.id === id); return a && !a.enterprise && a.enabled !== false; }) || !hooks.onPauseAccounts;
    clear.type = "button";
    clear.onclick = () => { accountSelection.clear(); again(); };
    batch.append(refreshBatch, pauseBatch, clear);
    batch.classList.toggle("visible", selectedIds.length > 0);
    batch.inert = selectedIds.length === 0;
    batch.setAttribute("aria-label", t("账号批量操作"));
    batch.setAttribute("aria-hidden", String(selectedIds.length === 0));
    box.classList.toggle("has-selection", selectedIds.length > 0);
    layout.floating.append(batch);
    return box;
  }

  function builds(rows) {
    const all = [["cn", rows.filter(a => !abroad(a))], ["intl", rows.filter(abroad)]].filter(([, list]) => list.length);
    return order === "intl" ? all.reverse() : all;
  }

  function groupHead(kind, list, now, first, compact) {
    const head = el("div", "wb-group-head"), name = el("span", "wb-group-name", t(kind === "intl" ? "国际版" : "国内版"));
    if (!first) {
      const up = el("button", "wb-group-move", t("移到上面"));
      up.type = "button";
      up.onclick = () => { order = kind; orderSaved.set(kind); again(); };
      name.append(up);
    }
    const total = el("span", "wb-group-total");
    const personal = list.filter(a => !a.enterprise), teams = list.filter(a => a.enterprise);
    if (personal.length) total.append(el("strong", undefined, fine(personal.reduce((s, a) => s + (a.balance?.balance || 0), 0))), el("span", "wb-sub", t(" 个人积分 · {count} 个账号", { count: personal.length })));
    if (teams.length) total.append(el("span", "wb-sub wb-enterprise-note", t("{count} 个企业账号 · 额度单独列示", { count: teams.length })));
    const top = line(name, total);
    top.className += " wb-group-top";
    head.append(top);
    if (compact) return head;
    const credit = list.reduce((s, a) => s + (a.usage?.credit || 0), 0), facts = [];
    if (kind === "cn") {
      const claimed = personal.reduce((s, a) => s + (a.tasks?.claimed || 0), 0), total_ = personal.reduce((s, a) => s + (a.tasks?.total || 0), 0), done = personal.filter(a => closed(today(a, now))).length;
      if (personal.length) facts.push(done === personal.length ? t("今日全部完成") : t("今日 {done}/{total} 完成", { done, total: personal.length }));
      if (total_) facts.push(t("成长 {claimed}/{total}", { claimed, total: total_ }));
    } else if (personal.length) {
      const got = personal.filter(a => earned(a, now).tone === "ok").length;
      facts.push(personal.length === 1 ? t("每日奖励 {status}", { status: earned(personal[0], now).label }) : t("每日奖励 {got}/{total} 今日到账", { got, total: personal.length }));
    }
    if (!globalThis.WBUsage) facts.push(t("近 7 天 {credits}", { credits: num(credit) }));
    const meta = el("div", "wb-sub wb-group-meta");
    if (facts.length) meta.append(el("span", undefined, facts.join(" · ")));
    if (globalThis.WBUsage) {
      if (facts.length) meta.append(el("span", "wb-meta-dot", "·"));
      const jump = el("button", "wb-link-btn", t("查看用量统计 →"));
      jump.type = "button"; jump.onclick = () => { WBUsage.enter(kind); goTab("usage"); };
      meta.append(jump);
    }
    head.append(meta);
    return head;
  }

  function history(l, now) {
    const head = line(el("span", "wb-label", t("积分流水 · 近 7 天")), el("span", "wb-sub", l ? t("获得 +{gained} · 用掉 {used}", { gained: num(l.gained), used: num(l.used) }) : ""));
    if (!l?.entries.length) return [head, el("div", "wb-sub", t("近 7 天没有新到账的积分"))];
    const list = el("div", "wb-ledger wb-credit-ledger");
    for (const e of l.entries.slice(0, 10)) {
      const row = el("div", "wb-ledger-row");
      row.append(el("span", "wb-sub", when(e.at)), el("strong", "wb-gain", `+${num(e.credit)}`), el("span", "wb-ledger-why", sourceText(e.source) || t("来源未确认")),
        el("span", `wb-sub wb-when ${e.left > 0 && e.ends ? tone(e.ends, now) : ""}`, e.left <= 0 ? t("已用完") : e.ends ? t("余 {left} · {date} 作废", { left: num(e.left), date: date(e.ends) }) : t("余 {left}", { left: num(e.left) })));
      row.title = short(e.name);
      list.append(row);
    }
    return [head, el("div", "wb-sub", l.sources.map(([k, v]) => `${sourceText(k)} +${num(v)}`).join(" · ")), list];
  }

  function spending(u, id, account) {
    if (!u) return [];
    const enterprise = !!account?.enterprise;
    const head = line(el("span", "wb-label", enterprise ? t("扣分明细 · 近 7 天（企业团队）") : t("扣分明细 · 近 7 天")), el("span", "wb-sub", enterprise ? t("{credits} 积分 · 本账号 {count} 次请求", { credits: num(u.credit), count: num(u.charges) }) : t("{count} 次扣分{free}", { count: num(u.charges), free: u.free ? t(" · 另有 {count} 次免费", { count: num(u.free) }) : "" })));
    if (!u.recent.length && !enterprise) return [head, el("div", "wb-sub", t("近 7 天没有扣分的请求"))];
    const first = !firstPaint.has(id), sib = first ? null : (seenCharges.get(id) || new Set());
    if (first) firstPaint.add(id);
    const settled = new Set(), row = e => {
      const k = chargeKey(e), isNew = sib && !sib.has(k);
      settled.add(k);
      const r = el("div", `wb-ledger-row${isNew ? " wb-charge-new" : ""}`);
      r.append(el("span", "wb-sub wb-clock", clock(e.at)), el("strong", "wb-spend", `−${fine(e.credit)}`), el("span", "wb-ledger-why", e.model), el("span", "wb-sub", e.client || ""));
      r.title = `${e.model}${e.client ? ` · ${e.client}` : ""} · ${t("{credits} 积分", { credits: fine(e.credit) })}`;
      return r;
    };
    const remember = () => seenCharges.set(id, settled);
    if (enterprise) {
      const daysEl = el("div", "wb-ledger");
      for (const d of [...u.days].reverse().filter(d => d.credit > 0)) {
        const r = el("div", "wb-ledger-row");
        r.append(el("span", "wb-sub", d.date), el("strong", "wb-spend", `−${fine(d.credit)}`), el("span", "wb-ledger-why", t("企业团队")), el("span", "wb-sub", d.count ? t("本账号 {count} 次", { count: num(d.count) }) : ""));
        r.title = t("{date} 企业额度合计 {credits} 积分{requests}", { date: d.date, credits: fine(d.credit), requests: d.count ? t("；本账号 {count} 次请求", { count: d.count }) : "" });
        daysEl.append(r);
      }
      const out = [head, daysEl, el("div", "wb-sub", t("企业额度由团队共用，按天合计来自企业用量接口；本账号请求只占其中一部分。"))];
      if (u.recent.length) {
        const mine = el("details", "wb-more"), inner = el("div", "wb-ledger");
        mine.open = unfolded.has(id);
        mine.ontoggle = () => { if (mine.open) unfolded.add(id); else unfolded.delete(id); };
        inner.append(...u.recent.map(row));
        mine.append(el("summary", "wb-sub", t("本账号请求明细（{count} 条）", { count: num(u.charges) })), inner);
        out.push(mine);
      }
      remember();
      return out;
    }
    const list = el("div", "wb-ledger");
    list.append(...u.recent.slice(0, 10).map(row));
    const out = [head, list];
    if (u.recent.length > 10) {
      const more = el("details", "wb-more"), rest = el("div", "wb-ledger");
      more.open = unfolded.has(id);
      more.ontoggle = () => { if (more.open) unfolded.add(id); else unfolded.delete(id); };
      rest.append(...u.recent.slice(10).map(row));
      more.append(el("summary", "wb-sub", t("再显示 {count} 条", { count: u.recent.length - 10 })), rest);
      out.push(more);
    }
    if (u.charges > u.recent.length) out.push(el("div", "wb-sub", t("只保留最近 {count} 条；更早的计入上面的合计", { count: u.recent.length })));
    remember();
    return out;
  }

  function timeline(b, now) {
    const byDay = new Map();
    for (const g of lapsing([{ id: "", balance: b }])) { const d = byDay.get(date(g.expires)); if (d) { d.balance += g.balance; d.name = listSep([d.name, g.name]); } else byDay.set(date(g.expires), { ...g }); }
    const days_ = [...byDay.values()], lasting = b.packages.filter(p => !p.expires), wrap = el("div", "wb-timeline");
    if (days_.length) {
      const end = Math.max(...days_.map(p => p.expires)), span = Math.max(end - now, DAY), most = Math.max(...days_.map(p => p.balance), 1);
      const track = el("div", "wb-track");
      days_.forEach((p, i) => {
        const x = Math.min(100, Math.max(0, (p.expires - now) / span * 100)), size = Math.round(8 + 10 * Math.sqrt(p.balance / most)), shown = i < 3 || i === days_.length - 1 || p.balance === most;
        const dot = el("span", `wb-pkg-dot ${tone(p.expires, now)}`), label = el("span", `wb-tl-label ${tone(p.expires, now)}${i % 2 ? " low" : ""}${x > 75 ? " end" : x < 12 ? " start" : ""}`, shown ? `${date(p.expires)} · ${num(p.balance)}` : "");
        dot.style.left = label.style.left = `${x}%`;
        dot.style.width = dot.style.height = `${size}px`;
        dot.title = t("{name} {credits} 积分 · {details}", { name: p.name, credits: num(p.balance), details: `${t("{time} {action}", { time: when(p.expires), action: lapse(p) })} · ${left(p.expires, now)}` });
        track.append(dot, label);
      });
      wrap.append(track, line(el("span", "wb-sub", t("今天")), el("span", "wb-sub", t("积分作废时间线 · 圆点越大积分越多"))));
    }
    if (lasting.length) wrap.append(el("div", "wb-sub", t("长期有效：{items}", { items: listSep(lasting.map(p => `${short(p.name)} ${num(p.balance)}`)) })));
    return wrap;
  }

  // Account detail panel: kept unchanged from the existing expandable layout.
  function detail(a, now) {
    const grid = el("div", "wb-detail-grid"), left_ = el("div", "wb-col-l"), right = el("div", "wb-col-r");
    left_.append(el("div", "wb-label", t("积分包")));
    for (const p of a.balance?.packages || []) {
      const k = tone(p.expires, now), lots = lotsOf(p).filter(l => l.expires), soon = lots.filter(l => l.expires - now <= 10 * DAY).reduce((s, l) => s + l.balance, 0);
      const row = line(el("span", "wb-name", `${short(p.name)} ${num(p.balance)}`), el("span", `wb-when ${k}`, !p.expires ? t("长期有效") : lots.length > 1 ? t("{when}起陆续{action}", { when: left(p.expires, now), action: lapse(p) }) : `${left(p.expires, now)}${p.resets ? t("重置") : ""}`));
      if (lots.length > 1) row.title = lots.map(l => `${when(l.expires)} ${num(l.balance)}`).join("\n");
      left_.append(row);
      if (lots.length > 1 && soon > 0 && soon < p.balance) left_.append(el("div", `wb-sub wb-when ${k}`, t("其中 {credits} 积分 10 天内{action}", { credits: num(soon), action: lapse(p) })));
    }
    if (a.balance && !a.balance.packages.length) left_.append(el("div", "wb-sub", t(a.enterprise ? (a.balance.size ? "本月企业额度已用完" : "没有企业额度") : "没有可用积分包")));
    const u = a.usage;
    left_.append(line(el("span", "wb-label", t("近 7 天用量")), el("span", "wb-sub", u ? a.enterprise ? t("{credits} 积分 · 企业团队合计", { credits: num(u.credit) }) : t("{credits} 积分 · {count} 次", { credits: num(u.credit), count: u.count }) : "")));
    if (u) {
      left_.append(bars(u));
      if (u.models.length) left_.append(el("div", "wb-sub", `${a.enterprise ? t("本账号模型：") : ""}${u.models.map(m => `${m.model} ${num(m.credit)}`).join(" · ")}`));
    }
    for (const l of a.limits || []) {
      const row = l.queued
        ? line(el("span", "wb-name", t("{model} 排队中", { model: l.model })), el("span", "wb-when soon", t("第 {position} 位 · 预计 {when}", { position: l.queued.position, when: left(l.queued.until, now) })))
        : l.resets
          ? line(el("span", "wb-name", t("{model} 额度已用完", { model: l.model })), el("span", "wb-when soon", t("{when} 恢复", { when: left(l.resets, now) })))
          : line(el("span", "wb-name", t("{model} 额度已用完", { model: l.model })), el("span", "wb-when soon", t("重置时间未知")));
      row.title = l.queued ? queueNote(l.queued) : l.resets ? t("{time} 恢复；在那之前可以换别的模型", { time: when(l.resets) }) : t("重置时间未知");
      left_.append(row);
    }
    left_.append(...history(a.ledger, now));
    grid.append(left_);

    const spent = spending(u, a.id, a);
    if (a.enterprise) { right.append(...spent); grid.append(right); return grid; }

    const g = a.growth, s = a.streak, tasks = a.tasks, top = g && ["UR", "SSR", "SR"].find(r => g.rarity[r]);
    const ci = checked(a), intl = a.realm === "intl";
    if (ci) right.append(line(el("span", "wb-label", t(intl ? "每日签到" : "Buddy 加油站")), el("span", `wb-pill ${ci.tone}`, ci.label)), ...(ci.note ? [el("div", "wb-sub", ci.note)] : []));
    if (intl) { const r = earned(a, now); right.append(line(el("span", "wb-label", t("每日活跃奖励")), el("span", `wb-pill ${r.tone}`, r.label)), el("div", "wb-sub", r.note)); }

    const fold = el("details", "wb-fold"), head = el("summary", "wb-line"), body = el("div", "wb-fold-body");
    head.append(el("span", "wb-label", t("成长")), el("span", "wb-sub wb-fold-arrow", intl ? (s ? t("连登 {days} 天", { days: s.days }) : "") : tasks ? t("任务 {claimed}/{total}", { claimed: tasks.claimed, total: tasks.total }) : ""));
    fold.open = grown.has(a.id);
    fold.ontoggle = () => { if (fold.open) grown.add(a.id); else grown.delete(a.id); };
    fold.append(head, body);
    right.append(fold);
    body.append(el("div", "wb-stats", [g && t("能量 {value}", { value: num(g.energy) }), g && t("Buddy {count}{top}", { count: g.buddies, top: top ? t("（含 {rarity}）", { rarity: top }) : "" }), g && t("抽奖 {count}", { count: g.draws }), s && t("补签卡 {count}", { count: s.makeupCards }), s && t("成长计划连登 {days} 天", { days: s.days })].filter(Boolean).join(" · ")));
    if (s?.nextTier) body.append(el("div", "wb-sub", t("再连登 {remaining} 天到 {days} 天档：{reward}", { remaining: s.nextTier.remaining, days: s.nextTier.days, reward: [s.nextTier.credit && t("+{credits} 积分", { credits: s.nextTier.credit }), s.nextTier.energy && t("+{energy} 能量", { energy: s.nextTier.energy })].filter(Boolean).join(" · ") || t("奖励") })));
    const states = { claimable: ["可领奖", "ok"], auto: ["定时会完成", "go"], manual: ["需手动", "warn"], locked: ["未解锁", ""] };
    for (const task of intl ? [] : tasks?.open || []) {
      const found = states[task.state], [label, cls] = found ? [t(found[0]), found[1]] : [task.state, ""];
      const status = task.state === "locked" && task.unlockAt > now ? t("{time} 解锁", { time: when(task.unlockAt) }) : label;
      const row = line(el("span", "wb-name", task.title), el("span", `wb-pill ${cls}`, status));
      row.title = [task.target ? `${task.current}/${task.target}` : "", task.credit ? t("+{credits} 积分", { credits: task.credit }) : "", task.ends ? t("{date} 截止", { date: date(task.ends) }) : "", task.note].filter(Boolean).join(" · ");
      body.append(row);
    }
    if (a.campaigns?.length) {
      const box = el("div", "wb-campaigns");
      box.append(el("div", "wb-label", t("活动")));
      for (const c of a.campaigns) {
        if (c.error) { box.append(line(el("span", "wb-name", c.label), el("span", "wb-pill warn", t("读取失败")))); continue; }
        const claimed = c.tasks.filter(x => x.claimed).length;
        box.append(line(el("span", "wb-name", c.label), el("span", "wb-sub", t("{claimed}/{total} 已领", { claimed, total: c.tasks.length }))));
        for (const task of c.tasks) {
          const [label, cls] = task.claimed ? [t("已领取"), "ok"] : task.done ? [t("可领奖"), "ok"] : task.manual ? [t("需手动"), "warn"] : [t("定时会完成"), "go"];
          const row = line(el("span", "wb-name", task.label), el("span", `wb-pill ${cls}`, label));
          row.title = [`${task.progress}/${task.target}`, task.credit ? t("+{credits} 积分", { credits: task.credit }) : ""].filter(Boolean).join(" · ");
          box.append(row);
        }
      }
      right.append(box);
    }
    const tr = trip(a.travel, now, a);
    if (tr) {
      right.append(line(el("span", "wb-label", t("猫猫旅行")), el("span", `wb-pill ${tr.tone}`, a.travel?.name ? `${a.travel.name} · ${tr.label}` : tr.label)), el("div", "wb-sub", tr.note));
      if (tr.progress !== undefined) { const b = el("div", "wb-bar"), f = el("span"); f.style.width = `${Math.max(2, tr.progress * 100)}%`; b.append(f); right.append(b); }
    }
    right.append(...spent);
    grid.append(right);
    return grid;
  }

  const earnedText = value => value == null ? "—" : `${value > 0 ? "+" : ""}${fine(value)}`;
  const earningsOf = (a, day) => !a.enterprise && a.ledger?.earned?.day === day ? a.ledger.earned : null;
  const earnedValue = (snapshot, filter) => snapshot ? filter ? snapshot.modules?.[filter] || 0 : snapshot.total : null;

  function earnedCard(kind, rows, day, inStrip = false) {
    const personal = rows.filter(a => !a.enterprise);
    if (!personal.length) return {};
    const snapshots = personal.map(a => earningsOf(a, day)), ready = snapshots.filter(Boolean);
    const total = ready.reduce((sum, snapshot) => sum + snapshot.total, 0);
    const mods = earnedModules.map(([key, label], i) => ({ key, label, i, value: ready.reduce((sum, s) => sum + (s.modules?.[key] || 0), 0) })).filter(m => m.value > 0);
    const single = personal.length === 1, folded = !single && earnedFolded.has(kind);
    const compact = single || folded, card = el("section", `wb-earned${compact ? " compact" : ""}`);
    const picked = earnedFilter.get(kind);
    const filter = (inStrip || !compact) && mods.some(m => m.key === picked) ? picked : null;
    if (!filter) earnedFilter.delete(kind);
    card.dataset.earnedRealm = kind;
    const realmLabel = t(kind === "intl" ? "国际版" : "国内版");
    card.setAttribute("aria-label", t("{realm}今日获得", { realm: realmLabel }));
    const amount = earnedText(ready.length ? total : null);
    const missing = personal.length - ready.length;
    const missingText = missing ? ready.length ? t("{count} 个账号积分未更新", { count: missing }) : t("积分流水未更新") : "";
    if (inStrip) {
      card.className = "wb-realm-cell";
      const top = line(el("span", "wb-label", t("今日获得")),
        el("span", "wb-sub", filter ? t(earnedLabel.get(filter)) : t("不含企业")));
      const n = filter ? mods.find(m => m.key === filter)?.value : ready.length ? total : null;
      const fig = el("div", "wb-realm-figure");
      fig.append(el("strong", `wb-realm-number${n != null ? " wb-gain" : ""}`, earnedText(n)), el("span", "wb-sub", t("积分")));
      card.append(top, fig);
      const chips = el("div", "wb-src-chips"), bar = el("div", "wb-earned-bar");
      chips.setAttribute("role", "group"); chips.setAttribute("aria-label", t("按来源筛选今日获得"));
      bar.setAttribute("aria-hidden", "true");
      for (const m of mods) {
        const part = el("span", `wb-earned-tone-${m.i}${filter && filter !== m.key ? " dim" : ""}`);
        part.style.flexGrow = String(m.value); bar.append(part);
        const b = el("button", "wb-src-chip");
        b.type = "button"; b.dataset.usageControl = `earned:${kind}:${m.key}`;
        b.setAttribute("aria-pressed", String(filter === m.key));
        const dot = el("i", `wb-earned-tone-${m.i}`);
        dot.setAttribute("aria-hidden", "true");
        b.append(dot, `${t(m.label)} ${earnedText(m.value)}`);
        b.onclick = () => { if (m.key === filter) earnedFilter.delete(kind); else earnedFilter.set(kind, m.key); again(); };
        chips.append(b);
      }
      if (mods.length > 1) card.append(bar);
      if (mods.length) card.append(chips);
      if (missingText || !mods.length) card.append(el("span", "wb-sub", missingText || t("今日暂无新到账积分")));
      return { card, filter };
    }
    const lead = el("span", "wb-earned-lead");
    lead.append(el("span", "wb-label", t("今日获得")), el("strong", `wb-earned-total${ready.length ? " wb-gain" : ""}`, amount));
    if (single) {
      const top = el("div", "wb-earned-top"), inline = el("div", "wb-earned-inline");
      const labels = missingText ? [missingText] : mods.map(m => `${t(m.label)} ${earnedText(m.value)}`);
      for (const label of labels) inline.append(el("span", "wb-sub", label));
      if (labels.length) inline.title = labels.join(" · ");
      top.append(lead);
      if (labels.length) top.append(inline);
      card.append(top);
      return { card, filter };
    }
    const fold = el("button", "wb-row wb-earned-row"), details = el("div");
    const focusControl = selector => layout?.content.querySelector?.(`[data-earned-realm="${kind}"] ${selector}`)?.focus({ preventScroll: true });
    details.id = `wb-earned-details-${kind}`;
    details.hidden = folded;
    fold.type = "button";
    fold.setAttribute("aria-expanded", String(!folded));
    fold.setAttribute("aria-controls", details.id);
    fold.setAttribute("aria-label", t("{realm}今日获得 {amount}", { realm: realmLabel, amount }));
    if (missingText) {
      fold.title = missingText;
      fold.setAttribute("aria-description", missingText);
    }
    const caret = el("span", "wb-chevron", "›");
    caret.setAttribute("aria-hidden", "true");
    fold.append(lead, caret);
    fold.onclick = () => {
      if (folded) earnedFolded.delete(kind);
      else { earnedFolded.add(kind); earnedFilter.delete(kind); }
      again();
      focusControl(".wb-earned-row");
    };
    card.append(fold, details);
    if (folded) return { card, filter };
    const select = key => {
      if (key === filter) earnedFilter.delete(kind); else earnedFilter.set(kind, key);
      again();
      focusControl(`[data-earned-module="${key}"]`);
    };
    const meta = el("div", "wb-earned-meta");
    meta.append(el("span", "wb-sub", t("{count} 个个人账号 · 不含企业额度", { count: personal.length })));
    if (missingText) meta.append(el("span", "wb-sub", missingText));
    if (filter) {
      const clear = el("button", "wb-link-btn", t("{label} · 清除筛选", { label: t(earnedLabel.get(filter)) }));
      clear.type = "button";
      clear.onclick = () => select(filter);
      meta.append(clear);
    }
    if (!mods.length) {
      details.append(meta);
      return { card, filter };
    }
    const bar = el("div", "wb-earned-bar"), buttons = el("div", "wb-earned-mods");
    bar.setAttribute("aria-hidden", "true");
    buttons.setAttribute("role", "group");
    buttons.setAttribute("aria-label", t("按模块查看今日获得"));
    for (const m of mods) {
      const pct = `${fine(Math.round(m.value / total * 1000) / 10)}%`, color = `wb-earned-tone-${m.i}`;
      const seg = el("span", color);
      seg.style.flexGrow = String(m.value);
      seg.title = t("{label} {value}（{pct}）", { label: t(m.label), value: earnedText(m.value), pct });
      if (filter && filter !== m.key) seg.className += " dim";
      bar.append(seg);
      const button = el("button", "wb-earned-module");
      button.type = "button";
      button.dataset.earnedModule = m.key;
      button.setAttribute("aria-pressed", String(filter === m.key));
      button.onclick = () => select(m.key);
      button.onpointerenter = () => { if (!filter) seg.className += " hot"; };
      button.onpointerleave = () => { if (!filter) seg.className = color; };
      const label = el("span", "wb-earned-module-label");
      label.append(el("i", color), el("span", undefined, t(m.label)), el("span", "wb-sub", pct));
      button.append(label, el("strong", undefined, earnedText(m.value)));
      buttons.append(button);
    }
    details.append(bar, buttons, meta);
    return { card, filter };
  }

  let boardWhen = "today", spendSort = false;
  const boardDates = now => globalThis.WBUsage?.recentRange(now, "Asia/Shanghai");
  function boardSpending(now) {
    const dates = boardDates(now);
    if (!dates) return null;
    const today = dates.at(-1), yesterday = dates.at(-2);
    if (boardWhen !== "week" && boardWhen !== "yesterday" && !dates.includes(boardWhen)) boardWhen = "today";
    const d = boardWhen === "today" ? today : boardWhen === "yesterday" ? yesterday : boardWhen;
    return { dates, selected: boardWhen === "week" ? dates : [d],
      label: boardWhen === "week" ? t("近 7 天消耗") : d === today ? t("今日消耗") : d === yesterday ? t("昨日消耗") : t("{date} 消耗", { date: d.slice(5).replace("-", "/") }) };
  }
  const debit = (account, dates) => globalThis.WBUsage.stats(last?.[1], account, dates);
  function periodButton(d, dates, callback) {
    const last = dates.at(-1), prev = dates.at(-2);
    callback(d === last ? "today" : d === prev ? "yesterday" : d);
  }
  function spendStrip(kind, rows, earned, range) {
    const label = t(kind === "cn" ? "国内版" : "国际版"), personal = rows.filter(a => !a.enterprise);
    const values = personal.map(a => debit(a, range.selected)), present = values.filter(v => v.credit != null);
    const sum = list => list.reduce((v, x) => v + Math.round(x * 100), 0) / 100;
    const amount = WBUsage.amount(present.length ? sum(present.map(v => v.credit)) : null);
    const first = el("section", "wb-realm-cell");
    first.append(line(el("span", "wb-label", range.label), el("span", "wb-sub",
      range.selected.length > 1 && present.length && values.every(v => v.seen === range.selected.length)
        ? t("日均 {amount}", { amount: fine(sum(present.map(v => v.credit)) / range.selected.length) }) : "")));
    const number = line(el("strong", "wb-realm-number", amount), el("span", "wb-sub", t("积分")));
    number.className = "wb-realm-figure"; first.append(number);
    const missing = values.filter(v => v.seen < range.selected.length).length;
    const caption = present.length ? t("{accounts} 个个人账号 · {requests} 次请求", { accounts: present.length, requests: present.reduce((n, d) => n + d.count, 0) }) :
      personal.length ? t("用量暂未更新") : t("没有个人账号");
    first.append(el("span", "wb-sub", caption + (present.length && missing ? t(" · {count} 个记录不全", { count: missing }) : "")));
    const teamItems = WBUsage.teams(last?.[1], rows).map(a => debit(a, range.selected).credit).filter(Number.isFinite);
    if (teamItems.length) first.append(el("span", "wb-sub", t("企业 {amount} · 单列", { amount: fine(sum(teamItems)) })));
    const third = el("section", "wb-realm-cell");
    third.append(line(el("span", "wb-label", t("近 7 天趋势")), el("span", "wb-sub", range.selected.map(d => d.slice(5).replace("-", "/")).filter((_, i, a) => !i || i === a.length - 1).join("–"))));
    const bars = el("div", "wb-mini-bars"), counts = range.dates.map(d => {
      const hits = personal.map(a => debit(a, [d]).credit).filter(Number.isFinite);
      return hits.length ? sum(hits) : null;
    });
    bars.setAttribute("aria-label", t("{label}近 7 天消耗趋势", { label })); bars.setAttribute("role", "group");
    const max = Math.max(1, ...counts);
    range.dates.forEach((d, i) => {
      const b = el("button", "wb-mini-day"), track = el("span", "wb-mini-day-track"), fill = el("span", "wb-mini-day-fill");
      b.type = "button"; b.dataset.usageControl = `board-chart:${kind}:${d}`;
      b.title = t("{date}：{value}", { date: d, value: counts[i] == null ? t("暂未更新") : t("{credits} 积分", { credits: fine(counts[i]) }) });
      b.setAttribute("aria-label", b.title); b.setAttribute("aria-pressed", String(range.selected.includes(d)));
      fill.style.height = `${counts[i] > 0 ? Math.max(12, counts[i] * 100 / max) : counts[i] === 0 ? 8 : 0}%`;
      b.onclick = () => periodButton(d, range.dates, key => { boardWhen = key; again(); });
      track.append(fill); b.append(track, el("small", undefined, i === 6 ? t("今") : i === 5 ? t("昨") : String(+d.slice(-2)))); bars.append(b);
    });
    third.append(bars);
    const strip = el("section", "wb-realm-kpis");
    strip.setAttribute("aria-label", t("{label}收支与 7 天趋势", { label }));
    strip.append(...(earned ? [earned] : []), first, third);
    return strip;
  }
  let boardMenu = "", boardDateDays = false;
  const downIcon = '<path d="m4.5 6 3.5 3.5L11.5 6"/>';
  const orderIcon = '<path d="M4.5 12V4L2 6.5m2.5-2.5L7 6.5M11.5 4v8L9 9.5m2.5 2.5L14 9.5"/>';
  function boardFilterMenu(key, label, ...contents) {
    const box = el("details", "ua-pop wb-board-menu"), summary = el("summary"), menu = el("div", "ua-menu");
    box.open = boardMenu === key;
    summary.dataset.usageControl = key;
    summary.title = label;
    summary.setAttribute("aria-label", label);
    summary.append(...contents);
    box.append(summary, menu);
    box.ontoggle = () => {
      if (!box.isConnected) return;
      if (box.open) boardMenu = key;
      else if (boardMenu === key) {
        boardMenu = "";
        if (key === "board-day-picker") boardDateDays = false;
      }
    };
    box.onkeydown = e => {
      if (e.key !== "Escape" || !box.open) return;
      e.stopPropagation();
      e.preventDefault();
      box.open = false;
      summary.focus();
    };
    return { box, menu, summary, select: next => {
      boardMenu = ""; boardDateDays = false;
      box.open = false; summary.focus(); next();
    } };
  }
  function boardOption(label, selected, click) {
    const b = el("button", "ua-menu-choice", label);
    b.type = "button";
    if (selected != null) b.setAttribute("aria-pressed", String(selected));
    b.onclick = click;
    return b;
  }
  function boardTimeFilter(info) {
    const presets = [["today", "今日"], ["yesterday", "昨日"], ["week", "近 7 天"]];
    const name = presets.find(([k]) => k === boardWhen) ? t(presets.find(([k]) => k === boardWhen)[1]) : info.selected[0].slice(5).replace("-", "/");
    const dateIcon = icon('<rect x="2.5" y="4" width="11" height="9" rx="1.5"/><path d="M5.5 2.5v3m5-3v3M2.5 7h11"/>');
    dateIcon.setAttribute("class", "wb-date-icon");
    const { box, menu, select } = boardFilterMenu("board-day-picker", t("消耗日期：{name}", { name }), dateIcon, el("span", undefined, name), icon(downIcon, 11));
    box.className += " wb-board-period";
    const pick = value => select(() => { boardWhen = value; again(); });
    const draw = () => {
      if (boardDateDays) {
        const back = boardOption(t("‹ 时间范围"), null, () => show(false));
        menu.replaceChildren(back, el("hr"), ...[...info.dates].reverse().map((d, i) =>
          boardOption(d.slice(5).replace("-", "/") + (i === 0 ? t(" · 今日") : i === 1 ? t(" · 昨日") : ""),
            info.selected.length === 1 && info.selected[0] === d, () => periodButton(d, info.dates, pick))));
      } else {
        const custom = boardOption(t("按日"), !presets.some(([key]) => key === boardWhen), () => show(true));
        custom.append(el("span", "wb-sub", "›"));
        menu.replaceChildren(...presets.map(([key, label]) => boardOption(t(label), boardWhen === key, () => pick(key))), el("hr"), custom);
      }
    };
    const show = sub => { boardDateDays = sub; draw(); menu.firstChild?.focus(); };
    const toggle = box.ontoggle;
    box.ontoggle = () => { toggle(); if (box.isConnected && !box.open) draw(); };
    draw();
    return box;
  }
  function boardViewMenu() {
    const label = t(boardViews.find(([k]) => k === mode)?.[1] || "列表");
    const { box, menu, select } = boardFilterMenu("board-view-menu", t("显示方式：{label}", { label }), icon(viewIcons[mode]));
    box.className += " wb-board-view-menu";
    menu.append(...boardViews.map(([key, name]) => boardOption(t(name), key === mode, () => select(() => setMode(key)))));
    return box;
  }

  function account(a, view, now, earnings, spending) {
    const relogin = reloginControl(a, view, now);
    const wrap = el("div", "wb-acct"), row = el(relogin ? "div" : "button", relogin ? "wb-row wb-row-with-relogin" : "wb-row");
    const panel = el("div", "wb-detail"), inner = el("div", "wb-detail-in");
    const id = `wb-detail-${String(a.id).replace(/[^\w-]/g, "_")}`, open = expanded.has(a.id);
    // Keep the existing full-row disclosure and the re-login control as siblings.
    const toggle = relogin ? el("button", "wb-board-row-toggle") : row;
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-controls", id);
    if (relogin) {
      toggle.setAttribute("aria-label", t("{name} · 账号详情", { name: a.name }));
      row.append(toggle);
    }
    panel.id = id;
    if (open) panel.className = "wb-detail open";
    else panel.setAttribute("aria-hidden", "true");

    const who = el("span", "wb-who");
    who.append(el("strong", undefined, a.name), el("span", "wb-sub", a.enterprise ? t("企业{monthly}", { monthly: a.balance?.size ? t(" · 每月 {credits} 积分", { credits: num(a.balance.size) }) : "" }) : t("{kind}{streak}{checked}{off}", { kind: t(a.realm === "intl" && !both ? "国际版" : "个人"), streak: a.streak ? t(" · 连登 {days} 天", { days: a.streak.days }) : "", checked: checked(a) ? ` · ${checked(a).label}` : "", off: a.intlOff ? t(" · 自动任务已关闭") : "" })));
    const money = el(relogin ? "div" : "span", "wb-money");
    if (a.balance?.size) { const n = line(el("strong", undefined, num(a.balance.balance)), el("span", "wb-sub", `/ ${num(a.balance.size)}`)); n.className = "wb-line wb-amount"; money.append(n, meter(a.balance, now)); }
    if (relogin) {
      const message = renewalNote(a, [["balance", a.errors.balance]]) ?? t("登录已过期");
      const note = el("span", "wb-sub", message), actions = el("div", "wb-board-login-line");
      note.title = message;
      actions.append(note, relogin); money.append(actions);
    } else if (a.loginSync || !a.balance?.size) money.append(el("span", "wb-sub", renewalNote(a, [["balance", a.errors.balance]]) ?? t(a.errors.balance ? "积分读取失败" : !a.balance ? "待手动刷新" : a.enterprise ? "没有企业额度" : "没有积分包")));
    const glance = el("span", "wb-glance"), r = today(a, now);
    if (r) { const holder = el("span", "wb-rings-box"); holder.title = t("今日活跃{active}{trip} · 成长任务 {tasks}", { active: r.active ? "✓" : "✗", trip: r.trip === null ? "" : t(" · 猫猫旅行 {percent}%", { percent: Math.round(r.trip * 100) }), tasks: a.tasks ? `${a.tasks.claimed}/${a.tasks.total}` : "—" }); holder.append(rings(r)); glance.append(holder); }
    else glance.append(el("span", "wb-rings-box"));
    glance.append(spark(a.usage));
    row.append(el("span", "wb-avatar", Array.from(a.name || "?")[0]), who, money);
    if (earnings) {
      const snapshot = earningsOf(a, earnings.day), value = earnedValue(snapshot, earnings.filter);
      const earned = el("span", `wb-earned-value${value > 0 ? " wb-gain" : " wb-sub"}${a.enterprise ? " is-ent-empty" : ""}`, earnedText(value));
      earned.title = a.enterprise ? t("企业额度不计入") : value == null ? t("积分流水未更新") : t("{source} {value} 积分", { source: earnings.filter ? t(earnedLabel.get(earnings.filter)) : t("今日获得"), value: earnedText(value) });
      row.append(earned);
      row.className += " wb-row-earnings";
    }
    if (spending) {
      const value = debit(a, spending.selected).credit;
      const spent = el("span", "wb-spend-col", value > 0 ? `−${fine(value)}` : value === 0 ? "0" : "—");
      spent.title = t("{label}{team}：{value}", { label: spending.label, team: a.enterprise ? t("（企业团队）") : "", value: value == null ? t("用量暂未更新") : t("{credits} 积分", { credits: fine(value) }) });
      spent.setAttribute("aria-label", spent.title);
      row.className += ` wb-with-spend${a.enterprise ? " wb-ent-row" : ""}`; row.append(spent);
    }
    row.append(glance, el("span", "wb-chevron", "›"));

    if (earnings) {
      const snapshot = earningsOf(a, earnings.day);
      const items = earnedModules.filter(([key]) => snapshot?.modules?.[key] > 0);
      if (items.length) {
        const sources = el("div", "wb-earned-detail");
        for (const [key, label] of items) sources.append(el("span", key === earnings.filter ? "wb-gain" : "wb-sub", t("{source} {value}", { source: t(label), value: earnedText(snapshot.modules[key]) })));
        inner.append(sources);
      }
    }
    inner.append(detail(a, now));
    panel.append(inner);
    toggle.onclick = () => {
      const next = !expanded.has(a.id);
      if (next) expanded.add(a.id); else expanded.delete(a.id);
      toggle.setAttribute("aria-expanded", String(next));
      panel.className = next ? "wb-detail open" : "wb-detail";
      if (next) panel.removeAttribute("aria-hidden"); else panel.setAttribute("aria-hidden", "true");
    };
    wrap.append(row, panel);
    return wrap;
  }

  function listView(rows, view, now) {
    const box = el("div", "wb-view-list"), day = earnedDay.format(now), spending = boardSpending(now);
    const reloginStatus = reloginFeedback();
    if (reloginStatus) box.append(reloginStatus);
    builds(rows).forEach(([kind, mine], i) => {
      const group = el("section", "wb-group"), list = el("div", "wb-list");
      group.setAttribute("aria-label", t(kind === "intl" ? "国际版" : "国内版"));
      const earned = earnedCard(kind, mine, day, !!spending);
      if (i === 0 || earned.card) {
        const head = el("div", `wb-row wb-list-head${earned.card ? " wb-row-earnings" : ""}`);
        head.append(el("span"), el("span", undefined, t("账号")), el("span", undefined, t("积分 · 按作废先后")));
        if (earned.card) head.append(el("span", "wb-earned-value", earned.filter ? t("今日 · {source}", { source: t(earnedLabel.get(earned.filter)) }) : t("今日获得")));
        if (spending) {
          const sort = el("button", "wb-sort-head wb-spend-col", spending.label + (spendSort ? " ↓" : " ↕"));
          sort.type = "button"; sort.dataset.usageControl = "spend-sort:" + kind;
          sort.title = spendSort ? t("恢复默认顺序") : t("按{label}从高到低排序", { label: spending.label });
          sort.setAttribute("aria-pressed", String(spendSort));
          sort.onclick = () => { spendSort = !spendSort; again(); };
          head.className += " wb-with-spend"; head.append(sort);
        }
        head.append(el("span", undefined, t("今日 · 7 天")), el("span"));
        list.append(head);
      }
      const ordered = spending && spendSort ? [...mine].sort((a,b) => +a.enterprise - +b.enterprise ||
        (debit(b, spending.selected).credit ?? -Infinity) - (debit(a, spending.selected).credit ?? -Infinity)) : mine;
      for (const a of ordered) list.append(account(a, view, now, earned.card ? { day, filter: earned.filter } : null, spending));
      group.append(groupHead(kind, mine, now, i === 0));
      if (spending) group.append(spendStrip(kind, mine, earned.card, spending));
      else if (earned.card) group.append(earned.card);
      group.append(list);
      box.append(group);
    });
    box.append(el("p", "wb-legend", t("圆环由外到内：今日活跃、猫猫旅行、成长任务。积分条：红 = 2 天内作废，橙 = 10 天内，浅色 = 长期有效。")));
    return box;
  }

  function ringsView(rows, now) {
    const box = el("div", "wb-view-rings"), day = earnedDay.format(now), spending = boardSpending(now);
    if (focus && !rows.some(a => a.id === focus)) focus = null;
    box.append(segs([["all", t("全部")], ...rows.map(a => [a.id, a.enterprise ? t("企业") : a.name])], focus || "all", v => { focus = v === "all" ? null : v; again(); }, t("选择账号")));
    if (!focus) {
      builds(rows).forEach(([kind, mine], i) => {
        const group = el("section", "wb-group"), grid = el("div", "wb-ringcards");
        const { card: earned, filter } = earnedCard(kind, mine, day, !!spending);
        group.append(groupHead(kind, mine, now, i === 0, true));
        if (spending) group.append(spendStrip(kind, mine, earned, spending));
        else if (earned) group.append(earned);
        group.append(grid);
        box.append(group);
        for (const a of mine) {
          const card = el("button", "wb-ringcard"), r = today(a, now);
          card.type = "button";
          const done = r ? goals(r).filter(v => v >= 1).length : 0, all = r ? goals(r).length : 0;
          card.append(r ? rings(r, true) : el("div", "wb-ring-none", t("企业账号")), el("strong", undefined, a.name),
            el("span", "wb-sub", a.balance?.size ? t("{credits} 积分{monthly}", { credits: num(a.balance.balance), monthly: a.enterprise ? t(" / 每月 {credits}", { credits: num(a.balance.size) }) : "" }) : t(!a.balance && !a.errors?.balance ? "待手动刷新" : a.enterprise ? "没有企业额度" : "没有积分包")),
            el("span", "wb-sub", r ? (done === all ? t("今日全部完成") : t("今日完成 {done}/{total}", { done, total: all })) : t("近 7 天 {credits} 积分", { credits: num(a.usage?.credit) })));
          const value = earnedValue(earningsOf(a, day), filter);
          if (value != null) card.append(el("span", "wb-gain", t("{source} {value}", { source: filter ? t(earnedLabel.get(filter)) : t("今日获得"), value: earnedText(value) })));
          if (spending) card.append(el("span", "wb-sub", `${spending.label} ${WBUsage.amount(debit(a, spending.selected).credit)}`));
          card.onclick = () => { focus = a.id; again(); };
          grid.append(card);
        }
      });
      return box;
    }
    const a = rows.find(x => x.id === focus), r = today(a, now), top = el("div", r ? "wb-b-top" : "wb-b-top solo");
    if (r) {
      const card = el("div", "wb-card wb-b-rings"), legend = el("div", "wb-keys"), tr = trip(a.travel, now, a);
      for (const [k, label, value] of [["a", t("今日活跃"), a.streak ? (a.streak.active ? t("连登 {days} 天", { days: a.streak.days }) : t("今天还没活跃")) : "—"], ...(r.trip === null ? [] : [["b", t("猫猫旅行"), tr ? tr.label : "—"]]), ["c", t("成长任务"), a.tasks ? `${a.tasks.claimed}/${a.tasks.total}` : "—"]]) {
        const name = el("span", "wb-key"); name.append(el("i", `wb-dot wb-dot-${k}`), label);
        legend.append(line(name, el("span", "wb-sub", value)));
      }
      const ci = checked(a);
      if (ci) { const name = el("span", "wb-key"); name.append(el("i", "wb-dot wb-dot-none"), t("每日签到")); const row = line(name, el("span", `wb-pill ${ci.tone}`, ci.label)); row.title = ci.note; legend.append(row); }
      const fit = el("div", "wb-ring-fit");
      fit.append(rings(r, true));
      card.append(fit, legend);
      top.append(card);
    }
    const side = el("div", "wb-b-side"), money = el("div", "wb-card");
    const amount = el("div", "wb-hero");
    amount.append(el("strong", undefined, a.balance?.size ? num(a.balance.balance) : "—"), el("span", "wb-sub", a.balance?.size ? t("/ {credits} 积分", { credits: num(a.balance.size) }) : t(!a.balance && !a.errors?.balance ? "待手动刷新" : a.enterprise ? "没有企业额度" : "没有积分包")));
    money.append(amount);
    if (a.balance?.packages.length) money.append(timeline(a.balance, now));
    const use = el("div", "wb-card"), u = a.usage;
    if (spending) use.append(line(el("span", "wb-label", spending.label), el("span", "wb-sub", t("{credits} 积分", { credits: WBUsage.amount(debit(a, spending.selected).credit) }))));
    use.append(line(el("span", "wb-label", t("近 7 天用量")), el("span", "wb-sub", u ? t("{credits} 积分 · {count} 次", { credits: num(u.credit), count: u.count }) : a.errors.usage || "")));
    if (u) { use.append(bars(u)); if (u.models.length) use.append(el("div", "wb-sub", u.models.map(m => `${m.model} ${num(m.credit)}`).join(" · "))); }
    side.append(money, use);
    top.append(side);
    box.append(top);
    if (!a.enterprise) {
      const foot = el("div", "wb-card wb-b-foot"), manual = (a.tasks?.open || []).filter(task => task.state === "manual"), g = a.growth, s = a.streak;
      const todo = el("span", "wb-b-todo");
      if (manual.length) todo.append(el("span", "wb-label", t("待处理")), el("span", "wb-warn-text", semiSep(manual.map(task => `${task.title}${task.credit ? t(" · +{credits} 积分", { credits: task.credit }) : ""}`))));
      foot.append(todo, el("span", "wb-sub", [g && t("能量 {value}", { value: num(g.energy) }), g && t("Buddy {count}", { count: g.buddies }), g && t("抽奖 {count}", { count: g.draws }), s?.nextTier && t("再 {remaining} 天到 {days} 天档", { remaining: s.nextTier.remaining, days: s.nextTier.days })].filter(Boolean).join(" · ")));
      box.append(foot);
    }
    return box;
  }

  function widgetsView(rows, now) {
    const grid = el("div", "wb-widgets"), personal = rows.filter(a => !a.enterprise);
    const widget = (size, cls, title, ...children) => { const w = el("section", `wb-w wb-w-${size}${cls ? ` ${cls}` : ""}`); w.setAttribute("aria-label", title); w.append(el("span", "wb-w-title", title), ...children); grid.append(w); return w; };

    const next = lapsing(rows)[0], d = next ? days(next.expires, now) : 0;
    if (next) widget("s", tone(next.expires, now), t("即将作废"), el("strong", "wb-w-big", d <= 0 ? t("今天") : d === 1 ? t("明天") : t("{days} 天", { days: d })), el("span", "wb-w-foot", t("{credits} 积分 · {date}{reset}", { credits: num(next.balance), date: date(next.expires), reset: next.resets ? t(" 重置") : "" })));
    else widget("s", "", t("即将作废"), el("strong", "wb-w-big", t("无")), el("span", "wb-w-foot", t("没有会作废的积分")));

    const rings_ = widget("s", "", t("今日"));
    const ringRow = el("div", "wb-w-rings");
    for (const a of personal) { const r = today(a, now), cell = el("div", "wb-w-ring"); cell.append(rings(r), el("span", "wb-sub", a.name)); ringRow.append(cell); }
    rings_.append(el("strong", "wb-w-mid", personal.length ? t("{done}/{total} 完成", { done: personal.filter(a => closed(today(a, now))).length, total: personal.length }) : "—"), ringRow);
    const signable = personal.filter(a => checked(a)), signed = signable.filter(a => checked(a).tone === "ok").length;
    if (signable.length) rings_.append(el("span", "wb-w-foot", t("签到 {signed}/{total}", { signed, total: signable.length })));
    rings_.title = t("外环活跃 · 中环旅行 · 内环任务");

    const trips = personal.map(a => ({ a, t: trip(a.travel, now, a) })).filter(x => x.t), out = trips.filter(x => x.t.progress !== undefined);
    const labels = [...new Set(trips.map(x => x.t.label))];
    const cats = widget("s", "", t("猫猫"), el("strong", "wb-w-mid", !trips.length ? "—" : labels.length === 1 ? t("{count} 只{state}", { count: trips.length, state: labels[0] }) : out.length ? t("{count} 只在旅行", { count: out.length }) : t("{count} 只猫", { count: trips.length })));
    const notes = el("div", "wb-w-foot");
    for (const x of trips.slice(0, 3)) notes.append(el("div", undefined, `${x.a.travel?.name || x.a.name} · ${x.t.progress !== undefined ? x.t.note : x.t.label}`));
    cats.append(notes);
    if (trips.some(x => x.t.arrived)) {
      const go = el("button", "wb-w-corner-btn", t("处理 ›"));
      go.type = "button";
      go.onclick = () => goTab("tasks");
      cats.append(go);
    }

    const sum = k => personal.reduce((s, a) => s + (a.growth?.[k] || 0), 0);
    widget("s", "", t("能量"), el("strong", "wb-w-big", num(sum("energy"))), el("span", "wb-w-foot", t("Buddy {buddies} 只 · 抽奖 {draws} 次{accounts}", { buddies: num(sum("buddies")), draws: num(sum("draws")), accounts: personal.length > 1 ? t(" · {count} 个号", { count: personal.length }) : "" })));

    const credits = widget("m", "", t("个人可用积分 · 企业额度另列")), day = earnedDay.format(now);
    const hasTwoRealms = rows.some(abroad) && rows.some(a => !abroad(a));
    if (!hasTwoRealms) credits.append(el("strong", "wb-w-corner", fine(personal.reduce((s, a) => s + (a.balance?.balance || 0), 0))));
    let heading = null;
    for (const a of builds(rows).flatMap(([, mine]) => mine)) {
      if (hasTwoRealms && heading !== abroad(a)) {
        heading = abroad(a);
        const mine = rows.filter(x => abroad(x) === heading && !x.enterprise), total = mine.reduce((s, x) => s + (x.balance?.balance || 0), 0), h = line(el("span", "wb-label", t(heading ? "国际版" : "国内版")), el("strong", "wb-num", fine(total)));
        h.className += " wb-w-realm";
        credits.append(h);
      }
      if (!a.balance?.size) { credits.append(el("div", "wb-sub", t("{name}：{state}", { name: a.name, state: t(!a.balance && !a.errors?.balance ? "待手动刷新" : a.enterprise ? "没有企业额度" : "没有积分包") }))); continue; }
      const row = el("div", "wb-w-acct");
      const headline = line(el("span", "wb-name", a.name), el("span", "wb-num", num(a.balance.balance)));
      const received = earnedValue(earningsOf(a, day));
      if (received != null) headline.append(el("span", "wb-sub", t("今日获得 {value}", { value: earnedText(received) })));
      row.append(headline, meter(a.balance, now));
      credits.append(row);
    }

    const spending = boardSpending(now);
    const used = (spending ? personal : rows).filter(a => a.usage), total = used.reduce((s, a) => s + a.usage.credit, 0);
    const usage = widget("m", "", spending?.label || t("近 7 天用量"));
    const usageCorner = el("strong", "wb-w-corner", spending ? "" : t("{credits} 积分", { credits: num(total) }));
    if (spending) {
      const parts = builds(personal).map(([kind, rows]) => {
        const values = rows.map(a => debit(a, spending.selected).credit).filter(Number.isFinite);
        const value = values.length ? values.reduce((sum, v) => sum + v, 0) : null;
        return `${t(kind === "intl" ? "国际" : "国内")} ${WBUsage.amount(value)}`;
      });
      usageCorner.textContent = parts.join(" · ") || "—";
    }
    usage.append(usageCorner);
    if (used.length) {
      const span = used[0].usage.days.map(x => x.date), sums = span.map(day => used.reduce((s, a) => s + (a.usage.days.find(x => x.date === day)?.credit || 0), 0)), top = Math.max(...sums, 1);
      const chart = el("div", "wb-chart wb-stack");
      span.forEach((day, i) => {
        const col = el("div", "wb-col"), stack = el("div", "wb-stack-col");
        stack.style.height = `${Math.max(3, sums[i] / top * 100)}%`;
        used.forEach((a, k) => { const credit = a.usage.days.find(x => x.date === day)?.credit || 0; if (!credit) return; const seg = el("span", `wb-acc-${k % 3}`); seg.style.flexGrow = String(credit); seg.title = t("{name} {date}：{credits} 积分", { name: a.name, date: day, credits: num(credit) }); stack.append(seg); });
        if (spending && !spending.selected.includes(day)) col.classList.add("wb-usage-dim");
        col.append(stack, el("small", undefined, day.slice(8)));
        chart.append(col);
      });
      const keys = el("div", "wb-w-keys");
      used.forEach((a, k) => { const key = el("span", "wb-key"); key.append(el("i", `wb-dot wb-acc-${k % 3}`), a.name); keys.append(key); });
      usage.append(chart, keys);
    }

    const tasks = personal.filter(a => a.tasks && a.realm !== "intl"), claimed = tasks.reduce((s, a) => s + a.tasks.claimed, 0), all = tasks.reduce((s, a) => s + a.tasks.total, 0), pending = tasks.reduce((s, a) => s + a.tasks.credit, 0);
    const growth = widget("w", "", t("成长任务"));
    growth.append(el("strong", "wb-w-corner", all ? `${claimed}/${all}` : "—"));
    if (tasks.length > 1) growth.append(el("div", "wb-sub", t("{accounts} 个国内账号合计，每个账号 {counts} 个任务", { accounts: tasks.length, counts: tasks.map(a => a.tasks.total).join(" / ") })));
    const manual = new Map();
    for (const a of tasks) for (const t of a.tasks.open) if (t.state === "manual") manual.set(t.title, (manual.get(t.title) || 0) + 1);
    for (const [title, count] of manual) growth.append(line(el("span", "wb-name", title), el("span", "wb-pill warn", t("需手动{count}", { count: count > 1 ? ` ×${count}` : "" }))));
    if (!manual.size) growth.append(el("div", "wb-sub", pending ? t("待拿 {credits} 积分，定时会完成", { credits: num(pending) }) : t("当前任务全部已领奖")));
    const tier = personal.map(a => a.streak?.nextTier && { ...a.streak.nextTier, days: a.streak.days, target: a.streak.nextTier.days }).find(Boolean);
    const footLine = line(el("span", "wb-sub", tier ? t("连登 {days} 天 · 再 {remaining} 天到 {target} 天档{credit}", { days: tier.days, remaining: tier.remaining, target: tier.target, credit: tier.credit ? t(" (+{credits} 积分)", { credits: tier.credit }) : "" }) : ""));
    const toTasks = el("button", "wb-link-btn", t("前往任务中心处理 →"));
    toTasks.type = "button";
    toTasks.onclick = () => goTab("tasks");
    footLine.append(toTasks);
    growth.append(footLine);

    return grid;
  }

  // Board tab container: Realm Filter + 3-Mode View Switcher + View Body + Schedule Bridge + Alerts.
  const compensationEnd = c => {
    const raw = c?.end || "";
    return Date.parse(/(?:Z|[+-]\d\d:\d\d)$/.test(raw) ? raw : raw.replace(" ", "T") + "+08:00");
  };
  const compensationLeft = (c, now) => {
    const end = compensationEnd(c);
    if (!Number.isFinite(end)) return c.end ? t("{date} 截止", { date: c.end }) : "";
    const hours = Math.ceil((end - now) / 3600_000);
    return hours <= 0 ? t("已截止") : hours <= 48 ? t("剩余 {hours} 小时", { hours }) : t("剩余 {days} 天", { days: Math.ceil(hours / 24) });
  };
  const readTaskOrder = storage => {
    try {
      const value = JSON.parse(storage.get() || "[]");
      return Array.isArray(value) ? value.filter(key => typeof key === "string") : [];
    } catch { return []; }
  };
  const orderTaskNodes = (nodes, saved) => {
    const rank = key => { const i = saved.indexOf(key); return i < 0 ? saved.length : i; };
    return nodes.map((node, i) => [node, i])
      .sort(([a, i], [b, j]) => rank(a.dataset.orderKey || a.dataset.card) - rank(b.dataset.orderKey || b.dataset.card) || i - j)
      .map(([node]) => node);
  };
  const taskHandle = label => {
    const b = el("button", "wb-card-handle");
    b.type = "button";
    b.setAttribute("draggable", "true");
    b.setAttribute("aria-label", t("拖动排序：{label}", { label: t(label) }));
    b.title = t("拖动排序 · Alt+方向键移动");
    b.append(icon('<g fill="currentColor" stroke="none"><circle cx="5.5" cy="4" r="1.2"/><circle cx="10.5" cy="4" r="1.2"/><circle cx="5.5" cy="8" r="1.2"/><circle cx="10.5" cy="8" r="1.2"/><circle cx="5.5" cy="12" r="1.2"/><circle cx="10.5" cy="12" r="1.2"/></g>', 14));
    return b;
  };
  const taskHeading = (label, title) => {
    const group = el("div", "wb-card-heading");
    group.append(taskHandle(label), el("strong", undefined, title));
    return group;
  };
  const taskReorder = (container, storage) => {
    const keyOf = node => node.dataset?.orderKey || node.dataset?.card || "";
    const cardList = () => [...container.children].filter(node => keyOf(node));
    const save = () => {
      const list = cardList(), seen = new Set(list.map(keyOf));
      storage.set(JSON.stringify([...list.map(keyOf), ...readTaskOrder(storage).filter(key => !seen.has(key))]));
    };
    let drag = null;
    container.ondragstart = event => {
      const handle = event.target.closest?.(".wb-card-handle");
      const card = handle?.closest(".wb-task-card, .wb-extra-card");
      if (!card || !cardList().includes(card)) return;
      drag = card;
      card.classList.add("dragging");
      container.classList.add("sorting");
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", keyOf(card));
        try { event.dataTransfer.setDragImage(card, 24, 24); } catch {}
      }
    };
    container.ondragover = event => {
      if (!drag) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
      const over = event.target.closest?.(".wb-task-card, .wb-extra-card");
      if (!over || over === drag || !cardList().includes(over)) return;
      const rect = over.getBoundingClientRect();
      container.insertBefore(drag, event.clientY > rect.top + rect.height / 2 ? over.nextSibling : over);
    };
    container.ondrop = event => { if (drag) event.preventDefault(); };
    container.ondragend = () => {
      if (!drag) return;
      drag.classList.remove("dragging");
      container.classList.remove("sorting");
      drag = null;
      save();
    };
    container.onkeydown = event => {
      if (!event.altKey) return;
      const handle = event.target.closest?.(".wb-card-handle");
      const card = handle?.closest(".wb-task-card, .wb-extra-card");
      if (!card || !cardList().includes(card)) return;
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const list = cardList(), i = list.indexOf(card), to = i + step;
      if (to < 0 || to >= list.length) return;
      container.insertBefore(card, step < 0 ? list[to] : list[to].nextSibling);
      handle.focus();
      save();
    };
  };

  function taskPanels(rows, compRows, now) {
    const mine = rows.filter(a => !a.enterprise && !abroad(a) && !a.paused);
    if (!mine.length) return null;

    const need = el("section", "wb-extra-card wb-work-card wb-task-panel"), needHead = el("div", "wb-task-panel-head"), needFeedback = workStatus();
    need.dataset.card = "compensation";
    const needTitle = el("div", "wb-task-panel-title");
    needTitle.append(taskHandle("官方补偿"), el("h2", "wb-work-title", t("官方补偿")), el("span", "wb-task-count", compRows.length ? String(compRows.length) : t("暂无待领取")));
    const claimable = compRows.filter(({ c }) => c && !c.claimed && c.credit > 0);
    needHead.append(needTitle);
    if (hooks.onRunAction) {
      const all = workButton(t("全部领取"), () => hooks.onRunAction("compensation", claimable.map(({ a }) => a.id)), needFeedback);
      all.className = "wb-task-row-action";
      all.disabled = !claimable.length;
      needHead.append(all);
    }
    need.append(needHead);

    for (const a of mine) {
      const row = el("div", "wb-task-panel-row"), copy = el("div", "wb-task-row-copy"), error = a.errors?.compensation, c = a.compensation;
      let message = t("补偿状态尚未读取"), urgent = false, action = null;
      if (error) {
        message = t("补偿查询失败 · {error}", { error });
        urgent = true;
        if (hooks.onRunAction) {
          action = workButton(t("重新查询"), () => hooks.onRunAction("compensation", [a.id]), needFeedback);
          action.className = "wb-task-row-action";
        }
      } else if (c) {
        if (c.active && !c.claimed && c.credit > 0) {
          message = t("官方补偿 +{credits} 积分{suffix}", { credits: num(c.credit), suffix: compensationLeft(c, now) ? ` · ${compensationLeft(c, now)}` : "" });
          urgent = compensationEnd(c) - now <= 48 * 3600_000;
          if (hooks.onRunAction) {
            action = workButton(t("领取"), () => hooks.onRunAction("compensation", [a.id]), needFeedback);
            action.className = "wb-task-row-action primary";
          }
        } else message = c.claimed ? t("官方补偿已领取") : t("当前没有补偿");
      }
      if (!action) {
        action = el("button", "wb-task-row-action primary", t("领取"));
        action.type = "button";
        action.disabled = true;
      }
      copy.append(el("strong", "wb-task-row-name", a.name), el("span", `wb-task-row-note${urgent ? " urgent" : ""}`, message));
      row.append(copy, action);
      need.append(row);
    }
    need.append(needFeedback);

    const buddy = el("section", "wb-extra-card wb-work-card wb-task-panel"), buddyHead = el("div", "wb-task-panel-head"), buddyFeedback = workStatus();
    buddy.dataset.card = "buddy";
    const buddyTitle = el("div", "wb-task-panel-title");
    buddyTitle.append(taskHandle("Buddy 盲盒"), el("h2", "wb-work-title", t("Buddy 盲盒")));
    const blockedByTravel = a => a.errors?.travel ? t("旅行状态查询失败，暂不能开盒")
      : a.travel?.state === "traveling" ? t("猫猫正在旅行，暂不能开盒")
      : a.travel?.state === "arrived" ? t("旅行奖励待领取，暂不能开盒")
      : ["idle", "none"].includes(a.travel?.state) ? "" : t("旅行状态无法确认，暂不能开盒");
    const openCount = ({ buddy: b }) => b?.affordable > 0 ? Math.min(b.affordable, b.maxOpen || b.affordable) : 0;
    const available = mine.filter(a => openCount(a) > 0 && !a.errors?.buddy && !blockedByTravel(a));
    const total = available.reduce((sum, a) => sum + openCount(a), 0);
    buddyHead.append(buddyTitle);
    if (hooks.onRunAction) {
      const all = workButton(total ? t("打开全部 · {count} 个", { count: total }) : t("打开全部"), () => hooks.onRunAction("buddy", available.map(a => a.id)), buddyFeedback);
      all.className = "wb-task-row-action primary";
      all.disabled = !total;
      buddyHead.append(all);
    }
    buddy.append(buddyHead);

    for (const a of mine) {
      const row = el("div", "wb-task-panel-row"), copy = el("div", "wb-task-row-copy"), b = a.buddy, error = a.errors?.buddy;
      let message = t("盲盒配额尚未读取"), action = null;
      if (error) {
        message = t("配额查询失败 · {error}", { error });
        if (hooks.onRefresh) {
          action = workButton(t("重新查询"), () => hooks.onRefresh(), buddyFeedback);
          action.className = "wb-task-row-action";
        }
      } else if (b) {
        const blocked = blockedByTravel(a), count = openCount(a);
        message = t("能量 {energy} · {status}", { energy: num(a.growth?.energy), status: count > 0 ? blocked || t("可开 {count} 个", { count: num(count) }) : t("没有可开盲盒") });
        if (count > 0 && !blocked && hooks.onRunAction) {
          action = workButton(t("开 {count} 个", { count }), () => hooks.onRunAction("buddy", [a.id]), buddyFeedback);
          action.className = "wb-task-row-action";
        }
      } else if (hooks.onRefresh) {
        action = workButton(t("重新查询"), () => hooks.onRefresh(), buddyFeedback);
        action.className = "wb-task-row-action";
      }
      if (!action) {
        action = el("button", "wb-task-row-action", t("开盲盒"));
        action.type = "button";
        action.disabled = true;
      }
      copy.append(el("strong", "wb-task-row-name", a.name), el("span", "wb-task-row-note", message));
      row.append(copy, action);
      buddy.append(row);
    }

    const auto = el("label", "wb-task-auto"), autoCopy = el("span"), input = el("input");
    autoCopy.append(el("strong", undefined, t("旅行领奖后自动开盲盒")), el("span", "wb-task-row-note", t("默认关闭，开启后会消耗成长能量")));
    input.type = "checkbox";
    input.checked = last?.[1]?.settings?.buddyAuto === true;
    input.className = "wb-pill-switch"; input.setAttribute("role", "switch");
    input.onchange = async () => {
      if (!hooks.onConfig) return;
      input.disabled = true;
      buddyFeedback.textContent = t("正在保存…");
      try { buddyFeedback.textContent = await hooks.onConfig({ buddyAuto: input.checked }) || t("已保存"); }
      catch (e) { input.checked = !input.checked; buddyFeedback.textContent = e.message; buddyFeedback.classList.add("urgent"); }
      finally { input.disabled = false; }
    };
    if (!hooks.onConfig) input.disabled = true;
    auto.append(autoCopy, input);
    buddy.append(auto, buddyFeedback);
    return { comp: need, buddy };
  }

  function boardTab(rows, view, now) {
    const box = el("div", "wb-tab-board");
    if (!both && realmFilter !== "all") realmFilter = "all";
    const shownRows = realmFilter === "all" ? rows : rows.filter(a => realmFilter === "intl" ? abroad(a) : !abroad(a));

    const toolbar = el("div", "wb-board-toolbar wb-board-controls");
    const leftControls = el("div", "wb-board-filters"), rightControls = el("div", "wb-view-switch");
    const spending = boardSpending(now);
    if (both) {
      const cnCount = rows.filter(a => !abroad(a)).length, intlCount = rows.filter(abroad).length;
      const opts = [["all", t("全部"), rows.length], ["cn", t("国内版"), cnCount], ["intl", t("国际版"), intlCount]];
      const realms = segs(opts.map(([key, label, count]) => [key, `${label} ${count}`]), realmFilter,
        value => { realmFilter = value; again(); }, t("版本筛选"), null, "usageControl");
      realms.className += " wb-board-realms";
      for (const [i, [key, label, count]] of opts.entries()) {
        const b = realms.children[i];
        b.dataset.usageControl = "board-realm:" + key;
        b.setAttribute("aria-label", `${label} ${count}`);
        b.replaceChildren(el("span", undefined, label), el("span", "wb-board-count", String(count)));
      }
      const [, current, count] = opts.find(([key]) => key === realmFilter);
      const { box: picker, menu, select } = boardFilterMenu("board-realm-menu", t("版本筛选：{label} {count}", { label: current, count }),
        el("span", undefined, `${current} ${count}`), icon(downIcon, 10));
      picker.className += " wb-board-realm-menu";
      menu.append(...opts.map(([key, label, n]) => boardOption(`${label} ${n}`, key === realmFilter,
        () => select(() => { realmFilter = key; again(); }))));
      leftControls.append(realms, picker);
    } else leftControls.append(el("span", "wb-sub wb-board-account-count", t("共 {count} 个账号", { count: rows.length })));
    if (both && realmFilter === "all") {
      const preferred = order === "cn" ? t("国内版优先") : t("国际版优先");
      const swap = el("button", "wb-swap-btn");
      swap.type = "button";
      swap.dataset.usageControl = "board-swap";
      swap.title = t("{preferred} · 切换版别顺序", { preferred });
      swap.setAttribute("aria-label", preferred);
      swap.append(icon(orderIcon), el("span", undefined, preferred));
      swap.onclick = () => { order = order === "cn" ? "intl" : "cn"; orderSaved.set(order); again(); };
      leftControls.append(swap);
    }
    const viewSwitch = segs(boardViews.map(([key, label]) => [key, t(label)]), mode, setMode, t("切换显示方式"), viewIcons, "usageControl");
    viewSwitch.className += " wb-board-view-wide";
    for (const b of viewSwitch.children) b.dataset.usageControl = "board-mode:" + b.dataset.usageControl;
    if (spending) rightControls.append(boardTimeFilter(spending));
    rightControls.append(viewSwitch, boardViewMenu());
    toolbar.append(leftControls, rightControls);
    box.append(toolbar);

    const viewNode = mode === "rings" ? ringsView(shownRows, now) : mode === "widgets" ? widgetsView(shownRows, now) : listView(shownRows, view, now);
    box.append(viewNode);
    const bridge = scheduleBridge(view);
    if (bridge) box.append(bridge);
    const foot = alertFooter(rows, now, true);
    if (foot) box.append(foot);
    box.append(quotaCard(rows, now));
    return box;
  }

  // Models tab
  const realms = [["ent", "企业"], ["cn", "国内版"], ["intl", "国际版"]], realmName = { ent: "企业", cn: "国内版", intl: "国际版" };

  function levels(r) {
    const cell = el("div", "wb-mreason");
    if (!r) { cell.append(el("span", "wb-sub", "—")); cell.title = t("官方配置没有列出推理档位"); return cell; }
    const list = el("span", "wb-levels");
    r.levels.forEach((l, i) => { if (i) list.append(" "); list.append(el(l === r.default && !r.fixed ? "strong" : "span", undefined, l)); });
    cell.append(list);
    if (r.fixed || r.off) cell.append(el("span", "wb-sub", r.fixed ? t("固定") : t("可关")));
    cell.title = r.fixed ? t("只有 {level} 一档", { level: r.levels[0] }) : t("可选 {levels}{def}{off}", { levels: r.levels.join(" / "), def: r.default ? t("，默认 {level}", { level: r.default }) : "", off: r.off ? t("；可以关闭思考") : t("；思考不能关闭") });
    return cell;
  }
  const ctx = n => !n ? "—" : n >= 1e6 ? `${+(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}M` : `${Math.round(n / 1000)}K`;
  const times = r => `×${r.toFixed(2)}`;
  const copyKey = () => { const n = globalThis.navigator; return /Mac|iPhone|iPad/.test(n?.userAgentData?.platform || n?.platform || "") ? "⌘C" : "Ctrl+C"; };

  function copier(id) {
    const b = el("button", "wb-copy"), text = el("span", undefined, id), note = el("span", "wb-copy-note");
    b.type = "button";
    b.setAttribute("aria-label", t("复制模型 ID {id}", { id }));
    b.append(text, icon(copyIcon), note);
    b.onclick = async () => {
      try { await navigator.clipboard.writeText(id); note.textContent = t("已复制"); }
      catch {
        const range = document.createRange(), pick = getSelection();
        range.selectNodeContents(text); pick.removeAllRanges(); pick.addRange(range);
        note.textContent = t("按 {key} 复制", { key: copyKey() });
      }
      setTimeout(() => { note.textContent = ""; }, 1600);
    };
    return b;
  }

  function modelRow(m, locked, planName) {
    const row = el("div", "wb-mrow"), name = el("div", "wb-mname"), title = el("div", "wb-mtitle"), rate = el("div", "wb-rate");
    title.append(el(locked ? "span" : "strong", locked ? "wb-mlocked-name" : undefined, m.name));
    if (m.isDefault) title.append(el("span", "wb-pill ok", t("默认")));
    if (locked) title.append(el("span", "wb-pill outline", "Pro"));
    if (m.promo && !locked) { const p = el("span", "wb-pill promo", m.promo.label); p.title = [m.promo.note, m.promo.until && t("至 {time}", { time: when(m.promo.until) })].filter(Boolean).join(" · "); title.append(p); }
    if (m.tier && !m.tier.exclusive) { const tier = el("span", "wb-pill outline", m.tier.label); tier.title = m.tier.note; title.append(tier); }
    if (locked) row.title = m.tier?.note || t("{plan} 计划不能用", { plan: planName });
    name.append(title, el("span", "wb-mdesc", m.desc));
    if (m.rate === null) rate.append(el("span", "wb-sub", t("随任务浮动")));
    else if (m.rate === 0) rate.append(el("span", "wb-pill ok wb-free", t("免费")));
    else rate.append(el("strong", !locked && m.rate >= 3 ? "costly" : undefined, times(m.rate)));
    if (!locked && m.promo?.rate !== undefined && m.promo.rate !== m.rate) {
      const off = el("span", "wb-rate-off", `${m.promo.hours ? `${m.promo.hours} ` : ""}${m.promo.approx ? t("约 ") : ""}${m.promo.rate === 0 ? t("免费") : times(m.promo.rate)}`);
      off.title = m.promo.note;
      rate.append(off);
    }
    row.append(name, copier(m.id), levels(m.reasoning), el("span", "wb-num wb-mctx", ctx(m.context)), rate);
    return row;
  }

  function modelHead(label) {
    const head = el("div", "wb-mrow wb-mhead");
    const reason = el("span", "wb-mreason", t("推理档位"));
    reason.title = t("官方配置里的原生推理档位，加粗的是默认档");
    head.append(el("span", undefined, label), el("span", undefined, t("模型 ID")), reason, el("span", "wb-num wb-mctx", t("上下文")), el("span", "wb-num", t("倍率")));
    return head;
  }

  function modelsContent(r, all, where) {
    const host = el("div", "wb-models-body");
    if (!r) { host.append(el("p", "wb-calm", t(realm === "intl" ? "Magpie 里没有登录 WorkBuddy 国际版（workbuddy-ai）。登录后这里会显示国际版模型和你的计划。" : all.ent ? "没有国内个人账号，国内版列表要用个人账号读取。" : "还没有读到国内版模型，看板刷新后显示。"))); return host; }
    if (r.error) { host.append(el("p", "wb-calm", t("{where}模型读取失败：{error}", { where, error: r.error }))); return host; }

    const plan = r.plan || { name: "Free", paid: false };
    const q = modelSearch.trim().toLowerCase();
    const match = m => (!onlyPromo || m.rate === 0 || !!m.promo) && (!q || String(m.name || "").toLowerCase().includes(q) || String(m.id || "").toLowerCase().includes(q));
    const allLocked = plan.paid ? [] : r.models.filter(m => m.tier?.exclusive), allOpen = r.models.filter(m => !allLocked.includes(m));
    const sort = list => byRate ? [...list].sort((a, b) => (a.rate ?? Infinity) - (b.rate ?? Infinity)) : list;
    const open = sort(allOpen).filter(match), locked = sort(allLocked).filter(match);

    const priced = allOpen.filter(m => m.rate !== null).sort((a, b) => a.rate - b.rate), [best, next] = priced;
    const promos = allOpen.filter(m => m.promo), promoKinds = new Map();
    for (const m of promos) promoKinds.set(m.promo.label, (promoKinds.get(m.promo.label) || 0) + 1);
    const queued = allOpen.filter(m => m.tier && !m.tier.exclusive);
    const cells = [
      [t("你现在能用"), allLocked.length ? t("{count} 个模型", { count: allOpen.length }) : t("全部 {count} 个", { count: allOpen.length }),
        allLocked.length ? t("共 {total} 个，另外 {locked} 个是 Pro-only", { total: r.models.length, locked: allLocked.length }) : queued.length ? t("不开会员也能用；{count} 个高峰时会员优先", { count: queued.length }) : t("当前计划全部可用")],
      realm === "intl"
        ? [t("{where}账号", { where }), t("{plan} 计划", { plan: plan.name }), `${r.account || ""}${allLocked.length ? t(" · 升级 Pro 才能用全部") : ""}`]
        : realm === "ent" ? [t("企业账号"), r.account || t("企业"), t("模型由企业配置决定，按企业额度扣")]
        : [t("正在优惠"), promos.length ? t("{count} 个模型", { count: promos.length }) : t("没有"), [...promoKinds].map(([k, n]) => `${k} ${n}`).join(" · ") || t("官方没有进行中的优惠")],
      [t("最省积分"), best ? `${best.name} ${best.rate === 0 ? t("免费") : times(best.rate)}` : "—", next ? t("其次 {name} {rate}", { name: next.name, rate: next.rate === 0 ? t("免费") : times(next.rate) }) : ""]
    ];
    const strip = el("div", "wb-kpis wb-kpis-3");
    for (const [k, v, sub] of cells) { const cell = el("div", "wb-kpi"); cell.append(el("span", "wb-sub", k), el("strong", undefined, v), el("span", "wb-sub", sub)); strip.append(cell); }
    host.append(strip);

    const hint = el("div", "wb-models-hint");
    hint.append(el("span", "wb-sub", t(realm === "intl" ? "倍率是每次请求按基准扣积分的倍数：×0.5 扣一半，×2 扣两倍。点模型 ID 复制。" : realm === "ent" ? "企业账号读到的列表，只能用这里的模型。点模型 ID 复制。" : all.ent ? "个人账号读到的列表；企业账号的模型看「企业」。点模型 ID 复制。" : "个人账号读到的列表；企业账号的模型由企业配置决定，可能不同。点模型 ID 复制。")));
    host.append(hint);

    const table = el("section", "wb-mtable");
    table.setAttribute("aria-label", t("{where}可用模型", { where }));
    const headTitle = realm === "ent" ? t("企业可用模型") : allLocked.length ? t("{plan} 用户可用模型", { plan: plan.name }) : t("全部用户可用模型");
    table.append(modelHead(t("{title}：{count}", { title: headTitle, count: open.length })));
    if (open.length) table.append(...open.map(m => modelRow(m, false, plan.name)));
    else table.append(el("p", "wb-calm wb-pad", t("没有匹配的模型")));
    host.append(table);

    if (locked.length) {
      const shut = el("section", "wb-mtable wb-locked"), toggle = el("button", "wb-disclosure"), rows = el("div");
      const label = /pro/i.test(locked[0].tier.label) ? "Pro-only" : locked[0].tier.label;
      shut.setAttribute("aria-label", t("{label} 模型", { label }));
      toggle.type = "button";
      toggle.setAttribute("aria-expanded", String(lockedOpen));
      toggle.append(icon('<rect x="3" y="7" width="10" height="7" rx="1.8"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>', 14), el("strong", undefined, t("{label} 模型：{count}", { label, count: locked.length })),
        el("span", "wb-sub wb-grow", t("{plan} 账号请求这些模型会被 WorkBuddy 拒绝，选模型时跳过它们", { plan: plan.name })), el("span", "wb-chevron", "›"));
      rows.hidden = !lockedOpen;
      rows.append(...locked.map(m => modelRow(m, true, plan.name)));
      toggle.onclick = () => { lockedOpen = !lockedOpen; toggle.setAttribute("aria-expanded", String(lockedOpen)); rows.hidden = !lockedOpen; };
      shut.append(toggle, rows);
      host.append(shut);
    }
    host.append(el("p", "wb-legend", t("读自 WorkBuddy 官方模型配置，与 WorkBuddy 客户端的模型列表一致 · {time} 更新 · 倍率与限制以官方为准", { time: when(all.at) })));
    return host;
  }

  function modelsView(view) {
    const box = el("div", "wb-view-models"), all = view?.models || {}, shown = realms.filter(([k]) => k !== "ent" || all.ent);
    if (!shown.some(([k]) => k === realm)) realm = "cn";
    const bar = el("div", "wb-models-bar");
    bar.append(segs(shown.map(([k, label]) => [k, all[k]?.models ? `${t(label)} ${all[k].models.length}` : t(label)]), realm, v => { realm = v; remembered.set(v); again(); }, t("选择版本")));

    const tools = el("div", "wb-models-tools");
    const search = el("input", "wb-search");
    search.type = "search";
    search.placeholder = t("搜索模型名称或 ID…");
    search.value = modelSearch;
    const promoBtn = el("button", `wb-filter-btn${onlyPromo ? " on" : ""}`, t("仅看免费/优惠"));
    promoBtn.type = "button";
    promoBtn.onclick = () => { onlyPromo = !onlyPromo; again(); };
    tools.append(search, promoBtn, segs([["official", t("官方顺序")], ["rate", t("倍率从低到高")]], byRate ? "rate" : "official", v => { byRate = v === "rate"; again(); }, t("排序")));
    bar.append(tools);
    box.append(bar);

    const r = all[realm], where = t(realmName[realm]);
    const bodyHost = el("div");
    bodyHost.append(modelsContent(r, all, where));
    search.oninput = () => {
      modelSearch = search.value;
      bodyHost.replaceChildren(modelsContent(r, all, where));
    };
    box.append(bodyHost);
    return box;
  }

  // Tasks Center: growth tasks + filters/grouping + Cat travel & Campaign companions.
  function taskBadgeCount(rows) {
    return rows.filter(a => !a.enterprise && !abroad(a) && !a.paused).reduce((sum, a) =>
      sum + (a.tasks?.open || []).filter(t => t.state === "manual").length +
      (a.errors?.compensation || a.compensation?.active && !a.compensation.claimed && a.compensation.credit > 0 ? 1 : 0), 0);
  }

  // Restored task center: the old per-account task matrix, with the 0.7.4
  // compensation and Buddy panels reused unchanged below it.
  function taskLine(account, task, now, showAccount) {
    const found = { claimable: ["可领奖", "ok"], auto: ["定时会完成", "go"], manual: ["需手动", "warn"], locked: ["未解锁", ""] }[task.state], state = found ? [t(found[0]), found[1]] : [task.state, ""];
    const row = el("div", "wb-task"), main = el("div", "wb-task-main");
    const titleWrap = el("div", "wb-task-title");
    titleWrap.append(el("span", "wb-name", task.title));
    if (showAccount) titleWrap.append(el("span", "wb-pill outline", account.name));
    titleWrap.append(el("span", `wb-pill ${state[1]}`, task.state === "locked" && task.unlockAt > now ? t("{time} 解锁", { time: when(task.unlockAt) }) : state[0]));
    const meta = el("div", "wb-task-meta");
    const facts = [
      task.target ? `${task.current}/${task.target}` : "",
      task.credit ? t("+{credits} 积分", { credits: num(task.credit) }) : "",
      task.energy ? t("+{energy} 能量", { energy: num(task.energy) }) : "",
      task.ends ? t("{date} 截止", { date: date(task.ends) }) : "",
      task.state === "manual" || task.state === "locked" ? task.note : ""
    ].filter(Boolean);
    if (task.target > 0) {
      const pct = Math.min(100, Math.round((task.current || 0) / task.target * 100));
      const track = el("span", "wb-mini-bar"), fill = el("span", task.state === "claimable" ? "ok" : "");
      fill.style.width = `${pct}%`;
      track.append(fill);
      meta.append(track);
    }
    meta.append(el("span", "wb-sub", facts.join(" · ")));
    main.append(titleWrap, meta);
    row.append(main);
    if (task.code && hooks.onTask && (task.state === "auto" || task.state === "claimable")) {
      const run = el("button", `wb-task-run${task.state === "claimable" ? " claim" : ""}`, task.state === "claimable" ? t("领奖") : t("执行"));
      run.type = "button";
      run.onclick = async () => {
        run.disabled = true;
        run.textContent = t("已提交");
        try { await hooks.onTask(account.id, task.code, task.title); }
        catch (e) { run.disabled = false; run.textContent = t("重试"); run.title = e.message; }
      };
      row.append(run);
    } else if (task.state === "manual") {
      row.append(el("span", "wb-sub wb-task-why", t("官方客户端")));
    }
    row.title = [task.note, task.ends ? t("{time} 截止", { time: when(task.ends) }) : ""].filter(Boolean).join(" · ");
    return row;
  }

  function travelCard(mine, now) {
    const cats = mine.map(a => ({ a, tr: trip(a.travel, now, a) })).filter(x => x.tr && x.tr.state !== "none");
    if (!cats.length) return null;
    const card = el("section", "wb-extra-card wb-task-card");
    card.dataset.card = "travel";
    const head = line(taskHeading(t("猫猫旅行快捷处理"), t("猫猫旅行快捷处理")));
    if (hooks.onRunAction) {
      const all = el("button", "wb-task-run", t("一键收派"));
      all.type = "button";
      all.onclick = async () => {
        all.disabled = true;
        all.textContent = t("已提交");
        try { await hooks.onRunAction("travel"); }
        catch (e) { all.disabled = false; all.textContent = t("重试"); all.title = e.message; }
      };
      head.append(all);
    }
    card.append(head);
    for (const { a, tr } of cats) {
      const row = el("div", "wb-task"), main = el("div", "wb-task-main");
      main.append(line(el("span", "wb-name", `${a.name}${a.travel?.name ? ` · ${a.travel.name}` : ""}`), el("span", `wb-pill ${tr.tone}`, tr.label)), el("div", "wb-sub", tr.note));
      if (tr.progress !== undefined) {
        const bar = el("div", "wb-bar"), fill = el("span");
        fill.style.width = `${Math.max(2, tr.progress * 100)}%`;
        bar.append(fill);
        main.append(bar);
      }
      row.append(main);
      if (tr.arrived && hooks.onRunAction) {
        const claim = el("button", "wb-task-run claim", t("领奖并出发"));
        claim.type = "button";
        claim.onclick = async () => {
          claim.disabled = true;
          claim.textContent = t("已提交");
          try { await hooks.onRunAction("travel", [a.id]); }
          catch (e) { claim.disabled = false; claim.textContent = t("重试"); claim.title = e.message; }
        };
        row.append(claim);
      }
      card.append(row);
    }
    return card;
  }

  function campaignCard(mine) {
    const camps = mine.flatMap(a => (a.campaigns || []).map(c => ({ a, c })));
    if (!camps.length) return null;
    const card = el("section", "wb-extra-card wb-task-card");
    card.dataset.card = "campaigns";
    const head = line(taskHeading(t("运营活动任务"), t("运营活动任务")), el("span", "wb-sub", t("{count} 个活动", { count: camps.length })));
    card.append(head);
    for (const { a, c } of camps) {
      if (c.error) {
        card.append(line(el("span", "wb-name", `${a.name} · ${c.label}`), el("span", "wb-pill warn", t("读取失败"))));
        continue;
      }
      for (const task of c.tasks || []) {
        if (task.claimed) continue;
        const row = el("div", "wb-task"), main = el("div", "wb-task-main");
        const [label, cls] = task.done ? [t("可领奖"), "ok"] : task.manual ? [t("需手动"), "warn"] : task.disabled ? [t("设置已关闭"), "warn"] : [t("定时会完成"), "go"];
        main.append(el("div", "wb-name", `${c.label} · ${task.label}`), el("div", "wb-sub", [a.name, task.target != null ? `${task.progress}/${task.target}` : "", task.credit ? t("+{credits} 积分", { credits: num(task.credit) }) : ""].filter(Boolean).join(" · ")));
        row.append(main, el("span", `wb-pill ${cls}`, label));
        if (!task.manual && !task.disabled && hooks.onRunAction) {
          const act = el("button", `wb-task-run${task.done ? " claim" : ""}`, task.done ? t("领奖") : t("执行"));
          act.type = "button";
          act.onclick = async () => {
            act.disabled = true;
            act.textContent = t("已提交");
            try { await hooks.onRunAction(task.done ? "sweep" : "tasks", [a.id]); }
            catch (e) { act.disabled = false; act.textContent = t("重试"); act.title = e.message; }
          };
          row.append(act);
        } else if (task.manual) row.append(el("span", "wb-sub wb-task-why", t("官方客户端")));
        else if (task.disabled) row.append(el("span", "wb-sub wb-task-why", t("设置 › 任务与对话")));
        card.append(row);
      }
      if ((c.tasks || []).every(task => task.claimed)) card.append(el("div", "wb-task-done", t("{name} · {label}：已全部领取", { name: a.name, label: c.label })));
    }
    return card;
  }

  function tasksView(rows, now) {
    const box = el("div", "wb-view-tasks"), mine = rows.filter(a => !a.enterprise && !abroad(a) && !a.paused);
    const all = mine.flatMap(a => (a.tasks?.open || []).map(task => ({ account: a, task })));
    const auto = all.filter(({ task }) => task.state === "auto" || task.state === "claimable");
    const claimable = all.filter(({ task }) => task.state === "claimable");
    const manual = all.filter(({ task }) => task.state === "manual");
    const locked = all.filter(({ task }) => task.state === "locked");
    const credit = auto.reduce((sum, { task }) => sum + (task.credit || 0), 0);
    const compRows = mine.map(a => {
      if (a.errors?.compensation) return { a, error: true };
      const c = a.compensation;
      return c && c.active && !c.claimed && c.credit > 0 ? { a, c } : null;
    }).filter(Boolean);
    const catsReady = mine.filter(a => trip(a.travel, now, a)?.arrived).length;
    const campReady = mine.reduce((s, a) => s + (a.campaigns || []).reduce((cs, c) => cs + (c.tasks || []).filter(t => !t.claimed && !t.manual && !t.disabled).length, 0), 0);

    const summary = el("div", "wb-task-summary"), sLeft = el("div", "wb-task-summary-l"), sRight = el("div", "wb-task-summary-r");
    sLeft.append(
      el("strong", undefined, auto.length ? t("{count} 项可以自动做", { count: auto.length }) : t("没有可自动执行的任务")),
      el("span", "wb-sub", `${t("{count} 项待办", { count: all.length })}${claimable.length ? t(" · {count} 项可领奖", { count: claimable.length }) : ""}${manual.length ? t(" · {count} 项需手动", { count: manual.length }) : ""}${locked.length ? t(" · {count} 项未解锁", { count: locked.length }) : ""}${credit ? t(" · 合计 +{credits} 积分", { credits: num(credit) }) : ""}${catsReady ? t(" · 另有 {count} 只猫猫待领奖", { count: catsReady }) : ""}${campReady ? t(" · {count} 项活动可处理", { count: campReady }) : ""}`)
    );
    const runnable = [...new Set(auto.map(({ account }) => account.id))];
    if (hooks.onRunAction) {
      const sweep = el("button", "wb-task-sweep", t("补领奖励"));
      sweep.type = "button";
      sweep.title = t("只接取待接受任务并领取已达标奖励，不发行为事件");
      sweep.onclick = async () => {
        sweep.disabled = true;
        sweep.textContent = t("已提交");
        try { await hooks.onRunAction("sweep"); }
        catch (e) { sweep.disabled = false; sweep.textContent = t("重试"); sweep.title = e.message; }
      };
      sRight.append(sweep);
    }
    if (runnable.length && hooks.onQueue) {
      const runAll = el("button", "wb-task-run-all", t("执行全部待办"));
      runAll.type = "button";
      runAll.onclick = async () => {
        runAll.disabled = true;
        runAll.textContent = t("已提交");
        try { await hooks.onQueue(runnable); }
        catch (e) { runAll.disabled = false; runAll.textContent = t("重试"); runAll.title = e.message; }
      };
      sRight.append(runAll);
    }
    summary.append(sLeft, sRight);
    box.append(summary);

    if (!mine.length) {
      box.append(el("p", "wb-calm", t("没有国内个人账号。任务中心只列国内版个人账号的成长任务。")));
      return box;
    }

    const accountGroup = shown => {
      const group = el("section", "wb-group wb-task-group"), cards = el("div", "wb-task-cards");
      group.setAttribute("aria-label", t("国内版"));
      const head = el("div", "wb-group-head"), total = el("span", "wb-group-total");
      total.append(el("strong", undefined, fine(mine.reduce((s, a) => s + (a.balance?.balance || 0), 0))), el("span", "wb-sub", t(" 积分 · {count} 个账号", { count: mine.length })));
      const top = line(el("span", "wb-group-name", t("国内版")), total);
      top.className += " wb-group-top";
      head.append(top);
      group.append(head, cards);
      const accountCards = [];
      for (const acc of mine) {
        const open = shown.filter(x => x.account.id === acc.id).map(x => x.task), card = el("div", "wb-task-card");
        card.dataset.orderKey = acc.id;
        const header = line(taskHeading(acc.name, acc.name), el("span", "wb-sub", acc.tasks ? t("{claimed}/{total} 已领 · {open} 项待办", { claimed: acc.tasks.claimed, total: acc.tasks.total, open: acc.tasks.open.length }) : t("任务读取失败")));
        card.append(header);
        if (acc.errors?.tasks) card.append(el("div", "wb-sub", acc.errors.tasks));
        else if (!acc.tasks?.open?.length) card.append(el("div", "wb-task-done", t("全部完成")));
        else if (!open.length) card.append(el("div", "wb-task-done", t("当前筛选下无待办")));
        for (const task of open) card.append(taskLine(acc, task, now, false));
        accountCards.push(card);
      }
      cards.append(...orderTaskNodes(accountCards, readTaskOrder(taskAccountsSaved)));
      taskReorder(cards, taskAccountsSaved);
      return group;
    };

    if (all.length) {
      const tBar = el("div", "wb-board-toolbar");
      tBar.append(
        segs([["all", t("全部 {count}", { count: all.length })], ["claimable", t("可领奖 {count}", { count: claimable.length })], ["auto", t("可自动 {count}", { count: auto.length - claimable.length })], ["manual", t("需手动 {count}", { count: manual.length })], ["locked", t("未解锁 {count}", { count: locked.length })]], taskFilter, v => { taskFilter = v; again(); }, t("任务状态筛选")),
        segs([["account", t("按账号分组")], ["status", t("按状态分组")]], taskGroup, v => { taskGroup = v; again(); }, t("分组方式"))
      );
      box.append(tBar);

      const shown = all.filter(({ task }) => taskFilter === "all" || task.state === taskFilter);
      if (taskGroup === "account") box.append(accountGroup(shown));
      else {
        const orderStates = [["claimable", t("可领奖")], ["auto", t("定时会完成")], ["manual", t("需手动")], ["locked", t("未解锁")]];
        const cards = el("div", "wb-task-cards wb-task-cards-single");
        for (const [st, title] of orderStates) {
          const list = shown.filter(({ task }) => task.state === st);
          if (!list.length) continue;
          const card = el("div", "wb-task-card"), cr = list.reduce((s, { task }) => s + (task.credit || 0), 0);
          card.append(line(el("strong", undefined, `${title} (${list.length})`), el("span", "wb-sub", cr ? t("合计 +{credits} 积分", { credits: num(cr) }) : "")));
          for (const { account, task } of list) card.append(taskLine(account, task, now, true));
          cards.append(card);
        }
        if (!cards.children.length) box.append(el("p", "wb-calm", t("当前筛选下没有待办任务。")));
        else box.append(cards);
      }
    } else {
      const failed = mine.filter(a => a.errors?.tasks);
      box.append(el("p", "wb-calm", failed.length ? t("任务读取失败：{names}。稍后刷新，或检查网络和代理。", { names: listSep(failed.map(a => a.name)) }) : t("国内个人账号的成长任务都已完成。")));
      box.append(accountGroup([]));
    }

    const panels = taskPanels(rows, compRows, now);
    const extras = el("div", "wb-task-extras");
    const travel = travelCard(mine, now), campaign = campaignCard(mine);
    const extraCards = [travel, panels?.buddy, panels?.comp, campaign].filter(Boolean);
    extras.append(...orderTaskNodes(extraCards, readTaskOrder(taskCardsSaved)));
    taskReorder(extras, taskCardsSaved);
    if (extras.children.length) box.append(extras);

    box.append(el("p", "wb-legend", t("「执行」只处理这一项任务，可用来补跑失败或到期的任务；手动项仍需在官方客户端完成。国际版任务按客户端实际使用计入，不在这里列出。")));
    return box;
  }

  function navOrder(raw) {
    const keys = tabs.map(([key]) => key);
    const valid = new Set(Array.isArray(raw) ? raw.filter(key => keys.includes(key)) : []);
    return [...valid, ...keys.filter(key => !valid.has(key))];
  }

  function navigationOrderEditor(root, onChange) {
    const list = root?.querySelector?.("[data-nav-list]"), reset = root?.querySelector?.("[data-nav-reset]");
    const status = root?.querySelector?.("[data-nav-status]");
    if (!list || !reset || !status) return null;
    const labels = new Map(tabs), defaults = navOrder(), same = (a, b) => a.join() === b.join();
    const arrows = {
      up: '<path d="M8 12V4M4.5 7.5 8 4l3.5 3.5"/>', down: '<path d="M8 4v8M4.5 8.5 8 12l3.5-3.5"/>',
      grip: '<path d="M5 4h.1m5.9 0h.1M5 8h.1m5.9 0h.1M5 12h.1m5.9 0h.1" stroke-width="2.4"/>'
    };
    let saved = defaults, draft = [], drag;
    const clearDrag = () => {
      for (const row of list.children) row.classList.remove("nav-dragging", "nav-before", "nav-after");
      drag = null;
    };
    const move = (key, to, via) => {
      const from = draft.indexOf(key);
      if (from === to || to < 0 || to >= draft.length) return;
      const next = [...draft];
      next.splice(from, 1); next.splice(to, 0, key);
      draw(next, key, via);
      status.textContent = t("{label}移到第 {index} 位", { label: t(labels.get(key)), index: to + 1 });
      onChange?.();
    };
    function draw(next, focused, via) {
      draft = next;
      reset.setAttribute("aria-disabled", String(same(next, defaults)));
      list.replaceChildren(...next.map((key, i) => {
        const row = el("li", "wb-nav-order-row"), rail = el("div", "wb-nav-order-controls"), who = el("span", "wb-nav-order-label");
        row.dataset.key = key; who.append(icon(tabIcons[key], 15), t(labels.get(key)));
        const control = (kind, label) => {
          const b = el("button", "wb-nav-order-control");
          b.type = "button"; b.title = label; b.dataset.navMove = kind;
          b.setAttribute("aria-label", t("{label}：{action}", { label: t(labels.get(key)), action: label })); b.append(icon(arrows[kind], 15));
          return b;
        };
        const grip = control("grip", t("拖动排序"));
        grip.className += " wb-nav-order-grip";
        grip.setAttribute("aria-keyshortcuts", "Alt+ArrowUp Alt+ArrowDown");
        grip.onpointerdown = e => {
          if (!e.isPrimary || e.button !== 0) return;
          e.preventDefault(); grip.focus({ preventScroll: true }); grip.setPointerCapture(e.pointerId);
          drag = { key, y: e.clientY, target: null };
        };
        grip.onpointermove = e => {
          if (drag?.key !== key || (drag.target == null && Math.abs(e.clientY - drag.y) < 5)) return;
          row.classList.add("nav-dragging");
          for (const n of list.children) n.classList.remove("nav-before", "nav-after");
          const other = [...list.children].filter(n => n !== row);
          const before = other.find(n => { const rect = n.getBoundingClientRect(); return e.clientY < rect.top + rect.height / 2; });
          drag.target = before ? other.indexOf(before) : other.length;
          if (before) before.classList.add("nav-before"); else other.at(-1)?.classList.add("nav-after");
        };
        grip.onpointerup = () => {
          const target = drag?.target; clearDrag();
          if (target != null) move(key, target, "grip");
        };
        grip.onpointercancel = grip.onlostpointercapture = clearDrag;
        grip.onkeydown = e => {
          if (!e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
          e.preventDefault(); move(key, i + (e.key === "ArrowUp" ? -1 : 1), "grip");
        };
        for (const [kind, label, delta] of [["up", t("上移"), -1], ["down", t("下移"), 1]]) {
          const b = control(kind, label);
          b.setAttribute("aria-disabled", String(i + delta < 0 || i + delta >= next.length));
          b.onclick = () => move(key, i + delta, kind);
          rail.append(b);
        }
        row.append(grip, who, rail);
        return row;
      }));
      if (focused) [...list.children].find(n => n.dataset.key === focused)?.querySelector(`[data-nav-move="${via}"]`)?.focus({ preventScroll: true });
    }
    reset.onclick = () => {
      if (same(draft, defaults)) return;
      draw([...defaults]); status.textContent = t("已恢复默认顺序"); onChange?.();
    };
    return {
      load(value) { saved = navOrder(value); if (!same(draft, saved)) draw([...saved]); return [...saved]; },
      refresh() { if (draft.length) draw([...draft]); },
      value: () => [...draft],
      changed: () => !same(draft, saved)
    };
  }

  function navBar(className) {
    const nav = el("nav", `wb-nav ${className}`);
    nav.setAttribute("aria-label", t("主导航"));
    for (const [key, label] of tabs) {
      if (key === "usage" && !globalThis.WBUsage) continue;
      const button = el("button", "wb-nav-tab");
      button.type = "button";
      button.dataset.tab = key;
      button.title = t(label);
      const labelNode = el("span", "wb-nav-label", t(label));
      button.wbLabel = labelNode;
      button.append(icon(tabIcons[key], 14), labelNode, el("span", "wb-nav-badge"));
      button.onclick = () => { if (key !== tab) goTab(key); };
      nav.append(button);
    }
    return nav;
  }

  function mountLayout(host) {
    const notice = el("div"), shell = el("div", "wb-shell"), side = el("aside", "wb-side");
    const sideClip = el("div", "wb-side-clip"), sideNav = navBar("wb-side-nav"), topNav = navBar("wb-top-nav");
    const main = el("div", "wb-main"), topSlot = el("div", "wb-top-slot"), topClip = el("div", "wb-top-clip");
    const page = el("div", "wb-page"), content = el("div"), divider = el("div", "wb-side-divider");
    const toggle = document.getElementById("wb-nav-toggle");
    const minimum = 144, maximum = 224;
    divider.setAttribute("role", "separator");
    divider.setAttribute("aria-label", t("侧栏宽度"));
    divider.setAttribute("aria-orientation", "vertical");
    divider.setAttribute("aria-controls", "wb-side");
    divider.setAttribute("aria-valuemin", minimum);
    divider.setAttribute("aria-valuemax", maximum);
    divider.setAttribute("aria-valuenow", 152);
    divider.tabIndex = 0;
    side.id = "wb-side";

    const size = () => side.getBoundingClientRect().width;
    const resize = width => {
      const next = Math.round(Math.max(minimum, Math.min(maximum, width)));
      shell.style.setProperty("--wb-side-width", `${next}px`);
      divider.setAttribute("aria-valuenow", next);
    };
    let grab;
    divider.onpointerdown = event => {
      if (event.button !== 0) return;
      grab = { x: event.clientX, width: size() };
      shell.classList.add("wb-side-dragging");
      resize(grab.width);
      divider.setPointerCapture(event.pointerId);
    };
    divider.onpointermove = event => {
      if (grab) resize(grab.width + event.clientX - grab.x);
    };
    divider.onlostpointercapture = () => {
      grab = undefined;
      shell.classList.remove("wb-side-dragging");
    };
    divider.onkeydown = event => {
      const step = { ArrowLeft: -12, ArrowRight: 12 }[event.key];
      if (!step) return;
      event.preventDefault();
      resize(size() + step);
    };

    const updateLayout = hasRows => {
      const open = navSide && hasRows;
      shell.classList.toggle("wb-side-on", open);
      sideNav.inert = !open;
      topNav.inert = open || !hasRows;
      topSlot.hidden = !hasRows;
      divider.hidden = !open;
      if (toggle) {
        const label = open ? t("收起侧边栏") : t("显示侧边栏");
        toggle.hidden = !hasRows;
        toggle.setAttribute("aria-pressed", String(open));
        toggle.setAttribute("aria-label", label);
        toggle.title = label;
      }
    };
    if (toggle) {
      toggle.onclick = () => {
        navSide = !navSide;
        navSaved.set(navSide ? "side" : "top");
        updateLayout(true);
      };
    }

    sideClip.append(sideNav);
    side.append(sideClip, divider);
    topClip.append(topNav);
    topSlot.append(topClip);
    page.append(content);
    const extras = document.getElementById("schedule-extras") || document.getElementById("jobs-section");
    if (extras) page.append(extras);
    main.append(topSlot, page);
    shell.append(side, main);
    const floating = el("div", "wb-floating");
    host.replaceChildren(notice, shell, floating);
    return { host, notice, content, sideNav, topNav, updateLayout, floating, divider };
  }

  function render(host, view, now = Date.now(), options) {
    if (options) hooks = options;
    last = [host, view];
    if (uiLocale() === "en" && globalThis.WBI18n && view) view = globalThis.WBI18n.localizeView("en", view);
    if (layout?.host !== host) layout = mountLayout(host);
    const { notice, content, sideNav, topNav, updateLayout, floating, divider } = layout;
    reloginPopup = undefined;
    floating.replaceChildren();
    const rows = ordered(view?.accounts || []);
    both = rows.some(abroad) && rows.some(a => !abroad(a));

    if (typeof document !== "undefined" && document.body?.dataset) document.body.dataset.wbTab = tab;
    hooks.onTab?.(tab);
    updateLayout(rows.length > 0);
    notice.replaceChildren(...[signin(view, now)].filter(Boolean));

    if (!rows.length) {
      content.replaceChildren(el("p", "wb-sub", boardPlaceholder(view)));
      return;
    }

    const desiredNav = navOrder(view?.settings?.navOrder);
    for (const nav of [topNav, sideNav]) {
      const buttons = [...nav.children], byKey = new Map(buttons.map(b => [b.dataset.tab, b]));
      const ordered = desiredNav.flatMap(key => byKey.has(key) ? [byKey.get(key)] : []);
      if (ordered.some((node, i) => node !== buttons[i])) {
        const active = document.activeElement;
        nav.append(...ordered);
        if (ordered.includes(active)) active.focus({ preventScroll: true });
      }
    }
    const openCount = taskBadgeCount(rows);
    const badges = { board: t("{count} 账号", { count: rows.length }), tasks: openCount ? t("{count} 待办", { count: openCount }) : "" };
    if (divider) divider.setAttribute("aria-label", t("侧栏宽度"));
    for (const nav of [topNav, sideNav]) {
      nav.setAttribute("aria-label", t("主导航"));
      for (const button of nav.children) {
        const key = button.dataset.tab, active = key === tab, badge = button.lastChild, source = tabs.find(([k]) => k === key)?.[1];
        if (source) { const label = t(source); button.title = label; const name = button.wbLabel || button.querySelector?.(".wb-nav-label"); if (name) name.textContent = label; }
        button.className = `wb-nav-tab${active ? " active" : ""}`;
        button.setAttribute("aria-current", active ? "page" : "false");
        const badgeLabel = badges[key] || "";
        badge.textContent = nav === sideNav && uiLocale() === "en" && badgeLabel
          ? String(key === "board" ? rows.length : openCount) : badgeLabel;
        badge.hidden = !badge.textContent;
        badge.className = `wb-nav-badge${key === "tasks" ? " hot" : ""}`;
        button.setAttribute("aria-label", [button.title, badgeLabel].filter(Boolean).join(" "));
      }
    }
    const focusedScope = document.activeElement?.dataset.accountScope;
    const usageControl = document.activeElement?.dataset.usageControl;
    let body;
    if (tab === "accounts") body = accountsView(rows, view, now);
    else if (tab === "tasks") body = tasksView(rows, now);
    else if (tab === "schedule") body = scheduleWorkbench(view, now);
    else if (tab === "models") body = modelsView(view);
    else if (tab === "usage" && globalThis.WBUsage) body = WBUsage.render(rows, view, now, hooks.onUsageHistory);
    else body = boardTab(rows, view, now);

    if (switched) { body.className = `${body.className || ""} wb-enter`.trim(); switched = false; }
    if (hooks.requestLocked?.()) {
      for (const button of body.querySelectorAll(".wb-task-run,.wb-task-run-all,.wb-task-sweep,.wb-work-button")) button.disabled = true;
    }
    content.replaceChildren(body);
    if (reloginPopup) {
      fitReloginPopup();
      if (!reloginListeners && document.addEventListener) {
        reloginListeners = true;
        document.addEventListener("pointerdown", event => {
          if (reloginPopup && !reloginPopup.wrap.contains(event.target)) closeReloginPopup();
        });
        globalThis.addEventListener?.("resize", fitReloginPopup);
      }
    }
    if (usageControl) [...content.querySelectorAll("[data-usage-control]")].find(n => n.dataset.usageControl === usageControl && n.getClientRects?.().length)?.focus({ preventScroll: true });
    if (tab === "accounts" && focusedScope) document.getElementById(`wb-account-scope-${focusedScope}`).focus({ preventScroll: true });
  }

  let openPick = null, listening = false;
  function picker(input, items, onPick) {
    const root = el("details", "wb-pick wb-board"), summary = el("summary"), shown = el("span", "wb-pick-value"), menu = el("div", "wb-pick-menu");
    const rows = items.map(it => typeof it === "string" ? { id: it, label: it } : it), buttons = [];
    menu.setAttribute("role", "listbox");
    const paint = () => {
      const now = rows.find(r => r.id === input.value) || { label: input.value };
      shown.textContent = now.shown || now.label;
      for (const [b, r] of buttons) b.setAttribute("aria-selected", String(r.id === input.value));
    };
    for (const r of rows) {
      const b = el("button"), name = el("span", "wb-pick-name", r.label);
      b.type = "button"; b.setAttribute("role", "option");
      if (r.note) name.append(el("small", "", r.note));
      b.append(el("span", "wb-pick-check", "✓"), name);
      if (r.tag) b.append(el("span", r.free ? "wb-pick-tag wb-pick-free" : "wb-pick-tag", r.tag));
      b.onclick = () => { input.value = r.id; paint(); root.open = false; if (onPick) onPick(r.id); };
      buttons.push([b, r]);
      menu.append(b);
      if (r.rule) menu.append(el("hr"));
    }
    summary.append(shown, el("span", "wb-pick-chev"));
    root.append(summary, menu);
    root.ontoggle = () => { if (root.open) openPick = root; };
    root.sync = paint;
    if (!listening && document.addEventListener) {
      listening = true;
      document.addEventListener("click", event => { if (openPick?.open && !openPick.contains(event.target)) openPick.open = false; });
      document.addEventListener("keydown", event => { if (event.key === "Escape" && openPick?.open) { openPick.open = false; openPick.firstChild?.focus?.(); } });
    }
    paint();
    return root;
  }

  function zonePicker(form, value, effective, changed = () => {}) {
    const input = form.elements.timezone, custom = document.getElementById("tz-custom"), host = document.getElementById("tz-pick");
    if (!host || !custom) { input.value = value; return; }
    if (host.firstChild && input.value === value && host.dataset.zone === (effective || "") && host.dataset.locale === uiLocale()) return;
    const open = host.firstChild?.open === true;
    host.dataset.zone = effective || "";
    host.dataset.locale = uiLocale();
    const choices = [
      { id: "magpie", label: t("跟随 Magpie"), note: effective && t("当前为 {zone}", { zone: effective }), shown: effective ? t("跟随 Magpie · {zone}", { zone: effective }) : t("跟随 Magpie"), rule: true },
      { id: "Asia/Shanghai", label: t("北京时间"), note: t("上海 · UTC+8") },
      { id: "America/Los_Angeles", label: t("美国太平洋时间"), note: t("洛杉矶 · 自动切换夏令时") },
      { id: "America/New_York", label: t("美国东部时间"), note: t("纽约 · 自动切换夏令时") },
      { id: "UTC", label: "UTC", note: t("协调世界时") },
      { id: "custom", label: t("自定义时区") }
    ];
    const mode = { value: choices.some(c => c.id === value) ? value : "custom" };
    input.value = value;
    custom.hidden = mode.value !== "custom";
    custom.value = custom.hidden ? "" : value;
    custom.required = !custom.hidden;
    custom.oninput = () => { input.value = custom.value.trim(); changed(); };
    const menu = picker(mode, choices, id => {
      custom.hidden = id !== "custom";
      custom.required = !custom.hidden;
      input.value = custom.hidden ? id : custom.value.trim();
      if (!custom.hidden) custom.focus();
      else menu.firstChild.focus();
      changed();
    });
    menu.firstChild.firstChild.id = "tz-value";
    menu.firstChild.setAttribute("aria-labelledby", "tz-title tz-value");
    menu.open = open;
    host.replaceChildren(menu);
  }

  function modelChoices(models, wanted) {
    const rows = (models || []).map(m => typeof m === "string" ? { id: m, label: m } : {
      id: m.id, label: m.name || m.id, ...(m.name && m.name !== m.id ? { note: m.id } : {}),
      ...(m.tier?.exclusive ? { tag: "Pro" } : m.rate === 0 || m.promo?.rate === 0 ? { tag: t("免费"), free: true } : typeof m.rate === "number" ? { tag: `×${m.rate}` } : {})
    });
    if (wanted && wanted !== "auto" && !rows.some(r => r.id === wanted)) rows.push({ id: wanted, label: wanted });
    return [{ id: "auto", label: t("自动"), note: t("优先当前免费的模型"), shown: t("自动 · 优先当前免费的模型"), rule: rows.length > 0 }, ...rows];
  }

  const scheduleTimes = value => [...new Set(value.split(/[,，\s]+/).filter(Boolean))].sort();
  const hasScheduleFields = (domestic, intl) => [[domestic, ["daily", "tasks", "sweep", "night"]], [intl, ["daily", "web"]]]
    .every(([plan, keys]) => keys.every(key => Array.isArray(plan?.[key]) && plan[key].every(t => typeof t === "string")));
  const settingsChanges = (before, after) => Object.fromEntries(Object.entries(after).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(before?.[key])));

  function renderKey(view, now = Date.now(), locked = false) {
    if (!view || typeof view !== "object") return `${String(view)}|${locked ? 1 : 0}`;
    const { generated: _g, build: _b, pageReceipts: _p, sync, ...rest } = view;
    const d = new Date(now);
    const day = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const deadlines = [];
    if (view.networkPaused?.until) deadlines.push(view.networkPaused.until <= now ? 1 : 0);
    for (const a of view.accounts || []) {
      if (a.expires) deadlines.push(a.expires <= now ? 1 : 0);
      if (a.travel?.state === "traveling" && a.travel.arriveAt) deadlines.push(a.travel.arriveAt <= now ? 1 : 0);
      if (a.health?.cooldownUntil) deadlines.push(a.health.cooldownUntil <= now ? 1 : 0);
      for (const l of a.limits || []) {
        if (l.resets) deadlines.push(l.resets <= now ? 1 : 0);
        if (l.queued?.until) deadlines.push(l.queued.until <= now ? 1 : 0);
      }
      for (const t of a.tasks?.open || []) {
        if (t.unlockAt) deadlines.push(t.unlockAt <= now ? 1 : 0);
        if (t.ends) deadlines.push(t.ends <= now ? 1 : 0);
      }
    }
    try {
      return JSON.stringify([uiLocale(), locked ? 1 : 0, day, deadlines, sync ? [sync.paused === true, sync.role || ""] : null, rest]);
    } catch { return ""; }
  }

  function showRecords() { prizeRecord = null; workTab = "runs"; recordChannel = "all"; recordsFailed = false; goTab("schedule"); }

  function refreshEditor(root, onChange = () => {}) {
    if (!root) return;
    const entries = [
      ["boardAuto", "看板自动刷新"],
      ["boardBalance", "账号余额", "剩余积分、积分包、企业额度", 3],
      ["boardUsage", "最新消费记录", "新增扣费明细、用量统计", 1],
      ["boardActivity", "成长与活动状态", "成长任务、猫猫旅行、签到、连续活跃、活动、补偿和盲盒", 3]
    ];
    const normalize = config => Object.fromEntries(entries.map(([key]) => [key, config[key] !== false]));
    let values = normalize({});
    const summary = el("p", "hint wb-refresh-summary");
    summary.setAttribute("role", "status");
    const controls = entries.map(([key, title, detail, minutes]) => {
      const row = el("div", minutes ? "wb-refresh-row" : "wb-refresh-head");
      const text = el("div"), label = el("label", "toggle"), input = el("input"), note = el("span");
      const titleEl = el("strong", "", t(title)), detailEl = detail ? el("p", "hint", t(detail)) : null;
      text.append(titleEl);
      if (detailEl) text.append(detailEl);
      input.type = "checkbox";
      input.setAttribute("role", "switch");
      input.onchange = () => { values[key] = input.checked; paint(); onChange(); };
      const description = minutes ? note : summary;
      description.id = key + "-note";
      input.setAttribute("aria-describedby", description.id);
      if (minutes) label.append(note);
      label.append(input, el("i", "knob"));
      row.append(text, label);
      root.append(row);
      if (!minutes) root.append(summary);
      return { key, title, detail, minutes, input, note, titleEl, detailEl };
    });
    const tasks = el("p", "wb-refresh-tasks"), tasksTitle = el("strong", "", t("定时任务独立运行")), tasksText = el("span", undefined, t("关闭看板自动刷新后，已开启的任务仍按计划执行。"));
    tasks.append(tasksTitle, tasksText);
    root.append(tasks);
    function paint() {
      let count = 0;
      for (const control of controls) {
        const { key, title, detail, minutes, input, note, titleEl, detailEl } = control;
        input.disabled = !!minutes && !values.boardAuto;
        input.checked = !input.disabled && values[key];
        if (minutes && input.checked) count++;
        input.setAttribute("aria-label", minutes ? t("{title}自动刷新", { title: t(title) }) : t("{title}总开关", { title: t(title) }));
        titleEl.textContent = t(title);
        if (detailEl) detailEl.textContent = t(detail);
        note.textContent = input.checked ? t("约每 {minutes} 分钟", { minutes }) : t("仅手动");
      }
      tasksTitle.textContent = t("定时任务独立运行");
      tasksText.textContent = t("关闭看板自动刷新后，已开启的任务仍按计划执行。");
      const hint = !values.boardAuto ? t("三项均为仅手动，保留上次数据。重新开启总开关可恢复各项选择。")
        : count ? t("已开启 {count} 项。关闭总开关可暂停全部，再开启时恢复各项选择。", { count }) : t("三项均为仅手动。打开任一分项即可自动刷新。");
      if (summary.textContent !== hint) summary.textContent = hint;
    }
    paint();
    return { normalize, load(config) { values = normalize(config); paint(); }, redraw: paint, value: () => ({ ...values }) };
  }

  globalThis.WBBoard = { refreshEditor, balanceStatus, showRecords, render, renderKey, when, showVersion, serviceStatus, boardPlaceholder, keepHeaderMenusInBounds, limitRecovery, picker, zonePicker, modelChoices, goTab, setMode, scheduleTimes, hasScheduleFields, settingsChanges, navOrder, navigationOrderEditor };
})();
