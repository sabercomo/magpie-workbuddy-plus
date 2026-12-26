import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setImmediate } from "node:timers/promises";
import vm from "node:vm";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const read = file => readFileSync(new URL(file, root), "utf8");

function loadI18n(extra = {}) {
  const context = vm.createContext({ console, document: { documentElement: { lang: "" } }, ...extra });
  vm.runInContext(read("page/i18n.js"), context);
  return context;
}

test("Magpie page follows the host language and switches live without reloading", async () => {
  const themes = [];
  const context = loadI18n({ magpie: { onTheme(fn) { themes.push(fn); }, ready: Promise.resolve({ lang: "en-GB" }) }, navigator: { language: "zh-CN" } });
  const api = context.WBI18n;
  assert.equal(api.locale, "zh", "Chinese source copy shows until the host answers");
  await Promise.resolve();
  await setImmediate();
  assert.equal(api.locale, "en");
  assert.equal(context.document.documentElement.lang, "en");
  assert.equal(api.t("设置"), "Settings");
  assert.equal(api.t("{count} 个账号", { count: 1 }), "1 account");
  assert.equal(api.t("{count} 个账号", { count: 3 }), "3 accounts");
  assert.equal(api.intl(), "en-US");
  assert.equal(api.list(["A", "B"]), "A, B");
  const seen = [];
  api.onLocale(code => seen.push(code));
  themes[0]({ lang: "zh-TW" });
  assert.equal(api.locale, "zh");
  assert.equal(context.document.documentElement.lang, "zh-CN");
  assert.equal(api.t("设置"), "设置");
  themes[0]({ lang: "ja" });
  assert.equal(api.locale, "en");
  assert.deepEqual(seen, ["zh", "en"]);
  context.document.documentElement.lang = "de";
  themes[0]({ lang: "de" });
  assert.equal(context.document.documentElement.lang, "en", "the host may set a different lang before the theme event");
  api.setLang("zh");
  assert.deepEqual(seen, ["zh", "en", "zh"]);

  const known = loadI18n({ magpie: { theme: { lang: "en" }, ready: Promise.resolve({ lang: "zh" }), onTheme() {} } });
  assert.equal(known.WBI18n.locale, "en", "a theme published before the scripts runs applies immediately");
  assert.equal(known.document.documentElement.lang, "en");
  await Promise.resolve();
  await setImmediate();
  assert.equal(known.WBI18n.locale, "en");
});

test("a pushed theme wins over a slower ready reply", async () => {
  let resolveReady, onTheme;
  const context = loadI18n({ magpie: { theme: null, ready: new Promise(resolve => { resolveReady = resolve; }), onTheme(fn) { onTheme = fn; } } });
  assert.equal(context.WBI18n.locale, "zh");
  onTheme({ lang: "en" });
  assert.equal(context.WBI18n.locale, "en");
  resolveReady({ lang: "zh" });
  await Promise.resolve();
  await setImmediate();
  assert.equal(context.WBI18n.locale, "en");
});

test("standalone panel follows the browser language with Chinese as the fallback", () => {
  assert.equal(loadI18n({ navigator: { languages: ["en-US", "zh-CN"], language: "en-US" } }).WBI18n.locale, "en");
  assert.equal(loadI18n({ navigator: { language: "zh-TW" } }).WBI18n.locale, "zh");
  assert.equal(loadI18n({ navigator: { language: "zh-CN" } }).WBI18n.locale, "zh");
  assert.equal(loadI18n({ navigator: { language: "de-DE" } }).WBI18n.locale, "en");
  assert.equal(loadI18n({ navigator: undefined }).WBI18n.locale, "zh");
});

