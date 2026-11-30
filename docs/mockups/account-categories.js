const query = new URLSearchParams(location.search);
const $ = selector => document.querySelector(selector);
const accounts = [
  { name: "日常工作号", type: "domestic", health: "normal", next: "21:11", last: "15:32", points: "2,540 积分" },
  { name: "备用账号", type: "domestic", health: "paused", last: "09:11", points: "860 积分" },
  { name: "海外工作号", type: "international", health: "normal", next: "20:30", last: "14:06", points: "1,200 积分" },
  { name: "海外备用号", type: "international", health: "attention", last: "昨天 19:30", points: "积分暂未读取" },
  { name: "项目工作区", type: "enterprise", health: "normal", last: "15:48", points: "8,400 团队额度" },
  { name: "海外团队", type: "enterprise", health: "failed", last: "昨天 17:20", points: "额度暂未读取" }
].filter(account => query.get("data") !== "personal" || account.type === "domestic");
const summaryOptions = [
  ["normal", "正常", "ok", "正常"], ["attention", "需留意", "warn", "请求退避"],
  ["failed", "连续失败", "urgent", "连续失败 · 3 次"], ["paused", "已暂停", "neutral", "任务已暂停"]
];
const scopes = [
  ["all", "全部账号", "全部"], ["domestic", "国内个人", "国内"], ["international", "国际个人", "国际"],
  ["enterprise", "企业", "企业"], ["abnormal", "仅看异常", "异常"]
];
const healthByKey = Object.fromEntries(summaryOptions.map(([key, , tone, text]) => [key, { tone, text }]));
const typeByKey = Object.fromEntries(scopes);
const matches = (account, scope) => scope === "all" || (scope === "abnormal" ? account.health !== "normal" : account.type === scope);
let current = scopes.some(([key]) => key === query.get("scope")) ? query.get("scope") : "all";

function element(tag, className, content) {
  const node = document.createElement(tag);
  node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

for (const [key, label, tone] of summaryOptions) {
  const count = accounts.filter(account => account.health === key).length;
  const item = element("span", `wb-account-summary-item ${tone}`);
  item.dataset.count = count;
  item.append(element("i", "wb-account-status-dot"), `${label} `, element("strong", "", count));
  $(".wb-account-summary").append(item);
}
for (const [value, full, short] of scopes) {
  const count = accounts.filter(account => matches(account, value)).length;
  const label = document.createElement("label");
  const input = element("input", "screen-reader");
  Object.assign(input, { type: "radio", name: "scope", value, checked: value === current });
  input.setAttribute("aria-label", `${full} ${count} 个账号`);
  input.setAttribute("aria-controls", "account-rows");
  const face = element("span", "wb-seg-btn");
  face.setAttribute("aria-hidden", "true");
  face.append(element("span", "scope-full", full), element("span", "scope-short", short), element("span", "scope-count", count));
  label.append(input, face);
  $(".account-scopes").append(label);
  input.addEventListener("change", () => { current = input.value; filter(); });
}

for (const [index, account] of accounts.entries()) {
  const fragment = $("#account-template").content.cloneNode(true);
  const [row, detail] = fragment.querySelectorAll("tr");
  const toggle = row.querySelector(".wb-account-toggle"), pick = row.querySelector("input");
  const health = healthByKey[account.health];
  const status = row.querySelector(".wb-account-status");
  const [type, next, last] = row.querySelectorAll(".wb-account-cell-meta");
  const enterprise = account.type === "enterprise";
  const disclosure = detail.querySelector(".wb-account-disclosure");
  row.querySelector(".wb-account-avatar").textContent = account.name[0];
  row.querySelector(".wb-account-name").textContent = account.name;
  type.textContent = enterprise ? "企业账号" : typeByKey[account.type];
  status.classList.add(health.tone);
  status.append(health.text);
  next.textContent = enterprise ? "仅刷新看板" : account.health === "paused" ? "暂停期间不执行" : account.next ? `下次 ${account.next}` : "等待下一次定时";
  last.textContent = `最近成功 ${account.last}`;
  row.lastElementChild.append(enterprise
    ? element("span", "wb-account-readonly", "只读")
    : element("span", `wb-account-pause static${account.health === "paused" ? " paused" : ""}`, account.health === "paused" ? "恢复账号" : "停用账号"));
  disclosure.id = `detail-${index}`;
  disclosure.querySelector("strong").textContent = `${account.name} · 诊断与积分`;
  disclosure.querySelector("p").textContent = `${account.points} · 连续失败 ${account.health === "failed" ? 3 : 0} 次`;
  toggle.setAttribute("aria-controls", disclosure.id);
  toggle.onclick = () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    disclosure.inert = !open;
    disclosure.classList.toggle("open", open);
    detail.hidden = !open;
  };
  pick.setAttribute("aria-label", `选择 ${account.name}`);
  pick.onchange = syncSelection;
  Object.assign(account, { row, detail, toggle, pick });
  $("#account-rows").append(fragment);
}

function syncSelection() {
  const count = accounts.filter(account => account.pick.checked).length;
  const visible = accounts.filter(account => !account.row.hidden);
  const pickAll = $("#pick-all");
  pickAll.checked = visible.length > 0 && visible.every(account => account.pick.checked);
  pickAll.indeterminate = !pickAll.checked && visible.some(account => account.pick.checked);
  for (const account of accounts) account.row.classList.toggle("selected", account.pick.checked);
  $("#selection-count").textContent = `已选 ${count} 个账号`;
  $("#selection-count").hidden = count === 0;
  $("#batch").inert = count === 0;
  $("#batch").classList.toggle("visible", count > 0);
  $(".wb-accounts").classList.toggle("has-selection", count > 0);
}

function filter() {
  const visible = accounts.filter(account => matches(account, current));
  for (const account of accounts) {
    account.row.hidden = !matches(account, current);
    account.detail.hidden = account.row.hidden || account.toggle.getAttribute("aria-expanded") === "false";
    account.row.classList.toggle("last", account === visible.at(-1));
  }
  $("#filter-status").textContent = `显示 ${visible.length} 个账号`;
  $(".wb-account-table-wrap").hidden = visible.length === 0;
  $(".wb-account-hint").hidden = visible.length === 0;
  $(".scope-empty").hidden = visible.length > 0;
  $(".scope-empty").textContent = { all: "暂无账号", domestic: "暂无国内个人账号", international: "暂无国际个人账号", enterprise: "暂无企业账号", abnormal: "暂无异常账号" }[current];
  syncSelection();
}

$("#pick-all").onchange = event => {
  for (const account of accounts) if (!account.row.hidden) account.pick.checked = event.target.checked;
  syncSelection();
};
$("#clear-selection").onclick = () => {
  for (const account of accounts) account.pick.checked = false;
  syncSelection();
  $(".account-scopes input:checked").focus();
};

const root = document.documentElement;
const theme = $("#theme");
root.dataset.theme = query.get("theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const showThemeButton = () => { theme.textContent = root.dataset.theme === "dark" ? "切换浅色" : "切换深色"; };
theme.onclick = () => { root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"; showThemeButton(); };
showThemeButton();
filter();
