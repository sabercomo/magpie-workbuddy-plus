// Fixture only. No account file, storage, Magpie bridge or network requests.
const params = new URLSearchParams(location.search);
const selectedRole = params.get("role");
const fixture = params.get("demo");
const roles = [...document.querySelectorAll('input[name="role"]')];
const accounts = [...document.querySelectorAll("#account-row input")];
const accountRow = document.querySelector("#account-row");
const roleHint = document.querySelector("#role-hint");
const result = document.querySelector("#result");
const resultTitle = document.querySelector("#result-title");
const resultTime = document.querySelector("#result-time");
const resultHint = document.querySelector("#result-hint");
const saveButton = document.querySelector("#save-settings");
const saveNote = document.querySelector("#saved");

const hints = {
  off: "本机不发布或接收账号。定时按原设置运行。",
  master: "发布所选账号。登录和续期仍由 Magpie 负责。",
  follower: "接收主机共享的账号，不覆盖本机登录。同步来的账号不在本机续期。Plus 的国内版和国际版定时暂停。"
};
let savedRole = roles.some(input => input.value === selectedRole) ? selectedRole : "off";
let savedPicks = savedRole === "master" ? ["cn", "intl"] : [];
const draftRole = () => roles.find(input => input.checked).value;
const draftPicks = () => accounts.filter(input => input.checked).map(input => input.value);
const dirty = () => draftRole() !== savedRole ||
  (draftRole() === "master" && draftPicks().join() !== savedPicks.join());

function renderDraft() {
  const role = draftRole();
  roleHint.textContent = hints[role];
  accountRow.hidden = role !== "master";
  saveButton.setAttribute("aria-disabled", String(!dirty()));
}

function renderResult() {
  let title = "未启用", hint = "", tone = "", timed = false;
  if (savedRole !== "off") {
    if (fixture === "unconfigured") {
      title = "未配置 GitHub 同步";
      hint = "请先在 Magpie 的同步设置中配置 GitHub。";
      tone = "warn";
    } else if (savedRole === "master") {
      title = `已发布 ${savedPicks.length} 个账号`;
      tone = "ok";
      timed = true;
    } else if (fixture === "waiting") {
      title = "等候主机发布";
      hint = "主机发布后，本机会自动接收账号。";
    } else if (fixture === "conflict") {
      title = "已接收 1 个账号，跳过 1 个";
      hint = "日常工作号已在本机登录，未覆盖。";
      tone = "warn";
      timed = true;
    } else {
      title = "已接收 2 个账号";
      tone = "ok";
      timed = true;
    }
  }
  result.dataset.tone = tone;
  resultTitle.textContent = title;
  resultTime.hidden = !timed;
  resultHint.textContent = hint;
  resultHint.hidden = !hint;
}

roles.find(input => input.value === savedRole).checked = true;
accounts.forEach(input => { input.checked = savedPicks.includes(input.value); });
for (const input of [...roles, ...accounts]) input.addEventListener("change", () => {
  saveNote.textContent = "";
  saveNote.classList.remove("bad");
  renderDraft();
});
saveButton.addEventListener("click", () => {
  if (!dirty()) return;
  const role = draftRole();
  const picks = draftPicks();
  if (role === "master" && picks.length === 0) {
    saveNote.textContent = "请至少选择一个要共享的账号。";
    saveNote.classList.add("bad");
    return;
  }
  savedRole = role;
  if (role === "master") savedPicks = picks;
  renderDraft();
  renderResult();
  saveNote.classList.remove("bad");
  saveNote.textContent = "已保存（演示）";
});
renderDraft();
renderResult();
