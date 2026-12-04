// Shared by the Magpie sidebar and the standalone panel. All data comes from
// the existing read-only board snapshot; older dates are requested via hosts.
(() => {
  const DAY = 86400_000, TZ = "Asia/Shanghai", NS = "http://www.w3.org/2000/svg";
  const periods = [["today", "今日"], ["7d", "7 天"], ["30d", "一个月"], ["180d", "半年"], ["all", "全部"]];
  const periodNotes = { today: "", "7d": "按日", "30d": "按日", "180d": "按月", all: "全历史" };
  const scopeNames = { all: "全部", cn: "国内版", intl: "国际版", enterprise: "企业" };
  const shortScopeNames = { cn: "国内", intl: "国际", enterprise: "企业" };
  const labels = new Map([...periods, ["custom", "自选"]]);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const ICONS = {
    cal: [["rect", { x: 2.5, y: 4, width: 11, height: 9, rx: 1.5 }], ["path", { d: "M5.5 2.5v3m5-3v3M2.5 7h11" }]],
    chev: [["path", { d: "m4.5 6 3.5 3.5L11.5 6" }]],
    filter: [["path", { d: "M2.5 3.5h11l-4.2 5v4l-2.6-1.3V8.5z" }]]
  };
  function svg(name, size = 13, cls = "") {
    if (typeof document.createElementNS !== "function") return null;
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 16 16");
    s.setAttribute("width", String(size));
    s.setAttribute("height", String(size));
    s.setAttribute("aria-hidden", "true");
    if (cls) s.setAttribute("class", cls);
    for (const [tag, attrs] of ICONS[name] || []) {
      const p = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, String(v));
      s.append(p);
    }
    return s;
  }
  const sum = a => a.reduce((s, v) => s + Math.round(v * 100), 0) / 100;
  const fmt = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
  const fmt0 = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 });
  const amount = n => n == null ? "—" : fmt.format(n);
  const gain = n => n == null ? "—" : (n > 0 ? "+" : n < 0 ? "−" : "") + fmt.format(Math.abs(n));
  const netShort = n => n == null ? "" : (n > 0 ? "+" : n < 0 ? "−" : "") + fmt0.format(Math.abs(n));
  const pctText = (part, total) => total > 0 && part != null ? `${Math.round(part * 1000 / total) / 10}%` : "";
  const accountScope = a => a.enterprise ? "enterprise" : a.realm === "intl" ? "intl" : "cn";
  let realm = "all", period = "today", drill = null, custom = null, ledgerOpen = false, accountsOpen = false;
  let customOpen = false, narrowOpen = false, draftDates;
  let requesting = false, error = "", rangeError = "", requestTimer, afterReceipt, repaintLatest;
  let picked = new Set(), lastAttempt = "";
  const enter = key => { realm = key; picked.clear(); drill = null; rangeError = ""; };
  const day = (n, zone) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(n);
  const shift = (date, offset) => new Date(Date.parse(date + "T00:00:00Z") + offset * DAY).toISOString().slice(0, 10);
  const short = date => date.slice(5).replace("-", "/");
  function range(from, to) {
    const n = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
    return n > 0 && Number.isFinite(n) ? Array.from({ length: n }, (_, i) => shift(from, i)) : [];
  }
  const recentRange = (now, zone, n = 7) => {
    const last = day(now, zone);
    return range(shift(last, 1 - n), last);
  };
  const record = (view, a, date) => {
    const saved = view?.usageHistory?.[a.id]?.days?.[date];
    const live = a.usage?.incomplete || a.usage?.partialDays?.includes(date) ? undefined : a.usage?.days?.find(d => d.date === date);
    return saved && Number.isFinite(saved.credit) ? saved : live ? { ...live, ...saved } : saved;
  };
  function stats(view, a, dates) {
    let seen = 0, gainedDays = 0, spent = [], gained = [], count = 0, charges = 0, chargeDays = 0;
    const models = new Map();
    for (const date of dates) {
      const d = record(view, a, date);
      if (Number.isFinite(d?.gained)) { gained.push(d.gained); gainedDays++; }
      if (!Number.isFinite(d?.credit)) continue;
      spent.push(d.credit); count += d.count || 0; seen++;
      if (Number.isFinite(d.charges)) { charges += d.charges; chargeDays++; }
      for (const m of d.models || []) {
        const model = models.get(m.model) || { model: m.model, credits: [], count: 0 };
        model.credits.push(m.credit); model.count += m.count;
        models.set(m.model, model);
      }
    }
    return { credit: seen ? sum(spent) : null, gained: gainedDays ? sum(gained) : null, count,
      charges: chargeDays ? charges : null, chargeDays, seen, gainedDays,
      models: [...models.values()].map(m => ({ model: m.model, credit: sum(m.credits), count: m.count })) };
  }
  function teams(view, list) {
    const keys = new Set();
    return list.filter(a => {
      if (!a.enterprise) return false;
      const key = view?.usageHistory?.[a.id]?.team ?? a.id;
      if (keys.has(key)) return false;
      keys.add(key); return true;
    });
  }
  // Keep every personal account plus at most one login per shared enterprise team
  // so team daily credit totals are never double-counted.
  function dedupeTeamCredits(view, list) {
    const seenTeams = new Set();
    return list.filter(a => {
      if (!a.enterprise) return true;
      const key = view?.usageHistory?.[a.id]?.team ?? a.id;
      if (seenTeams.has(key)) return false;
      seenTeams.add(key); return true;
    });
  }
  function button(cls, text, click, key) {
    const b = el("button", cls, text);
    b.type = "button"; b.onclick = click;
    if (key) b.dataset.usageControl = key;
    return b;
  }
  function group(label, entries, selected, pick) {
    const g = el("div", "wb-segs");
    g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    for (const [key, text] of entries) {
      const on = key === selected;
      const b = button(`wb-seg-btn${on ? " on" : ""}`, text, () => pick(key), `${label}:${key}`);
      b.setAttribute("aria-pressed", String(on)); g.append(b);
    }
    g.onkeydown = e => {
      const buttons = [...g.children], i = buttons.indexOf(e.target);
      const step = { ArrowLeft: -1, ArrowRight: 1, Home: -i, End: buttons.length - i - 1 }[e.key];
      if (i < 0 || !Number.isFinite(step)) return;
      e.preventDefault(); buttons[(i + step + buttons.length) % buttons.length].click();
    };
    return g;
  }
  function popover(leadIcon, label, cls, key, alignEnd = false) {
    const box = el("details", `ua-pop ${cls}`), toggle = el("summary"), body = el("div", `ua-menu${alignEnd ? " align-end" : ""}`);
    toggle.dataset.usageControl = key;
    const lead = leadIcon ? svg(leadIcon, 13) : null;
    const chev = svg("chev", 11, "ua-chev");
    if (lead) toggle.append(lead);
    toggle.append(el("span", undefined, label));
    if (chev) toggle.append(chev);
    box.onkeydown = e => {
      if (e.key !== "Escape" || !box.open) return;
      e.stopPropagation(); box.open = false; toggle.focus();
    };
    box.append(toggle, body);
    return { box, body, toggle };
  }
  function kpi(label, value, unit, sub, cls = "") {
    const n = el("div", "ua-kpi"), figures = el("div", "ua-kpi-val");
    figures.append(el("strong", cls, value));
    if (unit) figures.append(el("span", "wb-sub", unit));
    n.append(el("span", "wb-sub", label), figures, el("span", "wb-sub ua-kpi-sub", sub));
    return n;
  }
  function card(title, caption) {
    const n = el("section", "ua-card"), head = el("div", "ua-card-head");
    head.append(el("h2", undefined, title));
    if (caption) head.append(el("span", "wb-sub", caption));
    n.append(head); return n;
  }
  function tally(rows, field) {
    const values = rows.map(r => r[field]).filter(Number.isFinite);
    return values.length ? sum(values) : null;
  }

  // Diverging gain-vs-spend butterfly chart: center zero baseline with gained
  // credits rising upward in host accent and spent credits downward in slate.
  // In enterprise-only views (no daily grants), switches cleanly to spend-only.
  function divergingChart(view, creditRows, personalRows, hasEnterprise, base, daily, today, yesterday, activeDrill, periodKey, onPick, onClear) {
    const enterpriseOnly = personalRows.length === 0 && hasEnterprise;
    const groups = new Map();
    for (const date of base) {
      const key = daily ? date : date.slice(0, 7);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(date);
    }
    const columns = [...groups].map(([key, dates]) => {
      const spPer = creditRows.map(a => stats(view, a, dates));
      const gaPer = personalRows.map(a => stats(view, a, dates));
      const credit = tally(spPer, "credit");
      const gained = enterpriseOnly ? null : tally(gaPer, "gained");
      const completeSpend = spPer.length > 0 && spPer.every(r => r.seen === dates.length);
      const completeGain = gaPer.length > 0 && gaPer.every(r => r.gainedDays === dates.length);
      const delta = completeSpend && completeGain ? sum([gained, -credit]) : null;
      return { key, dates, credit, gained, delta };
    });

    const maxGain = Math.max(0, ...columns.map(c => c.gained ?? 0));
    const maxSpend = Math.max(0, ...columns.map(c => c.credit ?? 0));
    const hasAnyGain = !enterpriseOnly && maxGain > 0;
    const anyMissingGain = !enterpriseOnly && columns.some(c => c.gained == null);
    const rawPeak = Math.max(1, maxGain, maxSpend);
    const step = 10 ** Math.floor(Math.log10(rawPeak / 2));
    const scale = Math.ceil(rawPeak / (2 * step)) * 2 * step;
    const isDense = columns.length > 12;
    const focusedKey = activeDrill || (periodKey === "today" ? today : null);

    const panel = el("section", "ua-card");
    const head = el("div", "ua-card-head"), titleWrap = el("div", "ua-card-title-wrap");
    const chartTitle = enterpriseOnly
      ? (daily ? `每天的消耗（近 ${base.length} 天）` : "每月的消耗")
      : (daily ? `每天的获得与消耗（近 ${base.length} 天）` : "每月的获得与消耗");
    titleWrap.append(el("h2", undefined, chartTitle));
    if (activeDrill) {
      titleWrap.append(button("ua-drill-chip", `正在查看：${activeDrill.length === 7 ? activeDrill : short(activeDrill)} · 返回`, onClear, "clear:date"));
    }
    const right = el("div", "ua-card-right"), legend = el("span", "ua-legend-pair");
    if (!enterpriseOnly) {
      const gainTag = el("span", "ua-legend-tag"); gainTag.append(el("i", "gain"), "获得");
      legend.append(gainTag);
    }
    const spendTag = el("span", "ua-legend-tag"); spendTag.append(el("i", "spend"), "消耗");
    legend.append(spendTag);
    right.append(legend);
    head.append(titleWrap, right);
    panel.append(head);

    const stage = el("div", `ua-bf-stage${!hasAnyGain ? " spend-only" : ""}`);
    const axis = el("div", "ua-bf-axis");
    axis.setAttribute("aria-hidden", "true");
    axis.append(
      el("span", undefined, hasAnyGain ? `+${fmt0.format(scale)}` : ""),
      el("span", "ua-bf-axis-zero", "0"),
      el("span", undefined, `−${fmt0.format(scale)}`)
    );
    const plotWrap = el("div", "ua-bf-plot-wrap");
    plotWrap.append(el("span", "ua-bf-guide-top"), el("span", "ua-bf-guide-bot"));

    const plot = el("div", `ua-bf-plot${columns.length > 31 ? " is-scroll" : isDense ? " is-dense" : ""}${focusedKey ? " has-focus" : ""}`);
    plot.style.setProperty("--ua-columns", String(Math.max(columns.length, 1)));

    columns.forEach(({ key, credit, gained, delta }, index) => {
      const text = daily ? short(key) : key;
      const active = focusedKey === key;
      const b = button("ua-bf-col", "", () => onPick(key), "bucket:" + key);
      const spendTip = credit == null ? "无可用记录" : `−${amount(credit)}`;
      const aria = enterpriseOnly
        ? `${text}：消耗 ${spendTip}`
        : `${text}：获得 ${gained == null ? "未记录" : `+${amount(gained)}`} · 消耗 ${spendTip}${delta == null ? "" : ` · 净变化 ${gain(delta)}`}`;
      b.setAttribute("aria-label", aria);
      b.setAttribute("aria-pressed", String(active));
      b.title = aria;

      const up = el("span", "ua-bf-up");
      if (gained != null) {
        const gBar = el("i", gained === 0 ? "is-zero" : "");
        if (gained > 0) gBar.style.height = `${Math.max(8, Math.round(gained * 100 / scale))}%`;
        up.append(gBar);
      }
      const dn = el("span", "ua-bf-dn");
      if (credit != null) {
        const sBar = el("i", credit === 0 ? "is-zero" : "");
        if (credit > 0) sBar.style.height = `${Math.max(8, Math.round(credit * 100 / scale))}%`;
        dn.append(sBar);
      }

      const showLbl = !isDense || index === 0 || index === columns.length - 1 || (index % 6 === 0 && index < columns.length - 4);
      const axisLabel = daily
        ? (!isDense ? (key === today ? "今天" : key === yesterday ? "昨日" : text) : key.slice(-2))
        : `${+key.slice(-2)} 月`;
      b.append(up, dn, el("span", "ua-bf-date", showLbl ? axisLabel : ""));
      if (!isDense) {
        const netLabel = delta != null ? netShort(delta) : credit != null ? (credit > 0 ? `−${fmt0.format(credit)}` : "0") : "—";
        b.append(el("span", `ua-bf-net${delta > 0 ? " is-pos" : " is-neg"}`, netLabel));
      }
      plot.append(b);
    });

    plotWrap.append(plot);
    stage.append(axis, plotWrap);
    panel.append(stage);

    const foot = el("div", "ua-bf-foot");
    const footRight = enterpriseOnly
      ? "企业为团队月度共用额度，按日统计消耗"
      : anyMissingGain
        ? "未留存历史入账的日期上方不补画"
        : hasEnterprise
          ? "零线上方为个人获得、下方含企业消耗"
          : "零线上方为获得、下方为消耗，柱长等比对应";
    foot.append(
      el("span", undefined, daily ? "点击柱子查看当天，再点一次恢复" : "点击月柱查看当月，再点一次恢复"),
      el("span", undefined, footRight)
    );
    panel.append(foot);
    return panel;
  }

  function rankRow(name, value, pct, infoLeft, infoRight, scale, tone, choose, active, key) {
    const row = choose ? button("ua-rank-row", "", choose, key) : el("div", "ua-rank-row");
    if (choose) row.setAttribute("aria-pressed", String(active));
    const label = el("span", "ua-rank-line"), nums = el("span", "ua-rank-nums");
    nums.append(el("strong", undefined, value == null ? "暂未更新" : `${amount(value)} 积分`));
    if (pct) nums.append(el("span", "ua-rank-pct", pct));
    label.append(el("strong", undefined, name), nums);
    const track = el("span", "ua-rank-track"), fill = el("i", tone);
    fill.style.width = `${value > 0 ? value * 100 / scale : 0}%`;
    track.append(fill);
    const meta = el("span", "ua-rank-meta");
    meta.append(el("span", undefined, infoLeft));
    if (infoRight) meta.append(el("span", undefined, infoRight));
    row.append(label, track, meta);
    return row;
  }

  function render(rows, view, now, onHistory) {
    const root = el("div", "ua-view"), zone = TZ, last7 = recentRange(now, zone), today = last7.at(-1), yesterday = last7.at(-2);
    const availableScopes = ["cn", "intl", "enterprise"].filter(key => rows.some(a => accountScope(a) === key));
    if (realm !== "all" && !availableScopes.includes(realm)) {
      realm = availableScopes.includes("enterprise") && realm === "cn" ? "enterprise" : "all";
      picked.clear(); drill = null;
    }
    const combined = realm === "all" && availableScopes.length > 1;
    const scopedRows = rows.filter(a => realm === "all" || accountScope(a) === realm);
    const multiEntRealms = new Set(rows.filter(a => a.enterprise).map(a => a.realm)).size > 1;
    const accountLabel = a => {
      if (a.enterprise) {
        if (multiEntRealms) return `${a.name} · ${a.realm === "intl" ? "国际企业" : "国内企业"}`;
        return combined ? `${a.name} · 企业` : a.name;
      }
      return combined ? `${a.name} · ${a.realm === "intl" ? "国际版" : "国内版"}` : a.name;
    };
    picked = new Set([...picked].filter(id => scopedRows.some(a => a.id === id)));
    const selected = picked.size ? scopedRows.filter(a => picked.has(a.id)) : scopedRows;
    const creditAccounts = dedupeTeamCredits(view, selected);
    const creditIds = new Set(creditAccounts.map(a => a.id));
    const personalSelected = selected.filter(a => !a.enterprise);
    const enterpriseSelected = selected.filter(a => a.enterprise);
    const enterpriseOnly = enterpriseSelected.length > 0 && personalSelected.length === 0;
    const hasEnterprise = enterpriseSelected.length > 0;
    const state = view?.usageBackfill;
    if (requesting && (state?.busy || (view?.request?.action === "usage-history" && view.request.id !== afterReceipt))) {
      requesting = false; clearTimeout(requestTimer);
      if (view?.request?.action === "usage-history" && view.request.ok === false)
        error = "历史用量请求未送达，请稍后重试。";
    }
    const busy = !!state?.busy || requesting;
    const savedDays = () => [...new Set([...last7, ...selected.flatMap(a =>
      Object.keys(view?.usageHistory?.[a.id]?.days || {}))])].sort();
    const datesOf = () => {
      if (period === "today") return [today];
      if (period === "30d") return recentRange(now, zone, 30);
      if (period === "180d") return recentRange(now, zone, 180);
      if (period === "custom" && custom) return range(...custom);
      if (period === "all") return range(savedDays()[0], today);
      return last7;
    };
    const currentFilter = () => ({ from: period === "all" ? shift(today, -179) : datesOf()[0], to: datesOf().at(-1) });
    const targetRows = selected;
    const isLong = () => ["30d", "180d", "all", "custom"].includes(period) && currentFilter().from < last7[0];
    const repaint = () => {
      if (!root.isConnected) return;
      const control = document.activeElement?.dataset?.usageControl;
      root.replaceWith(render(rows, view, now, onHistory));
      if (control) [...document.querySelectorAll("[data-usage-control]")].find(n => n.dataset.usageControl === control && n.getClientRects?.().length)?.focus({ preventScroll: true });
    };
    async function request(force = false) {
      if (!onHistory || busy || requesting || !targetRows.length || !isLong()) return;
      const { from, to } = currentFilter(), end = to < today ? to : shift(today, -1);
      if (from > end) return;
      const accounts = targetRows.map(a => a.id);
      const days = range(from, end);
      if (!targetRows.some(a => stats(view, a, days).seen < days.length)) return;
      const key = JSON.stringify([from, end, accounts]);
      if (!force && key === lastAttempt) return;
      lastAttempt = key; requesting = true; error = "";
      afterReceipt = view?.request?.id;
      requestTimer = setTimeout(() => { requesting = false; repaintLatest?.(); }, 12_000);
      try { await onHistory({ from, to: end, accounts }); }
      catch { requesting = false; clearTimeout(requestTimer); error = "历史用量请求未送达，请稍后重试。"; repaintLatest?.(); }
    }
    const pickPeriod = key => {
      if (key === "custom" && !custom) return;
      period = key; drill = null; error = ""; accountsOpen = false; narrowOpen = false;
      request(); repaint();
    };
    const pickAccount = (id, multi) => {
      if (multi) {
        if (!picked.size) picked = new Set(scopedRows.map(a => a.id));
        if (picked.has(id)) picked.delete(id); else picked.add(id);
        if (picked.size === scopedRows.length) picked.clear();
      } else if (picked.size === 1 && picked.has(id)) picked.clear();
      else picked = new Set([id]);
      repaint();
    };
    const applyCustomRange = (fromVal, toVal, reopen) => {
      const n = Math.round((Date.parse(toVal) - Date.parse(fromVal)) / DAY) + 1;
      if (!(n > 0 && n <= 366) || toVal > today) {
        rangeError = "请选择有效日期，每次最多 366 天。";
        reopen(); repaint(); return;
      }
      rangeError = ""; custom = [fromVal, toVal]; customOpen = false; narrowOpen = false;
      pickPeriod("custom");
    };
    const buildCustomFields = (reopen, suffix) => {
      const fields = el("div", "ua-date-fields");
      const from = el("input", "ua-date-input"), to = el("input", "ua-date-input");
      from.type = to.type = "date";
      from.value = draftDates?.[0] ?? custom?.[0] ?? last7[0];
      to.value = draftDates?.[1] ?? custom?.[1] ?? today;
      from.max = to.max = today;
      from.oninput = to.oninput = () => { draftDates = [from.value, to.value]; };
      const when = (text, input) => { const l = el("label", "ua-date-label", text); l.append(input); return l; };
      fields.append(when("开始日期", from), when("结束日期", to));
      const actions = el("div", "ua-menu-actions");
      actions.append(
        button("ua-btn-sm", "近 7 天", () => { customOpen = false; narrowOpen = false; rangeError = ""; pickPeriod("7d"); }, `period:reset${suffix}`),
        button("ua-btn-sm primary", "应用区间", () => applyCustomRange(from.value, to.value, reopen), `period:apply${suffix}`)
      );
      return [fields, ...(rangeError ? [el("span", "ua-error", rangeError)] : []), actions];
    };

    const base = datesOf(), daily = period !== "all" && period !== "180d" && (period !== "custom" || base.length <= 31);
    if (drill && !(period === "today" ? last7 : base).some(d => d.startsWith(drill))) drill = null;
    const slice = drill ? (period === "today" ? last7 : base).filter(d => d.startsWith(drill)) : base;
    const statsRows = selected.map(a => ({ ...stats(view, a, slice), a, countsCredit: creditIds.has(a.id) }));
    const creditStats = statsRows.filter(r => r.countsCredit);
    const personalStats = statsRows.filter(r => !r.a.enterprise);
    const spent = tally(creditStats, "credit");
    const earned = enterpriseOnly ? null : tally(personalStats, "gained");
    const charged = tally(statsRows, "charges");
    const hasSpendCoverage = creditStats.length > 0 && creditStats.every(r => r.seen === slice.length);
    const hasGainCoverage = personalStats.length > 0 && personalStats.every(r => r.gainedDays === slice.length);
    const hasChargeCoverage = statsRows.length > 0 && statsRows.every(r => r.chargeDays === slice.length);
    const net = !enterpriseOnly && hasSpendCoverage && hasGainCoverage ? sum([earned, -spent]) : null;
    root.setAttribute("aria-busy", String(busy));

    // --- Command Toolbar ---
    const bar = el("div", "ua-toolbar"), left = el("div", "ua-toolbar-left");
    if (availableScopes.length > 1) {
      const scopeEntries = [["all", "全部"], ...availableScopes.map(k => [k, scopeNames[k]])];
      left.append(group("选择范围", scopeEntries, realm, key => {
        realm = key; picked.clear(); drill = null; error = ""; rangeError = ""; accountsOpen = false; repaint();
      }));
    }

    const customText = period === "custom" && custom
      ? (custom[0] === custom[1] ? short(custom[0]) : `${short(custom[0])}–${short(custom[1])}`)
      : "自选";

    // Desktop unified period strip: [今日 | 7 天 | 一个月 | 半年 | 全部 | 📅 自选]
    const timeGroup = el("div", "ua-time-group ua-period-wide");
    timeGroup.setAttribute("role", "group");
    timeGroup.setAttribute("aria-label", "时间周期");
    const presetButtons = [];
    for (const [key, text] of periods) {
      const on = key === period && !drill;
      const b = button(`wb-seg-btn${on ? " on" : ""}`, text, () => pickPeriod(key), `时间周期:${key}`);
      b.setAttribute("aria-pressed", String(on));
      presetButtons.push(b);
      timeGroup.append(b);
    }
    timeGroup.onkeydown = e => {
      const i = presetButtons.indexOf(e.target);
      const step = { ArrowLeft: -1, ArrowRight: 1, Home: -i, End: presetButtons.length - i - 1 }[e.key];
      if (i < 0 || !Number.isFinite(step)) return;
      e.preventDefault(); presetButtons[(i + step + presetButtons.length) % presetButtons.length].click();
    };
    timeGroup.append(el("span", "ua-time-sep"));
    const bounds = popover("cal", customText, "ua-custom", "period:custom", true);
    bounds.box.dataset.active = String(period === "custom");
    bounds.box.open = customOpen;
    bounds.box.addEventListener("toggle", () => { if (bounds.box.isConnected) customOpen = bounds.box.open; });
    bounds.body.append(el("div", "ua-menu-title", "自定义起止日期"),
      ...buildCustomFields(() => { customOpen = true; }, ""));
    timeGroup.append(bounds.box);
    left.append(timeGroup);

    // Narrow single unified period menu (includes custom range inside, never duplicates "自选")
    const narrowLabel = period === "custom" ? customText : (labels.get(period) || "周期");
    const narrow = popover("cal", narrowLabel, "ua-period-narrow", "period:menu");
    narrow.box.dataset.active = "true";
    narrow.box.open = narrowOpen;
    narrow.box.addEventListener("toggle", () => { if (narrow.box.isConnected) narrowOpen = narrow.box.open; });
    narrow.body.append(el("div", "ua-menu-title", "选择统计周期"));
    for (const [k, label] of periods) {
      const item = button("ua-menu-choice", "", () => { narrow.box.open = false; pickPeriod(k); }, "mobile-period:" + k);
      item.append(el("span", undefined, label), el("span", "wb-sub", k === "today" ? short(today) : periodNotes[k]));
      item.setAttribute("aria-pressed", String(k === period && !drill));
      narrow.body.append(item);
    }
    narrow.body.append(el("hr"), el("div", "ua-menu-title", "自定义起止日期"),
      ...buildCustomFields(() => { narrowOpen = true; }, ":narrow"));
    left.append(narrow.box);

    if (scopedRows.length > 1) {
      const pop = popover("filter", picked.size ? `已选 ${picked.size} 个账号` : `全部账号 (${scopedRows.length})`, "ua-accounts", "accounts:menu");
      pop.box.dataset.active = String(picked.size > 0);
      pop.box.open = accountsOpen;
      pop.box.addEventListener("toggle", () => { if (pop.box.isConnected) accountsOpen = pop.box.open; });
      pop.body.append(el("div", "ua-menu-title", "筛选账号"));
      for (const a of scopedRows) {
        const checkbox = el("input"); checkbox.type = "checkbox";
        checkbox.checked = !picked.size || picked.has(a.id); checkbox.dataset.usageControl = "account:" + a.id;
        checkbox.disabled = picked.size === 1 && picked.has(a.id);
        checkbox.onchange = () => { accountsOpen = true; pickAccount(a.id, true); };
        const l = el("label", "ua-check-row"); l.append(checkbox, el("span", undefined, accountLabel(a))); pop.body.append(l);
      }
      if (picked.size) {
        pop.body.append(el("hr"), button("ua-menu-choice", "恢复全部账号", () => { picked.clear(); accountsOpen = false; repaint(); }, "clear:accounts"));
      }
      left.append(pop.box);
    }
    bar.append(left, el("span", "wb-sub ua-range", `${slice[0] === slice.at(-1) ? short(slice[0]) : short(slice[0]) + "–" + short(slice.at(-1))} · ${zone === TZ ? "北京时间" : zone}`));
    root.append(bar);

    const missing = creditStats.reduce((s, r) => s + slice.length - r.seen, 0);
    if (busy || error || state?.storage || state?.failed || missing) {
      const notes = [
        busy ? "正在补读历史用量…" : error || (state?.failed ? "部分历史用量未能读到。" : ""),
        missing ? `部分日期缺少账单，仅汇总已有记录（缺 ${missing} 个账号·日）。` : "",
        state?.storage ? "本地账本当前无法保存。" : ""
      ].filter(Boolean);
      const note = el("div", "ua-banner");
      note.setAttribute("role", "status");
      note.append(el("span", undefined, notes.join(" ")));
      if (!busy && onHistory && isLong() && (missing || error || state?.failed))
        note.append(button("wb-link-btn", "补读历史", () => { request(true); repaint(); }, "history:retry"));
      root.append(note);
    }

    // --- 4-Column KPI Strip ---
    const kpis = el("section", "ua-kpis");
    kpis.setAttribute("aria-label", "统计汇总指标");
    const prefix = drill ? (drill.length === 7 ? drill.slice(-2) + " 月" : short(drill)) : period === "7d" ? "近 7 天" : labels.get(period);
    const activeScopeKeys = ["cn", "intl", "enterprise"].filter(k => creditStats.some(r => accountScope(r.a) === k));
    const breakdown = activeScopeKeys.length > 1
      ? activeScopeKeys.map(k => `${shortScopeNames[k]} ${amount(tally(creditStats.filter(r => accountScope(r.a) === k), "credit"))}`)
      : [];
    const spendSub = breakdown.length ? breakdown.join(" · ")
      : enterpriseOnly
        ? (slice.length > 1 && hasSpendCoverage ? `日均 ${amount(spent / slice.length)} · 企业共用额度` : `企业共用额度 · ${creditStats.length} 个企业`)
        : (slice.length > 1 && hasSpendCoverage ? `日均 ${amount(spent / slice.length)}` : `${selected.length} 个个人账号`);
    const gainSub = enterpriseOnly ? "企业按月重置额度，无每日入账"
      : !hasGainCoverage ? "部分历史入账未记录"
      : slice.length > 1 ? `日均 ${gain(earned / slice.length)}${hasEnterprise ? " · 仅个人" : ""}`
      : hasEnterprise ? "仅个人到账 · 企业为月度额度" : "签到、成长与活动入账";
    const netSub = enterpriseOnly ? "企业仅统计消耗"
      : net == null ? "收支区间不完整"
      : net >= 0 ? "获得高于消耗，积分净增" : "消耗高于获得";
    const chargeSub = enterpriseOnly ? "本账号扣分请求 · 企业共用额度"
      : hasChargeCoverage && charged > 0 && !hasEnterprise ? `均次 ${amount(spent / charged)} 积分`
      : hasEnterprise ? "含企业本账号扣分请求" : "按已记录请求汇总";
    kpis.append(
      kpi(`${prefix}消耗${activeScopeKeys.length > 1 ? "合计" : ""}`, amount(spent), "积分", spendSub),
      kpi(`${prefix}获得`, gain(earned), "积分", gainSub, earned != null ? "wb-gain" : ""),
      kpi("净变化", gain(net), "积分", netSub, net > 0 ? "is-pos" : ""),
      kpi("扣分请求", amount(charged), "次", chargeSub)
    );
    root.append(kpis, divergingChart(
      view, creditAccounts, personalSelected, hasEnterprise, period === "today" ? last7 : base, daily, today, yesterday, drill, period,
      key => {
        if (period === "today" && !drill && key === today) { pickPeriod("7d"); return; }
        drill = drill === key ? null : key;
        repaint();
      },
      () => { drill = null; repaint(); }
    ));

    // --- Two-Column Rankings (Enterprise accounts are clickable first-class rows!) ---
    const ranks = el("div", "ua-split");
    const accountRank = card("账号消耗排行", "点击账号可筛选");
    const modelRank = card("模型消耗排行", enterpriseOnly ? "本账号扣分模型汇总" : "按已记录请求汇总");
    const scale = Math.max(1, ...statsRows.map(r => r.credit ?? 0));
    for (const r of statsRows.slice().sort((a, b) => (b.credit ?? -1) - (a.credit ?? -1))) {
      const balRight = Number.isFinite(r.a.balance?.balance) ? `剩余 ${amount(r.a.balance.balance)} 积分` : "";
      const leftInfo = r.a.enterprise
        ? `${r.count} 次本账号请求${r.countsCredit ? " · 企业共用额度" : " · 同企业共用额度"}`
        : `${r.count} 次请求`;
      const pct = r.countsCredit ? pctText(r.credit, spent) : "";
      accountRank.append(rankRow(accountLabel(r.a), r.credit, pct, leftInfo, balRight,
        scale, r.a.enterprise ? "is-model" : "is-acct", () => pickAccount(r.a.id, false), picked.has(r.a.id), "rank:" + r.a.id));
    }
    if (!statsRows.length) accountRank.append(el("p", "ua-empty", "暂无账号"));
    const models = new Map();
    for (const r of statsRows) for (const m of r.models) {
      const previous = models.get(m.model) || { model: m.model, credit: 0, count: 0 };
      models.set(m.model, { model: m.model, credit: sum([previous.credit, m.credit]), count: previous.count + m.count });
    }
    const topModels = [...models.values()].filter(m => m.credit > 0).sort((a, b) => b.credit - a.credit).slice(0, 10);
    const modelTotal = sum(topModels.map(m => m.credit));
    topModels.forEach(m => modelRank.append(rankRow(
      m.model, m.credit, pctText(m.credit, modelTotal), `${m.count} 次请求`,
      m.count > 0 ? `均次 ${amount(m.credit / m.count)} 积分` : "", topModels[0].credit, "is-model"
    )));
    if (!topModels.length) modelRank.append(el("p", "ua-empty", "当前区间没有可用的模型扣分汇总"));
    ranks.append(accountRank, modelRank); root.append(ranks);

    // --- Recent Deductions (Includes enterprise accounts' own deductions!) ---
    const visibleDates = new Set(slice), entries = selected.flatMap(a => (a.usage?.recent || [])
      .filter(r => visibleDates.has(day(r.at, zone))).map(r => ({ ...r, name: accountLabel(a) }))).sort((a, b) => b.at - a.at).slice(0, 50);
    const ledger = el("details", "ua-card ua-ledger"); ledger.open = ledgerOpen;
    ledger.addEventListener("toggle", () => { if (ledger.isConnected) ledgerOpen = ledger.open; });
    const ledgerHead = el("summary", "wb-alert-bar ua-ledger-head");
    const chevron = el("span", "wb-chevron", "›");
    chevron.setAttribute("aria-hidden", "true");
    ledgerHead.append(el("span", "wb-label", `最近扣分明细 · ${entries.length} 条`),
      el("span", "wb-sub ua-ledger-scope", isLong() ? "明细保留最近 7 天" : prefix), chevron);
    ledgerHead.dataset.usageControl = "ledger";
    ledger.append(ledgerHead);
    if (!entries.length) {
      ledger.append(el("p", "ua-empty", slice.some(d => last7.includes(d)) ? "当前筛选范围内没有扣分明细" : "旧日期仅保留按日汇总，不保存扣分明细"));
    } else {
      for (const entry of entries) {
        const line = el("div", "ua-ledger-row");
        line.append(
          el("time", "wb-sub", new Intl.DateTimeFormat("zh-CN", { timeZone: zone, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(entry.at)),
          el("strong", undefined, `−${amount(entry.credit)}`),
          el("span", "ua-ledger-model", entry.model),
          el("span", "wb-sub ua-ledger-acct", entry.name)
        );
        ledger.append(line);
      }
    }
    root.append(ledger);
    repaintLatest = repaint;
    return root;
  }

  document.addEventListener("click", e => {
    for (const pop of document.querySelectorAll(".ua-pop[open]")) if (!e.composedPath().includes(pop)) pop.open = false;
  });
  globalThis.WBUsage = { render, enter, stats, recentRange, teams, amount };
})();
