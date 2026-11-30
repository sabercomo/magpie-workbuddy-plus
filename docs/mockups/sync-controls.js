// Fixture only. No Magpie bridge, auth file, storage or network requests.
const q = new URLSearchParams(location.search);
const roleNames = ["off", "master", "follower"];
const roles = [...document.querySelectorAll('input[name="sync-role"]')];
const accountInputs = [...document.querySelectorAll("#sync-accounts input")];
const accountRow = document.querySelector("#sync-account-row");
const roleHint = document.querySelector("#sync-role-hint");
const result = document.querySelector("#sync-result");
const resultTitle = document.querySelector("#sync-result-title");
const resultTime = document.querySelector("#sync-result-time");
const resultHint = document.querySelector("#sync-result-hint");
const snapshotText = document.querySelector("#sync-snapshot");
const actions = document.querySelector("#sync-actions");
const nowButton = document.querySelector("#sync-now");
const switchButton = document.querySelector("#sync-switch-master");
const switchHint = document.querySelector("#sync-switch-hint");
const deviceRow = document.querySelector("#sync-device-row");
const deviceList = document.querySelector("#sync-devices");
const deviceHint = document.querySelector("#sync-device-hint");
const clearButton = document.querySelector("#sync-clear");
const clearHint = document.querySelector("#sync-clear-hint");
const clearConfirm = document.querySelector("#sync-clear-confirm-panel");
const clearCancel = document.querySelector("#sync-clear-cancel");
const clearConfirmButton = document.querySelector("#sync-clear-confirm");
const saveButton = document.querySelector("#save-settings");
const savedNote = document.querySelector("#saved");
const themeButton = document.querySelector("#theme-toggle");

const hints = {
  off: "本机不发布或接收账号。定时按原设置运行。",
  master: "本机发布所选账号，其他设备自动接收。",
  follower: "本机接收主机发布的账号，不覆盖本机登录，也不运行 Plus 定时。"
};
const devices = [
  { name: "设备 1A2B3C4D", role: "master", generation: 12, seen: Date.now() - 25_000, online: true },
  { name: "设备 5E6F7A8B", role: "follower", generation: 12, seen: Date.now() - 2 * 60_000, online: true },
  { name: "设备 9C0D1E2F", role: "follower", generation: 11, seen: Date.now() - 3 * 3600_000, online: false }
];

const initialRole = roleNames.includes(q.get("role")) ? q.get("role") : "master";
const initialPicks = q.has("cleared") ? [] : ["cn", "intl", "ent"];
let saved, draft, confirming = false, syncing = false, note = "", bad = false;
let dark = false;

function reset() {
  saved = {
    role: initialRole,
    picks: new Set(initialPicks),
    cleared: q.has("cleared"),
    lastSync: Date.now() - 4 * 60_000,
    generation: q.has("cleared") ? 13 : 12
  };
  draft = { role: saved.role, picks: new Set(saved.picks) };
  confirming = false;
  syncing = false;
  note = "";
  bad = false;
}
reset();

function when(ms) {
  const d = new Date(ms), now = new Date();
  const time = d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
  return d.toDateString() === now.toDateString() ? `今天 ${time}` : `${d.getMonth() + 1}/${d.getDate()} ${time}`;
}

function relative(ms) {
  const minutes = Math.max(0, Math.floor((Date.now() - ms) / 60_000));
  return !minutes ? "刚刚" : minutes < 60 ? `${minutes} 分钟前` : minutes < 1440 ? `${Math.floor(minutes / 60)} 小时前` : `${Math.floor(minutes / 1440)} 天前`;
}

function sortPicks(picks) { return [...picks].sort().join("\0"); }
function dirty() {
  return draft.role !== saved.role ||
    (draft.role === "master" && sortPicks(draft.picks) !== sortPicks(saved.picks));
}

function setNote(text, isBad = false) {
  note = text;
  bad = isBad;
}

function renderDevices() {
  const localRole = draft.role;
  deviceRow.hidden = !["master", "follower"].includes(localRole);
  if (deviceRow.hidden) return;
  const rows = devices.map(device => {
    const local = localRole === "master" ? device.role === "master" : device.name === "设备 5E6F7A8B";
    const generation = local ? saved.generation : device.generation;
    const row = document.createElement("li"), identity = document.createElement("div"), value = document.createElement("div");
    const name = document.createElement("div"), role = document.createElement("small"), state = document.createElement("div");
    row.className = "sync-device";
    name.className = "sync-device-name";
    name.textContent = device.name;
    role.textContent = [device.role === "master" ? "主机" : "从机", local ? "本机" : "",
      device.role === "follower" ? `已应用第 ${generation} 代` : ""].filter(Boolean).join("，");
    identity.append(name, role);
    value.className = "sync-device-value";
    state.className = "sync-device-state";
    state.dataset.online = String(device.online);
    state.textContent = device.online ? "在线" : "离线";
    value.append(state);
    const time = document.createElement("time");
    time.dateTime = new Date(device.seen).toISOString();
    time.title = `${device.role === "master" ? "最近续租" : "最后心跳"}：${when(device.seen)}`;
    time.textContent = relative(device.seen);
    value.append(time);
    row.append(identity, value);
    return row;
  });
  deviceList.replaceChildren(...rows);
  deviceHint.hidden = true;
}