test("marked DOM text and attributes translate and restore without touching sibling nodes", () => {
  const text = value => ({ nodeType: 3, nodeValue: value });
  const element = props => ({ attributes: {}, getAttribute(name) { return this.attributes[name] ?? null; }, setAttribute(name, value) { this.attributes[name] = value; }, ...props });
  const leaf = element({ textContent: " 设置 " }), blank = element({ textContent: "  " });
  const svg = { nodeType: 1, tagName: "svg" };
  const mixed = element({ childNodes: [text("刷新"), svg] });
  const attrs = element({ attributes: { "aria-label": "显示侧边栏", title: "设置", "data-i18n-attr": "aria-label,title" } });
  const nodes = { "[data-i18n]": [leaf, blank], "[data-i18n-text]": [mixed], "[data-i18n-attr]": [attrs] };
  const context = loadI18n({ navigator: { language: "zh-CN" }, document: { documentElement: { lang: "" }, querySelectorAll: selector => nodes[selector] || [] } });
  const api = context.WBI18n;
  assert.equal(leaf.textContent, " 设置 ");
  api.setLang("en");
  assert.equal(leaf.textContent, " Settings ", "surrounding whitespace is preserved");
  assert.equal(blank.textContent, "  ", "whitespace-only markup stays untouched");
  assert.equal(mixed.childNodes[0].nodeValue, "Refresh");
  assert.equal(mixed.childNodes[1], svg, "non-text nodes are left in place");
  assert.equal(attrs.getAttribute("aria-label"), "Show sidebar");
  assert.equal(attrs.getAttribute("title"), "Settings");
  api.setLang("zh");
  assert.equal(leaf.textContent, " 设置 ");
  assert.equal(mixed.childNodes[0].nodeValue, "刷新");
  assert.equal(attrs.getAttribute("aria-label"), "显示侧边栏");
  assert.equal(attrs.getAttribute("title"), "设置");
});

test("catalog covers every static marked HTML string and every literal t() key in the front end", async () => {
  const catalog = loadI18n({ navigator: { language: "zh" } }).WBI18n.catalog;
  for (const file of ["page/index.html", "public/index.html"]) {
    const html = read(file).replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
    for (const m of html.matchAll(/<([a-z0-9]+)([^>]*)>([^<]*)/g)) {
      const [, tag, attrs, after] = m, text = after.trim();
      if (text && /[\u4e00-\u9fff]/.test(text) && /\bdata-i18n(?=[\s>=]|$)/.test(attrs) && !(text in catalog))
        assert.fail(`missing catalog entry for ${file} <${tag}>: ${text}`);
      const marker = /data-i18n-attr="([^"]+)"/.exec(attrs);
      if (!marker) continue;
      for (const name of marker[1].split(/[\s,]+/).filter(Boolean)) {
        const value = new RegExp(`\\b${name}="([^"]*)"`).exec(attrs)?.[1];
        if (value && /[\u4e00-\u9fff]/.test(value) && !(value in catalog))
          assert.fail(`missing catalog entry for ${file} ${tag} ${name}: ${value}`);
      }
    }
  }
  let keys = 0;
  for (const file of ["page/app.js", "page/board.js", "page/usage.js", "page/requests.js", "public/app.js"]) {
    const lines = read(file).split("\n");
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/\b(?:t|saveStatus|saveNote)\(\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g)) {
        let key;
        try { key = JSON.parse(m[1].startsWith("'") ? `"${m[1].slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"')}"` : m[1]); } catch { continue; }
        if (!/[\u4e00-\u9fff]/.test(key)) continue;
        keys++;
        assert.ok(key in catalog, `missing catalog entry for ${file}:${i + 1}: ${key}`);
      }
    });
  }
  assert.ok(keys > 500, "the scan actually covered the front-end copy");
  for (const label of [" 企业", "历史用量请求未送达，请稍后重试。", "请选择有效日期，每次最多 366 天。", "连登", "能量与 Buddy", "签到", "官方签到", "运营活动", "其他", "个人"])
    assert.ok(label in catalog, `missing catalog entry for label map value: ${label}`);
});