function render() {
  for (const input of roles) input.checked = input.value === draft.role;
  roleHint.textContent = hints[draft.role];
  accountRow.hidden = draft.role !== "master";
  for (const input of accountInputs) input.checked = draft.picks.has(input.value);

  const master = draft.role === "master", follower = draft.role === "follower";
  const cleared = saved.cleared;
  resultTime.hidden = draft.role === "off";
  if (resultTime.hidden) {
    resultTitle.textContent = "未启用";
    resultHint.textContent = "";
    resultHint.hidden = true;
    snapshotText.hidden = true;
    result.dataset.tone = "";
  } else {
    resultTime.dateTime = new Date(saved.lastSync).toISOString();
    resultTime.textContent = when(saved.lastSync);
    if (master) {
      resultTitle.textContent = cleared ? "已清除共享" : `已发布 ${saved.picks.size} 个账号`;
      resultHint.textContent = cleared ? "从机会在下次同步时移除导入的账号。保持同步开启，直到所有设备都同步过，再关闭同步。" : "";
      resultHint.hidden = !cleared;
      snapshotText.textContent = `当前主机是本机，租约至 ${when(saved.lastSync + 10 * 60_000)}。第 ${saved.generation} 代快照${cleared ? "（已清除共享）" : ""}。`;
      snapshotText.hidden = false;
      result.dataset.tone = cleared ? "warn" : "ok";
    } else {
      resultTitle.textContent = cleared ? "主机已清除共享" : "已接收 2 个账号，跳过 1 个";
      resultHint.textContent = cleared ? "本机已移除由同步导入的账号。" : "已在本机登录的账号未被覆盖。";
      resultHint.hidden = false;
      snapshotText.textContent = `当前主机是设备 1A2B3C4D，租约至 ${when(saved.lastSync + 10 * 60_000)}。本机已应用第 ${saved.generation} 代。`;
      snapshotText.hidden = false;
      result.dataset.tone = cleared ? "warn" : "warn";
    }
  }

  actions.hidden = draft.role === "off";
  nowButton.disabled = draft.role === "off" || syncing;
  nowButton.textContent = syncing ? "同步中…" : "立即同步";
  nowButton.setAttribute("aria-busy", String(syncing));
  nowButton.title = draft.role === "off" ? "先选择主机或从机" : "按已保存的角色立即同步一次";
  switchButton.hidden = !follower;
  switchHint.hidden = !follower;

  const showClear = master && saved.picks.size > 0 && !cleared;
  clearButton.hidden = !showClear;
  clearButton.disabled = !showClear || dirty();
  clearHint.hidden = !(master && (cleared || (showClear && dirty())));
  if (master && cleared) clearHint.textContent = "共享账号已清空。重新勾选账号并保存可恢复共享。";
  else if (master && showClear && dirty()) clearHint.textContent = "请先保存账号勾选，再清除共享。";
  clearConfirm.hidden = !confirming;

  saveButton.setAttribute("aria-disabled", String(!dirty()));
  saveButton.disabled = !dirty();
  savedNote.textContent = note;
  savedNote.classList.toggle("bad", bad);

  renderDevices();
}

roles.forEach(input => input.addEventListener("change", () => {
  if (!input.checked) return;
  draft.role = input.value;
  confirming = false;
  setNote("");
  render();
}));

accountInputs.forEach(input => input.addEventListener("change", () => {
  if (input.checked) draft.picks.add(input.value);
  else draft.picks.delete(input.value);
  confirming = false;
  setNote("");
  render();
}));

clearButton.addEventListener("click", () => {
  confirming = true;
  setNote("");
  render();
  clearCancel.focus();
});
clearCancel.addEventListener("click", () => {
  confirming = false;
  render();
  clearButton.focus();
});
clearConfirmButton.addEventListener("click", () => {
  saved.picks = new Set();
  saved.cleared = true;
  saved.lastSync = Date.now();
  saved.generation += 1;
  draft.picks = new Set();
  confirming = false;
  setNote("已提交清除共享（演示）");
  render();
  accountInputs[0]?.focus();
});

nowButton.addEventListener("click", () => {
  if (draft.role === "off" || syncing) return;
  confirming = false;
  syncing = true;
  setNote("");
  render();
  setTimeout(() => {
    syncing = false;
    saved.lastSync = Date.now();
    setNote("已立即同步（演示）");
    render();
  }, 900);
});

switchButton.addEventListener("click", () => {
  draft.role = "master";
  confirming = false;
  setNote("已切换为草稿主机，保存后生效（演示）");
  render();
});

saveButton.addEventListener("click", () => {
  if (!dirty()) return;
  if (draft.role === "master" && draft.picks.size === 0 && !saved.cleared) {
    setNote("请至少选择一个要共享的账号。", true);
    render();
    return;
  }
  confirming = false;
  saved.role = draft.role;
  saved.picks = draft.role === "master" ? new Set(draft.picks) : new Set();
  if (saved.picks.size > 0) saved.cleared = false;
  saved.lastSync = Date.now();
  if (draft.role === "master" && saved.picks.size > 0) saved.generation += 1;
  setNote("已保存（演示）");
  render();
});

themeButton.addEventListener("click", () => {
  dark = !dark;
  const light = { bg: "#f4f4f6", card: "#ffffff", fg: "#1f1f24", muted: "#6e6e78", line: "#e3e3e8", accent: "#4f46e5", "accent-soft": "#eeedfd" };
  const night = { bg: "#1a1a1e", card: "#232327", fg: "#ececf1", muted: "#9a9aa6", line: "#34343b", accent: "#8b84ff", "accent-soft": "#2b2850" };
  const root = document.documentElement;
  for (const [key, value] of Object.entries(dark ? night : light)) root.style.setProperty(`--magpie-${key}`, value);
  root.style.colorScheme = dark ? "dark" : "light";
  themeButton.textContent = dark ? "浅色预览" : "深色预览";
});

document.querySelector("#reset").addEventListener("click", () => {
  reset();
  render();
});

if (q.has("confirm")) confirming = true;
if (q.has("dark")) themeButton.click();
render();