class Element {
  constructor(tag) {
    this.tag = tag; this.children = []; this.dataset = {}; this.style = {}; this.attributes = {}; this.className = "";
    this.classList = { toggle() {}, add() {}, remove() {} };
  }
  append(...children) { this.children.push(...children); }
  prepend(...children) { this.children.unshift(...children); }
  replaceChildren(...children) { this.children = [...children]; this._text = ""; }
  setAttribute(name, value) { this.attributes[name] = String(value); if (name === "class") this.className = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener() {}
  remove() {}
  focus() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
  closest() { return null; }
  getBoundingClientRect() { return { left: 0, right: 500, width: 500, top: 0, height: 300 }; }
  get firstChild() { return this.children[0]; }
  get lastChild() { return this.children.at(-1); }
  get textContent() { return this.children.length ? this.children.map(child => typeof child === "string" ? child : child.textContent ?? "").join("") : (this._text || ""); }
  set textContent(value) { this.children = []; this._text = String(value ?? ""); }
  set innerHTML(value) { this._html = value; }
  get innerHTML() { return this._html || ""; }
}

function collectText(node, out = []) {
  if (typeof node === "string") { out.push(node); return out; }
  if (!node || typeof node !== "object") return out;
  if (node._text) out.push(node._text);
  for (const child of node.children || []) collectText(child, out);
  return out;
}

function loadFront(contextExtras, scripts) {
  const document = {
    documentElement: { lang: "" }, body: { dataset: {} },
    getElementById: () => null, createElement: tag => new Element(tag), createElementNS: (ns, tag) => new Element(tag),
    querySelectorAll: () => [], querySelector: () => null, addEventListener() {}
  };
  const context = vm.createContext({ console, document, ResizeObserver: undefined, ...contextExtras });
  for (const file of ["page/i18n.js", ...scripts]) vm.runInContext(read(file), context);
  return context;
}

test("English board and usage views render from the same snapshot and follow a language switch", () => {
  const now = Date.parse("2026-12-26T10:00:00+08:00");
  const account = {
    id: "cn:a", name: "Fixture", realm: "cn", expires: 0, errors: {}, health: { state: "normal", failures: 0 },
    balance: { balance: 120, size: 300, packages: [] }, streak: { days: 3, active: true, makeupCards: 0 },
    tasks: { total: 2, claimed: 1, credit: 50, open: [] }, travel: { state: "idle" },
    checkin: { outcome: "claimed", credit: 30 },
    ledger: { gained: 50, used: 0, sources: [], entries: [], earned: { day: "2026-12-26", total: 50, modules: { checkin: 30, travel: 20 } } }
  };
  const view = { generated: new Date(now).toISOString(), at: now, enabled: true, intlEnabled: true, version: "0.8.58", accounts: [account], today: { timezone: "Asia/Shanghai", slots: [], next: null }, jobs: [] };
  const context = loadFront({ navigator: { language: "en-US" } }, ["page/board.js", "page/usage.js"]);
  const api = context.WBI18n, { WBBoard, WBUsage } = context;
  assert.equal(api.locale, "en");
  const host = new Element("div");
  WBBoard.render(host, view, now, {});
  const english = collectText(host).join(" | ");
  for (const expected of ["Board", "Usage", "Accounts & health", "Tasks", "Schedule & Logs", "Models", "China", "Earned today", "Daily check-in", "credits"])
    assert.ok(english.includes(expected), `English board shows "${expected}"`);
  assert.doesNotMatch(english, /[\u4e00-\u9fff]/, "no Chinese UI copy leaks into the English board: " + english.match(/[\u4e00-\u9fff]+/g)?.slice(0, 5).join(", "));

  const usage = WBUsage.render([account], view, now);
  const usageText = collectText(usage).join(" | ");
  for (const expected of ["Today spending", "Account spending ranking", "Model spending ranking", "Recent charges", "No charge details for this range"])
    assert.ok(usageText.includes(expected), `English usage view shows "${expected}"`);
  assert.doesNotMatch(usageText, /[\u4e00-\u9fff]/, "no Chinese UI copy leaks into the English usage view: " + usageText.match(/[\u4e00-\u9fff]+/g)?.slice(0, 5).join(", "));
  assert.match(context.WBUsage.amount(1234.5), /^1,234\.5$/);

  api.setLang("zh");
  assert.equal(WBBoard.balanceStatus({ balanceAt: now }), `余额更新于 ${WBBoard.when(now)}`);
  const zhHost = new Element("div");
  WBBoard.render(zhHost, view, now, {});
  const chinese = collectText(zhHost).join(" | ");
  assert.ok(chinese.includes("看板") && chinese.includes("国内版") && chinese.includes("今日获得"));
  assert.ok(!chinese.includes("Earned today"));
  api.setLang("en");
  assert.match(WBBoard.boardPlaceholder(undefined), /^Reading/);
  assert.match(WBBoard.serviceStatus(undefined).state, /backend/i);
  const enKey = WBBoard.renderKey(view, now);
  api.setLang("zh");
  const zhKey = WBBoard.renderKey(view, now);
  assert.notEqual(enKey, zhKey, "renderKey changes when the UI locale changes");
  api.setLang("en");

  // Multi-realm + multi-enterprise accounts must not leak Chinese labels in accountLabel().
  const day = "2026-12-26";
  const usageRows = [
    { ...account, id: "cn:p", name: "Alpha", realm: "cn", enterprise: false, usage: { days: [{ date: day, credit: 10, count: 1, models: [] }], recent: [{ at: now, credit: 10, model: "m1" }] } },
    { ...account, id: "intl:p", name: "Beta", realm: "intl", enterprise: false, usage: { days: [{ date: day, credit: 5, count: 1, models: [] }], recent: [{ at: now, credit: 5, model: "m2" }] } },
    { ...account, id: "cn:e", name: "Gamma", realm: "cn", enterprise: true, usage: { days: [{ date: day, credit: 8, count: 1, models: [] }], recent: [{ at: now, credit: 8, model: "m3" }] } },
    { ...account, id: "intl:e", name: "Delta", realm: "intl", enterprise: true, usage: { days: [{ date: day, credit: 3, count: 1, models: [] }], recent: [{ at: now, credit: 3, model: "m4" }] } }
  ];
  const multiView = { ...view, accounts: usageRows };
  const multiUsage = WBUsage.render(usageRows, multiView, now);
  const multiText = collectText(multiUsage).join(" | ");
  for (const expected of ["Alpha · China", "Beta · International", "Gamma · China enterprise", "Delta · International enterprise"])
    assert.ok(multiText.includes(expected), `English multi-scope usage shows "${expected}"`);
  assert.doesNotMatch(multiText, /[\u4e00-\u9fff]/, "no Chinese leaks into multi-scope English usage: " + multiText.match(/[\u4e00-\u9fff]+/g)?.slice(0, 5).join(", "));
  const all = node => [node, ...(node.children || []).flatMap(all)];
  const stops = all(multiUsage).filter(node => node.tag === "stop");
  assert.ok(stops.length > 0);
  for (const stop of stops) {
    assert.equal(stop.getAttribute("style"), null, "the panel CSP blocks SVG style attributes");
    assert.ok(stop.getAttribute("stop-color") && stop.getAttribute("stop-opacity"));
  }
});

test("CSS pseudo-elements provide English overrides for Chinese content", () => {
  const boardCss = read("page/board.css");
  const usageCss = read("page/usage.css");
  assert.match(boardCss, /\.wb-account-health-cell:lang\(en\)::before\{content:"Health · Next run"\}/);
  assert.match(usageCss, /\.ua-audit \.entry \.raw:lang\(en\)::before\{content:'Original '\}/);
  for (const [file, css] of [["page/board.css", boardCss], ["page/usage.css", usageCss]]) {
    for (const m of css.matchAll(/([^{}]+)\{[^}]*\bcontent\s*:\s*(['"])([^'"]*[\u4e00-\u9fff][^'"]*)\2/g)) {
      assert.ok(css.includes(":lang(en)"), `${file} has :lang(en) override for ${m[1].trim()}`);
    }
  }
});

test("standalone panel updates visible copy on languagechange without dropping form drafts", async () => {
  const listeners = new Map(), nodes = new Map();
  const make = (tag, id) => {
    const node = new Element(tag);
    node.id = id;
    node.elements = {};
    node.value = "";
    if (id) nodes.set(id, node);
    return node;
  };
  for (const id of ["config-form", "error", "saved", "intl-fields", "intl-conversation", "cn-state", "intl-state", "accounts", "schedule-fields", "intl-schedule-fields", "intl-model-pick", "board-refresh-settings", "nav-order-settings", "board", "board-state", "board-refresh", "open-settings", "close-settings", "sched-pill", "plugin-version", "run-scope-note", "add-menu", "tz-pick", "tz-custom"])
    make("div", id);
  const saveBtn = make("button", "save-btn");
  nodes.get("config-form").querySelector = () => saveBtn;
  const tzInput = make("input", "tz-input"); tzInput.value = "Asia/Shanghai";
  nodes.get("config-form").elements = {
    proxy: make("input", "proxy"), intlProxy: make("input", "intlProxy"),
    spread: make("input", "spread"), intlWeb: make("input", "intlWeb"),
    campaignApp: make("input", "campaignApp"), skillShare: make("input", "skillShare"),
    timezone: tzInput, "intl-model": make("input", "intl-model")
  };
  const form = nodes.get("config-form");
  for (const host of ["schedule-fields", "intl-schedule-fields"]) {
    nodes.get(host).replaceChildren = (...kids) => {
      nodes.get(host).children = kids;
      for (const label of kids) {
        const input = label.lastChild;
        form.elements[input.name] = input;
      }
    };
  }
  const statusPayload = {
    version: "0.8.58",
    config: { enabled: true, intlEnabled: false, schedules: { daily: ["09:00"], tasks: [], sweep: [], night: [] }, intlSchedules: { daily: [], web: [] }, timezone: "Asia/Shanghai", proxy: "", intlProxy: "", spread: 10, intlWeb: true, campaignApp: false, skillShare: true, disabledAccounts: [], pausedAccounts: [] },
    intlSchedules: { daily: [], web: [] }, intlModels: [], magpieTimezone: "Asia/Shanghai",
    accounts: [{ id: "cn:1", name: "Demo", realm: "cn", enterprise: false, enabled: true }]
  };
  const boardPayload = { generated: new Date().toISOString(), at: Date.now(), enabled: true, version: "0.8.58", accounts: [{ id: "cn:1", name: "Demo", realm: "cn", enterprise: false, enabled: true, errors: {}, health: { state: "normal", failures: 0 } }], jobs: [], today: { timezone: "Asia/Shanghai", slots: [], next: null } };
  const navigator = { language: "zh-CN", languages: ["zh-CN"] };
  const document = {
    documentElement: { lang: "zh-CN" }, body: { dataset: {}, classList: { toggle() {} } },
    getElementById: id => nodes.get(id) || null,
    createElement: tag => {
      const node = make(tag);
      if (tag === "label") Object.defineProperty(node, "textContent", {
        get() { return this.children.length ? this.children.map(c => c.nodeType === 3 ? c.nodeValue : c.textContent ?? "").join("") : (this._text || ""); },
        set(v) { this.children = [{ nodeType: 3, nodeValue: String(v ?? "") }]; }
      });
      return node;
    },
    createElementNS: (_, tag) => make(tag),
    querySelectorAll: () => [], querySelector: () => null, addEventListener() {}
  };
  const calls = [];
  let failConfig = false;
  const context = vm.createContext({
    console, document, navigator, ResizeObserver: undefined,
    fetch: async (path, init = {}) => {
      calls.push({ path, method: init.method || "GET", headers: init.headers || {} });
      if (path === "/api/config" && failConfig)
        return { ok: false, json: async () => ({ error: "服务端返回的原文", errorMsgId: "storage.invalidTimezone", errorMsgParams: {} }) };
      return { ok: true, json: async () => path === "/api/status" ? statusPayload : boardPayload };
    },
    setInterval: () => 0, setTimeout: () => 0, clearTimeout() {},
    addEventListener(type, fn) { listeners.set(type, fn); }
  });
  for (const file of ["page/i18n.js", "page/board.js", "page/usage.js", "public/app.js"]) vm.runInContext(read(file), context);
  await setImmediate();
  await setImmediate();
  assert.equal(saveBtn.disabled, false, nodes.get("error").textContent || "the settings loaded");
  assert.ok(calls.length > 0);
  assert.ok(calls.every(call => call.headers["Accept-Language"] === "zh-CN"), "initial requests use the browser's Chinese locale");
  await form.onsubmit({ preventDefault() {}, currentTarget: form });
  assert.equal(nodes.get("saved").textContent, "已保存");
  assert.equal(calls.find(call => call.path === "/api/config").headers["Accept-Language"], "zh-CN");
  const dailyInput = nodes.get("schedule-fields").children[0].children[1];
  dailyInput.value = "07:45";
  tzInput.value = "UTC";
  navigator.languages = ["en-US"];
  navigator.language = "en-US";
  listeners.get("languagechange")();
  await setImmediate();
  assert.equal(context.WBI18n.locale, "en");
  assert.equal(nodes.get("cn-state").textContent, "· Schedule on");
  assert.equal(nodes.get("schedule-fields").children[0].firstChild.nodeValue, "Activity / travel / streak rewards");
  assert.equal(nodes.get("schedule-fields").children[0].children[1].value, "07:45", "unsaved schedule draft survives languagechange");
  assert.equal(tzInput.value, "UTC", "unsaved timezone draft survives languagechange");
  assert.match(nodes.get("run-scope-note").textContent, /all enabled accounts/);
  assert.equal(nodes.get("saved").textContent, "Saved");
  form.elements.intlProxy.value = "invalid";
  await form.onsubmit({ preventDefault() {}, currentTarget: form });
  assert.match(nodes.get("saved").textContent, /proxy/i);
  navigator.languages = ["zh"];
  listeners.get("languagechange")();
  assert.match(nodes.get("saved").textContent, /国际版代理/);
  assert.equal(form.elements.intlProxy.value, "invalid");

  // A server-side save error is sent in the current language and re-localized
  // from its message metadata when the language switches, without retrying.
  navigator.languages = ["en-US"];
  navigator.language = "en-US";
  listeners.get("languagechange")();
  await setImmediate();
  form.elements.intlProxy.value = "";
  failConfig = true;
  let before = calls.length;
  await form.onsubmit({ preventDefault() {}, currentTarget: form });
  assert.ok(calls.slice(before).some(call => call.path === "/api/config" && call.headers["Accept-Language"] === "en-US"));
  assert.equal(nodes.get("saved").textContent, "Save failed: Invalid task timezone; enter a timezone name such as Asia/Tokyo");
  navigator.languages = ["zh-CN"];
  navigator.language = "zh-CN";
  listeners.get("languagechange")();
  await setImmediate();
  assert.equal(nodes.get("saved").textContent, "保存失败：任务时区无效，请填写如 Asia/Tokyo 的时区名称");
  before = calls.length;
  await form.onsubmit({ preventDefault() {}, currentTarget: form });
  assert.equal(calls.slice(before).find(call => call.path === "/api/config").headers["Accept-Language"], "zh-CN");
  assert.equal(nodes.get("saved").textContent, "保存失败：任务时区无效，请填写如 Asia/Tokyo 的时区名称");
  failConfig = false;
});

test("usage date errors follow the locale while retaining the draft", () => {
  const { WBUsage, WBI18n } = loadFront({ navigator: { language: "zh" } }, ["page/usage.js"]);
  const now = Date.now();
  const render = () => WBUsage.render([{ id: "cn:1", name: "Fixture" }], {}, now);
  const all = node => [node, ...(node.children || []).flatMap(all)];
  const nodes = all(render());
  const date = nodes.find(n => n.type === "date");
  date.value = "2099-01-01";
  date.oninput();
  nodes.find(n => n.dataset?.usageControl === "period:apply").onclick();
  assert.match(render().textContent, /请选择有效日期/);
  WBI18n.setLang("en");
  const next = render();
  assert.match(next.textContent, /366 days/);
  assert.equal(all(next).find(n => n.type === "date").value, "2099-01-01");
});
