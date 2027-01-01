// Front-end UI copy for Magpie's page and the local panel.
// The Chinese source copy lives in the markup and scripts; English strings are
// mapped here. Magpie's page follows the host language (magpie.ready and
// magpie.onTheme); the local panel follows the browser's language.
(() => {
  const EN = {
    "读取中…": "Loading…",
    "正在提交…": "Submitting…",
    "正在与 Magpie 交接请求。": "Handing the request to Magpie.",
    "已提交，等待后台接收…": "Submitted; waiting for the backend to accept it…",
    "正在等候这次请求的回执。": "Waiting for a receipt for this request.",
    "执行状态待确认": "Run status unconfirmed",
    "后台返回错误：{detail}。请核对执行记录。": "Backend error: {detail}. Check the run history.",
    "任务可能已经开始，请先查看记录，不要重复执行。": "The task may have started; check the run history first and do not run it again.",
    "旧请求已过期，结果待确认": "Old request expired; result unconfirmed",
    "请先核对原任务的执行记录，再决定是否发起新任务。": "Check the original task's run history before deciding whether to start a new task.",
    "后台已接收": "Accepted by the backend",
    "请在执行记录中查看任务进度。": "Check task progress in the run history.",
    "后台已拒绝": "Rejected by the backend",
    "{detail}。本次投递未创建任务。": "{detail} This submission did not create a task.",
    "尚未提交": "Not submitted",
    "读取设置失败，本次没有写入请求。": "Could not read settings; no request was written.",
    "正在与 Magpie 交接登录请求。": "Handing the sign-in request to Magpie.",
    "等待后台接收这次登录请求。": "Waiting for the backend to accept this sign-in request.",
    "无法确认是否已启动登录，请查看登录状态或 Magpie 供应商页，不要重复发起。": "Cannot confirm whether sign-in started; check the sign-in status or Magpie's provider page, and do not start it again.",
    "旧登录请求已过期，请先核对 Magpie 供应商页。": "The old sign-in request expired; check Magpie's provider page first.",
    "已交给 Magpie，请查看登录状态；这不代表登录成功。": "Handed to Magpie; check the sign-in status. This does not mean sign-in succeeded.",
    "{detail}。本次重登未启动。": "{detail} This re-login did not start.",
    "正在检查后台状态…": "Checking backend status…",
    "暂时无法读取最新快照。显示的是上次状态，请稍后再检查。": "Cannot read the latest snapshot right now. Showing the previous state; check again later.",
    "已检查，暂未收到这次任务的回执。请先查看执行记录。": "Checked; no receipt for this task yet. Check the run history first.",
    "已检查。{hint}": "Checked. {hint}",
    "{name}：{title}": "{name}: {title}",
    "后台是旧版本，请重启电脑后重试。独立安装请重新运行新版安装脚本。": "The backend is an older version. Restart your computer and try again. For a standalone install, run the new installer again.",
    "未确认设置保存结果。请等待回执，或在旧请求过期后刷新侧栏核对。": "Settings save result unconfirmed. Wait for the receipt, or refresh the sidebar after the old request expires to check.",
    "已提交，等待后台保存…": "Submitted; waiting for the backend to save…",
    "旧请求已过期。等待后台最新设置后可以重试。": "The old request expired. Wait for the latest settings from the backend before retrying.",
    "尚未确认旧保存结果；已核对后台当前设置，可以重试。": "The previous save result is still unconfirmed; backend settings were checked, so you can retry.",
    "GitHub 地址已复制，请在浏览器中打开。": "GitHub address copied; open it in your browser.",
    "保存后由 Magpie 重载插件交给后台服务。": "After saving, Magpie reloads the plugin to hand this to the backend service.",
    "定时已暂停": "Schedule paused",
    "定时运行中 · 下次 {time}": "Schedule running · next {time}",
    "定时运行中 · 今日已完成": "Schedule running · done for today",
    "· 定时已开启": "· Schedule on",
    "· 定时已暂停": "· Schedule paused",
    "提交失败：{message}": "Submission failed: {message}",
    "已提交，等待后台保存": "Submitted; waiting for the backend to save",
    "已保存设置。": "Settings saved.",
    "保存失败：{message}": "Save failed: {message}",
    "{name}：已交给后台服务": "{name}: handed to the backend service",
    "{name}：{error}": "{name}: {error}",
    "无法显示后台数据，请刷新后重试。": "Cannot display backend data. Refresh and try again.",
    "后台升级后才能保存设置。": "Settings can only be saved after the backend is upgraded.",
    "正在打开 GitHub…": "Opening GitHub…",
    "{name}：已提交，等待 Magpie 重载插件…": "{name}: submitted; waiting for Magpie to reload the plugin…",
    "本机不发布或接收账号。定时按原设置运行。": "This device neither publishes nor receives accounts. Schedules run as configured.",
    "本机发布所选账号，其他设备自动接收。": "This device publishes the selected accounts; other devices receive them automatically.",
    "本机接收主机发布的账号，不覆盖本机登录，也不运行 Plus 定时。": "This device receives the accounts published by the master, without overwriting local sign-ins, and does not run Plus schedules.",
    "无法读取本机的同步设置。": "Cannot read this device's sync settings.",
    "取消全选": "Clear selection",
    "全选": "Select all",
    "已选 {count} / {total}": "Selected {count} / {total}",
    "同步中…": "Syncing…",
    "立即同步": "Sync now",
    "先选择主机或从机": "Choose Master or Follower first",
    "先保存账号同步设置": "Save the account sync settings first",
    "按已保存的角色立即同步一次": "Run one sync now with the saved role",
    "共享账号已清空。重新勾选账号并保存可恢复共享。": "Shared accounts cleared. Select accounts again and save to resume sharing.",
    "请先保存账号勾选，再清除共享。": "Save your account selection before clearing sharing.",
    "今天 {time}": "Today {time}",
    "本机": "this device",
    "当前主机是{owner}，租约至 {until}。第 {generation} 代快照。": "Current master is {owner}, lease until {until}. Snapshot generation {generation}.",
    "上次主机是{owner}，租约已到期。第 {generation} 代快照。": "Last master was {owner}; the lease expired. Snapshot generation {generation}.",
    "本机已应用第 {generation} 代。": "This device applied generation {generation}.",
    "本机未能上报心跳，其他设备可能看不到本机。": "This device could not report its heartbeat; other devices may not see it.",
    "暂时无法读取全部设备状态，本机会重试。": "Cannot read every device's status right now; this device will retry.",
    "暂未发现同步设备。": "No sync devices found yet.",
    "已应用第 {generation} 代": "applied generation {generation}",
    "在线": "Online",
    "离线": "Offline",
    "最近续租": "Last lease renewal",
    "最后心跳": "Last heartbeat",
    "{label}：{time}": "{label}: {time}",
    "刚刚": "Just now",
    "{minutes} 分钟前": ({ minutes }) => minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`,
    "{hours} 小时前": ({ hours }) => hours === 1 ? "1 hour ago" : `${hours} hours ago`,
    "{days} 天前": ({ days }) => days === 1 ? "1 day ago" : `${days} days ago`,
    "无法清除共享账号，请刷新后重试。": "Could not clear shared accounts. Refresh and try again.",
    "无法立即同步，请刷新后重试。": "Could not sync now. Refresh and try again.",
    "请至少选择一个要共享的账号。": "Select at least one account to share.",
    "无法保存账号同步设置，请刷新账号后重试。": "Could not save account sync settings. Refresh accounts and try again.",
    "已清除共享账号。请保持同步开启，直到所有设备都同步过。": "Shared accounts cleared. Keep sync on until every device has synced.",
    "已提交立即同步。": "Sync now submitted.",
    "已保存账号同步设置。": "Account sync settings saved.",
    "企业": ({ compact }) => compact ? "Ent." : "Enterprise",
    " 企业": " Enterprise",
    "没有可共享的账号。请先在 Magpie 登录或添加 WorkBuddy API Key。": "No accounts to share. Sign in to WorkBuddy in Magpie or add a WorkBuddy API Key first.",
    "未启用": "Off",
    "无法读取同步设置": "Cannot read sync settings",
    "等候主机发布": "Waiting for the master to publish",
    "主机发布后，本机会自动接收账号。": "After the master publishes, this device receives accounts automatically.",
    "正在等候发布": "Waiting to publish",
    "已发布 {count} 个账号": ({ count }) => count === 1 ? "Published 1 account" : `Published ${count} accounts`,
    "已接收 {count} 个账号": ({ count }) => count === 1 ? "Received 1 account" : `Received ${count} accounts`,
    "，跳过 {count} 个": ({ count }) => count === 1 ? ", skipped 1" : `, skipped ${count}`,
    "已在本机登录的账号未被覆盖。": "Accounts signed in on this device were not overwritten.",
    "主机已清除共享": "The master cleared sharing",
    "本机已移除由同步导入的账号。": "This device removed the accounts imported by sync.",
    "已清除共享": "Sharing cleared",
    "从机会在下次同步时移除导入的账号。保持同步开启，直到所有设备都同步过，再关闭同步。": "Followers remove imported accounts on their next sync. Keep sync on until every device has synced, then turn sync off.",
    "未配置可用的同步存储": "No usable sync storage configured",
    "请在 Magpie 的同步设置中检查 GitHub、WebDAV 或 S3 和同步口令。": "Check GitHub, WebDAV or S3 and the sync passphrase in Magpie's sync settings.",
    "找不到要共享的账号": "Shared accounts not found",
    "请检查主机登录状态，或重新选择共享账号。": "Check the master's sign-in status or select shared accounts again.",
    "已有其他主机": "Another master is active",
    "请先在原主机关闭同步，等候旧主机停止发布后再试。": "Turn off sync on the original master and wait for it to stop publishing before retrying.",
    "同步失败": "Sync failed",
    "请检查 Magpie 的同步配置、存储权限与网络；本机会重试。": "Check Magpie's sync configuration, storage permissions and network; this device will retry.",
    "正在清除共享…": "Clearing sharing…",
    "还没收到 Magpie 的清除结果，可以重试。": "No clear result from Magpie yet; you can retry.",
    "正在请求同步…": "Requesting a sync…",
    "还没收到 Magpie 的同步结果，可以重试。": "No sync result from Magpie yet; you can retry.",
    "还没收到 Magpie 的保存结果，可以重试。": "No save result from Magpie yet; you can retry.",
    "正在保存…": "Saving…",
    "时间「{time}」不对，应为 HH:MM，例如 09:00": "Time “{time}” is not valid; use HH:MM, for example 09:00",
    "国际版代理需要 http:// 或 https:// 地址，或留空 / direct": "The International proxy needs an http:// or https:// address, or leave it empty / direct",
    "请先确认上一次请求的状态": "Confirm the status of the previous request first",
    "Magpie 没有响应": "Magpie did not respond",
    "读取超时": "Read timed out",
    "没有读到 Magpie 设置，本次未写入请求": "Could not read Magpie settings; no request was written",
    "请先确认上一次设置保存的结果": "Confirm the result of the previous settings save first",
    "未能确认写入结果，请先核对状态": "Could not confirm the write result; check the status first",
    "网页会话（每日活跃奖励）": "Web session (daily activity reward)",
    "还没有读到后台状态，请稍等再试": "Backend status has not loaded yet; try again in a moment",
    "当前已勾选 {count} 个账号，立即执行将只针对这些账号。": "Selected accounts: {count}. Run now targets only these accounts.",
    "将作用于全部已启用账号；可在「定时与记录」勾选指定账号。": "Applies to all enabled accounts; select accounts on the Schedule & Logs page to limit a run.",
    "选择 {name}": "Select {name}",
    "无个人成长奖励": "No personal growth rewards",
    "复用 Magpie 登录": "Uses Magpie sign-in",
    "停用": "Disable",
    "启用": "Enable",
    "正在读取…": "Reading…",
    "已保存": "Saved",
    "还没有读到后台设置，请稍等再试": "Backend settings have not loaded yet; try again in a moment",
    "余额更新于 {time}": "Balance updated {time}",
    "余额待手动刷新": "Balance not refreshed yet",
    "后台还没有启动": "Backend has not started yet",
    "后台还没有启动，暂时不能操作": "Backend has not started yet; actions are unavailable",
    "后台尚未完成升级": "Backend has not finished upgrading",
    "正在刷新…": "Refreshing…",
    " · 后台服务可能未运行": " · the backend service may not be running",
    "后台不可用，暂时读不到账号和余额。": "Backend is unavailable; accounts and balances cannot be read right now.",
    "没有国内账号。请先在 Magpie 登录 WorkBuddy 国内版。": "No China accounts. Sign in to WorkBuddy China in Magpie first.",
    "正在读取余额与旅行状态…": "Reading balances and travel status…",
    "{when} 查到这个模型算力不足在排队：第 {position} 位{queue}，预计 {until} 排到。企业账号也一样，可以先换别的模型": ({ when, position, queue, until }) => `This model was queued for insufficient capacity at ${when}: position ${position}${queue}, estimated to get a slot by ${until}. Enterprise accounts are the same; you can switch to another model for now.`,
    "（队列 {size}）": ({ size }) => ` (queue ${size})`,
    "明天 {time}": "Tomorrow {time}",
    "{days} 天后": ({ days }) => days === 1 ? "Tomorrow" : `In ${days} days`,
    "重置": "resets",
    "作废": "expires",
    "看板": "Board",
    "用量": "Usage",
    "账号与健康": "Accounts & health",
    "任务": "Tasks",
    "定时与记录": "Schedule & Logs",
    "模型": "Models",
    "列表": "List",
    "圆环": "Rings",
    "小组件": "Widgets",
    "还没有猫": "No Buddy yet",
    "执行成长任务时会领养首只猫": "A first Buddy is adopted when growth tasks run",
    "已归来，待领奖": "Back, reward waiting",
    "{location}结束，下一次「猫猫旅行」会领取{reward}": ({ location, reward }) => `${location} finished; the next Buddy travel run will claim ${reward}`,
    "旅行": "Trip",
    " {reward} 积分": ({ reward }) => ` ${reward} credits`,
    "奖励": "the reward",
    "在{location}": ({ location }) => `At ${location}`,
    "路上": "traveling",
    "约 {time} 归来": "Back around {time}",
    "今日已旅行": "Traveled today",
    "明天的第一次定时会再出发": "The first scheduled run tomorrow sends a Buddy out again",
    "在家": "At home",
    "下一次「猫猫旅行」会派出": "The next Buddy travel run sends a Buddy out",
    "未知": "Unknown",
    "连续签到 {days} 天": ({ days }) => `${days}-day check-in streak`,
    "加油站连签 {days} 天": ({ days }) => `${days}-day Buddy Station streak`,
    "Magpie 官方插件": "Magpie's official plugin",
    "Magpie 官方 WorkBuddy 插件": "Magpie's official WorkBuddy plugin",
    "WorkBuddy AI · 每日签到": "WorkBuddy AI · Daily check-in",
    "每日签到": "Daily check-in",
    "来自上游签到": "From upstream check-in",
    "{time} 由 Magpie 签到": "Checked in by Magpie at {time}",
    "已签到{credit}": "Checked in{credit}",
    "签到中": "Checking in",
    "未签到": "Not checked in",
    "Magpie 开着时会在当天自动签到": "Checks in automatically during the day while Magpie is running",
    "活动未开放": "No active check-in event",
    "Buddy 加油站当前没有签到活动": "Buddy Station has no check-in event right now",
    "自动签到未开启": "Auto check-in is off",
    "请在 {plugin}中开启「{setting}」。": "Turn on “{setting}” in {plugin}.",
    "请在 {plugin}的「{setting}」中开启此账号。": "Enable this account under “{setting}” in {plugin}.",
    "今天没签上": "Missed today's check-in",
    "签到时账号今天还没活跃，Magpie 今天不会再试": "The account was not active yet at check-in time; Magpie will not try again today",
    "需在客户端签到": "Check in from the client",
    "WorkBuddy 不接受从 Magpie 给这个账号签到": "WorkBuddy does not accept check-in from Magpie for this account",
    "签到失败": "Check-in failed",
    "请在 {plugin}中查看原因。": "Check the reason in {plugin}.",
    "今日到账 +{credit}": "Received today +{credit}",
    "{time} 到账；奖励在活跃后的次日凌晨发放": "Credited at {time}; rewards are paid in the early morning after activity",
    "国际版定时已暂停": "International schedule is paused",
    "网页会话已关闭，需要在 workbuddy.ai 网页端自己完成一次对话": "Web sessions are off; complete a chat on the workbuddy.ai website yourself",
    "奖励在活跃后的次日凌晨发放，通常 02:00 到 07:00 到账": "Rewards are paid in the early morning after activity, usually between 02:00 and 07:00",
    "今日未到账": "Not received today",
    "；上次 {time} +{credit}": "; last {time} +{credit}",
    "{date}：{credit} 积分，{count} 次": "{date}: {credit} credits, {count} requests",
    "活跃 · 旅行 · 福利": "Activity · travel · rewards",
    "补领清扫": "Claim-only sweep",
    "夜猫子": "Night-owl",
    "活跃 · 福利": "Activity · rewards",
    "网页会话": "Web session",
    "完成": "Done",
    "部分失败": "Partial failure",
    "失败": "Failed",
    "稍后重试": "Retry later",
    "执行中": "Running",
    "排队中": "Queued",
    "中断": "Interrupted",
    "已停止": "Stopped",
    "已跳过": "Skipped",
    "待执行": "Upcoming",
    "等待补跑": "Waiting to catch up",
    "已错过": "Missed",
    "运行中": "Running",
    "已暂停": "Paused",
    "{name}定时": "{name} schedule",
    "暂停{name}的定时，手动执行不受影响": ({ name }) => `Pause the ${name} schedule; manual runs still work`,
    "开启{name}的定时": ({ name }) => `Turn on the ${name} schedule`,
    "今日定时": "Today's schedule",
    "从机不运行定时": "Followers do not run schedules",
    "账号同步未确认主机，定时已暂停": "Account sync has not confirmed a master; schedules are paused",
    "下一次 {time} {kind}": "Next {time} {kind}",
    "今天的时段都已过": "All of today's slots have passed",
    "调整时段与错开": "Adjust times and offset",
    "今日定时 · 每天 {count} 次": ({ count }) => count === 1 ? "Today's schedule · once a day" : `Today's schedule · ${count} times a day`,
    "下一次": "Next",
    "本时段已执行 {count} 次，最多 3 次（含首次）": "This slot has run {count} times; up to 3 attempts including the first",
    "设定 {set}，今天 {run} 执行": "Set for {set}; runs today at {run}",
    "时段在「设置」里调整，每类最多 24 个；{spread}电脑睡眠时不执行，唤醒后补跑当天已到点的时段。": "Adjust times in Settings, up to 24 per kind; {spread}slots do not run while the computer sleeps, and due slots run after it wakes.",
    "每个时段在设定时间前后 {minutes} 分钟内随机执行，每天不同；": ({ minutes }) => `each slot runs at a random time within ${minutes} minutes of its set time, different every day; `,
    "历史用量": "Usage history",
    "打开 GitHub": "Open GitHub",
    "暂停任务": "Pause tasks",
    "恢复任务": "Resume tasks",
    "执行单任务": "Run one task",
    "开盲盒": "Open blind box",
    "领取补偿": "Claim compensation",
    "夜猫子任务": "Night-owl task",
    "查询状态": "Check status",
    "刷新余额": "Refresh",
    "添加国内版账号": "Add China account",
    "添加国际版账号": "Add International account",
    "重新登录": "Sign in again",
    "暂停国内版定时": "Pause China schedule",
    "开启国内版定时": "Turn on China schedule",
    "开启国际版定时": "Turn on International schedule",
    "暂停国际版定时": "Pause International schedule",
    "重试失败任务": "Retry failed tasks",
    "停止执行": "Stop run",
    "国际版网页会话": "WorkBuddy AI web session",
    "全部任务": "All tasks",
    "全部": "All",
    "对话": "Chat",
    "系统": "System",
    "混合": "Mixed",
    "已提交": "Submitted",
    "任务设置": "Task settings",
    "账号并发": "Account concurrency",
    "同时处理几个账号，默认 1": "How many accounts to process at once; default 1",
    "旅行后自动开盲盒": "Open blind boxes after travel automatically",
    "消耗成长能量，默认关闭": "Spends growth energy; off by default",
    "补偿先查后领": "Check compensation before claiming",
    "查询失败单独提示，剩 48 小时标红": "Failed checks are shown separately; turns red with 48 hours left",
    "列表 {seconds} 秒 · 展示进度 {hours} 小时": "List {seconds}s · shown progress {hours}h",
    "任务列表（秒）": "Task list (seconds)",
    "展示进度（小时）": "Shown progress (hours)",
    "读取失败时展示缓存进度并标记时间；执行任务仍查询实时进度。设为 0 关闭。": "When reading fails, cached progress is shown with its time; running tasks still read live progress. Set to 0 to turn off.",
    "保存缓存设置": "Save cache settings",
    "请检查缓存时长": "Check the cache durations",
    "成功 {ok} / 失败 {failed}{skipped}": ({ ok, failed, skipped }) => `Succeeded ${ok} / failed ${failed}${skipped}`,
    " / 跳过 {count}": ({ count }) => ` / skipped ${count}`,
    "{count} 个账号": ({ count }) => count === 1 ? "1 account" : `${count} accounts`,
    "定时第 {attempt}/3 次执行 · 失败后至少等待 15 分钟补跑": "Scheduled attempt {attempt}/3 · retries wait at least 15 minutes after a failure",
    "本次由失败记录手动重试": "Manually retried from a failed record",
    "请求重试明细": "Retry details",
    "账号": "Account",
    "{name} · {kind}": "{name} · {kind}",
    "首次请求": "First request",
    "重试 {n}/2": "Retry {n}/2",
    "任务请求": "Task request",
    " · 等待 {seconds} 秒后重试": ({ seconds }) => ` · retry after waiting ${seconds}s`,
    " · 本次请求停止重试": " · retries stopped for this request",
    " · 请求已恢复": " · request recovered",
    "等待空闲账号槽位…": "Waiting for a free account slot…",
    "暂无执行明细": "No run details yet",
    "现在重试": "Retry now",
    "恢复": "Resume",
    "暂停": "Pause",
    "{action} {name} 任务": "{action} {name} tasks",
    "任务队列进度": "Task queue progress",
    "并发上限 {count}": "Concurrency limit {count}",
    "只读看板": "Read-only dashboard",
    "空闲": "Idle",
    "任务暂停，看板继续更新": "Tasks paused; the dashboard keeps updating",
    "请求退避 · {seconds} 秒后重试": ({ seconds }) => `Request backoff · retry in ${seconds}s`,
    "等待槽位 #{position}": "Waiting for slot #{position}",
    "等待下一次执行": "Waiting for the next run",
    "{name} 本轮动作 {done}/{total}": "{name} current run actions {done}/{total}",
    "本轮动作 {done}/{total}": "Current run actions {done}/{total}",
    "还没有读取到账号": "No accounts loaded yet",
    "需要关注的失败": "Failures needing attention",
    "当前没有待处理的失败": "No failures need attention right now",
    "日志频道": "Log channel",
    "仅看失败": "Failures only",
    "没有符合条件的失败记录": "No matching failed records",
    "暂无记录": "No records yet",
    "队列": "Queue",
    "执行记录": "Run history",
    "日志": "Logs",
    "定时与记录视图": "Schedule & Logs view",
    "国内版运行中": "China running",
    "国内版已暂停": "China paused",
    "国际版运行中": "International running",
    "国际版已暂停": "International paused",
    "今日时段已执行完": "Today's slots are done",
    "查看全部 {count} 个时段与执行记录 →": ({ count }) => count === 1 ? "View the 1 slot and run history →" : `View all ${count} slots and run history →`,
    "关闭登录提示": "Dismiss sign-in notice",
    "企业账号": "Enterprise account",
    "国际个人": "International personal",
    "国内个人": "China personal",
    "{name}（{kind}）": "{name} ({kind})",
    "所选账号": "the selected account",
    "正在等待 {target} 重新登录。{hint}": "Waiting for {target} to sign in again. {hint}",
    "请将登录地址复制到对应账号的浏览器或无痕窗口。": "Copy the sign-in address into the browser or private window for that account.",
    "请在 Magpie 打开的浏览器中完成登录。": "Complete sign-in in the browser Magpie opened.",
    "登录地址：{url}": "Sign-in address: {url}",
    "已确认新的登录凭据，正在更新看板。": "New sign-in credentials confirmed; updating the dashboard.",
    "已保存新凭据，但登录状态尚未确认，请刷新看板。": "New credentials saved, but sign-in is not confirmed yet; refresh the dashboard.",
    "登录状态已恢复，看板已更新。": "Sign-in recovered and the dashboard is updated.",
    "新凭据仍显示登录失效，请重新登录或检查 Magpie 供应商页。": "The new credentials still show sign-in expired; sign in again or check Magpie's provider page.",
    "{target}：{note}": "{target}: {note}",
    "{target}：重新登录未完成：{reason}": "{target}: sign-in did not finish: {reason}",
    "未知原因": "unknown reason",
    "正在等待{service} 登录：请在打开的浏览器页面里完成登录，10 分钟内有效。登录由 Magpie 的 WorkBuddy 插件完成并保存。": ({ service }) => `Waiting for ${service} sign-in: complete sign-in in the browser page that opened, valid for 10 minutes. Sign-in is completed and saved by Magpie's WorkBuddy plugin.`,
    "国际版 WorkBuddy AI": "International WorkBuddy AI",
    "国内版 WorkBuddy": "China WorkBuddy",
    "没有自动打开的话，把这个地址复制到浏览器：{url}": "If it did not open automatically, copy this address into your browser: {url}",
    "登录完成，账号会在看板刷新后出现；同一账号重新登录会替换原来的登录。": "Sign-in complete; the account appears after the dashboard refreshes. Signing in again to the same account replaces the previous sign-in.",
    "登录没有完成：{reason}": "Sign-in did not finish: {reason}",
    "{name} {credits} 积分 · {expiry}": "{name} {credits} credits · {expiry}",
    "{time} 起{action}": ({ time, action }) => action === "resets" ? `resets after ${time}` : `expires after ${time}`,
    "{time} {action}": ({ time, action }) => action === "resets" ? `resets ${time}` : `expires ${time}`,
    "长期有效": "No expiry",
    "网络/代理连续失败，自动任务暂停至 {time}": "Network/proxy failed repeatedly; automatic tasks are paused until {time}",
    "自动重试已暂停，手动执行仍可用": "Automatic retries are paused; manual runs still work",
    "连续网络错误后暂停定时任务，避免整轮卡在超时；修好代理或网络后可以手动执行确认恢复": "Scheduled tasks pause after repeated network errors so a whole run does not stall on timeouts; after fixing the proxy or network, run manually to confirm recovery",
    "{name} 获得实物奖「{prize}」": "{name} won the physical prize “{prize}”",
    "{name}：账号被上游限制，自动任务今天已暂停": "{name}: the account is restricted upstream; automatic tasks are paused for today",
    "请先在官方客户端确认账号状态": "Confirm the account status in the official client first",
    "识别到上游限制后，本插件今天不再自动执行这个账号，避免继续触发风控": "After detecting an upstream restriction, this plugin stops running this account automatically for today to avoid triggering risk controls",
    "{name}：国际版网页会话今天已暂停": "{name}: WorkBuddy AI web sessions are paused for today",
    "缺 CODEBUDDY_API_KEY，免费账号无法提供；不想看到可在设置关掉「每天跑一次网页会话」": "CODEBUDDY_API_KEY is missing and free accounts cannot provide it; turn off “Run one WorkBuddy AI web session per day” in Settings to hide this",
    "缺少 CODEBUDDY_API_KEY": "CODEBUDDY_API_KEY is missing",
    "{reason}；修好 Key 或代理后可在「立即执行」里手动重试": ({ reason }) => `${reason}; after fixing the key or proxy, retry manually from Run now`,
    "{name}：任务「{title}」{when}截止": ({ name, title, when }) => `${name}: task “${title}” due ${when}`,
    "+{credits} 积分": ({ credits }) => `+${credits} credits`,
    "{name}：官方补偿 {credits} 积分待领": "{name}: official compensation of {credits} credits waiting",
    "{name}：{label}读取失败": "{name}: failed to read {label}",
    "{name}：{part}读取失败": "{name}: failed to read {part}",
    "{name}：{note}": "{name}: {note}",
    "{name} 的登录已过期": "{name} sign-in has expired",
    "请在 Magpie「供应商」确认登录状态": "Check the sign-in status under Providers in Magpie",
    "{realm}{label}": ({ realm, label }) => `${realm}: ${label}`,
    "{name}：{label}": "{name}: {label}",
    "{model} 额度已用完（{names}）": "{model} quota used up ({names})",
    "{when} 起陆续恢复": "recovers gradually from {when}",
    "{when} 起陆续恢复（{names}）": "recovers gradually from {when} ({names})",
    "{when} 恢复": "recovers {when}",
    "{when} 恢复（{names}）": "recovers {when} ({names})",
    "这个模型的额度用完了，到点前可以换别的模型": "This model's quota is used up; use another model until it resets",
    "重置时间未知": "Reset time unknown",
    "重置时间未知（{names}）": "Reset time unknown ({names})",
    "{model} 排队中（{names}）": "{model} queued ({names})",
    "预计 {when} 排到": "Estimated slot {when}",
    "{name}还剩 {credits} 积分，用不完会清零": "{name} has {credits} credits left; unused credits reset to zero",
    "{credits} 积分（{name}）10 天内分 {days} 天作废": "{credits} credits ({name}) expire over {days} days within 10 days",
    "{credits} 积分（{name}）将作废": "{credits} credits ({name}) will expire",
    "最早 {time} · {credits} 积分": "Earliest {time} · {credits} credits",
    " 重置": " resets",
    "「{title}」{kind}": "“{title}” {kind}",
    "需在国际版客户端完成": "must be done in the International client",
    "需手动完成": "must be done manually",
    "{date} 截止": "due {date}",
    "没有需要你处理的事": "Nothing needs your attention",
    "请到成长中心填写收件信息": "Fill in shipping details in the Growth Center",
    "模型额度用完 {count} 个": ({ count }) => count === 1 ? "1 model quota used up" : `${count} model quotas used up`,
    "排队中 {count} 个": ({ count }) => count === 1 ? "1 queued" : `${count} queued`,
    "需要你处理": "Needs your attention",
    "其他提醒": "Other reminders",
    "{count} 件": ({ count }) => `${count} ${count === 1 ? "item" : "items"}`,
    "需处理 {count} 件": ({ count }) => `${count} to handle`,
    "限额/排队 {count} 项": ({ count }) => `${count} quota/queue items`,
    "提醒 {count} 件": ({ count }) => `${count} reminders`,
    "待处理事件": "Pending items",
    "展开全部 {count} 条": ({ count }) => `Show all ${count}`,
    "收起": "Collapse",
    "模型额度": "Model quotas",
    "{count} 个模型有额度或排队记录": ({ count }) => count === 1 ? "1 model has a quota or queue record" : `${count} models have quota or queue records`,
    "未记录到额度耗尽或排队": "No quota exhaustion or queueing recorded",
    "查看记录": "View records",
    "监测说明": "How this is tracked",
    "额度已用完": "Quota used up",
    "第 {position} 位 · 预计 {when} 排到": "Position {position} · estimated slot {when}",
    "额度受限": "Quota limited",
    "依据真实请求拒绝和 Magpie 路由日志记录；未发现异常不代表已探测所有模型。": "Based on real request refusals and Magpie routing logs; finding no issues does not mean every model was probed.",
    "单项任务": "Single task",
    "Buddy 盲盒": "Buddy blind box",
    "官方补偿": "Official compensation",
    "状态查询": "Status check",
    "缓存": "Cache",
    "{names} · {state}": "{names} · {state}",
    "新凭据已保存，正在同步": "New credentials saved; syncing",
    "登录状态待确认，请刷新看板": "Sign-in is unconfirmed; refresh the dashboard",
    "服务器拒绝续期，请到 Magpie官方插件重新登录": "Server refused renewal; sign in again in Magpie's official plugin",
    "网络失败": "Network failure",
    "续期成功，但新登录未保存，请检查 Magpie": "Renewed, but the new sign-in was not saved; check Magpie",
    "登录可能已失效，请到 Magpie官方插件检查": "Sign-in may have expired; check Magpie's official plugin",
    "全部账号": "All accounts",
    "仅看异常": "Abnormal only",
    "国内": "CN",
    "国际": "Intl",
    "异常": "Alerts",
    "暂无账号": "No accounts",
    "暂无国内个人账号": "No China personal accounts",
    "暂无国际个人账号": "No International personal accounts",
    "暂无企业账号": "No enterprise accounts",
    "暂无异常账号": "No abnormal accounts",
    "正常": "Normal",
    "已停用": "Disabled",
    "任务已暂停": "Tasks paused",
    "登录已过期": "Sign-in expired",
    "登录待核验": "Sign-in unverified",
    "账号受限": "Account restricted",
    "请求退避": "Request backoff",
    "模型额度用完": "Model quota used up",
    "连续失败": "Repeated failures",
    "执行失败": "Run failed",
    "需留意": "Needs attention",
    "只读": "Read-only",
    "暂无": "None",
    "{label} · {seconds} 秒": "{label} · {seconds}s",
    "{label} · {count} 次": ({ label, count }) => count === 1 ? `${label} · 1 time` : `${label} · ${count} times`,
    "冷却 {seconds} 秒 · ": ({ seconds }) => `cooldown ${seconds}s · `,
    "下次 {time}": "Next {time}",
    "仅刷新看板": "Dashboard refresh only",
    "暂停期间不执行": "Not run while paused",
    "等待下一次定时": "Waiting for the next schedule",
    "最近成功 {time}{failures}": "Last success {time}{failures}",
    " · 失败 {count} 次": ({ count }) => count === 1 ? " · 1 failure" : ` · ${count} failures`,
    "恢复账号": "Resume account",
    "停用账号": "Disable account",
    "积分读取失败": "Failed to read credits",
    "{amount} 积分": "{amount} credits",
    "{name} · 诊断与积分": "{name} · Diagnostics and credits",
    "{balance} · 连续失败 {count} 次 · {expiry}": ({ balance, count, expiry }) => `${balance} · ${count === 1 ? "1 consecutive failure" : `${count} consecutive failures`} · ${expiry}`,
    "重试失败操作": "Retry failed actions",
    "近期没有记录到失败重试。": "No failed retries recorded recently.",
    "点击账号名称展开诊断与最近失败重试链；勾选后批量操作。": "Click an account name to expand diagnostics and the latest failed retry chain; select accounts for batch actions.",
    "当前页面不支持刷新余额": "This page cannot refresh balances",
    "暂停账号任务": "Pause tasks",
    "所选账号没有可暂停的个人任务": "None of the selected accounts has a pausable personal task",
    "取消选择": "Deselect",
    "账号批量操作": "Batch account actions",
    "最近一笔积分 {time} {action}": ({ time, action }) => `Next credit package ${action} ${time}`,
    "暂无可计算的积分到期日": "No credit expiry date available",
    "正在同步…": "Syncing…",
    "待核验": "Unverified",
    "重新登录 {name}（{kind}）": "Sign in again: {name} ({kind})",
    "选择重新登录方式": "Choose how to sign in again",
    "通过 WorkBuddy 插件登录": "Sign in through the WorkBuddy plugin",
    "手动打开登录地址": "Open the sign-in address manually",
    "推荐": "Recommended",
    "正在提交重新登录…": "Submitting sign-in request…",
    "已提交重新登录，请查看登录状态。": "Sign-in request submitted; check the sign-in status.",
    "未能确认登录请求，请检查 Magpie 供应商页。": "Could not confirm the sign-in request; check Magpie's provider page.",
    "查看各号的健康状态与下一次定时。停用后只暂停任务，看板继续更新。": "See each account's health and next scheduled run. Disabling only pauses tasks; the dashboard keeps updating.",
    "账号范围": "Account scope",
    "{scope} {count} 个账号": ({ scope, count }) => count === 1 ? `${scope}: 1 account` : `${scope}: ${count} accounts`,
    "已选 {count} 个账号": ({ count }) => count === 1 ? "1 account selected" : `${count} accounts selected`,
    "账号健康表": "Account health table",
    "选择当前筛选的全部账号": "Select all accounts in the current filter",
    "健康状态 · 下次定时": "Health · next run",
    "移到上面": "Move to top",
    " 个人积分 · {count} 个账号": ({ count }) => count === 1 ? " personal credits · 1 account" : ` personal credits · ${count} accounts`,
    "{count} 个企业账号 · 额度单独列示": ({ count }) => count === 1 ? "1 enterprise account · allowance listed separately" : `${count} enterprise accounts · allowance listed separately`,
    "今日全部完成": "All done today",
    "今日 {done}/{total} 完成": "Today {done}/{total} done",
    "成长 {claimed}/{total}": "Growth {claimed}/{total}",
    "每日奖励 {status}": "Daily reward: {status}",
    "每日奖励 {got}/{total} 今日到账": "Daily rewards {got}/{total} received today",
    "近 7 天 {credits}": "Last 7 days {credits}",
    "查看用量统计 →": "View usage stats →",
    "积分流水 · 近 7 天": "Credits ledger · last 7 days",
    "获得 +{gained} · 用掉 {used}": "Gained +{gained} · spent {used}",
    "近 7 天没有新到账的积分": "No new credits in the last 7 days",
    "来源未确认": "Source unconfirmed",
    "已用完": "Used up",
    "余 {left} · {date} 作废": "{left} left · expires {date}",
    "余 {left}": "{left} left",
    "扣分明细 · 近 7 天（企业团队）": "Deductions · last 7 days (enterprise team)",
    "扣分明细 · 近 7 天": "Deductions · last 7 days",
    "{credits} 积分 · 本账号 {count} 次请求": "{credits} credits · {count} requests from this account",
    "{count} 次扣分{free}": ({ count, free }) => `${count} charged requests${free}`,
    " · 另有 {count} 次免费": ({ count }) => ` · plus ${count} free`,
    "近 7 天没有扣分的请求": "No charged requests in the last 7 days",
    "{credits} 积分": "{credits} credits",
    "企业团队": "Enterprise team",
    "本账号 {count} 次": "{count} from this account",
    "{date} 企业额度合计 {credits} 积分{requests}": "{date} team allowance total {credits} credits{requests}",
    "；本账号 {count} 次请求": "; {count} requests from this account",
    "企业额度由团队共用，按天合计来自企业用量接口；本账号请求只占其中一部分。": "Enterprise allowance is shared by the team; daily totals come from the team usage API, and this account's requests are only part of it.",
    "本账号请求明细（{count} 条）": "This account's requests ({count})",
    "再显示 {count} 条": "Show {count} more",
    "只保留最近 {count} 条；更早的计入上面的合计": "Only the latest {count} are kept; earlier ones are included in the totals above",
    "{name} {credits} 积分 · {details}": "{name} {credits} credits · {details}",
    "今天": "Today",
    "积分作废时间线 · 圆点越大积分越多": "Credit expiry timeline · larger dots mean more credits",
    "长期有效：{items}": "No expiry: {items}",
    "积分包": "Credit packages",
    "{when}起陆续{action}": ({ when, action }) => action === "resets" ? `resets in batches from ${when}` : `expires in batches from ${when}`,
    "其中 {credits} 积分 10 天内{action}": ({ credits, action }) => `including ${credits} credits that ${action === "resets" ? "reset" : "expire"} within 10 days`,
    "本月企业额度已用完": "This month's enterprise allowance is used up",
    "没有企业额度": "No enterprise allowance",
    "没有可用积分包": "No usable credit packages",
    "近 7 天用量": "Usage · last 7 days",
    "{credits} 积分 · 企业团队合计": "{credits} credits · enterprise team total",
    "{credits} 积分 · {count} 次": "{credits} credits · {count} requests",
    "本账号模型：": "Models for this account: ",
    "{model} 排队中": "{model} queued",
    "第 {position} 位 · 预计 {when}": "Position {position} · estimated {when}",
    "{model} 额度已用完": "{model} quota used up",
    "{time} 恢复；在那之前可以换别的模型": "Recovers at {time}; use another model until then",
    "Buddy 加油站": "Buddy Station",
    "每日活跃奖励": "Daily activity reward",
    "成长": "Growth",
    "连登 {days} 天": "{days}-day streak",
    "任务 {claimed}/{total}": "Tasks {claimed}/{total}",
    "能量 {value}": "Energy {value}",
    "Buddy {count}{top}": "Buddy {count}{top}",
    "（含 {rarity}）": " (incl. {rarity})",
    "抽奖 {count}": "Draws {count}",
    "补签卡 {count}": "Make-up cards {count}",
    "成长计划连登 {days} 天": "Growth plan streak {days} days",
    "再连登 {remaining} 天到 {days} 天档：{reward}": "Stay active {remaining} more days to reach the {days}-day tier: {reward}",
    "+{energy} 能量": "+{energy} energy",
    "可领奖": "Claimable",
    "定时会完成": "Done by schedule",
    "需手动": "Manual",
    "未解锁": "Locked",
    "{time} 解锁": "Unlocks {time}",
    "活动": "Campaigns",
    "读取失败": "Failed to read",
    "已领取": "Claimed",
    "{claimed}/{total} 已领": "{claimed}/{total} claimed",
    "Buddy travel": "Buddy travel",
    "{realm}今日获得": "{realm} earned today",
    "{count} 个账号积分未更新": ({ count }) => count === 1 ? "1 account credits not updated" : `${count} accounts' credits not updated`,
    "积分流水未更新": "Credits ledger not updated",
    "今日获得": "Earned today",
    "不含企业": "Excluding enterprise",
    "积分": "credits",
    "按来源筛选今日获得": "Filter today's earnings by source",
    "今日暂无新到账积分": "No new credits today",
    "{realm}今日获得 {amount}": "{realm} earned today {amount}",
    "{count} 个个人账号 · 不含企业额度": ({ count }) => count === 1 ? "1 personal account · excluding enterprise allowance" : `${count} personal accounts · excluding enterprise allowance`,
    "{label} · 清除筛选": "{label} · Clear filter",
    "按模块查看今日获得": "View today's earnings by module",
    "{label} {value}（{pct}）": "{label} {value} ({pct})",
    "近 7 天消耗": "7-day spend",
    "今日消耗": "Spent today",
    "昨日消耗": "Spent yest.",
    "{date} 消耗": "{date} spend",
    "日均 {amount}": "Daily average {amount}",
    "用量暂未更新": "Usage not updated yet",
    "没有个人账号": "No personal accounts",
    " · {count} 个记录不全": "; {count} incomplete",
    "企业 {amount} · 单列": "Enterprise {amount} · listed separately",
    "近 7 天趋势": "7-day trend",
    "{label}近 7 天消耗趋势": ({ label }) => `${label} 7-day spending trend`,
    "{date}：{value}": "{date}: {value}",
    "暂未更新": "Not updated yet",
    "今": "Today",
    "昨": "Yest",
    "{label}收支与 7 天趋势": ({ label }) => `${label} income, spending and 7-day trend`,
    "今日": "Today",
    "昨日": "Yesterday",
    "近 7 天": "Last 7 days",
    "消耗日期：{name}": "Spending date: {name}",
    "‹ 时间范围": "‹ Date range",
    " · 今日": " · Today",
    " · 昨日": " · Yesterday",
    "按日": "By day",
    "显示方式：{label}": "View: {label}",
    "选中项": "Selected",
    "{name} · 账号详情": "{name} · Account details",
    "企业{monthly}": "Enterprise{monthly}",
    " · 每月 {credits} 积分": " · {credits} credits per month",
    "{kind}{streak}{checked}{off}": "{kind}{streak}{checked}{off}",
    " · 连登 {days} 天": " · {days}-day streak",
    " · 自动任务已关闭": " · automatic tasks off",
    "待手动刷新": "Not refreshed yet",
    "没有积分包": "No credit packages",
    "今日活跃{active}{trip} · 成长任务 {tasks}": "Active today {active}{trip} · Growth tasks {tasks}",
    " · 猫猫旅行 {percent}%": " · Buddy travel {percent}%",
    "企业额度不计入": "Enterprise allowance excluded",
    "{source} {value} 积分": "{source} {value} credits",
    "{label}{team}：{value}": "{label}{team}: {value}",
    "（企业团队）": " (enterprise team)",
    "{source} {value}": "{source} {value}",
    "积分 · 按作废先后": "Credits · order of expiry",
    "今日 · {source}": "Today · {source}",
    "恢复默认顺序": "Restore default order",
    "按{label}从高到低排序": "Sort by {label}, high to low",
    "今日 · 7 天": "Today · 7 days",
    "圆环由外到内：今日活跃、猫猫旅行、成长任务。积分条：红 = 2 天内作废，橙 = 10 天内，浅色 = 长期有效。": "Rings from outer to inner: active today, Buddy travel, growth tasks. Credit bar: red = expires within 2 days, orange = within 10 days, light = no expiry.",
    "选择账号": "Select account",
    "{credits} 积分{monthly}": ({ credits, monthly }) => `${credits} credits${monthly}`,
    " / 每月 {credits}": " / {credits} per month",
    "今日完成 {done}/{total}": "Today {done}/{total} done",
    "近 7 天 {credits} 积分": "Last 7 days {credits} credits",
    "今天还没活跃": "Not active yet today",
    "待处理": "To do",
    " · +{credits} 积分": " · +{credits} credits",
    "{credits} 积分{top}": "{credits} credits{top}",
    "/ {credits} 积分": "/ {credits} credits",
    "Buddy {count}": "Buddy {count}",
    "再 {remaining} 天到 {days} 天档": "{remaining} more days to the {days}-day tier",
    "即将作废": "Expiring soon",
    "明天": "1 day",
    "{days} 天": "{days}d",
    "{credits} 积分 · {date}{reset}": "{credits} credits · {date}{reset}",
    "无": "None",
    "没有会作废的积分": "No credits expiring",
    "{done}/{total} 完成": "{done}/{total} done",
    "签到 {signed}/{total}": "Check-in {signed}/{total}",
    "外环活跃 · 中环旅行 · 内环任务": "Outer ring active · middle ring travel · inner ring tasks",
    "猫猫": "Buddies",
    "{count} 只{state}": ({ count, state }) => `${count} ${state.toLowerCase()}`,
    "{count} 只在旅行": ({ count }) => count === 1 ? "1 traveling" : `${count} traveling`,
    "{count} 只猫": ({ count }) => count === 1 ? "1 Buddy" : `${count} Buddies`,
    "处理 ›": "Handle ›",
    "能量": "Energy",
    "Buddy {buddies} 只 · 抽奖 {draws} 次{accounts}": "Buddy {buddies} · Draws {draws}{accounts}",
    " · {count} 个号": ({ count }) => count === 1 ? " · 1 account" : ` · ${count} accounts`,
    "个人可用积分 · 企业额度另列": "Personal usable credits · enterprise allowance listed separately",
    "{name}：{state}": "{name}: {state}",
    "今日获得 {value}": "Earned today {value}",
    "{name} {date}：{credits} 积分": "{name} {date}: {credits} credits",
    "成长任务": "Growth tasks",
    "{accounts} 个国内账号合计，每个账号 {counts} 个任务": ({ accounts, counts }) => `Total of ${accounts} China accounts, ${counts} tasks each`,
    "需手动{count}": "Manual{count}",
    "待拿 {credits} 积分，定时会完成": "{credits} credits pending, completed by schedule",
    "当前任务全部已领奖": "All current tasks claimed",
    "连登 {days} 天 · 再 {remaining} 天到 {target} 天档{credit}": "{days}-day streak · {remaining} more days to the {target}-day tier{credit}",
    " (+{credits} 积分)": " (+{credits} credits)",
    "前往任务中心处理 →": "Go to Task Center →",
    "已截止": "Ended",
    "剩余 {hours} 小时": "{hours} hours left",
    "剩余 {days} 天": "{days} days left",
    "拖动排序：{label}": "Drag to reorder: {label}",
    "拖动排序 · Alt+方向键移动": "Drag to reorder · Alt+arrow keys to move",
    "暂无待领取": "Nothing to claim",
    "全部领取": "Claim all",
    "补偿状态尚未读取": "Compensation status not loaded yet",
    "补偿查询失败 · {error}": "Compensation lookup failed · {error}",
    "重新查询": "Check again",
    "官方补偿 +{credits} 积分{suffix}": "Official compensation +{credits} credits{suffix}",
    "领取": "Claim",
    "官方补偿已领取": "Official compensation claimed",
    "当前没有补偿": "No compensation available",
    " Buddy 盲盒": "Buddy blind box",
    "旅行状态查询失败，暂不能开盒": "Could not read travel status; cannot open boxes yet",
    "猫猫正在旅行，暂不能开盒": "Buddy is traveling; cannot open boxes yet",
    "旅行奖励待领取，暂不能开盒": "Travel reward is waiting to be claimed; cannot open boxes yet",
    "旅行状态无法确认，暂不能开盒": "Travel status unconfirmed; cannot open boxes yet",
    "打开全部 · {count} 个": ({ count }) => count === 1 ? "Open all · 1 box" : `Open all · ${count} boxes`,
    "打开全部": "Open all",
    "盲盒配额尚未读取": "Blind box quota not loaded yet",
    "配额查询失败 · {error}": "Quota lookup failed · {error}",
    "能量 {energy} · {status}": "Energy {energy} · {status}",
    "可开 {count} 个": ({ count }) => `Can open ${count}`,
    "没有可开盲盒": "No boxes to open",
    "开 {count} 个": ({ count }) => count === 1 ? "Open 1" : `Open ${count}`,
    "旅行领奖后自动开盲盒": "Auto-open blind boxes after claiming travel rewards",
    "默认关闭，开启后会消耗成长能量": "Off by default; turning it on consumes growth energy",
    "版本筛选": "Realm filter",
    "版本筛选：{label} {count}": "Realm filter: {label} {count}",
    "共 {count} 个账号": ({ count }) => count === 1 ? "1 account" : `${count} accounts`,
    "国内版优先": "China first",
    "国际版优先": "International first",
    "{preferred} · 切换版别顺序": "{preferred} · Switch realm order",
    "切换显示方式": "Switch view",
    "官方配置没有列出推理档位": "Official config lists no reasoning levels",
    "固定": "Fixed",
    "可关": "Can turn off",
    "只有 {level} 一档": "Only {level}",
    "可选 {levels}{def}{off}": "Available: {levels}{def}{off}",
    "，默认 {level}": ", default {level}",
    "；可以关闭思考": "; thinking can be turned off",
    "；思考不能关闭": "; thinking cannot be turned off",
    "复制模型 ID {id}": "Copy model ID {id}",
    "已复制": "Copied",
    "按 {key} 复制": "Press {key} to copy",
    "默认": "Default",
    "至 {time}": "until {time}",
    "{plan} 计划不能用": "Not available on the {plan} plan",
    "随任务浮动": "Varies by task",
    "免费": "Free",
    "约 ": "approx. ",
    "推理档位": "Reasoning levels",
    "官方配置里的原生推理档位，加粗的是默认档": "Native reasoning levels from the official config; bold is the default",
    "模型 ID": "Model ID",
    "上下文": "Context",
    "倍率": "Rate",
    "Magpie 里没有登录 WorkBuddy 国际版（workbuddy-ai）。登录后这里会显示国际版模型和你的计划。": "WorkBuddy International (workbuddy-ai) is not signed in to Magpie. Sign in to see international models and your plan here.",
    "没有国内个人账号，国内版列表要用个人账号读取。": "No China personal account; the China model list needs a personal account.",
    "还没有读到国内版模型，看板刷新后显示。": "China models not loaded yet; they appear after the board refreshes.",
    "{where}模型读取失败：{error}": ({ where, error }) => `${where} models failed to load: ${error}`,
    "你现在能用": "Available to you",
    "{count} 个模型": ({ count }) => count === 1 ? "1 model" : `${count} models`,
    "全部 {count} 个": ({ count }) => `All ${count}`,
    "共 {total} 个，另外 {locked} 个是 Pro-only": ({ total, locked }) => `${total} total, ${locked} more are Pro-only`,
    "不开会员也能用；{count} 个高峰时会员优先": ({ count }) => `Usable without a paid plan; ${count} prioritize members at peak times`,
    "当前计划全部可用": "All available on your current plan",
    "{where}账号": ({ where }) => `${where} account`,
    "{plan} 计划": "{plan} plan",
    " · 升级 Pro 才能用全部": " · Upgrade to Pro for all models",
    "模型由企业配置决定，按企业额度扣": "Models are set by the enterprise config and draw from the enterprise allowance",
    "正在优惠": "On promotion",
    "没有": "None",
    "官方没有进行中的优惠": "No active official promotions",
    "最省积分": "Cheapest",
    "其次 {name} {rate}": "Next: {name} {rate}",
    "倍率是每次请求按基准扣积分的倍数：×0.5 扣一半，×2 扣两倍。点模型 ID 复制。": "The rate is the multiplier applied to the base credit charge per request: ×0.5 charges half, ×2 double. Click a model ID to copy it.",
    "企业账号读到的列表，只能用这里的模型。点模型 ID 复制。": "List read by the enterprise account; only these models are available. Click a model ID to copy it.",
    "个人账号读到的列表；企业账号的模型看「企业」。点模型 ID 复制。": "List read by the personal account; see \"Enterprise\" for enterprise models. Click a model ID to copy it.",
    "个人账号读到的列表；企业账号的模型由企业配置决定，可能不同。点模型 ID 复制。": "List read by personal accounts; enterprise models are set by the enterprise config and may differ. Click a model ID to copy it.",
    "{where}可用模型": ({ where }) => `${where} available models`,
    "企业可用模型": "Enterprise available models",
    "{plan} 用户可用模型": "Models available to {plan} users",
    "全部用户可用模型": "Models available to all users",
    "{title}：{count}": ({ title, count }) => `${title}: ${count}`,
    "没有匹配的模型": "No matching models",
    "{label} 模型": "{label} models",
    "{label} 模型：{count}": ({ label, count }) => `${label} models: ${count}`,
    "{plan} 账号请求这些模型会被 WorkBuddy 拒绝，选模型时跳过它们": "Requests for these models from a {plan} account are rejected by WorkBuddy; skip them when choosing a model",
    "读自 WorkBuddy 官方模型配置，与 WorkBuddy 客户端的模型列表一致 · {time} 更新 · 倍率与限制以官方为准": "Read from WorkBuddy's official model config, matching the WorkBuddy client's model list · Updated {time} · Rates and limits follow the official config",
    "选择版本": "Select realm",
    "搜索模型名称或 ID…": "Search model name or ID…",
    "仅看免费/优惠": "Free / promo only",
    "官方顺序": "Official order",
    "倍率从低到高": "Rate low to high",
    "排序": "Sort",
    "国内版": "China",
    "国际版": "International",
    "领奖": "Claim",
    "执行": "Run",
    "重试": "Retry",
    "官方客户端": "Official client",
    "猫猫旅行快捷处理": "Buddy travel",
    "一键收派": "Collect & send all",
    "领奖并出发": "Claim & depart",
    "运营活动任务": "Campaign tasks",
    "{count} 个活动": ({ count }) => count === 1 ? "1 campaign" : `${count} campaigns`,
    "设置已关闭": "Disabled in settings",
    "设置 › 任务与对话": "Settings › Tasks & chat",
    "{name} · {label}：已全部领取": ({ name, label }) => `${name} · ${label}: all claimed`,
    "{count} 项可以自动做": ({ count }) => count === 1 ? "1 task can run automatically" : `${count} tasks can run automatically`,
    "没有可自动执行的任务": "No tasks can run automatically",
    "{count} 项待办": ({ count }) => count === 1 ? "1 to do" : `${count} to do`,
    " · {count} 项可领奖": ({ count }) => count === 1 ? " · 1 claimable" : ` · ${count} claimable`,
    " · {count} 项需手动": ({ count }) => count === 1 ? " · 1 manual" : ` · ${count} manual`,
    " · {count} 项未解锁": ({ count }) => count === 1 ? " · 1 locked" : ` · ${count} locked`,
    " · 合计 +{credits} 积分": " · total +{credits} credits",
    " · 另有 {count} 只猫猫待领奖": ({ count }) => count === 1 ? " · 1 Buddy reward to claim" : ` · ${count} Buddy rewards to claim`,
    " · {count} 项活动可处理": ({ count }) => count === 1 ? " · 1 campaign task ready" : ` · ${count} campaign tasks ready`,
    "只接取待接受任务并领取已达标奖励，不发行为事件": "Only accepts pending tasks and claims rewards already earned; sends no behavior events",
    "执行全部待办": "Run all to-dos",
    "没有国内个人账号。任务中心只列国内版个人账号的成长任务。": "No China personal account. Task Center only lists growth tasks for China personal accounts.",
    " 积分 · {count} 个账号": ({ count }) => count === 1 ? " credits · 1 account" : ` credits · ${count} accounts`,
    "{claimed}/{total} 已领 · {open} 项待办": ({ claimed, total, open }) => `${claimed}/${total} claimed · ${open} to do`,
    "任务读取失败": "Failed to read tasks",
    "全部完成": "All done",
    "当前筛选下无待办": "Nothing to do under this filter",
    "全部 {count}": ({ count }) => `All ${count}`,
    "可领奖 {count}": ({ count }) => `Claimable ${count}`,
    "可自动 {count}": ({ count }) => `Auto ${count}`,
    "需手动 {count}": ({ count }) => `Manual ${count}`,
    "未解锁 {count}": ({ count }) => `Locked ${count}`,
    "任务状态筛选": "Task status filter",
    "按账号分组": "Group by account",
    "按状态分组": "Group by status",
    "分组方式": "Grouping",
    "合计 +{credits} 积分": "Total +{credits} credits",
    "当前筛选下没有待办任务。": "No to-do tasks under this filter.",
    "任务读取失败：{names}。稍后刷新，或检查网络和代理。": "Failed to read tasks: {names}. Refresh later or check the network and proxy.",
    "国内个人账号的成长任务都已完成。": "All growth tasks for China personal accounts are complete.",
    "「执行」只处理这一项任务，可用来补跑失败或到期的任务；手动项仍需在官方客户端完成。国际版任务按客户端实际使用计入，不在这里列出。": "\"Run\" handles only that single task, for re-running failed or due tasks; manual tasks still need the official client. International tasks count from actual client usage and are not listed here.",
    "{label}移到第 {index} 位": ({ label, index }) => `Moved ${label} to position ${index}`,
    "{label}：{action}": "{label}: {action}",
    "拖动排序": "Drag to reorder",
    "上移": "Move up",
    "下移": "Move down",
    "已恢复默认顺序": "Default order restored",
    "主导航": "Main navigation",
    "侧栏宽度": "Sidebar width",
    "收起侧边栏": "Collapse sidebar",
    "显示侧边栏": "Show sidebar",
    "{count} 账号": ({ count }) => count === 1 ? "1 account" : `${count} accounts`,
    "{count} 待办": ({ count }) => `${count} to do`,
    "跟随 Magpie": "Follow Magpie",
    "当前为 {zone}": "Currently {zone}",
    "跟随 Magpie · {zone}": "Follow Magpie · {zone}",
    "北京时间": "Beijing time",
    "上海 · UTC+8": "Shanghai · UTC+8",
    "美国太平洋时间": "US Pacific time",
    "洛杉矶 · 自动切换夏令时": "Los Angeles · switches for daylight saving automatically",
    "美国东部时间": "US Eastern time",
    "纽约 · 自动切换夏令时": "New York · switches for daylight saving automatically",
    "协调世界时": "Coordinated Universal Time",
    "自定义时区": "Custom time zone",
    "自动": "Auto",
    "优先当前免费的模型": "Prefer a currently free model",
    "自动 · 优先当前免费的模型": "Auto · Prefer a currently free model",
    "账号余额": "Account balances",
    "剩余积分、积分包、企业额度": "Remaining credits, credit packages, enterprise allowance",
    "最新消费记录": "Latest spending records",
    "新增扣费明细、用量统计": "New charges and usage stats",
    "成长与活动状态": "Growth and campaign status",
    "成长任务、猫猫旅行、签到、连续活跃、活动、补偿和盲盒": "Growth tasks, Buddy travel, check-in, daily activity, campaigns, compensation and blind boxes",
    "{title}自动刷新": "{title} auto-refresh",
    "{title}总开关": "{title} master switch",
    "约每 {minutes} 分钟": "About every {minutes} min",
    "仅手动": "Manual only",
    "定时任务独立运行": "Scheduled tasks run independently",
    "关闭看板自动刷新后，已开启的任务仍按计划执行。": "With board auto-refresh off, enabled tasks still run on schedule.",
    "三项均为仅手动，保留上次数据。重新开启总开关可恢复各项选择。": "All three are manual only; the last data is kept. Turn the master switch back on to restore each selection.",
    "已开启 {count} 项。关闭总开关可暂停全部，再开启时恢复各项选择。": ({ count }) => count === 1 ? "1 enabled. Turn the master switch off to pause all; turn it back on to restore each selection." : `${count} enabled. Turn the master switch off to pause all; turn it back on to restore each selection.`,
    "三项均为仅手动。打开任一分项即可自动刷新。": "All three are manual only. Turn on any item to enable auto-refresh.",
    "{accounts} 个个人账号 · {requests} 次请求": ({ accounts, requests }) => accounts === 1 ? `1 personal account · ${requests} requests` : `${accounts} personal accounts · ${requests} requests`,
    "{time} 截止": "due {time}",
    "今日活跃": "Active today",
    "连登": "Streak",
    "能量与 Buddy": "Energy & Buddy",
    "签到": "Check-in",
    "官方签到": "Official check-in",
    "运营活动": "Campaigns",
    "其他": "Other",
    "个人": "Personal",
    "查看今日定时与执行记录": "View today's schedule and run history",
    "WorkBuddy Plus 运行版本": "WorkBuddy Plus running version",
    "刷新": "Refresh",
    "立即执行": "Run now",
    "执行所有任务": "Run all tasks",
    "连登活跃、成长任务、猫猫旅行、连登福利；国际版另含网页会话": "Streak activity, growth tasks, Buddy travel and streak rewards; also includes web sessions for WorkBuddy AI",
    "连登活跃、成长任务、猫猫旅行、连登福利；国际版含网页会话": "Streak activity, growth tasks, Buddy travel and streak rewards; includes web sessions for WorkBuddy AI",
    "猫猫旅行": "Buddy travel",
    "领回归来的猫猫，再出发": "Claim returning Buddies and send them out again",
    "上报能模拟的任务，领已完成的奖励": "Report tasks that can be simulated and claim completed rewards",
    "补领奖励": "Claim-only sweep",
    "只接取待接受任务，领取已达标奖励；不发行为事件": "Accept pending tasks and claim reached rewards without sending behavior events",
    "为 WorkBuddy AI 跑一次每日网页会话": "Run one daily web session for WorkBuddy AI",
    "添加账号": "Add account",
    "WorkBuddy · 在浏览器里登录": "WorkBuddy · Sign in in your browser",
    "WorkBuddy AI · 在浏览器里登录": "WorkBuddy AI · Sign in in your browser",
    "登录由 Magpie 的 WorkBuddy 插件完成并保存，本插件只是打开它的登录页。": "Sign-in is completed and saved by Magpie's WorkBuddy plugin; this plugin only opens its sign-in page.",
    "设置": "Settings",
    "复制地址，在浏览器中打开 GitHub": "Copy the address and open GitHub in your browser",
    "检查状态": "Check status",
    "查看执行记录": "View run history",
    "返回": "Back",
    "定时安排": "Schedule",
    "同类多个时段用逗号分隔，清空可关闭该类定时。国内版和国际版各自的开关在「定时与记录」页面里，暂停只停定时，手动执行照样能用。": "Separate multiple times for the same kind with commas; clear the field to turn that schedule off. Switches for China and International live on the Schedule & Logs page; pausing stops only scheduled runs, and manual runs still work.",
    "同类多个时段用逗号分隔，清空可关闭该类定时。国内版和国际版的开关在「定时与记录」页面，暂停只停定时，手动执行照样能用。": "Separate multiple times for the same kind with commas; clear the field to turn that schedule off. Switches for China and International live on the Schedule & Logs page; pausing stops only scheduled runs, and manual runs still work.",
    "国内版定时": "China schedule",
    "国际版定时": "International schedule",
    "活跃 / 旅行 / 连登福利": "Activity / travel / streak rewards",
    "连登活跃 / 连登福利": "Streak activity / streak rewards",
    "任务与对话": "Tasks & conversations",
    "这些开关控制会实际创建内容或调用模型的操作；普通成长任务的上报不受影响。": "These switches control actions that create real content or call models; ordinary growth-task reporting is unaffected.",
    "自动完成活动 App 对话": "Complete campaign App chats automatically",
    "国内版活动的「解锁 App 强大能力」会创建真实云端会话，调用模型并可能扣除积分；模型由上游选择。默认关闭，关闭后定时和「执行所有任务」跳过此项，其他活动任务照常执行。": "The China campaign task “Unlock App capabilities” creates a real cloud session, calls a model and may spend credits; upstream picks the model. Off by default; when off, scheduled runs and Run all tasks skip this item while other campaign tasks still run.",
    "国内版活动的「解锁 App 强大能力」会创建真实云端会话，调用模型并可能扣除积分；模型由上游选择。默认关闭，关闭后定时和「执行所有任务」跳过此项。": "The China campaign task “Unlock App capabilities” creates a real cloud session, calls a model and may spend credits; upstream picks the model. Off by default; when off, scheduled runs and Run all tasks skip this item.",
    "自动分享技能给好友": "Share skills with friends automatically",
    "开启后会在 WorkBuddy 创建真实分享链接并上报分享结果。关掉后定时和「执行所有任务」会跳过这一项；需要时可在「任务」页单独执行。": "When on, creates a real share link in WorkBuddy and reports the result. When off, scheduled runs and Run all tasks skip this item; run it individually on the Tasks page when needed.",
    "会在 WorkBuddy 创建真实分享链接；关掉后批量任务跳过，可在「任务」页单项执行。": "Creates a real share link in WorkBuddy; when off, batch runs skip it, and you can run it individually on the Tasks page.",
    "旅行后自动开 Buddy 盲盒": "Open Buddy blind boxes after travel automatically",
    "会消耗成长能量，默认关闭。开启后，猫猫旅行领奖后、派出前自动开盒；开出的 Buddy 可参加随后旅行。手动「开盲盒」不受此开关影响。": "Spends growth energy; off by default. When on, boxes open after claiming Buddy travel rewards and before sending a Buddy out; the Buddy opened can join the following trip. Manual “Open blind box” is not affected by this switch.",
    "每天跑一次国际版网页会话": "Run one WorkBuddy AI web session per day",
    "WorkBuddy AI 的每日活跃奖励（30/50 积分）只认网页端跑完的会话。关掉后连登照常，但拿不到这份奖励。": "WorkBuddy AI's daily activity reward (30/50 credits) requires a completed web session. When off, the streak continues, but this reward is not earned.",
    "国际版每天跑一次网页会话": "Run one International web session per day",
    "每日活跃奖励只认网页端会话；关掉后连登照常，但拿不到这份奖励。": "The daily activity reward requires a web session; when off, the streak continues, but this reward is not earned.",
    "网页会话用的模型": "Model for web sessions",
    "自动时优先当前免费模型；没有免费模型或建会话被模型额度拒绝时，改用 DeepSeek-V4.1-Flash，可能扣除积分。": "Auto prefers the current free model; with no free model, or when the model quota rejects session creation, it falls back to DeepSeek-V4.1-Flash, which may spend credits.",
    "通用设置": "General settings",
    "随机错开（分钟，0 关闭）": "Random offset (minutes; 0 to turn off)",
    "任务时区": "Task time zone",
    "如 Asia/Tokyo": "e.g. Asia/Tokyo",
    "默认 HTTP 代理（可留空）": "Default HTTP proxy (optional)",
    "国际版代理（可留空）": "International proxy (optional)",
    "留空跟随默认；direct 直连": "Empty follows the default; direct connects directly",
    "国内版使用默认代理，留空即直连；": "China uses the default proxy; leave it empty to connect directly. ",
    "国际版留空时跟随默认，填": "Leave International empty to follow the default; enter",
    "表示国际版直连。": "for International to connect directly.",
    "看板自动刷新": "Board auto-refresh",
    "导航顺序": "Navigation order",
    "拖动手柄，或用右侧箭头调整。": "Drag the handle or use the arrows on the right.",
    "恢复默认": "Restore defaults",
    "导航标签顺序": "Navigation tab order",
    "账号同步": "Account sync",
    "使用 Magpie 中配置的 GitHub、WebDAV 或 S3，在多台设备间共享 WorkBuddy 账号。": "Share WorkBuddy accounts across devices using GitHub, WebDAV or S3 configured in Magpie.",
    "本机角色": "This device's role",
    "关闭": "Off",
    "主机": "Master",
    "从机": "Follower",
    "共享账号": "Shared accounts",
    "保存设置后生效": "Takes effect after saving settings",
    "停止共享并清除从机": "Stop sharing and clear followers",
    "停止共享并清除从机？": "Stop sharing and clear followers?",
    "清除后，其他设备会删除由 Plus 导入的账号；各设备自己登录的账号不受影响。主机会继续续租空快照，直到你关闭同步，这样离线的设备回来时也能清掉。旧版本 Plus 不会应用空快照，请先把各设备升级。": "After clearing, other devices delete the accounts imported by Plus; accounts signed in on each device are unaffected. The master keeps renewing an empty snapshot until you turn sync off, so devices that were offline can clear theirs when they return. Older Plus versions do not apply empty snapshots; upgrade each device first.",
    "取消": "Cancel",
    "确认清除": "Clear",
    "状态": "Status",
    "切换为主机": "Switch to master",
    "浏览器账号先在本机登录，已导入的 API Key 可直接选。请在原主机关闭同步，再等原租约到期。": "Browser accounts must sign in on this device first; imported API Keys can be selected directly. Turn off sync on the original master and wait for its lease to expire.",
    "设备": "Devices",
    "保存设置": "Save settings",
    "账号看板": "Account dashboard",
    "选择账号执行": "Run for selected accounts",
    "账号作用域与单项操作": "Account scope and individual actions",
    "勾选账号后执行；空选使用全部已启用账号": "Select accounts before running; with none selected, all enabled accounts are used",
    "手动操作": "Manual actions",
    "连登活跃": "Streak activity",
    "连登福利": "Streak rewards",
    "查询上游状态": "Check upstream status",
    "7 天": "7 days",
    "一个月": "1 month",
    "半年": "6 months",
    "自选": "Custom",
    "按月": "Monthly",
    "全历史": "All time",
    "周期": "Period",
    "国际企业": "International enterprise",
    "国内企业": "China enterprise",
    "{count} 条已核实": ({ count }) => count === 1 ? "1 verified" : `${count} verified`,
    "{count} 条待核实": ({ count }) => count === 1 ? "1 to verify" : `${count} to verify`,
    "历史入账核对": "Historical credit audit",
    "查看明细": "View details",
    "日期": "Date",
    "旧账原值": "Old ledger value",
    "计入积分": "Counted credits",
    "核对结果": "Audit result",
    "积分明细一致": "Matches credit detail",
    "已剔除 {points} 资源点": "Excluded {points} resource points",
    "待核实 · 金额不符": "To verify · amount mismatch",
    "待核实 · 明细不足": "To verify · insufficient detail",
    "待核实": "To verify",
    "旧账原值 {amount}": "Old ledger value {amount}",
    "计入 {credits} 积分": "Counts {credits} credits",
    "待核实的旧账保留原值，暂不计入积分。有新明细时自动核对。": "Unverified old ledger entries keep their original values and are not counted yet. They are checked automatically when new details arrive.",
    "每天的消耗（近 {days} 天）": ({ days }) => `Daily spending (last ${days} days)`,
    "每月的消耗": "Monthly spending",
    "每天的获得与消耗（近 {days} 天）": ({ days }) => `Daily earnings and spending (last ${days} days)`,
    "每月的获得与消耗": "Monthly earnings and spending",
    "正在查看：{range} · 返回": ({ range }) => `Viewing: ${range} · Back`,
    "{month} 月": ({ month }) => new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2000, Number(month) - 1, 1))),
    "{year} 年 {month} 月": ({ year, month }) => `${new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2000, Number(month) - 1, 1)))} ${year}`,
    "获得": "Earned",
    "消耗": "Spent",
    "日均 {value}": "Daily avg {value}",
    "月均 {value}": "Monthly avg {value}",
    "图表视图": "Chart view",
    "消耗柱图": "Spending bars",
    "收支柱图": "Earnings & spending bars",
    "趋势曲线": "Trend curve",
    "当前区间暂无数据": "No data for this range",
    "{date} · 今天": "{date} · Today",
    "{date} · 昨日": "{date} · Yesterday",
    "峰值": "Peak",
    "已筛选": "Filtered",
    "已核实入账": "Verified earnings",
    "{count} 条入账待核实": ({ count }) => count === 1 ? "1 earning to verify" : `${count} earnings to verify`,
    "−{credits} 积分": "−{credits} credits",
    "0 积分": "0 credits",
    "净变化": "Net change",
    "{count} 次扣分": ({ count }) => count === 1 ? "1 charged request" : `${count} charged requests`,
    "再点恢复全部": "Click again to clear",
    "点击看当天": "Click for this day",
    "点击看当月": "Click for this month",
    "净 {value}": "Net {value}",
    "{label}：消耗 {spend}": "{label}: spent {spend}",
    "{label}：{gainLabel} {gain} · 消耗 {spend}{net}": "{label}: {gainLabel} {gain} · spent {spend}{net}",
    "{label}：{gainLabel} {gain} · 消耗 {spend}": "{label}: {gainLabel} {gain} · spent {spend}",
    "入账待核实 · 已核实入账": "Earnings to verify · verified earnings",
    " · 净变化 {value}": " · net change {value}",
    "峰值 ": "Peak ",
    "日均消耗 ": "Daily avg spending ",
    "月均消耗 ": "Monthly avg spending ",
    "点击柱子筛选当天": "Click a bar to filter that day",
    "点击月柱筛选当月": "Click a month bar to filter that month",
    "历史用量请求未送达，请稍后重试。": "The usage history request did not go through. Try again later.",
    "请选择有效日期，每次最多 366 天。": "Choose a valid date range of up to 366 days.",
    "开始日期": "Start date",
    "结束日期": "End date",
    "应用区间": "Apply range",
    "选择范围": "Select scope",
    "时间周期": "Time period",
    "自定义起止日期": "Custom date range",
    "选择统计周期": "Select period",
    "全部账号 ({count})": "All accounts ({count})",
    "筛选账号": "Filter accounts",
    "恢复全部账号": "Restore all accounts",
    "正在补读历史用量…": "Loading usage history…",
    "部分历史用量读取失败": "Some usage history failed to load",
    "部分日期缺少账单（缺 {count} 个账号·日）": ({ count }) => `Some dates lack bills (${count} account-days missing)`,
    "本地账本无法保存": "Local ledger cannot be saved",
    "补读历史": "Load history",
    "统计汇总指标": "Usage summary",
    "{count} 个企业": ({ count }) => count === 1 ? "1 enterprise" : `${count} enterprises`,
    "无每日入账": "No daily earnings",
    "有 {count} 条入账待核实": ({ count }) => count === 1 ? "1 earning to verify" : `${count} earnings to verify`,
    "另有 {count} 条入账待核实": ({ count }) => `${count} more earnings to verify`,
    "签到、成长与活动": "Check-in, growth and campaigns",
    "待全部核实后计算": "Calculated after all are verified",
    "净增": "Net gain",
    "净耗": "Net spend",
    "收支平衡": "Balanced",
    "均次 {credits} 积分": "Avg {credits} credits per request",
    "{prefix}消耗合计": ({ prefix }) => `${prefix} spending, all`,
    "{prefix}消耗": ({ prefix }) => `${prefix} spending`,
    "{prefix}获得": ({ prefix }) => `${prefix} earned`,
    "扣分请求": "Charged requests",
    "次": "requests",
    "账号消耗排行": "Account spending ranking",
    "点击账号可筛选": "Click an account to filter",
    "模型消耗排行": "Model spending ranking",
    "剩余 {credits} 积分": "{credits} credits left",
    "{count} 次请求": ({ count }) => count === 1 ? "1 request" : `${count} requests`,
    "当前区间暂无模型消耗": "No model spending for this range",
    "最近扣分明细 · {count} 条": ({ count }) => count === 1 ? "Recent charges · 1 entry" : `Recent charges · ${count} entries`,
    "当前没有扣分明细": "No charge details for this range",
  };
  // Backend message catalog. Chinese is the source language stored in state and
  // history; English is rendered at display/output time. Never persist English.
  const MESSAGES = {
    // Action names (engine / runner)
    "action.all": { zh: "全部任务", en: "All tasks" },
    "action.activity": { zh: "连登活跃", en: "Streak activity" },
    "action.tasks": { zh: "成长任务", en: "Growth tasks" },
    "action.sweep": { zh: "补领奖励", en: "Claim-only sweep" },
    "action.task": { zh: "单项任务", en: "Single task" },
    "action.travel": { zh: "猫猫旅行", en: "Buddy travel" },
    "action.buddy": { zh: "Buddy 盲盒", en: "Buddy blind box" },
    "action.compensation": { zh: "官方补偿", en: "Official compensation" },
    "action.bonus": { zh: "连登福利", en: "Streak rewards" },
    "action.night": { zh: "夜猫子", en: "Night-owl" },
    "action.web": { zh: "网页会话", en: "Web session" },
    "action.inspect": { zh: "状态查询", en: "Status check" },

    // Realm and source labels
    "label.realmCn": { zh: "国内版", en: "China" },
    "label.realmIntl": { zh: "国际版", en: "International" },
    "label.realmCnShort": { zh: "国内", en: "China" },
    "label.giftNewcomer": { zh: "新手礼包", en: "Newcomer gift" },
    "label.enterprisePlan": { zh: "企业", en: "Enterprise" },
    "label.offPeak": { zh: "非高峰", en: "off-peak" },
    "source.checkin": { zh: "每日签到", en: "Daily check-in" },
    "source.buddyCheckin": { zh: "Buddy 加油站签到", en: "Buddy Station check-in" },
    "source.growth": { zh: "成长任务", en: "Growth tasks" },
    "source.campaign": { zh: "运营活动", en: "Campaigns" },
    "source.activityGrant": { zh: "活动发放", en: "Campaign rewards" },
    "source.officialActivityGrant": { zh: "官方活动发放", en: "Official campaign rewards" },
    "source.travel": { zh: "猫猫旅行", en: "Buddy travel" },
    "source.streak": { zh: "连登福利", en: "Streak rewards" },
    "source.streakReward": { zh: "连登奖励", en: "Streak rewards" },
    "source.active": { zh: "每日活跃奖励", en: "Daily activity reward" },
    "source.growthPlan": { zh: "成长计划奖励", en: "Growth plan reward" },
    "source.unconfirmed": { zh: "来源未确认", en: "Source unconfirmed" },
    "source.gift": { zh: "新手礼包", en: "Newcomer gift" },
    "source.compensation": { zh: "活动补偿", en: "Campaign compensation" },
    "source.lottery": { zh: "成长抽奖", en: "Growth lottery" },
    "source.campaignGift": { zh: "Campaign gift", en: "Campaign gift" },
    "campaign.label.starbucks": { zh: "星巴克协作", en: "Starbucks Collab" },
    "campaign.label.reporter": { zh: "记者节福利活动", en: "Journalists' Day Rewards" },
    "campaign.task.starbucks.ai_chat": { zh: "与 AI 对话 3 次", en: "Chat with AI 3 times" },
    "campaign.task.starbucks.expert": { zh: "召唤专家并对话", en: "Summon an expert and chat" },
    "campaign.task.starbucks.app": { zh: "解锁 App 强大能力", en: "Unlock App capabilities" },
    "campaign.task.starbucks.invite": { zh: "邀请好友", en: "Invite friends" },
    "campaign.task.reporter.expert_chat": { zh: "体验「媒体工作助理」专家", en: "Try the “Media Work Assistant” expert" },
    "campaign.task.reporter.skill_use": { zh: "体验「采访素材整理」技能", en: "Try the “Interview Material Organizer” skill" },
    "campaign.task.reporter.desktop_same": { zh: "体验「内容发布排期」灵感", en: "Try the “Content Publishing Schedule” inspiration" },

    // Engine logs
    "engine.dailyDone": { zh: ({ name }) => `${name}：今天已完成`, en: ({ name }) => `${name}: already done today`, legacy: [/^(.+?)：今天已完成$/] },
    "engine.enterpriseNoGrowth": { zh: "企业账号没有个人成长奖励，跳过", en: "Enterprise accounts have no personal growth rewards; skipped" },
    "engine.followCheckFailed": { zh: "关注状态核对失败，仍按上游任务列表处理", en: "Could not verify follow status; continuing with the upstream task list" },
    "engine.growthMissingTasks": { zh: "成长任务接口缺少 tasks 列表", en: "Growth task API response is missing the tasks list" },
    "engine.rewardClaimed": { zh: ({ title, credit, energy }) => `${title}：已领奖，${credit} 积分 / ${energy} 能量`, en: ({ title, credit, energy }) => `${title}: claimed, ${credit} credits / ${energy} energy`, legacy: [/^(.+?)：已领奖，([\d.]+) 积分 \/ ([\d.]+) 能量$/] },
    "engine.shareWaiting": { zh: "分享一个技能给好友：分享渠道已创建，等待上游计分", en: "Shared a skill with a friend: share channel created; waiting for upstream credit" },
    "engine.shareDisappeared": { zh: "skill_share 在进度查询中消失", en: "skill_share disappeared from the progress response" },
    "engine.shareNotCredited": { zh: "分享一个技能给好友：上游进度尚未落账，未领奖", en: "Shared a skill with a friend: not credited upstream yet; reward not claimed" },
    "engine.shareOff": { zh: "自动分享技能已关闭；可在「任务」里手动执行", en: "Auto skill sharing is off; you can run it manually under Tasks" },
    "engine.expertRecognized": { zh: ({ title }) => `${title}：已识别为专家任务，按真实 expertId 自动完成`, en: ({ title }) => `${title}: recognized as an expert task; completing automatically with the real expertId`, legacy: [/^(.+?)：已识别为专家任务，按真实 expertId 自动完成$/] },
    "engine.unsupportedTask": { zh: ({ title, url }) => `${title}：尚未适配此任务${url ? `（${url}）` : ""}`, en: ({ title, url }) => `${title}: this task is not supported yet${url ? ` (${url})` : ""}`, legacy: [/^(.+?)：尚未适配此任务(?:（(.+)）)?$/] },
    "engine.nightWait": { zh: "夜猫子任务：等待 23:00–08:00 时段", en: "Night-owl task: waiting for the 23:00–08:00 window" },
    "engine.notAcceptable": { zh: ({ title, detail }) => `${title}：还不能接取${detail ? `（${detail}）` : ""}`, en: ({ title, detail }) => `${title}: not available to accept yet${detail ? ` (${detail})` : ""}`, legacy: [/^(.+?)：还不能接取(?:（(.+)）)?$/] },
    "engine.acceptFailed": { zh: ({ code, detail }) => `${code} 接取失败：${detail}`, en: ({ code, detail }) => `Could not accept ${code}: ${detail}`, legacy: [/^(\S+) 接取失败：(.+)$/] },
    "engine.missingAcceptReceipt": { zh: "响应缺少任务回执", en: "response is missing the task receipt" },
    "engine.missingProgress": { zh: ({ code }) => `${code} 缺少有效进度信息`, en: ({ code }) => `${code} is missing valid progress data`, legacy: [/^(\S+) 缺少有效进度信息$/] },
    "engine.reportedToday": { zh: ({ title, count }) => `${title}：今天已上报 ${count} 次，核对上游进度`, en: ({ title, count }) => `${title}: reported ${count} ${count === 1 ? "time" : "times"} today; checking upstream progress`, legacy: [/^(.+?)：今天已上报 (\d+) 次，核对上游进度$/] },
    "engine.paceWait": { zh: ({ title, minutes }) => `${title}：要按真人节奏上报，约需 ${minutes} 分钟`, en: ({ title, minutes }) => `${title}: reports follow a human-like pace; about ${minutes} min`, legacy: [/^(.+?)：要按真人节奏上报，约需 (\d+) 分钟$/] },
    "engine.reportedTotal": { zh: ({ title, count }) => `${title}：累计已上报 ${count} 次`, en: ({ title, count }) => `${title}: ${count} ${count === 1 ? "report" : "reports"} sent in total`, legacy: [/^(.+?)：累计已上报 (\d+) 次$/] },
    "engine.progressDisappeared": { zh: ({ code }) => `${code} 在进度查询中消失`, en: ({ code }) => `${code} disappeared from the progress response`, legacy: [/^(\S+) 在进度查询中消失$/] },
    "engine.progressPending": { zh: ({ title, current, target }) => `${title}：上游进度 ${current}/${target}，尚未达成，未领奖`, en: ({ title, current, target }) => `${title}: upstream progress ${current}/${target}; not reached, reward not claimed`, legacy: [/^(.+?)：上游进度 (\d+)\/(\d+)，尚未达成，未领奖$/] },
    "engine.miniListFailed": { zh: ({ detail }) => `小程序任务列表读取失败：${detail}`, en: ({ detail }) => `Could not read the mini-program task list: ${detail}`, legacy: [/^小程序任务列表读取失败：([\s\S]+)$/] },
    "engine.noNightTask": { zh: "当前任务中心没有夜猫子任务", en: "No night-owl task in the task center right now" },
    "engine.reportPaused": { zh: ({ title, days }) => `${title}：连续 ${days} 天上报失败，已暂停自动上报；手动执行可重试`, en: ({ title, days }) => `${title}: reporting failed ${days} ${days === 1 ? "day" : "days"} in a row; auto-reporting paused (manual runs can retry)`, legacy: [/^(.+?)：连续 (\d+) 天上报失败，已暂停自动上报；手动执行可重试$/] },
    "engine.campaignNone": { zh: "活动：当前不在活动期", en: "Campaigns: no campaign is active right now" },
    "engine.campaignDone": { zh: ({ count }) => `活动：完成 ${count} 项`, en: ({ count }) => `Campaigns: ${count} completed` },
    "engine.campaignClaimed": { zh: ({ count, earned }) => `领取 ${count} 项${earned ? ` +${earned} 积分` : ""}`, en: ({ count, earned }) => `claimed ${count}${earned ? `, +${earned} credits` : ""}` },
    "engine.campaignPending": { zh: ({ count }) => `${count} 项待上游落账`, en: ({ count }) => `${count} awaiting upstream credit` },
    "engine.campaignManual": { zh: ({ count }) => `${count} 项需手动`, en: ({ count }) => `${count} need manual action` },
    "engine.campaignAppSkipped": { zh: ({ count }) => `${count} 项 App 对话按设置跳过`, en: ({ count }) => `${count} App chats skipped by setting` },
    "engine.campaignSummary": { zh: ({ items }) => items.join("，"), en: ({ items }) => items.join(", ") },
    "engine.campaignError": { zh: ({ detail }) => `活动执行失败：${detail}`, en: ({ detail }) => `Campaign run failed: ${detail}`, legacy: [/^活动执行失败：([\s\S]+)$/] },
    "engine.campaignReadFailed": { zh: ({ detail }) => `活动任务读取失败：${detail}`, en: ({ detail }) => `Could not read campaign tasks: ${detail}`, legacy: [/^活动任务读取失败：([\s\S]+)$/] },
    "engine.roundPartial": { zh: ({ items }) => `部分任务失败：${items.join("；")}`, en: ({ items }) => `Some tasks failed: ${items.join("; ")}`, legacy: [/^部分任务失败：([\s\S]+)$/] },
    "engine.claimSummaryHead": { zh: ({ count }) => `本次领奖 ${count} 项`, en: ({ count }) => `Claimed ${count} ${count === 1 ? "reward" : "rewards"} this run` },
    "engine.claimOpen": { zh: ({ count }) => `${count} 项未达成`, en: ({ count }) => `${count} not reached` },
    "engine.claimManual": { zh: ({ count, items }) => `${count} 项尚未适配：${items.join("、")}`, en: ({ count, items }) => `${count} not supported yet: ${items.join(", ")}` },
    "engine.claimStopped": { zh: ({ count }) => `${count} 项已暂停`, en: ({ count }) => `${count} paused` },
    "engine.claimSummary": { zh: ({ items }) => items.join("；"), en: ({ items }) => items.join("; ") },
    "engine.missingTaskCode": { zh: "单任务执行缺少任务码", en: "Single-task run is missing a task code" },
    "engine.taskNotInList": { zh: ({ code }) => `任务 ${code} 不在当前任务列表`, en: ({ code }) => `Task ${code} is not in the current task list`, legacy: [/^任务 (\S+) 不在当前任务列表$/] },
    "engine.singleStatus": { zh: ({ title, status }) => `${title}：${status}`, en: ({ title, status }) => `${title}: ${status}` },
    "engine.singleClaimed": { zh: "已领奖", en: "reward claimed" },
    "engine.singleDone": { zh: "已经领过", en: "already claimed" },
    "engine.singleManual": { zh: "需要手动完成", en: "needs manual completion" },
    "engine.singleSkip": { zh: "当前不处理", en: "skipped for now" },
    "engine.singleOpen": { zh: "未达成，未领奖", en: "not reached; reward not claimed" },
    "engine.intlNoSweep": { zh: "国际版没有可补领的成长任务", en: "International has no growth tasks to re-claim" },
    "engine.sweepTaskFailed": { zh: ({ code, detail }) => `${code} 补领失败：${detail}`, en: ({ code, detail }) => `Could not re-claim ${code}: ${detail}`, legacy: [/^(\S+) 补领失败：([\s\S]+)$/] },
    "engine.campaignFailure": { zh: ({ detail }) => `活动：${detail}`, en: ({ detail }) => `Campaigns: ${detail}`, legacy: [/^活动：([\s\S]+)$/] },
    "engine.campaignSweepFailed": { zh: ({ detail }) => `活动补领失败：${detail}`, en: ({ detail }) => `Campaign re-claim failed: ${detail}`, legacy: [/^活动补领失败：([\s\S]+)$/] },
    "engine.sweepAccepted": { zh: ({ accepted }) => `补领：接取 ${accepted} 项`, en: ({ accepted }) => `Re-claim: ${accepted} accepted` },
    "engine.sweepClaimed": { zh: ({ count, credit, energy }) => `领取 ${count} 项${credit ? ` +${credit} 积分` : ""}${energy ? ` / ${energy} 能量` : ""}`, en: ({ count, credit, energy }) => `claimed ${count}${credit || energy ? ` (${[credit ? `+${credit} credits` : "", energy ? `${energy} energy` : ""].filter(Boolean).join(" / ")})` : ""}` },
    "engine.sweepFailed": { zh: ({ count }) => `${count} 项失败`, en: ({ count }) => `${count} failed` },
    "engine.sweepSummary": { zh: ({ items }) => items.join("；"), en: ({ items }) => items.join("; ") },
    "engine.sweepHadFailures": { zh: ({ items }) => `补领有失败：${items.join("；")}`, en: ({ items }) => `Re-claim had failures: ${items.join("; ")}`, legacy: [/^补领有失败：([\s\S]+)$/] },
    "engine.taskFailed": { zh: ({ code, detail }) => `${code}：${detail}`, en: ({ code, detail }) => `${code}: ${detail}`, legacy: [/^([A-Za-z0-9_.-]+)：([\s\S]+)$/] },
    "engine.streakNotConfirmed": { zh: "活跃已上报，但上游连登仍为 0，尚未确认生效", en: "Activity was reported, but the upstream streak is still 0; not confirmed yet" },
    "engine.activityEffective": { zh: ({ where, days }) => `${where}活跃已生效，连续 ${days} 天`, en: ({ where, days }) => `${where} activity is active; ${days}-day streak`, legacy: [/^(国际版|国内版|国内)活跃已生效，连续 (\d+) 天$/] },
    "engine.webOff": { zh: "国际版网页会话已关闭", en: "WorkBuddy AI web session is turned off" },
    "engine.webPaused": { zh: ({ detail }) => `国际版网页会话今天已暂停：${detail}`, en: ({ detail }) => `WorkBuddy AI web session is paused today: ${detail}`, legacy: [/^国际版网页会话今天已暂停：([\s\S]+)$/] },
    "engine.webCleanupStop": { zh: "结束会话", en: "End sessions" },
    "engine.webCleanupDelete": { zh: "删除未完成会话", en: "Delete unfinished sessions" },
    "engine.webCleanupUnconfirmed": { zh: ({ missing }) => `国际版网页会话远程清理未确认（${Array.isArray(missing) ? missing.join("、") : missing}）；如网页仍有活跃会话，请在 workbuddy.ai 手动结束`, en: ({ missing }) => `Remote cleanup for the WorkBuddy AI web session is not confirmed (${Array.isArray(missing) ? missing.join(", ") : missing}); if active sessions remain on the web, end them manually at workbuddy.ai`, legacy: [/^国际版网页会话远程清理未确认（(.+?)）；如网页仍有活跃会话，请在 workbuddy\.ai 手动结束$/] },
    "engine.webMissingKey": { zh: "国际版网页会话缺少 CODEBUDDY_API_KEY，今天的自动网页会话已暂停", en: "WorkBuddy AI web session is missing CODEBUDDY_API_KEY; today's automatic web session is paused" },
    "engine.webFallback": { zh: ({ model, detail, fallback }) => `国际版网页会话用 ${model} 没跑完（${detail}），改用 ${fallback}`, en: ({ model, detail, fallback }) => `WorkBuddy AI web session did not finish with ${model} (${detail}); falling back to ${fallback}`, legacy: [/^国际版网页会话用 (.+?) 没跑完（([\s\S]+)），改用 (.+)$/] },
    "engine.webDone": { zh: ({ model, why, seconds }) => `国际版网页会话已跑完（${model}${why ? `，${why}` : ""}，${seconds} 秒），每日活跃奖励通常次日凌晨到账`, en: ({ model, why, seconds }) => `WorkBuddy AI web session finished (${model}${why ? `, ${why}` : ""}; ${seconds}s). The daily activity reward usually arrives early the next morning.`, legacy: [/^国际版网页会话已跑完（([^，]+?)(?:，(.+?))?，(\d+) 秒），每日活跃奖励通常次日凌晨到账$/] },
    "engine.traveling": { zh: "猫猫正在旅行", en: "Buddy is traveling" },
    "engine.travelArrived": { zh: "猫猫已归来，旅行奖励待领取", en: "Buddy is back; travel reward ready to claim" },
    "engine.travelUnknown": { zh: "旅行状态无法确认", en: "travel status could not be confirmed" },
    "engine.buddySkipped": { zh: ({ reason }) => `Buddy 盲盒：${reason}，跳过开盒`, en: ({ reason }) => `Buddy blind box: ${reason}; skipped`, legacy: [/^Buddy 盲盒：(.+?)，跳过开盒$/] },
    "engine.buddyNoEnergy": { zh: "成长能量不足以开启 Buddy 盲盒", en: "Not enough growth energy to open a Buddy blind box" },
    "engine.newBuddy": { zh: "新 Buddy", en: "New Buddy" },
    "engine.buddyOpened": { zh: ({ count, names }) => `Buddy 盲盒：开启 ${count} 个（${Array.isArray(names) ? names.join("、") : names}）`, en: ({ count, names }) => `Buddy blind box: opened ${count} (${Array.isArray(names) ? names.join(", ") : names})`, legacy: [/^Buddy 盲盒：开启 (\d+) 个（(.+)）$/] },
    "engine.noTravelBuddy": { zh: "还没有可旅行的猫猫，跳过", en: "No Buddy is available to travel yet; skipped" },
    "engine.noTravelReward": { zh: "没有可领取的旅行奖励，本轮跳过", en: "No travel rewards to claim; skipped this run" },
    "engine.travelClaimed": { zh: ({ credit }) => `猫猫归来：已领取 ${credit} 积分`, en: ({ credit }) => `Buddy returned: claimed ${credit} credits`, legacy: [/^猫猫归来：已领取 ([\d.]+) 积分$/] },
    "engine.unknownTravelState": { zh: ({ state }) => `未知猫猫状态：${state}`, en: ({ state }) => `Unknown Buddy state: ${state}`, legacy: [/^未知猫猫状态：(.+)$/] },
    "engine.travelDoneToday": { zh: "猫猫今日旅行已完成", en: "Today's Buddy travel is already done" },
    "engine.travelNoDestination": { zh: "旅行配置没有可用目的地", en: "Travel configuration has no available destination" },
    "engine.travelStarted": { zh: ({ location }) => `猫猫已出发：${location}`, en: ({ location }) => `Buddy set off: ${location}`, legacy: [/^猫猫已出发：(.+)$/] },
    "engine.compNone": { zh: "官方补偿：当前没有补偿活动", en: "Official compensation: no compensation event right now" },
    "engine.compClaimed": { zh: "官方补偿：已经领取", en: "Official compensation: already claimed" },
    "engine.compZero": { zh: "官方补偿：没有可领额度", en: "Official compensation: no amount to claim" },
    "engine.compClaimedAmount": { zh: ({ credit }) => `官方补偿：已领取 ${credit} 积分`, en: ({ credit }) => `Official compensation: claimed ${credit} credits`, legacy: [/^官方补偿：已领取 ([\d.]+) 积分$/] },
    "engine.makeupSigned": { zh: ({ date }) => `已使用 1 张补签卡补签 ${date}`, en: ({ date }) => `Used 1 make-up card to sign in for ${date}`, legacy: [/^已使用 1 张补签卡补签 (\d{4}-\d{2}-\d{2})$/] },
    "engine.streakRedeemed": { zh: ({ tier }) => `已兑换连登 ${tier} 档位`, en: ({ tier }) => `Redeemed streak tier ${tier}`, legacy: [/^已兑换连登 (\d+d) 档位$/] },
    "engine.lotteryClosed": { zh: "成长抽奖未开放，已跳过", en: "Growth lottery is not open; skipped" },
    "engine.prizeFallback": { zh: "奖品名称未返回", en: "Prize name not returned" },
    "engine.lotteryDraw": { zh: ({ draw, total, prize, physical }) => `成长抽奖 ${draw}/${total}：${prize}${physical ? "（实物奖，请到成长中心填写收件信息）" : ""}`, en: ({ draw, total, prize, physical }) => `Growth lottery ${draw}/${total}: ${prize}${physical ? " (physical prize; enter shipping details in the Growth Center)" : ""}`, legacy: [/^成长抽奖 (\d+)\/(\d+)：([\s\S]+?)(（实物奖，请到成长中心填写收件信息）)?$/] },
    "engine.giftClaimed": { zh: ({ title, credit }) => `${title}：已领取 ${credit} 积分`, en: ({ title, credit }) => `${title}: claimed ${credit} credits`, legacy: [/^(新手礼包)：已领取 ([\d.]+) 积分$/] },
    "engine.giftClaimError": { zh: ({ title, detail }) => `${title}：${detail}`, en: ({ title, detail }) => `${title}: ${detail}`, legacy: [/^(新手礼包)：([\s\S]+)$/] },
    "engine.lotteryChecked": { zh: "连登兑换、补签与抽奖检查完毕", en: "Streak redemptions, make-up sign-ins and lottery checked" },
    "engine.actionOutcome": { zh: ({ name, label, outcome, detail }) => `${name} ${outcome}：${detail}`, en: ({ name, label, outcome, detail }) => `${label || name} ${outcome}: ${detail}` },
    "engine.outcomePartial": { zh: "部分失败", en: "partially failed" },
    "engine.outcomeLimited": { zh: "被限流", en: "was rate-limited" },
    "engine.outcomeFailed": { zh: "失败", en: "failed" },
    "engine.roundLimited": { zh: ({ partial, items }) => `本轮有${partial ? "部分" : ""}被限流的项目：${items.join("、")}；详见执行记录`, en: ({ partial, items }) => `${partial ? "Some tasks were" : "Tasks were"} rate-limited this round: ${items.join(", ")}; see the run history`, legacy: [/^本轮有(部分)?被限流的项目：(.+)；详见执行记录$/] },
    "engine.roundFailed": { zh: ({ partial, items }) => `本轮有${partial ? "部分" : ""}失败的项目：${items.join("、")}；详见执行记录`, en: ({ partial, items }) => `${partial ? "Some tasks" : "Tasks"} failed this round: ${items.join(", ")}; see the run history`, legacy: [/^本轮有(部分)?失败的项目：(.+)；详见执行记录$/] },

    // Runner logs and page actions
    "runner.restartInterrupted": { zh: "服务重启中断了执行；定时任务会在重试窗口补跑", en: "The service restarted and interrupted this run; scheduled tasks will catch up within the retry window" },
    "runner.settingsObject": { zh: "设置应为对象", en: "Settings must be an object" },
    "runner.networkNotice": { zh: ({ realms, time, detail }) => `${Array.isArray(realms) ? realms.join("、") : realms}：${time ? `暂停至 ${time}；` : ""}${detail || "手动执行仍可用"}`, en: ({ realms, time, detail }) => `${Array.isArray(realms) ? realms.join(", ") : realms}: ${time ? `paused until ${time}; ` : ""}${detail || "manual runs still work"}` },
    "runner.networkNoticeMulti": { zh: ({ items }) => items.join("；"), en: ({ items }) => items.join("; ") },
    "label.webSession": { zh: "国际版网页会话", en: "WorkBuddy AI web session" },
    "runner.notPageDir": { zh: "不是 WorkBuddy Plus 的页面目录", en: "Not a WorkBuddy Plus page directory" },
    "runner.snapshotFailed": { zh: "当前页面快照写入失败", en: "Could not write the current page snapshot" },
    "runner.unknownRealm": { zh: "未知的登录版本", en: "Unknown sign-in edition" },
    "runner.invalidAccount": { zh: "请选择有效的重登账号", en: "Choose a valid account to sign in again" },
    "runner.invalidBrowserOption": { zh: "无效的浏览器选择", en: "Invalid browser option" },
    "runner.loginInProgress": { zh: "已有其他登录正在进行，请先完成它", en: "Another sign-in is already in progress; finish it first" },
    "runner.noMagpieCommand": { zh: "找不到 magpie 命令，请在 Magpie 的供应商页登录 WorkBuddy", en: "Could not find the magpie command; sign in to WorkBuddy on Magpie's provider page" },
    "runner.noAccountList": { zh: "无法读取 Magpie 账号列表，请在供应商页检查", en: "Could not read Magpie's account list; check the provider page" },
    "runner.accountUnavailable": { zh: "账号不存在、已被 Magpie 停用或版本不匹配，请刷新账号列表", en: "Account does not exist, is disabled in Magpie, or the version does not match; refresh the account list" },
    "runner.credentialsSaved": { zh: "新登录凭据已保存，请先刷新看板核验登录状态，或到 Magpie 供应商页检查", en: "New sign-in credentials were saved; refresh the dashboard to verify sign-in or check Magpie's provider page" },
    "runner.noLoginDir": { zh: "无法确认 Magpie 登录目录，请更新 Magpie 或在供应商页重登", en: "Could not confirm Magpie's sign-in directory; update Magpie or sign in again on the provider page" },
    "runner.magpieExit": { zh: ({ code }) => `magpie 退出码 ${code}`, en: ({ code }) => `magpie exited with code ${code}`, legacy: [/^magpie 退出码 (\d+)$/] },
    "runner.otherAccount": { zh: "浏览器登录了其他账号，目标账号未确认恢复。请在无痕窗口打开新的登录地址。", en: "The browser signed in to a different account; the target account is not confirmed recovered. Open the new sign-in address in a private window." },
    "runner.reloginIncomplete": { zh: "Magpie 重登未完成，请检查官方供应商页（需支持 --account 和 --no-open）。", en: "Magpie sign-in did not finish; check the official provider page (it must support --account and --no-open)." },
    "runner.reloginUnconfirmed": { zh: "Magpie 已结束登录，但目标账号的新凭据尚未确认，请核对官方供应商页。", en: "Magpie finished sign-in, but new credentials for the target account are not confirmed yet; check the official provider page." },
    "runner.snapshotTargetFailed": { zh: ({ index, code }) => `快照目标 ${index} 写入失败：${code}`, en: ({ index, code }) => `Could not write snapshot target ${index}: ${code}`, legacy: [/^快照目标 (\d+) 写入失败：(.+)$/] },
    "runner.accountDisabledOrUnreadable": { zh: "账号已停用或无法读取 Magpie 账号开关", en: "Account is disabled or Magpie's account switches could not be read" },
    "runner.invalidAccounts": { zh: "账号列表无效", en: "Invalid account list" },
    "runner.backfillClosedDaysOnly": { zh: "历史回填只读取已结束的日期", en: "Backfill only reads completed days" },
    "runner.backfillRunning": { zh: "正在补读历史用量", en: "Usage history backfill is already running" },
    "runner.backfillThrottled": { zh: "刚检查过这个区间，请稍后再试", en: "This range was just checked; try again later" },
    "runner.noBrowser": { zh: "无法打开浏览器", en: "Could not open the browser" },
    "runner.requestExpired": { zh: "页面请求已过期", en: "Page request expired" },
    "runner.oldRequestUnconfirmed": { zh: "旧请求的执行结果无法确认；本次没有重发", en: "The older request's result cannot be confirmed; it was not sent again" },
    "runner.accountMissing": { zh: "账号不存在", en: "Account does not exist" },
    "runner.invalidActions": { zh: "无效的操作", en: "Invalid action" },
    "runner.invalidTask": { zh: "无效的任务", en: "Invalid task" },
    "runner.noBuddyAccounts": { zh: "没有选择可开盲盒的账号", en: "No accounts selected for opening blind boxes" },
    "runner.accountsUnavailable": { zh: "所选账号不存在或已停用", en: "Selected accounts do not exist or are disabled" },
    "runner.accountsBusy": { zh: "所选账号已有任务正在执行或排队", en: "A selected account already has a task running or queued" },
    "runner.nothingToRetry": { zh: "没有需要重试的操作", en: "Nothing to retry" },
    "runner.skipDisabled": { zh: "账号已停用或登录已变更，跳过本次操作", en: "Account disabled or sign-in changed; skipping this action" },
    "runner.stopUnreadable": { zh: "无法读取 Magpie 账号开关，停止后续操作", en: "Could not read Magpie's account switches; stopping subsequent actions" },
    "runner.stopDisabled": { zh: "账号已停用或登录已变更，停止后续操作", en: "Account disabled or sign-in changed; stopping subsequent actions" },
    "runner.notRunning": { zh: "该执行记录未在运行", en: "This run is not running" },
    "runner.userStopped": { zh: "用户停止了执行", en: "Stopped by user" },
    "runner.syncPausedSkip": { zh: "账号同步已暂停定时，跳过后续操作", en: "Account sync paused schedules; skipping remaining actions" },
    "runner.tasksPausedSkip": { zh: "任务已暂停，跳过后续操作", en: "Tasks are paused; skipping remaining actions" },
    "runner.startAction": { zh: ({ action }) => `开始${action}`, en: ({ action }) => `Starting ${action}`, legacy: [/^开始(全部任务|连登活跃|成长任务|补领奖励|单项任务|猫猫旅行|Buddy 盲盒|官方补偿|连登福利|夜猫子|网页会话|状态查询)$/] },
    "runner.restrictionCleared": { zh: "账号限制标记已清除", en: "Account restriction flag cleared" },
    "runner.networkRecovered": { zh: "网络/代理已恢复，自动任务暂停已解除", en: "Network/proxy recovered; automatic task pause lifted" },
    "runner.networkPausedUntil": { zh: ({ count, time }) => `网络/代理连续失败 ${count} 次，自动任务暂停到 ${time}；手动执行仍可`, en: ({ count, time }) => `Network/proxy failed ${count} times in a row; automatic tasks paused until ${time}; manual runs still work`, legacy: [/^网络\/代理连续失败 (\d+) 次，自动任务暂停到 (.+?)；手动执行仍可$/] },
    "runner.networkFailure": { zh: ({ action, count, max, detail, diagnostic }) => `${action}网络/代理失败（${count}/${max}）：${detail}${diagnostic ? `（${diagnostic}）` : ""}`, en: ({ action, count, max, detail, diagnostic }) => `${action}: network/proxy failure (${count}/${max}): ${detail}${diagnostic ? ` (${diagnostic})` : ""}`, legacy: [/^(.+?)网络\/代理失败（(\d+)\/(\d+)）：([\s\S]+)$/] },
    "runner.restricted": { zh: ({ action, detail }) => `${action}被上游限制：${detail}；今天暂停这个账号的自动任务`, en: ({ action, detail }) => `${action} was restricted by upstream: ${detail}; automatic tasks for this account are paused for today`, legacy: [/^(.+?)被上游限制：([\s\S]+)；今天暂停这个账号的自动任务$/] },
    "runner.actionOutcome": { zh: ({ action, label, outcome, detail }) => `${action} ${outcome}：${detail}`, en: ({ action, label, outcome, detail }) => `${label || action} ${outcome}: ${detail}` },
    "runner.notDispatched": { zh: ({ action }) => `${action}未下发，夜间窗口内稍后重试`, en: ({ action }) => `${action} not dispatched; will retry later in the night window`, legacy: [/^(.+?)未下发，夜间窗口内稍后重试$/] },
    "runner.actionDone": { zh: ({ action }) => `${action}已完成`, en: ({ action }) => `${action} completed`, legacy: [/^(.+?)已完成$/] },

    // Client network errors
    "client.rateLimited": { zh: ({ path }) => `${path}: 上游限流（HTTP 429），稍后会自动重试`, en: ({ path }) => `${path}: upstream rate limit (HTTP 429); retrying automatically later`, legacy: [/^(\S+): 上游限流（HTTP 429），稍后会自动重试$/] },
    "client.proxyNeedsBun": { zh: "HTTP 代理需要使用 Bun 启动 WorkBuddy Plus", en: "HTTP proxy requires starting WorkBuddy Plus with Bun" },
    "client.proxyUnreachable": { zh: ({ host, code }) => `HTTP 代理无法连接 ${host}（${code}）。请检查代理节点和分流；可直连时，到设置清空对应代理再刷新。`, en: ({ host, code }) => `Cannot connect to the HTTP proxy for ${host} (${code}). Check the proxy node and routing rules; if direct access works, clear the matching proxy in Settings and refresh.`, legacy: [/^HTTP 代理无法连接 (\S+)（(.+?)）。请检查代理节点和分流；可直连时，到设置清空对应代理再刷新。$/] },
    "client.proxyConnect": { zh: ({ host }) => `代理 ${host} 连不上，检查代理设置或清空代理`, en: ({ host }) => `Cannot connect to proxy ${host}; check the proxy settings or clear the proxy`, legacy: [/^代理 (\S+) 连不上，检查代理设置或清空代理$/] },
    "client.httpError": { zh: ({ path, status, detail }) => `${path}: HTTP ${status}，${detail}`, en: ({ path, status, detail }) => `${path}: HTTP ${status}: ${detail}`, legacy: [/^(\S+): HTTP (\d{3})，([\s\S]+)$/] },
    "client.httpNotJson": { zh: ({ path, status, type }) => `${path}: HTTP ${status}，上游返回 ${type || "未知类型"}，不是 JSON`, en: ({ path, status, type }) => `${path}: HTTP ${status}; upstream returned ${type || "an unknown content type"} instead of JSON`, legacy: [/^(\S+): HTTP (\d{3})，上游返回 (.+)，不是 JSON$/] },

    // Board read errors and labels
    "board.packageFallback": { zh: "积分包", en: "Credit package" },
    "board.enterpriseQuota": { zh: "企业月度额度", en: "Enterprise monthly quota" },
    "board.creditsMissingAccounts": { zh: "积分接口缺少 Accounts 列表", en: "Credits API response is missing the Accounts list" },
    "board.enterpriseUsageMissingData": { zh: "企业每日用量接口缺少 data 列表", en: "Enterprise daily usage API response is missing the data list" },
    "board.usageMissingData": { zh: "用量接口缺少 data 列表", en: "Usage API response is missing the data list" },
    "board.unknownModel": { zh: "未知", en: "Unknown" },
    "board.taskUnsupportedNote": { zh: "尚未适配此任务，欢迎到 GitHub 提 issue", en: "This task is not supported yet; feel free to open a GitHub issue" },
    "board.growthMissingTasks": { zh: "成长任务接口缺少 tasks 列表", en: "Growth task API response is missing the tasks list" },

    // Storage validation and account switches
    "storage.recoveredState": { zh: "WorkBuddy Plus：已恢复状态文件，原文件已备份。", en: "WorkBuddy Plus: restored the state file; the original is backed up." },
    "storage.unreadableState": { zh: "WorkBuddy Plus：状态记录无法读取，原文件已备份；今天的自动任务暂停，明天恢复。", en: "WorkBuddy Plus: the state file could not be read; the original is backed up, and today's automatic tasks are paused until tomorrow." },
    "storage.accountSwitchUnreadable": { zh: "无法读取 Magpie 账号开关", en: "Could not read Magpie's account switches" },
    "storage.accountSwitchInvalid": { zh: "Magpie 账号开关格式无效", en: "Invalid format for Magpie's account switches" },
    "storage.invalidScheduleCategory": { zh: "定时任务类别无效", en: "Invalid schedule category" },
    "storage.invalidScheduleTimes": { zh: "时间应为 HH:MM，每类最多 24 个；留空可关闭该类定时", en: "Times must be HH:MM, at most 24 per category; leave empty to turn that category off" },
    "storage.invalidConfigBasic": { zh: "开关、代理或 Magpie 路径无效", en: "Invalid switch, proxy, or Magpie path" },
    "storage.proxyScheme": { zh: "代理需要 http:// 或 https:// 地址", en: "Proxy must be an http:// or https:// address" },
    "storage.invalidIntlProxy": { zh: "国际版代理无效", en: "Invalid International proxy" },
    "storage.intlProxyScheme": { zh: "国际版代理需要 http:// 或 https:// 地址，或留空 / direct", en: "The International proxy needs an http:// or https:// address, or leave it empty / direct" },
    "storage.timezoneRequired": { zh: "请填写任务时区", en: "Enter a task timezone" },
    "storage.invalidTimezone": { zh: "任务时区无效，请填写如 Asia/Tokyo 的时区名称", en: "Invalid task timezone; enter a timezone name such as Asia/Tokyo" },
    "storage.invalidIntlEnabled": { zh: "国际版定时开关无效", en: "Invalid International schedule switch" },
    "storage.invalidIntlWeb": { zh: "国际版网页会话开关无效", en: "Invalid International web session switch" },
    "storage.invalidCampaignApp": { zh: "活动 App 对话开关无效", en: "Invalid campaign App chat switch" },
    "storage.invalidBuddyAuto": { zh: "自动开盲盒开关无效", en: "Invalid auto blind box switch" },
    "storage.invalidSkillShare": { zh: "自动分享技能开关无效", en: "Invalid auto skill share switch" },
    "storage.invalidConcurrency": { zh: "账号并发应为 1–3", en: "Account concurrency must be 1–3" },
    "storage.invalidTasksCacheTtl": { zh: "任务列表缓存应为 0–120 秒", en: "Task list cache must be 0–120 seconds" },
    "storage.invalidProgressCacheHours": { zh: "展示进度缓存应为 0–24 小时", en: "Displayed progress cache must be 0–24 hours" },
    "storage.invalidSpread": { zh: "随机错开应为 0–60 分钟", en: "Random spread must be 0–60 minutes" },
    "storage.invalidDisabledAccounts": { zh: "账号停用列表无效", en: "Invalid disabled account list" },
    "storage.invalidPausedAccounts": { zh: "暂停任务列表无效", en: "Invalid paused task list" },
    "storage.invalidIntlWebModel": { zh: "国际版网页会话模型无效", en: "Invalid International web session model" },
    "storage.invalidBoardAuto": { zh: "看板自动刷新开关无效", en: "Invalid dashboard auto-refresh switch" },
    "storage.invalidNavOrder": { zh: "导航顺序无效", en: "Invalid navigation order" },
    "storage.proxyChanged": { zh: "代理设置已更改，请刷新后重试，或填写完整地址", en: "Proxy settings changed; refresh and try again, or enter the full address" },

    // HTTP service
    "server.localOnly": { zh: "只接受本机访问", en: "Local access only" },
    "server.crossSite": { zh: "拒绝跨站请求", en: "Cross-site requests are rejected" },
    "server.notFound": { zh: "未知地址", en: "Not found" },
    "server.invalidJson": { zh: "请求内容不是有效的 JSON", en: "Request body is not valid JSON" },
    "server.missingHeader": { zh: "缺少操作请求头", en: "Missing operation request header" },
    "server.tooLarge": { zh: "请求过大", en: "Request too large" },
    "server.invalidAccounts": { zh: "账号列表无效", en: "Invalid account list" },
    "server.alreadyVersion": { zh: ({ version }) => `当前服务已是 ${version}`, en: ({ version }) => `The service is already at ${version}`, legacy: [/^当前服务已是 (.+)$/] },
    "server.handoffBusy": { zh: "有任务正在执行，稍后再换新版本", en: "A task is running; try switching versions later" },
    "server.portTaken": { zh: ({ port, why }) => `端口 ${port} 无法使用（${why}），也没有 WorkBuddy Plus 在上面应答：可能被其他程序占用，或在 Windows 系统保留的端口范围内（netsh interface ipv4 show excludedportrange protocol=tcp 可查看）。换一个端口：magpie plugin options <magpie plugin list 中的插件名> '{"port":4389}'，或设置环境变量 WORKBUDDY_PLUS_PORT`, en: ({ port, why }) => `Port ${port} is unavailable (${why}) and no WorkBuddy Plus is answering on it: another program may be using it, or it may be in a Windows reserved port range (check with netsh interface ipv4 show excludedportrange protocol=tcp). Use another port: magpie plugin options <plugin name from magpie plugin list> '{"port":4389}', or set WORKBUDDY_PLUS_PORT` },
    "server.legacyLockNeedsFlock": { zh: "恢复旧锁需要 Linux 的 flock", en: "Recovering the legacy lock requires Linux flock" },
    "server.legacyLockMissing": { zh: "没有可恢复的旧版后台锁目录", en: "No legacy backend lock directory to recover" },
    "server.legacyLockInUse": { zh: "仍在使用数据目录：先停止所有共用该目录的后台", en: "Data directory is still in use: stop every backend sharing it first" },
    "server.legacyLockUnrecognized": { zh: "不是可识别的旧版后台锁，未移动任何文件", en: "Not a recognizable legacy backend lock; no files were moved" },
    "server.legacyLockAlive": { zh: "旧版后台可能仍在使用数据目录，未移动锁", en: "The legacy backend may still be using the data directory; the lock was not moved" },
    "server.standby": { zh: ({ port }) => `端口 ${port} 已有 WorkBuddy Plus 在运行，本进程待命，等它退出后接手`, en: ({ port }) => `Port ${port} already has WorkBuddy Plus running; this process is standing by to take over when it exits` },
    "server.lockFailed": { zh: ({ reason }) => `WorkBuddy Plus 无法锁定数据目录（${reason}）`, en: ({ reason }) => `WorkBuddy Plus could not lock the data directory (${reason})` },
    "server.dirInUse": { zh: "WorkBuddy Plus 数据目录已被另一个后台使用：请让 Magpie 和后台使用同一端口，或为不同实例分别设置 WORKBUDDY_PLUS_DIR。", en: "The WorkBuddy Plus data directory is already used by another backend: have Magpie and the backend use the same port, or set WORKBUDDY_PLUS_DIR separately for each instance." },
    "server.legacyLockNotice": { zh: "发现旧版后台锁。仅在确认所有共用此数据目录的旧后台都已停止后，才可移走旧的 .service-lock 目录再启动；不需要删除配置或状态文件。", en: "Legacy backend lock found. Only after confirming every old backend sharing this data directory has stopped may you move the old .service-lock directory and start; there is no need to delete config or state files." },
    "server.handoffExit": { zh: ({ version }) => `WorkBuddy Plus ${version}：插件已更新到新版本，本进程退出，由新版接手`, en: ({ version }) => `WorkBuddy Plus ${version}: the plugin has been updated; this process is exiting for the new version to take over`, legacy: [/^WorkBuddy Plus (\S+)：插件已更新到新版本，本进程退出，由新版接手$/] },

    // Plugin host and MCP
    "index.noResponse": { zh: ({ base, log, win32 }) => `后台无响应：访问 ${base} 超时，请查看 ${log}。${win32 ? "若端口仍在监听且本机 TCP 测试失败，请检查 Windows 防火墙或终端安全软件对 magpie-bun.exe 的规则。" : ""}`, en: ({ base, log, win32 }) => `Backend not responding: timed out accessing ${base}; see ${log}.${win32 ? " If the port is still listening and local TCP tests fail, check Windows Firewall or endpoint security rules for magpie-bun.exe." : ""}` },
    "index.serviceNotStarted": { zh: ({ file }) => `后台服务未启动，请查看 ${file}`, en: ({ file }) => `Backend service did not start; see ${file}`, legacy: [/^后台服务未启动，请查看 (.+)$/] },
    "index.backendHttp": { zh: ({ status }) => `后台服务返回 HTTP ${status}`, en: ({ status }) => `Backend service returned HTTP ${status}`, legacy: [/^后台服务返回 HTTP (\d+)$/] },
    "index.faultUnresponsive": { zh: "后台无响应", en: "Backend not responding" },
    "index.faultStartFailed": { zh: "后台启动失败", en: "Backend failed to start" },
    "index.faultBlockedUnresponsive": { zh: "后台没有响应，暂时不能操作", en: "The backend is not responding; actions are unavailable for now" },
    "index.faultBlockedNotRunning": { zh: "当前没有后台在运行", en: "No backend is currently running" },
    "index.handoffFailed": { zh: "未能自动交接旧后台，请按页面提示处理。", en: "Could not hand off the old backend automatically; follow the page instructions." },
    "index.connectionReset": { zh: ({ log }) => `后台连接被重置：请查看 ${log}。`, en: ({ log }) => `The backend connection was reset; see ${log}.`, legacy: [/^后台连接被重置：请查看 (.+)。$/] },
    "index.versionUnconfirmed": { zh: ({ base }) => `无法确认 ${base} 上的后台版本，未请求交接。`, en: ({ base }) => `Could not confirm the backend version at ${base}; handoff was not requested.`, legacy: [/^无法确认 (.+) 上的后台版本，未请求交接。$/] },
    "mcp.syncNow.description": { zh: "按照本机已保存的主从角色立即同步 WorkBuddy 账号；不会开启已关闭的同步、切换角色，也不会返回凭据。", en: "Immediately sync WorkBuddy accounts using the local master/follower role; does not enable disabled sync, switch roles, or return credentials." },
    "mcp.status.description": { zh: "WorkBuddy Plus 的国内版与国际版账号、执行记录、定时设置。成长任务、猫猫旅行、连登福利；本机面板默认 http://127.0.0.1:3439（端口可在插件选项 port 中修改）。不会返回登录密钥。", en: "WorkBuddy Plus accounts for WorkBuddy China and WorkBuddy AI, run history, and schedule settings. Growth tasks, Buddy travel, and streak rewards. The local panel defaults to http://127.0.0.1:3439 (change the port with the plugin option port). Never returns sign-in secrets." },
    "mcp.run.description": { zh: "启动 WorkBuddy Plus 账号操作（国内版与国际版），返回执行编号，随后用 status 查看结果。all 包含连登活跃、成长任务、猫猫旅行和连登福利（国际版另含领每日活跃奖励的网页会话；web 只跑这次网页会话，每天一次）。国内个人账号可用 buddy 消耗成长能量开盲盒，用 compensation 查询并领取官方补偿。两版每日签到均由 Magpie 官方 WorkBuddy 插件负责。", en: "Start WorkBuddy Plus account actions for WorkBuddy China and WorkBuddy AI and return a run ID; check the result with status. all includes streak activity, growth tasks, Buddy travel, and streak rewards (International also runs the web session for the daily activity reward; web runs only that session, once a day). Personal China accounts can use buddy to spend growth energy on a blind box and compensation to check and claim official compensation. Magpie's official WorkBuddy plugin handles daily check-in for both editions." },
    "mcp.run.accounts": { zh: "status 返回的账号 id；不填代表全部已启用账号", en: "Account IDs returned by status; omit to use all enabled accounts" },
    "mcp.run.task": { zh: "action=task 时的任务码，来自 board 的任务列表", en: "Task code for action=task, from the board task list" },
    "mcp.board.description": { zh: "WorkBuddy Plus 国内版与国际版账号的积分余额与积分包到期、近 7 天官方用量、猫猫旅行状态和连登天数。余额约每 3 分钟、近 7 天用量约每 15 分钟刷新；不会返回登录密钥。", en: "Credit balances and package expirations for WorkBuddy Plus accounts in WorkBuddy China and WorkBuddy AI, official usage for the last 7 days, Buddy travel status, and streak days. Balances refresh about every 3 minutes and last-7-day usage about every 15 minutes. Never returns sign-in secrets." },
    "mcp.schedules.description": { zh: "查看或开关 WorkBuddy Plus 的定时执行：enabled 是国内版的定时，intlEnabled 是国际版的定时，关掉只停定时、手动执行不受影响。国内版与国际版各有自己的时段（schedules 与 intlSchedules），在本机面板或 Magpie 页面的「设置」中调整，已开始的手动任务不受开关影响。", en: "View or toggle WorkBuddy Plus schedules: enabled is the China schedule and intlEnabled is the International schedule; turning one off pauses only its schedule, not manual runs. China and International each have their own times (schedules and intlSchedules), adjusted under Settings in either panel. Manual runs already started are not affected by these switches." },

    // Web session, campaigns, skills, models, events, usage history, sync
    "webagent.why.setting": { zh: "设置指定", en: "set in settings" },
    "webagent.why.free": { zh: "当前免费", en: "currently free" },
    "webagent.why.noFree": { zh: "没有免费模型", en: "no free model" },
    "webagent.why.fallback": { zh: "备用", en: "fallback" },
    "webagent.notJson": { zh: ({ status }) => `网页会话：HTTP ${status}，不是 JSON`, en: ({ status }) => `Web session: HTTP ${status} returned non-JSON`, legacy: [/^网页会话：HTTP (\d+)，不是 JSON$/] },
    "webagent.needsKey": { zh: "网页会话：需要可用的 CODEBUDDY_API_KEY。当前 OAuth 登录没有提供该 Key，免费账号也无法创建个人 API Key；请使用已有 Key 的付费账号", en: "Web session: a valid CODEBUDDY_API_KEY is required. The current OAuth sign-in does not provide this key, and free accounts cannot create a personal API key; use a paid account that already has a key." },
    "webagent.sessionsFull": { zh: "网页会话：活跃会话已满 10 条，请到 workbuddy.ai 网页端结束几条旧对话", en: "Web session: all 10 active session slots are in use; end some old conversations on workbuddy.ai." },
    "webagent.httpError": { zh: ({ status, detail }) => `网页会话：HTTP ${status}，${detail}`, en: ({ status, detail }) => `Web session: HTTP ${status}: ${detail}`, legacy: [/^网页会话：HTTP (\d+)，([\s\S]+)$/] },
    "webagent.noId": { zh: "网页会话：建会话没有返回 id", en: "Web session: session creation returned no id" },
    "webagent.sandboxNotReady": { zh: "网页会话：沙箱没有就绪", en: "Web session: sandbox is not ready" },
    "webagent.sandboxStream": { zh: ({ status, connection }) => `网页会话：沙箱事件流 HTTP ${status}${connection ? "" : "，没有 Acp-Connection-Id"}`, en: ({ status, connection }) => `Web session: sandbox event stream HTTP ${status}${connection ? "" : " (missing Acp-Connection-Id)"}`, legacy: [/^网页会话：沙箱事件流 HTTP (\d+)(，没有 Acp-Connection-Id)?$/] },
    "webagent.sandboxStatus": { zh: ({ method, status }) => `网页会话：${method} HTTP ${status}`, en: ({ method, status }) => `Web session: ${method} HTTP ${status}`, legacy: [/^网页会话：(\S+) HTTP (\d+)$/] },
    "webagent.sandboxRejected": { zh: ({ method }) => `网页会话：沙箱拒绝了 ${method}`, en: ({ method }) => `Web session: sandbox rejected ${method}`, legacy: [/^网页会话：沙箱拒绝了 (.+)$/] },
    "webagent.sessionState": { zh: ({ status }) => `网页会话：会话状态 ${status}`, en: ({ status }) => `Web session: session state ${status}`, legacy: [/^网页会话：会话状态 (.+)$/] },
    "webagent.timeout": { zh: ({ seconds, status }) => `网页会话：${seconds} 秒内没有跑完（状态 ${status || "未知"}）`, en: ({ seconds, status }) => `Web session: did not finish within ${seconds}s (state: ${status || "unknown"})`, legacy: [/^网页会话：(\d+) 秒内没有跑完（状态 (.+)）$/] },
    "campaign.appCreateFailed": { zh: ({ detail }) => `App 建会话失败：${detail}`, en: ({ detail }) => `App session creation failed: ${detail}`, legacy: [/^App 建会话失败：([\s\S]+)$/] },
    "campaign.appMissingSession": { zh: "App 建会话响应缺少 boxUrl 或 token", en: "App session creation response is missing boxUrl or token" },
    "campaign.appUntrustedBox": { zh: "App 建会话返回了不受信任的 boxUrl", en: "App session creation returned an untrusted boxUrl" },
    "campaign.appBootstrapFailed": { zh: ({ detail }) => `App ACP bootstrap 失败：${detail}`, en: ({ detail }) => `App ACP bootstrap failed: ${detail}`, legacy: [/^App ACP bootstrap 失败：([\s\S]+)$/] },
    "campaign.appBootstrapHttp": { zh: ({ status }) => `App ACP bootstrap 失败：HTTP ${status}`, en: ({ status }) => `App ACP bootstrap failed: HTTP ${status}`, legacy: [/^App ACP bootstrap 失败：HTTP (\d+)$/] },
    "campaign.appNoEndTurn": { zh: "App 会话没有跑到 end_turn", en: "App session did not reach end_turn" },
    "campaign.checkFailed": { zh: ({ campaign, task, detail }) => `${campaign}/${task}：查看失败 ${detail}`, en: ({ campaign, task, detail }) => `${campaign}/${task}: check failed: ${detail}`, legacy: [/^([^/\n]+)\/([^：\n]+)：查看失败 ([\s\S]+)$/] },
    "campaign.taskFailed": { zh: ({ campaign, task, detail }) => `${campaign}/${task}：${detail}`, en: ({ campaign, task, detail }) => `${campaign}/${task}: ${detail}` },
    "campaign.campaignFailed": { zh: ({ campaign, detail }) => `${campaign}：${detail}`, en: ({ campaign, detail }) => `${campaign}: ${detail}` },
    "skills.marketNoSkill": { zh: "技能市场没有返回可分享的技能", en: "Skill marketplace returned no shareable skill" },
    "skills.marketMissingId": { zh: "技能市场返回的技能缺少 id", en: "Skill returned by the marketplace is missing an id" },
    "skills.receiptMissing": { zh: "分享渠道回执缺少渠道编号、分享码或链接", en: "Share channel receipt is missing the channel ID, share code, or link" },
    "models.intlExpired": { zh: "国际版登录已过期，请在 Magpie 重新登录 WorkBuddy AI", en: "International sign-in expired; sign in to WorkBuddy AI in Magpie again" },
    "events.unknownKind": { zh: ({ kind }) => `未知事件类型：${kind}`, en: ({ kind }) => `Unknown event type: ${kind}`, legacy: [/^未知事件类型：(.+)$/] },
    "events.intlUsageNote": { zh: "按 WorkBuddy AI 客户端里的实际使用计入", en: "Counts actual usage in the WorkBuddy AI client" },
    "usageHistory.invalidRange": { zh: "请选择有效的时间范围（每次最多回填 366 天）", en: "Choose a valid date range (up to 366 days per backfill)" },
    "sync.stateFailed": { zh: "无法读取或保存账号同步状态", en: "Could not read or save account sync state" },
    "sync.deviceName": { zh: ({ id }) => `设备 ${id}`, en: ({ id }) => `Device ${id}` },
    "sync.keyName": { zh: ({ id }) => `密钥 ${id}`, en: ({ id }) => `Key ${id}` },

    // Terminal interface (CLI tui)
    "tui.title": { zh: "WorkBuddy Plus 终端界面", en: "WorkBuddy Plus TUI" },
    "tui.realm.all": { zh: "全部", en: "All" },
    "tui.realm.shortIntl": { zh: "国际", en: "Intl" },
    "tui.header.schedule": { zh: "定时 国内:{cn} 国际:{intl}", en: "Schedules CN:{cn} INTL:{intl}" },
    "tui.header.on": { zh: "开", en: "on" },
    "tui.header.off": { zh: "关", en: "off" },
    "tui.header.updated": { zh: "更新 {time}", en: "Updated {time}" },
    "tui.header.refreshing": { zh: "刷新中…", en: "Refreshing…" },
    "tui.col.state": { zh: "状态", en: "State" },
    "tui.col.name": { zh: "账号", en: "Account" },
    "tui.col.realm": { zh: "版本", en: "Realm" },
    "tui.col.balance": { zh: "余额", en: "Credits" },
    "tui.col.expiry": { zh: "到期", en: "Expiry" },
    "tui.col.checkin": { zh: "签到", en: "Check-in" },
    "tui.col.actions": { zh: "动作", en: "Actions" },
    "tui.col.accounts": { zh: "涉及账号", en: "Accounts" },
    "tui.col.time": { zh: "时间", en: "Time" },
    "tui.col.id": { zh: "编号", en: "ID" },
    "tui.col.trigger": { zh: "触发", en: "Trigger" },

    "tui.help.title": { zh: "WorkBuddy Plus 终端界面（TUI）帮助", en: "WorkBuddy Plus terminal interface (TUI) help" },
    "tui.help.usage": { zh: "用法：bun cli.mjs tui [--help]（Node 22+ 也可运行 node cli.mjs tui）", en: "Usage: bun cli.mjs tui [--help] (Node 22+ can also run node cli.mjs tui)" },
    "tui.help.note": { zh: "登录沿用 Magpie 原生登录入口（可能需要浏览器），本界面不导入 Token、不保存或显示凭据。每日签到由 Magpie 官方 WorkBuddy 插件负责，这里只读签到状态，不提供签到触发。", en: "Sign-in uses Magpie's native login entry (a browser may be needed); this interface never imports tokens or saves or shows credentials. Daily check-in belongs to Magpie's official WorkBuddy plugin; this interface only reads check-in status and does not trigger check-in." },
    "tui.help.keysTitle": { zh: "按键说明", en: "Keys" },
    "tui.help.close": { zh: "按 Esc 或 ? 关闭帮助", en: "Press Esc or ? to close help" },
    "tui.key.moves": { zh: "↑/↓ 或 k/j：移动光标", en: "↑/↓ or k/j: move the cursor" },
    "tui.key.select": { zh: "空格：选中或取消选中账号（可多选）", en: "Space: select or unselect an account (multi-select)" },
    "tui.key.detail": { zh: "Enter：打开账号详情", en: "Enter: open account details" },
    "tui.key.back": { zh: "Esc 或 b：返回上一级", en: "Esc or b: go back" },
    "tui.key.realm": { zh: "Tab：切换 全部 / 国内版 / 国际版", en: "Tab: switch All / China / International" },
    "tui.key.run": { zh: "x：打开执行菜单（提交前会确认）", en: "x: open the run menu (confirms before submitting)" },
    "tui.key.pause": { zh: "p：暂停或恢复所选账号的任务（会先确认）", en: "p: pause or resume tasks for selected accounts (confirms first)" },
    "tui.key.schedule": { zh: "s：暂停或恢复两版全部定时（会先确认）", en: "s: pause or resume both schedules (confirms first)" },
    "tui.key.jobs": { zh: "t：查看任务、签到状态与执行记录", en: "t: view tasks, check-in status and run history" },
    "tui.key.retry": { zh: "m：重试失败任务（会先确认）", en: "m: retry a failed job (confirms first)" },
    "tui.key.login": { zh: "l：通过 Magpie 原生登录入口登录或重新登录（会先确认）", en: "l: sign in or re-sign in via Magpie's native login (confirms first)" },
    "tui.key.refresh": { zh: "r：重新读取后台数据", en: "r: reload data from the backend" },
    "tui.key.help": { zh: "?：打开或关闭帮助", en: "?: open or close help" },
    "tui.key.quit": { zh: "q 或 Ctrl-C：退出并恢复终端", en: "q or Ctrl-C: quit and restore the terminal" },
    "tui.key.confirm": { zh: "确认页：y 确认；N、Enter、Esc、q 或其他键取消（默认取消）", en: "Confirmation: y confirms; N, Enter, Esc, q or any other key cancels (cancel by default)" },
    "tui.key.scroll": { zh: "详情页：↑/↓ 滚动", en: "Details: ↑/↓ scroll" },
    "tui.key.taskCode": { zh: "任务码输入：直接键入，Backspace 删除，Enter 继续，Esc 取消", en: "Task code input: type the code, Backspace deletes, Enter continues, Esc cancels" },

    "tui.notice.loading": { zh: "正在读取账号与看板数据…", en: "Loading accounts and board data…" },
    "tui.notice.loadingHint": { zh: "首次启动可能需要等待本机后台服务就绪；按 q 可随时退出。", en: "The first start may wait for the local backend service; press q to quit at any time." },
    "tui.notice.refreshing": { zh: "正在刷新…", en: "Refreshing…" },
    "tui.notice.refreshFailed": { zh: "刷新失败：{message}（当前显示上次读取的数据）", en: "Refresh failed: {message} (showing previously loaded data)" },
    "tui.notice.loadFailed": { zh: "读取失败：{message}", en: "Load failed: {message}" },
    "tui.notice.loadFailedHint": { zh: "按 r 重试，按 q 退出。", en: "Press r to retry, q to quit." },
    "tui.notice.emptyResponse": { zh: "后台返回了空响应或无法识别的数据。", en: "The backend returned an empty or unrecognized response." },
    "tui.notice.stale": { zh: "看板数据已超过 25 分钟未更新，可能已过期；按 r 重新读取。", en: "Board data has not been updated for over 25 minutes and may be stale; press r to reload." },
    "tui.notice.boardPending": { zh: "看板余额仍在读取，当前先显示账号列表。", en: "Board balances are still loading; showing the account list for now." },
    "tui.notice.partial": { zh: "部分数据读取失败：{what}：{message}", en: "Some data failed to load: {what}: {message}" },
    "tui.notice.networkPaused": { zh: "自动任务因连续网络故障暂停至 {time}（{message}）", en: "Automatic jobs are paused until {time} after repeated network failures ({message})" },
    "tui.notice.signinWaiting": { zh: "登录等待中：{realm}（请在 Magpie 打开的浏览器中完成登录）", en: "Sign-in waiting: {realm} (finish sign-in in the browser opened by Magpie)" },
    "tui.notice.signinDone": { zh: "登录完成：{realm}（请查看看板核验状态，这不代表已核验）", en: "Sign-in finished: {realm} (check the board verification; this does not mean it is verified yet)" },
    "tui.notice.signinFailed": { zh: "登录失败：{realm}：{reason}", en: "Sign-in failed: {realm}: {reason}" },

    "tui.list.selected": { zh: "已选 {count} 个", en: "{count} selected" },
    "tui.list.emptyAll": { zh: "暂无账号", en: "No accounts" },
    "tui.list.emptyAllHint": { zh: "可在 Magpie 中登录 WorkBuddy / WorkBuddy AI，或按 l 通过 Magpie 原生登录入口添加账号。", en: "Sign in to WorkBuddy / WorkBuddy AI in Magpie, or press l to add an account through Magpie's native login entry." },
    "tui.list.emptyFilter": { zh: "当前筛选下没有账号", en: "No accounts under this filter" },
    "tui.list.emptyFilterHint": { zh: "按 Tab 切换 全部 / 国内版 / 国际版。", en: "Press Tab to switch All / China / International." },
    "tui.footer.list": { zh: "↑↓ 选择  Space 多选  Enter 详情  Tab 版本  x 执行  p 暂停  t 任务  l 登录  r 刷新  ? 帮助  q 退出", en: "↑↓ move  Space select  Enter details  Tab realm  x run  p pause  t jobs  l login  r reload  ? help  q quit" },
    "tui.footer.detail": { zh: "↑↓ 滚动  l 重登  x 执行  p 暂停  t 任务  r 刷新  b 返回", en: "↑↓ scroll  l sign-in  x run  p pause  t jobs  r reload  b back" },
    "tui.footer.jobs": { zh: "↑↓ 选择  Enter 详情  m 重试  r 刷新  b 返回  ? 帮助  q 退出", en: "↑↓ move  Enter details  m retry  r reload  b back  ? help  q quit" },
    "tui.footer.job": { zh: "↑↓ 滚动  m 重试  r 刷新  b 返回  ? 帮助  q 退出", en: "↑↓ scroll  m retry  r reload  b back  ? help  q quit" },
    "tui.footer.compactList": { zh: "↑↓ Enter 详情 Tab 版本 ? 帮助 q 退出", en: "↑↓ Enter details Tab realm ? help q quit" },
    "tui.footer.compactDetail": { zh: "↑↓ 滚动 b 返回 ? 帮助 q 退出", en: "↑↓ scroll b back ? help q quit" },
    "tui.footer.compactJobs": { zh: "↑↓ Enter 详情 m 重试 b 返回 q 退出", en: "↑↓ Enter details m retry b back q quit" },
    "tui.footer.compactJob": { zh: "↑↓ 滚动 m 重试 b 返回 q 退出", en: "↑↓ scroll m retry b back q quit" },

    "tui.health.normal": { zh: "健康", en: "Healthy" },
    "tui.health.disabled": { zh: "已停用", en: "Disabled" },
    "tui.health.paused": { zh: "任务已暂停", en: "Tasks paused" },
    "tui.health.expired": { zh: "登录已过期", en: "Sign-in expired" },
    "tui.health.checking": { zh: "登录待核验", en: "Sign-in pending verification" },
    "tui.health.restricted": { zh: "账号受限", en: "Account restricted" },
    "tui.health.limited": { zh: "请求退避", en: "Rate-limit backoff" },
    "tui.health.quota": { zh: "模型额度用完", en: "Model quota exhausted" },
    "tui.health.failed": { zh: "连续失败", en: "Repeated failures" },
    "tui.health.attention": { zh: "执行失败", en: "Execution failed" },
    "tui.health.unknown": { zh: "未知状态", en: "Unknown state" },
    "tui.healthShort.normal": { zh: "正常", en: "OK" },
    "tui.healthShort.disabled": { zh: "停用", en: "Off" },
    "tui.healthShort.paused": { zh: "暂停", en: "Paused" },
    "tui.healthShort.expired": { zh: "已过期", en: "Expired" },
    "tui.healthShort.checking": { zh: "待核验", en: "Verify" },
    "tui.healthShort.restricted": { zh: "受限", en: "Limited" },
    "tui.healthShort.limited": { zh: "退避", en: "Backoff" },
    "tui.healthShort.quota": { zh: "额度", en: "Quota" },
    "tui.healthShort.attention": { zh: "关注", en: "Warn" },

    "tui.expiry.ok": { zh: "有效", en: "Valid" },
    "tui.expiry.soon": { zh: "即将过期", en: "Expiring soon" },
    "tui.expiry.expired": { zh: "已过期", en: "Expired" },
    "tui.expiry.none": { zh: "到期未知", en: "Unknown expiry" },
    "tui.expiry.okShort": { zh: "有效", en: "Valid" },
    "tui.expiry.soonShort": { zh: "将过期", en: "Soon" },
    "tui.expiry.expiredShort": { zh: "已过期", en: "Expired" },
    "tui.expiry.noneShort": { zh: "未知到期", en: "Unknown" },
    "tui.remaining.days": { zh: ({ days }) => `约 ${days} 天`, en: ({ days }) => days === 1 ? "about 1 day" : `about ${days} days` },
    "tui.remaining.hours": { zh: ({ hours }) => `约 ${hours} 小时`, en: ({ hours }) => hours === 1 ? "about 1 hour" : `about ${hours} hours` },
    "tui.remaining.minutes": { zh: ({ minutes }) => `约 ${minutes} 分钟`, en: ({ minutes }) => minutes === 1 ? "about 1 minute" : `about ${minutes} minutes` },

    "tui.balance.error": { zh: "读取失败", en: "Read failed" },
    "tui.balance.pending": { zh: "读取中", en: "Loading" },
    "tui.balance.credits": { zh: "{balance} 积分", en: "{balance} credits" },
    "tui.balance.of": { zh: "{balance} / {size} 积分", en: "{balance} / {size} credits" },
    "tui.balance.packageLine": { zh: "{name}：{balance} 积分{expiry}", en: "{name}: {balance} credits{expiry}" },
    "tui.balance.expires": { zh: "（到期 {time}）", en: " (expires {time})" },
    "tui.balance.resets": { zh: "（重置 {time}）", en: " (resets {time})" },
    "tui.balance.long": { zh: "（长期有效）", en: " (no expiry)" },
    "tui.balance.next": { zh: "最近积分到期：{time}（{remaining}，{balance} 积分）", en: "Next credit expiry: {time} ({remaining}, {balance} credits)" },
    "tui.balance.noNext": { zh: "暂无可计算的积分到期日", en: "No credit expiry to show" },

    "tui.checkin.claimedCredit": { zh: "已签到 +{credit}", en: "Checked in +{credit}" },
    "tui.checkin.claimed": { zh: "已签到", en: "Checked in" },
    "tui.checkin.pending": { zh: "签到中", en: "Checking in" },
    "tui.checkin.waiting": { zh: "未签到", en: "Not checked in" },
    "tui.checkin.closed": { zh: "活动未开放", en: "Campaign closed" },
    "tui.checkin.off": { zh: "自动签到未开启", en: "Auto check-in off" },
    "tui.checkin.excluded": { zh: "该账号自动签到未开启", en: "Auto check-in off for this account" },
    "tui.checkin.inactive": { zh: "今天没签上", en: "Not signed in today" },
    "tui.checkin.ineligible": { zh: "需在客户端签到", en: "Check in from the client" },
    "tui.checkin.failed": { zh: "签到失败", en: "Check-in failed" },
    "tui.checkin.unknown": { zh: "签到状态未知", en: "Check-in unknown" },
    "tui.checkin.enterprise": { zh: "企业账号不签到", en: "Not applicable (enterprise)" },
    "tui.checkin.short.claimed": { zh: "已签", en: "Yes" },
    "tui.checkin.short.waiting": { zh: "未签", en: "No" },
    "tui.checkin.short.off": { zh: "未开", en: "Off" },
    "tui.checkin.short.closed": { zh: "无活动", en: "Closed" },
    "tui.checkin.short.other": { zh: "待定", en: "Pending" },

    "tui.detail.title": { zh: "账号详情：{name}", en: "Account details: {name}" },
    "tui.detail.enterprise": { zh: "企业账号只读：不参与个人成长、旅行、签到或领奖。", en: "Enterprise account is read-only: no personal growth, travel, check-in or rewards." },
    "tui.detail.kind": { zh: "版本：{realm} · 类型：{kind}", en: "Realm: {realm} · Type: {kind}" },
    "tui.detail.personal": { zh: "个人", en: "Personal" },
    "tui.detail.id": { zh: "账号 ID：{id}", en: "Account ID: {id}" },
    "tui.detail.state": { zh: "状态：{state}{detail}", en: "State: {state}{detail}" },
    "tui.detail.failures": { zh: "（连续失败 {count} 次）", en: " ({count} consecutive failures)" },
    "tui.detail.next": { zh: " · 下次定时：{time}", en: " · Next schedule: {time}" },
    "tui.detail.cooldown": { zh: " · 退避至：{time}", en: " · Backoff until: {time}" },
    "tui.detail.renewal": { zh: "续期：{note}", en: "Renewal: {note}" },
    "tui.detail.sync": { zh: "登录同步：{note}", en: "Sign-in sync: {note}" },
    "tui.renewal.server_rejected": { zh: "服务器拒绝续期，请到 Magpie 官方插件重新登录", en: "Server rejected renewal; sign in again in Magpie's official plugin" },
    "tui.renewal.network_failed": { zh: "续期时网络失败", en: "Network failure during renewal" },
    "tui.renewal.save_failed": { zh: "续期成功但新登录未保存，请检查 Magpie", en: "Renewal succeeded but the new sign-in was not saved; check Magpie" },
    "tui.sync.checking": { zh: "新凭据已保存，正在同步", en: "New credentials saved; syncing" },
    "tui.sync.unverified": { zh: "登录状态待确认，请刷新看板", en: "Sign-in state unconfirmed; refresh the board" },
    "tui.detail.expiry": { zh: "登录到期：{time}（{state}，{remaining}）", en: "Sign-in expiry: {time} ({state}, {remaining})" },
    "tui.detail.expiryUnknown": { zh: "登录到期：未知", en: "Sign-in expiry: unknown" },
    "tui.detail.credits": { zh: "额度：{balance}", en: "Credits: {balance}" },
    "tui.detail.signin": { zh: "签到：{label}（由 Magpie 官方 WorkBuddy 插件负责，只读）", en: "Check-in: {label} (owned by Magpie's official WorkBuddy plugin; read-only)" },
    "tui.detail.checkinStreak": { zh: ({ days }) => ` · 连签 ${days} 天`, en: ({ days }) => ` · ${days === 1 ? "1-day" : `${days}-day`} streak` },
    "tui.detail.tasks": { zh: "成长任务：{summary}", en: "Growth tasks: {summary}" },
    "tui.tasks.summary": { zh: "共 {total} · 已领 {claimed} · 待办 {open} · 可领 {credit} 积分", en: "{total} total · {claimed} claimed · {open} open · {credit} credits claimable" },
    "tui.task.state.claimable": { zh: "可领奖", en: "claimable" },
    "tui.task.state.auto": { zh: "自动完成", en: "automatic" },
    "tui.task.state.manual": { zh: "需手动", en: "manual" },
    "tui.task.state.locked": { zh: "未解锁", en: "locked" },
    "tui.detail.taskLine": { zh: "  · {title}（{code}）[{state}] +{credit} 积分{ends}", en: "  · {title} ({code}) [{state}] +{credit} credits{ends}" },
    "tui.detail.taskEnds": { zh: "，截止 {time}", en: ", ends {time}" },
    "tui.detail.streak": { zh: "活跃连登：{days} 天 · 今日活跃：{active}", en: "Activity streak: {days} days · Active today: {active}" },
    "tui.detail.travel": { zh: "猫猫旅行：{state}", en: "Buddy travel: {state}" },
    "tui.travel.none": { zh: "还没有猫", en: "No Buddy yet" },
    "tui.travel.idle": { zh: "在家", en: "At home" },
    "tui.travel.traveling": { zh: "旅行中", en: "Traveling" },
    "tui.travel.arrived": { zh: "已归来，待领奖", en: "Back, reward pending" },
    "tui.travel.unknown": { zh: "状态未知", en: "Unknown" },
    "tui.detail.errors": { zh: "读取错误：", en: "Read errors:" },
    "tui.detail.errorLine": { zh: "  · {part}：{message}", en: "  · {part}: {message}" },
    "tui.detail.recentJob": { zh: "最近任务：{status} · {actions} · {time}", en: "Latest job: {status} · {actions} · {time}" },
    "tui.detail.noJobs": { zh: "暂无最近任务", en: "No recent runs" },
    "tui.detail.missing": { zh: "该账号已不存在或已在 Magpie 中停用。", en: "This account no longer exists or is disabled in Magpie." },
    "tui.detail.position": { zh: "行 {first}-{last}/{total}", en: "lines {first}-{last}/{total}" },

    "tui.jobs.title": { zh: "任务与签到", en: "Tasks and check-in" },
    "tui.jobs.checkinSection": { zh: "签到状态（只读；由 Magpie 官方插件负责）", en: "Check-in status (read-only; owned by Magpie's official plugin)" },
    "tui.jobs.checkinSectionShort": { zh: "签到状态（只读）", en: "Check-in status (read-only)" },
    "tui.jobs.slotsSection": { zh: "今日定时", en: "Today's schedule" },
    "tui.jobs.historySection": { zh: "执行记录", en: "Run history" },
    "tui.jobs.noSlots": { zh: "今日没有定时槽位", en: "No scheduled slots today" },
    "tui.jobs.noJobs": { zh: "暂无执行记录", en: "No run history" },
    "tui.jobs.noPersonal": { zh: "没有个人账号", en: "No personal accounts" },
    "tui.jobs.checkinLine": { zh: "{name}：{label}", en: "{name}: {label}" },
    "tui.jobs.slotLine": { zh: "{time} {kind} · {status}", en: "{time} {kind} · {status}" },
    "tui.jobs.notRetryable": { zh: "该任务当前不可重试", en: "This job cannot be retried right now" },
    "tui.jobs.missing": { zh: "该执行记录已不存在。", en: "This job record no longer exists." },
    "tui.jobs.checkinOffNote": { zh: "请在 Magpie 官方插件中开启签到开关；本界面不修改官方签到设置。", en: "Turn the check-in switch on in Magpie's official plugin; this interface never changes official check-in settings." },

    "tui.slot.daily": { zh: "活跃 · 旅行 · 福利", en: "Activity · Travel · Rewards" },
    "tui.slot.sweep": { zh: "补领清扫", en: "Claim-only sweep" },
    "tui.slot.intlDaily": { zh: "活跃 · 福利", en: "Activity · Rewards" },
    "tui.status.queued": { zh: "排队中", en: "Queued" },
    "tui.status.running": { zh: "执行中", en: "Running" },
    "tui.status.succeeded": { zh: "已完成", en: "Done" },
    "tui.status.deferred": { zh: "稍后重试", en: "Retry later" },
    "tui.status.interrupted": { zh: "已中断", en: "Interrupted" },
    "tui.status.cancelled": { zh: "已取消", en: "Cancelled" },
    "tui.status.skipped": { zh: "已跳过", en: "Skipped" },
    "tui.status.upcoming": { zh: "待执行", en: "Scheduled" },
    "tui.status.pending": { zh: "等待补跑", en: "Waiting to retry" },
    "tui.status.missed": { zh: "已错过", en: "Missed" },
    "tui.status.paused": { zh: "已暂停", en: "Paused" },

    "tui.trigger.manual": { zh: "手动", en: "manual" },
    "tui.trigger.page": { zh: "面板", en: "panel" },
    "tui.trigger.schedule": { zh: "定时", en: "schedule" },
    "tui.trigger.other": { zh: "其他", en: "other" },

    "tui.job.title": { zh: "任务详情：{id}", en: "Job details: {id}" },
    "tui.job.meta": { zh: "状态：{status} · 触发：{trigger} · 动作：{actions}", en: "Status: {status} · Trigger: {trigger} · Actions: {actions}" },
    "tui.job.taskCode": { zh: "任务码：{code}", en: "Task code: {code}" },
    "tui.job.accounts": { zh: "账号：{accounts}", en: "Accounts: {accounts}" },
    "tui.job.time": { zh: "创建 {created} · 开始 {started} · 结束 {finished}", en: "Created {created} · Started {started} · Finished {finished}" },
    "tui.job.counts": { zh: "结果：成功 {succeeded} · 失败 {failed} · 限流 {limited} · 总计 {total}", en: "Results: succeeded {succeeded} · failed {failed} · limited {limited} · total {total}" },
    "tui.job.results": { zh: "执行结果", en: "Results" },
    "tui.job.resultLine": { zh: "  · {account} · {action}：{outcome}{error}", en: "  · {account} · {action}: {outcome}{error}" },
    "tui.job.ok": { zh: "成功", en: "ok" },
    "tui.job.skipped": { zh: "跳过", en: "skipped" },
    "tui.job.retryTitle": { zh: "请求重试明细", en: "Request retry details" },
    "tui.job.retryLine": { zh: "  · {account} · {action} · {kind} · HTTP {status} · {detail}", en: "  · {account} · {action} · {kind} · HTTP {status} · {detail}" },
    "tui.job.retryFirst": { zh: "首次请求", en: "first request" },
    "tui.job.retryN": { zh: "重试 {n}/2", en: "retry {n}/2" },
    "tui.job.retryWait": { zh: "等待 {seconds} 秒后重试", en: "retrying after {seconds}s" },
    "tui.job.retryStop": { zh: "本次请求停止重试", en: "stopped retrying" },
    "tui.job.retryRecovered": { zh: "请求已恢复", en: "request recovered" },
    "tui.job.logs": { zh: "执行日志", en: "Logs" },
    "tui.job.noLogs": { zh: "暂无执行明细", en: "No details" },
    "tui.job.queuedHint": { zh: "等待空闲账号槽位…", en: "Waiting for a free account slot…" },
    "tui.job.retryOf": { zh: "本次由失败记录手动重试", en: "Manual retry of an earlier failed job" },
    "tui.job.attemptHint": { zh: "定时第 {attempt}/3 次执行", en: "Scheduled attempt {attempt}/3" },
    "tui.job.position": { zh: "行 {first}-{last}/{total}", en: "lines {first}-{last}/{total}" },

    "tui.actionMenu.title": { zh: "选择要执行的操作（目标：{targets}）", en: "Choose an action (targets: {targets})" },
    "tui.actionMenu.hint": { zh: "↑↓ 选择 · Enter 继续 · Esc 取消", en: "↑↓ choose · Enter continue · Esc cancel" },
    "tui.actionNote.all": { zh: "执行现有日常动作组合；不会调用官方每日签到领取。", en: "Runs the existing daily action set; never calls official daily check-in claiming." },
    "tui.actionNote.buddy": { zh: "将消耗成长能量开盲盒。", en: "Spends growth energy to open blind boxes." },
    "tui.actionNote.web": { zh: "执行国际版网页会话，可能调用大模型；沿用现有免费模型设置。", en: "Runs the international web session, which may call a model; uses the existing free-model setting." },
    "tui.actionNote.task": { zh: "需要输入任务码（字母、数字、_ . -，最多 80 字符）。", en: "Needs a task code (letters, digits, _ . -, up to 80 characters)." },
    "tui.actionNote.generic": { zh: "将提交到本机后台执行。", en: "Submits to the local backend." },
    "tui.taskInput.title": { zh: "输入任务码（目标：{targets}）", en: "Enter task code (targets: {targets})" },
    "tui.taskInput.hint": { zh: "直接输入，Backspace 删除，Enter 继续，Esc 取消", en: "Type the code, Backspace deletes, Enter continues, Esc cancels" },
    "tui.taskInput.empty": { zh: "任务码不能为空", en: "Task code cannot be empty" },
    "tui.taskInput.invalid": { zh: "任务码只能包含字母、数字、_ . -，最多 80 个字符", en: "Task code can only contain letters, digits, _ . -, up to 80 characters" },
    "tui.loginPick.title": { zh: "选择要通过 Magpie 原生入口登录的版本", en: "Choose the version to sign in to via Magpie's native entry" },
    "tui.loginPick.hint": { zh: "↑↓ 选择 · Enter 继续 · Esc 取消", en: "↑↓ choose · Enter continue · Esc cancel" },

    "tui.confirm.title": { zh: "确认操作", en: "Confirm action" },
    "tui.confirm.action": { zh: "操作：{action}", en: "Action: {action}" },
    "tui.confirm.targets": { zh: "目标账号：", en: "Target accounts:" },
    "tui.confirm.targetLine": { zh: "  · {name}（{kind}，{id}）", en: "  · {name} ({kind}, {id})" },
    "tui.confirm.note": { zh: "说明：{note}", en: "Note: {note}" },
    "tui.confirm.prompt": { zh: "确认执行？[y/N]（y 确认，其他键取消）", en: "Confirm? [y/N] (y confirms, any other key cancels)" },
    "tui.confirm.running": { zh: "正在提交…", en: "Submitting…" },
    "tui.confirm.cancelled": { zh: "已取消，没有执行任何操作。", en: "Cancelled; nothing was executed." },
    "tui.confirm.runAction": { zh: "运行：{action}", en: "Run: {action}" },
    "tui.confirm.retryAction": { zh: "重试失败任务 #{id}（{actions}）", en: "Retry failed job #{id} ({actions})" },
    "tui.confirm.loginAction": { zh: "通过 Magpie 原生入口登录：{realm}", en: "Sign in via Magpie's native entry: {realm}" },
    "tui.confirm.reloginAction": { zh: "通过 Magpie 原生入口重新登录账号：{name}", en: "Re-sign in via Magpie's native entry: {name}" },
    "tui.confirm.realmTarget": { zh: "目标版本：{realm}", en: "Target version: {realm}" },
    "tui.confirm.loginBrowser": { zh: "Magpie 会调用本机登录流程并可能打开浏览器；请在该浏览器中完成登录。本界面不导入 Token、不保存或显示凭据。", en: "Magpie will run its local sign-in flow and may open a browser; finish signing in there. This interface never imports tokens or saves or shows credentials." },
    "tui.confirm.pauseAction": { zh: "暂停任务：{names}", en: "Pause tasks: {names}" },
    "tui.confirm.resumeAction": { zh: "恢复任务：{names}", en: "Resume tasks: {names}" },
    "tui.confirm.pauseNote": { zh: "只修改所选账号的自动任务开关，不影响登录与看板读取。", en: "Only changes the automatic-task switches for the selected accounts; sign-in and board reads are unaffected." },
    "tui.confirm.schedulePause": { zh: "暂停国内版与国际版的全部定时", en: "Pause all China and International schedules" },
    "tui.confirm.scheduleResume": { zh: "恢复国内版与国际版的全部定时", en: "Resume all China and International schedules" },
    "tui.confirm.scheduleNote": { zh: "只修改定时开关，不影响已有登录和正在执行的手动任务。", en: "Only changes the schedule switches; existing sign-ins and running manual jobs are unaffected." },
    "tui.confirm.retryNote": { zh: "只重试该记录中失败或未完成的动作，条件由后台校验。", en: "Retries only failed or unfinished actions from this record; the backend validates the conditions." },

    "tui.result.runSubmitted": { zh: "已提交运行 {action}：{count} 个账号（任务 {id}）", en: "Submitted {action} for {count} accounts (job {id})" },
    "tui.result.retrySubmitted": { zh: "已提交重试（任务 {id}）", en: "Retry submitted (job {id})" },
    "tui.result.loginSubmitted": { zh: "已发起登录：{realm}。请在 Magpie 打开的浏览器中完成。", en: "Sign-in started: {realm}. Finish it in the browser opened by Magpie." },
    "tui.result.reloginSubmitted": { zh: "已发起重新登录：{name}。请在 Magpie 打开的浏览器中完成。", en: "Re-sign-in started: {name}. Finish it in the browser opened by Magpie." },
    "tui.result.paused": { zh: "已暂停 {count} 个账号的任务", en: "Paused tasks for {count} accounts" },
    "tui.result.resumed": { zh: "已恢复 {count} 个账号的任务", en: "Resumed tasks for {count} accounts" },
    "tui.result.schedulePaused": { zh: "已暂停国内版与国际版定时", en: "Paused China and International schedules" },
    "tui.result.scheduleResumed": { zh: "已恢复国内版与国际版定时", en: "Resumed China and International schedules" },

    "tui.error.actionFailed": { zh: "操作失败：{message}", en: "Action failed: {message}" },
    "tui.error.crash": { zh: "终端界面异常退出：{message}", en: "The terminal interface crashed: {message}" },
    "tui.label.statusData": { zh: "账号状态", en: "account status" },
    "tui.label.boardData": { zh: "账号看板", en: "account board" },
    "tui.error.noTargets": { zh: "请先用空格选择账号，或把光标移到账号上。", en: "Select an account with Space first, or move the cursor onto an account." },
    "tui.error.oldBackend": { zh: "后台版本过旧，请升级后重试。", en: "The backend is too old; upgrade and try again." },
    "tui.error.notReady": { zh: "数据尚未加载完成，请稍后再试。", en: "Data has not loaded yet; try again shortly." },
    "tui.error.timeout": { zh: "读取超时，请稍后重试。", en: "Timed out; try again later." },
    "tui.narrow.tooSmall": { zh: "终端窗口过小（{cols}x{rows}）。请调整到至少 24 列 × 6 行。", en: "The terminal window is too small ({cols}x{rows}). Resize to at least 24 columns × 6 rows." },
    "tui.terminal.required": { zh: "tui 需要交互式终端（TTY）。请在真实终端中运行 bun cli.mjs tui 或 node cli.mjs tui。", en: "tui requires an interactive terminal (TTY). Run bun cli.mjs tui or node cli.mjs tui in a real terminal." },
    "tui.usage.badArg": { zh: "未知的 tui 参数：{arg}。用法：bun cli.mjs tui [--help]", en: "Unknown tui argument: {arg}. Usage: bun cli.mjs tui [--help]" },
    "tui.label.unknownAccount": { zh: "未知账号", en: "Unknown account" },
    "tui.label.system": { zh: "系统", en: "System" },
    "tui.label.unknownAction": { zh: "任务请求", en: "Job request" },
    "tui.label.noAccount": { zh: "（无）", en: "(none)" },
    "tui.yes": { zh: "是", en: "yes" },
    "tui.no": { zh: "否", en: "no" },

    // CLI and installer
    "cli.confirmAllStopped": { zh: "先停止所有共用此数据目录的后台，再运行：bun cli.mjs recover-legacy-lock --confirm-all-stopped", en: "Stop every backend sharing this data directory first, then run: bun cli.mjs recover-legacy-lock --confirm-all-stopped" },
    "cli.legacyLockBackedUp": { zh: ({ dir }) => `已备份旧版后台锁：${dir}。现在可以启动新版后台。`, en: ({ dir }) => `Backed up the legacy backend lock: ${dir}. You can now start the new backend.` },
    "cli.usage": { zh: "用法：bun cli.mjs status | board | run [all|activity|tasks|sweep|task <任务码>|travel|bonus|night|web|inspect] | pause | resume | tui（pause/resume 同时暂停或开启国内版与国际版的定时；tui 为交互式终端界面）", en: "Usage: bun cli.mjs status | board | run [all|activity|tasks|sweep|task <task code>|travel|bonus|night|web|inspect] | pause | resume | tui (pause/resume pause or resume both China and International schedules; tui opens the terminal interface)" },
    "install.macOnly": { zh: "此自用安装器目前支持 macOS；其他平台可直接运行 server.mjs 并自行配置后台服务", en: "This personal installer currently supports macOS only; on other platforms run server.mjs and configure the background service yourself" },
    "install.replacedDuplicate": { zh: ({ file }) => `已停用重复的后台服务：${file}（原文件改名为 ${file}.replaced）`, en: ({ file }) => `Disabled the duplicate backend service: ${file} (renamed to ${file}.replaced)` },
    "install.startFailed": { zh: ({ detail }) => `后台服务启动失败：${detail}`, en: ({ detail }) => `Backend service failed to start: ${detail}` },
    "install.launchctlExit": { zh: ({ code }) => `launchctl 退出码 ${code}`, en: ({ code }) => `launchctl exited with code ${code}` },
    "install.installed": { zh: ({ destination, port }) => `已安装 WorkBuddy Plus：${destination}\n面板：http://127.0.0.1:${port}`, en: ({ destination, port }) => `Installed WorkBuddy Plus: ${destination}\nPanel: http://127.0.0.1:${port}` },
  };

  const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const MCP_META_KEYS = new Set(["msgId", "msgParams", "errorMeta", "errorStatus", "logFailed", "errorMsgId", "errorMsgParams", "noteId", "stateId", "blockedId", "noticeMsgId", "noticeMsgParams"]);
  const ACTION_IDS = ["all", "activity", "tasks", "sweep", "task", "travel", "buddy", "compensation", "bonus", "night", "web", "inspect"];
  const ACTION_BY_ZH = new Map(ACTION_IDS.map(id => [MESSAGES[`action.${id}`].zh, id]));
  const OUTCOME_BY_ZH = new Map([["部分失败", "engine.outcomePartial"], ["被限流", "engine.outcomeLimited"], ["失败", "engine.outcomeFailed"]]);
  const WHY_BY_ZH = new Map([["设置指定", "webagent.why.setting"], ["当前免费", "webagent.why.free"], ["没有免费模型", "webagent.why.noFree"], ["备用", "webagent.why.fallback"]]);
  const SINGLE_BY_ZH = new Map([["已领奖", "engine.singleClaimed"], ["已经领过", "engine.singleDone"], ["需要手动完成", "engine.singleManual"], ["当前不处理", "engine.singleSkip"], ["未达成，未领奖", "engine.singleOpen"]]);
  const REALM_BY_ZH = new Map([["国内版", "label.realmCn"], ["国际版", "label.realmIntl"]]);
  let campaignIds;
  function campaignRef(value) {
    if (!campaignIds) {
      campaignIds = new Map();
      for (const id of Object.keys(MESSAGES)) if (/^campaign\.(?:label|task)\./.test(id) && typeof MESSAGES[id].zh === "string") campaignIds.set(MESSAGES[id].zh, id);
    }
    const id = campaignIds.get(value);
    return id ? { msgId: id } : value;
  }
  function campaignText(locale, value) {
    const ref = campaignRef(value);
    return ref && typeof ref === "object" ? renderMessage(locale, ref.msgId) : value;
  }

  const sensitiveKey = /^(?:(?:access|refresh)(?:[_-]?token)?|token|input(?:Trunc)?|api[_-]?key|authorization|cookie|password|passwd|(?:client[_-]?)?secret)$/i;
  function cleanParamText(value) {
    let text = String(value);
    // Drop the rest of an echoed body or cookie: it may contain delimiters,
    // nested JSON or line breaks, so a single-word replacement is insufficient.
    const fields = /(?<![\w-])(["']?)([\w-]+)\\*\1\s*[:=]\s*(["']?)/g;
    for (const match of text.matchAll(fields)) {
      const [, quote, key, valueQuote] = match;
      if (sensitiveKey.test(key) && (quote || valueQuote || /^(?:input|cookie)/i.test(key))) {
        text = text.slice(0, match.index) + "***";
        break;
      }
    }
    text = text.replace(/(https?:\/\/)[^/\s]+@/gi, "$1***@");
    text = text.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 ***");
    text = text.replace(/((?:access|refresh)(?:[_-]?token)?|\btoken|api[_-]?key|authorization|cookie|password|passwd|secret)(\s*[=:]\s*)(?!(?:Bearer|Basic)\s+\*\*\*)[^\s&;,"']+/gi, "$1$2***");
    if (text.length > 1000) text = `${text.slice(0, 997)}...`;
    return text;
  }
  function cleanParam(value, depth = 0) {
    if (value == null) return value;
    if (typeof value === "string") return cleanParamText(value);
    if (typeof value === "number" || typeof value === "boolean") return value;
    if (depth > 4) return "";
    if (Array.isArray(value)) return value.map(item => cleanParam(item, depth + 1));
    if (typeof value === "object") {
      if (typeof value.msgId === "string") return { msgId: value.msgId, msgParams: cleanParams(value.msgParams, depth) };
      if (typeof value.legacy === "string") return { legacy: cleanParamText(value.legacy) };
      return "***";
    }
    return cleanParamText(String(value));
  }
  function cleanParams(params, depth = 0) {
    if (!params || typeof params !== "object" || depth > 4) return {};
    const out = {};
    for (const key of Object.keys(params)) out[key] = sensitiveKey.test(key) ? "***" : cleanParam(params[key], depth + 1);
    return out;
  }
  function resolveParam(locale, value) {
    if (value && typeof value === "object" && typeof value.msgId === "string") return renderMessage(locale, value.msgId, value.msgParams);
    if (value && typeof value === "object" && typeof value.legacy === "string") return legacyText(locale, value.legacy);
    if (Array.isArray(value)) return value.map(item => resolveParam(locale, item));
    if (value == null) return "";
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
    return String(value);
  }
  function renderMessage(locale, id, params, fallback) {
    const entry = hasOwn(MESSAGES, id) && MESSAGES[id];
    const lang = locale === "en" ? "en" : "zh";
    if (!entry) return fallback == null ? "" : String(fallback);
    const vars = {};
    if (params && typeof params === "object") for (const key of Object.keys(params)) vars[key] = resolveParam(locale, params[key]);
    const chosen = hasOwn(entry, lang) ? entry[lang] : entry.zh;
    return format(chosen, vars);
  }
  let legacyExact;
  function exactLegacy(locale, value) {
    if (!legacyExact) {
      legacyExact = new Map();
      for (const id of Object.keys(MESSAGES)) {
        const entry = MESSAGES[id];
        if (typeof entry.zh === "string" && !/\{\w+\}/.test(entry.zh) && !legacyExact.has(entry.zh)) legacyExact.set(entry.zh, id);
      }
    }
    const id = legacyExact.get(value);
    return id ? renderMessage(locale, id) : null;
  }
  function detailText(locale, text, depth) {
    return text == null || text === "" ? "" : legacyText(locale, String(text), depth + 1);
  }
  function actionRef(name) {
    const id = ACTION_BY_ZH.get(name);
    return id ? { msgId: `action.${id}` } : name;
  }
  function outcomeRef(name) {
    const id = OUTCOME_BY_ZH.get(name);
    return id ? { msgId: id } : name;
  }
  function realmRef(name) {
    const id = REALM_BY_ZH.get(name);
    return id ? { msgId: id } : name;
  }
  function whyRef(name) {
    const id = WHY_BY_ZH.get(name);
    return id ? { msgId: id } : name;
  }
  function actionByCode(code) {
    return ACTION_IDS.includes(code) ? { msgId: `action.${code}` } : code;
  }
  function splitKnown(text, separator) {
    return text.split(separator).map(item => ACTION_IDS.includes(item) ? { msgId: `action.${item}` } : actionRef(item));
  }
  function parseCampaignSummary(locale, raw) {
    if (!raw.startsWith("活动：") || raw === MESSAGES["engine.campaignNone"].zh) return null;
    const pieces = raw.slice("活动：".length).split("，"), items = [];
    for (const piece of pieces) {
      let m;
      if ((m = /^完成 (\d+) 项$/.exec(piece))) items.push({ msgId: "engine.campaignDone", msgParams: { count: Number(m[1]) } });
      else if ((m = /^领取 (\d+) 项(?: \+([\d.]+) 积分)?$/.exec(piece))) items.push({ msgId: "engine.campaignClaimed", msgParams: { count: Number(m[1]), earned: m[2] || "" } });
      else if ((m = /^(\d+) 项待上游落账$/.exec(piece))) items.push({ msgId: "engine.campaignPending", msgParams: { count: Number(m[1]) } });
      else if ((m = /^(\d+) 项需手动$/.exec(piece))) items.push({ msgId: "engine.campaignManual", msgParams: { count: Number(m[1]) } });
      else if ((m = /^(\d+) 项 App 对话按设置跳过$/.exec(piece))) items.push({ msgId: "engine.campaignAppSkipped", msgParams: { count: Number(m[1]) } });
      else return null;
    }
    return renderMessage(locale, "engine.campaignSummary", { items });
  }
  function parseClaimSummary(locale, raw) {
    if (!raw.startsWith("本次领奖 ")) return null;
    const parts = raw.split("；"), head = /^本次领奖 (\d+) 项$/.exec(parts[0]);
    if (!head) return null;
    const items = [{ msgId: "engine.claimSummaryHead", msgParams: { count: Number(head[1]) } }];
    for (const part of parts.slice(1)) {
      let m;
      if ((m = /^(\d+) 项未达成$/.exec(part))) items.push({ msgId: "engine.claimOpen", msgParams: { count: Number(m[1]) } });
      else if ((m = /^(\d+) 项尚未适配：(.+)$/.exec(part))) items.push({ msgId: "engine.claimManual", msgParams: { count: Number(m[1]), items: m[2].split("、") } });
      else if ((m = /^(\d+) 项已暂停$/.exec(part))) items.push({ msgId: "engine.claimStopped", msgParams: { count: Number(m[1]) } });
      else return null;
    }
    return renderMessage(locale, "engine.claimSummary", { items });
  }
  function parseSweepSummary(locale, raw) {
    if (!raw.startsWith("补领：接取 ")) return null;
    const parts = raw.split("；"), head = /^补领：接取 (\d+) 项$/.exec(parts[0]);
    if (!head) return null;
    const items = [{ msgId: "engine.sweepAccepted", msgParams: { accepted: Number(head[1]) } }];
    for (const part of parts.slice(1)) {
      let m;
      if ((m = /^领取 (\d+) 项(?: \+([\d.]+) 积分)?(?: \/ ([\d.]+) 能量)?$/.exec(part))) items.push({ msgId: "engine.sweepClaimed", msgParams: { count: Number(m[1]), credit: m[2] || "", energy: m[3] || "" } });
      else if ((m = /^(\d+) 项失败$/.exec(part))) items.push({ msgId: "engine.sweepFailed", msgParams: { count: Number(m[1]) } });
      else return null;
    }
    return renderMessage(locale, "engine.sweepSummary", { items });
  }
  function parseNetworkNotice(locale, raw) {
    if (!/^(?:国内版|国际版)(?:、(?:国内版|国际版))*?：/.test(raw)) return null;
    const groups = raw.split(/；(?=(?:国内版|国际版)(?:、|：))/);
    const items = [];
    for (const group of groups) {
      const m = /^((?:国内版|国际版)(?:、(?:国内版|国际版))*?)：(?:暂停至 (.+?)；)?([\s\S]+)$/.exec(group);
      if (!m) return null;
      const realms = m[1].split("、").map(realmRef);
      const detail = m[3] === "手动执行仍可用" ? "" : detailText(locale, m[3], 0);
      const ref = { msgId: "runner.networkNotice", msgParams: { realms, time: m[2] || "", detail } };
      items.push(ref);
    }
    return items.length === 1 ? renderMessage(locale, items[0].msgId, items[0].msgParams) : renderMessage(locale, "runner.networkNoticeMulti", { items });
  }
  function legacyParams(id, match, locale, depth) {
    const m = match, d = value => detailText(locale, value, depth);
    switch (id) {
      case "engine.dailyDone": return { name: m[1] === "国际版网页会话" ? { msgId: "label.webSession" } : m[1] === "连登活跃" ? { msgId: "action.activity" } : m[1] };
      case "engine.rewardClaimed": return { title: m[1], credit: m[2], energy: m[3] };
      case "engine.expertRecognized": return { title: m[1] };
      case "engine.unsupportedTask": return { title: m[1], url: m[2] || "" };
      case "engine.notAcceptable": return { title: m[1], detail: d(m[2] || "") };
      case "engine.acceptFailed": return { code: m[1], detail: d(m[2]) };
      case "engine.missingProgress": return { code: m[1] };
      case "engine.reportedToday": return { title: m[1], count: Number(m[2]) };
      case "engine.paceWait": return { title: m[1], minutes: m[2] };
      case "engine.reportedTotal": return { title: m[1], count: Number(m[2]) };
      case "engine.progressDisappeared": return { code: m[1] };
      case "engine.progressPending": return { title: m[1], current: m[2], target: m[3] };
      case "engine.miniListFailed": return { detail: d(m[1]) };
      case "engine.reportPaused": return { title: m[1], days: Number(m[2]) };
      case "engine.campaignError": return { detail: d(m[1]) };
      case "engine.campaignReadFailed": return { detail: d(m[1]) };
      case "engine.roundPartial": return { items: m[1].split("；").map(d) };
      case "engine.taskFailed": return { code: m[1], detail: d(m[2]) };
      case "engine.giftClaimError": return { title: { msgId: "label.giftNewcomer" }, detail: d(m[2]) };
      case "engine.taskNotInList": return { code: m[1] };
      case "engine.sweepTaskFailed": return { code: m[1], detail: d(m[2]) };
      case "engine.campaignFailure": return { detail: d(m[1]) };
      case "engine.campaignSweepFailed": return { detail: d(m[1]) };
      case "engine.sweepHadFailures": return { items: m[1].split("；").map(d) };
      case "engine.activityEffective": return { where: m[1] === "国内" ? { msgId: "label.realmCnShort" } : realmRef(m[1]), days: m[2] };
      case "engine.webPaused": return { detail: d(m[1]) };
      case "engine.webCleanupUnconfirmed": {
        const missing = m[1].split("、").map(item => d(item)).join(locale === "en" ? ", " : "、");
        return { missing };
      }
      case "engine.webFallback": return { model: m[1], detail: d(m[2]), fallback: m[3] };
      case "engine.webDone": return { model: m[1], why: m[2] ? whyRef(m[2]) : "", seconds: m[3] };
      case "engine.buddySkipped": return { reason: d(m[1]) };
      case "engine.buddyOpened": return { count: Number(m[1]), names: m[2].split("、") };
      case "engine.travelClaimed": return { credit: m[1] };
      case "engine.unknownTravelState": return { state: m[1] };
      case "engine.travelStarted": return { location: m[1] };
      case "engine.compClaimedAmount": return { credit: m[1] };
      case "engine.makeupSigned": return { date: m[1] };
      case "engine.streakRedeemed": return { tier: m[1] };
      case "engine.lotteryDraw": return { draw: m[1], total: m[2], prize: m[3], physical: !!m[4] };
      case "engine.giftClaimed": return { title: { msgId: "label.giftNewcomer" }, credit: m[2] };
      case "engine.roundLimited": return { partial: !!m[1], items: splitKnown(m[2], "、") };
      case "engine.roundFailed": return { partial: !!m[1], items: splitKnown(m[2], "、") };
      case "runner.magpieExit": return { code: m[1] };
      case "runner.networkPausedUntil": return { count: Number(m[1]), time: m[2] };
      case "runner.networkFailure": {
        let detail = m[4], diagnostic = "";
        const tail = /^(.*)（([^（）]*)）$/.exec(detail);
        if (tail) { detail = tail[1]; diagnostic = tail[2]; }
        return { action: actionRef(m[1]), count: Number(m[2]), max: Number(m[3]), detail: d(detail), diagnostic: d(diagnostic) };
      }
      case "runner.restricted": return { action: actionRef(m[1]), detail: d(m[2]) };
      case "runner.startAction": return { action: actionRef(m[1]) };
      case "runner.notDispatched": return { action: actionRef(m[1]) };
      case "runner.actionDone": return ACTION_BY_ZH.has(m[1]) ? { action: actionRef(m[1]) } : null;
      case "client.rateLimited": return { path: m[1] };
      case "client.proxyUnreachable": return { host: m[1], code: m[2] };
      case "client.proxyConnect": return { host: m[1] };
      case "client.httpError": return { path: m[1], status: m[2], detail: m[3] };
      case "client.httpNotJson": return { path: m[1], status: m[2], type: m[3] === "未知类型" ? "" : m[3] };
      case "webagent.notJson": return { status: m[1] };
      case "webagent.httpError": return { status: m[1], detail: d(m[2]) };
      case "webagent.sandboxStream": return { status: m[1], connection: !m[2] };
      case "webagent.sandboxStatus": return { method: m[1], status: m[2] };
      case "webagent.sandboxRejected": return { method: m[1] };
      case "webagent.sessionState": return { status: m[1] };
      case "webagent.timeout": return { seconds: m[1], status: m[2] === "未知" ? "" : m[2] };
      case "campaign.appCreateFailed": return { detail: d(m[1]) };
      case "campaign.appBootstrapFailed": return { detail: d(m[1]) };
      case "campaign.appBootstrapHttp": return { status: m[1] };
      case "campaign.checkFailed": return { campaign: campaignRef(m[1]), task: campaignRef(m[2]), detail: d(m[3]) };
      case "server.alreadyVersion": return { version: m[1] };
      case "server.handoffExit": return { version: m[1] };
      case "index.serviceNotStarted": return { file: m[1] };
      case "index.backendHttp": return { status: m[1] };
      case "index.connectionReset": return { log: m[1] };
      case "index.versionUnconfirmed": return { base: m[1] };
      case "events.unknownKind": return { kind: m[1] };
      default: return null;
    }
  }
  function legacyText(locale, raw, depth = 0) {
    if (locale !== "en" || typeof raw !== "string" || !raw) return raw;
    if (depth > 4) return raw;
    const exact = exactLegacy(locale, raw);
    if (exact !== null) return exact;
    let parsed = parseCampaignSummary(locale, raw) ?? parseClaimSummary(locale, raw) ?? parseSweepSummary(locale, raw) ?? parseNetworkNotice(locale, raw);
    if (parsed !== null) return parsed;
    const single = /^(.+?)：(已领奖|已经领过|需要手动完成|当前不处理|未达成，未领奖)$/.exec(raw);
    if (single) return renderMessage(locale, "engine.singleStatus", { title: single[1], status: { msgId: SINGLE_BY_ZH.get(single[2]) } });
    const engineOutcome = /^(.+?) (部分失败|被限流|失败)：([\s\S]+)$/.exec(raw);
    if (engineOutcome && ACTION_BY_ZH.has(engineOutcome[1])) return renderMessage(locale, "engine.actionOutcome", { name: actionRef(engineOutcome[1]), outcome: outcomeRef(engineOutcome[2]), detail: detailText(locale, engineOutcome[3], depth) });
    const campaignTask = /^([^/：\n]+)\/([^：\n]+)：([\s\S]+)$/.exec(raw);
    if (campaignTask && /^(星巴克协作|记者节福利活动)$/.test(campaignTask[1]) && !raw.includes("：查看失败 ")) return renderMessage(locale, "campaign.taskFailed", { campaign: campaignRef(campaignTask[1]), task: campaignRef(campaignTask[2]), detail: detailText(locale, campaignTask[3], depth) });
    const campaignOnly = /^(星巴克协作|记者节福利活动)：([\s\S]+)$/.exec(raw);
    if (campaignOnly) return renderMessage(locale, "campaign.campaignFailed", { campaign: campaignRef(campaignOnly[1]), detail: detailText(locale, campaignOnly[2], depth) });
    const runnerOutcome = /^([a-z]+) (部分失败|被限流|失败)：([\s\S]+)$/.exec(raw);
    if (runnerOutcome && ACTION_IDS.includes(runnerOutcome[1])) return renderMessage(locale, "runner.actionOutcome", { action: runnerOutcome[1], label: actionRef(runnerOutcome[1]), outcome: outcomeRef(runnerOutcome[2]), detail: detailText(locale, runnerOutcome[3], depth) });
    const notJson = /^(\S+): HTTP (\d{3})，上游返回 (.+)，不是 JSON$/.exec(raw);
    if (notJson) return renderMessage(locale, "client.httpNotJson", { path: notJson[1], status: notJson[2], type: notJson[3] === "未知类型" ? "" : notJson[3] });
    const codedTask = /^([A-Za-z0-9_.-]+)：([\s\S]+)$/.exec(raw);
    if (codedTask) return renderMessage(locale, "engine.taskFailed", { code: codedTask[1], detail: detailText(locale, codedTask[2], depth) });
    const noResponse = /^后台无响应：访问 (.+?) 超时，请查看 (.+?)。(.*)$/.exec(raw);
    if (noResponse) return renderMessage(locale, "index.noResponse", { base: noResponse[1], log: noResponse[2], win32: !!noResponse[3] });
    for (const id of Object.keys(MESSAGES)) {
      const entry = MESSAGES[id];
      if (!entry.legacy) continue;
      for (const pattern of entry.legacy) {
        const match = pattern.exec(raw);
        if (!match) continue;
        const params = legacyParams(id, match, locale, depth);
        if (params) return renderMessage(locale, id, params);
      }
    }
    return raw;
  }
  function localizeText(locale, value) {
    const text = value == null ? "" : String(value);
    return locale === "en" ? legacyText(locale, text) : text;
  }
  function localizeRecord(locale, record, textField = "message", idField = "msgId", paramsField = "msgParams") {
    if (record == null) return "";
    if (typeof record === "string") return localizeText(locale, record);
    const raw = record[textField] == null ? "" : String(record[textField]);
    if (locale !== "en") return raw;
    if (typeof record[idField] === "string" && hasOwn(MESSAGES, record[idField])) return renderMessage(locale, record[idField], record[paramsField], raw);
    return legacyText(locale, raw);
  }
  function localizeError(locale, value) {
    if (value == null) return "";
    if (value instanceof Error || (typeof value === "object" && typeof value.message === "string" && value.msgId)) {
      if (typeof value.msgId === "string" && hasOwn(MESSAGES, value.msgId)) return renderMessage(locale, value.msgId, value.msgParams, value.message);
      return localizeRecord(locale, { message: value.message, msgId: value.msgId, msgParams: value.msgParams });
    }
    if (typeof value === "object") {
      if ("error" in value) {
        if (typeof value.errorMsgId === "string" && hasOwn(MESSAGES, value.errorMsgId)) return renderMessage(locale, value.errorMsgId, value.errorMsgParams, value.error);
        return localizeRecord(locale, value, "error", "errorMsgId", "errorMsgParams");
      }
      if ("message" in value) {
        if (typeof value.msgId === "string" && hasOwn(MESSAGES, value.msgId)) return renderMessage(locale, value.msgId, value.msgParams, value.message);
        return localizeRecord(locale, value, "message");
      }
    }
    return localizeText(locale, value);
  }
  let sourceIds;
  function sourceIds_() {
    if (!sourceIds) {
      sourceIds = new Map();
      for (const id of Object.keys(MESSAGES)) if (id.startsWith("source.") && !sourceIds.has(MESSAGES[id].zh)) sourceIds.set(MESSAGES[id].zh, id);
    }
    return sourceIds;
  }
  function localizeSource(locale, value) {
    if (locale !== "en" || value == null) return value == null ? "" : String(value);
    const key = String(value), id = sourceIds_().get(key);
    return id ? renderMessage(locale, id) : localizeText(locale, key);
  }
  function localizeName(locale, value) {
    const text = String(value ?? "");
    const device = /^设备 ([0-9A-F]{8})$/.exec(text);
    if (device) return renderMessage(locale, "sync.deviceName", { id: device[1], locale });
    const key = /^密钥 ([0-9A-Z]{6})$/.exec(text);
    if (key) return renderMessage(locale, "sync.keyName", { id: key[1], locale });
    if (text === MESSAGES["board.packageFallback"].zh) return renderMessage(locale, "board.packageFallback");
    if (text === MESSAGES["board.enterpriseQuota"].zh) return renderMessage(locale, "board.enterpriseQuota");
    return localizeText(locale, text);
  }
  function localizeSync(locale, view) {
    if (locale !== "en" || !view || typeof view !== "object") return view;
    const out = { ...view };
    if (Array.isArray(view.devices)) out.devices = view.devices.map(device => ({ ...device, ...(typeof device.name === "string" ? { name: localizeName(locale, device.name) } : {}) }));
    if (view.snapshot && typeof view.snapshot === "object") out.snapshot = { ...view.snapshot, ...(typeof view.snapshot.name === "string" ? { name: localizeName(locale, view.snapshot.name) } : {}) };
    if (Array.isArray(view.choices)) out.choices = view.choices.map(choice => ({ ...choice, ...(choice.kind === "api" && typeof choice.name === "string" ? { name: localizeName(locale, choice.name) } : {}) }));
    return out;
  }
  function localizeFault(locale, fault) {
    if (!fault || typeof fault !== "object") return fault;
    const out = { ...fault };
    if (fault.stateId === "unresponsive" || fault.state === MESSAGES["index.faultUnresponsive"].zh) out.state = renderMessage(locale, "index.faultUnresponsive");
    else if (fault.stateId === "startFailed" || fault.state === MESSAGES["index.faultStartFailed"].zh) out.state = renderMessage(locale, "index.faultStartFailed");
    if (fault.noticeMsgId && hasOwn(MESSAGES, fault.noticeMsgId)) out.notice = renderMessage(locale, fault.noticeMsgId, fault.noticeMsgParams, fault.notice);
    else if (typeof fault.notice === "string") out.notice = legacyText(locale, fault.notice);
    if (fault.blockedId === "unresponsive" || fault.blocked === MESSAGES["index.faultBlockedUnresponsive"].zh) out.blocked = renderMessage(locale, "index.faultBlockedUnresponsive");
    else if (fault.blockedId === "notRunning" || fault.blocked === MESSAGES["index.faultBlockedNotRunning"].zh) out.blocked = renderMessage(locale, "index.faultBlockedNotRunning");
    return out;
  }
  function errorStatusOf(meta, raw) {
    if (meta && typeof meta === "object") {
      if (Number.isFinite(Number(meta.status)) && Number(meta.status) > 0) return Number(meta.status);
      if (meta.msgId === "client.rateLimited") return 429;
      if (meta.msgId === "client.httpError" || meta.msgId === "client.httpNotJson") {
        const status = Number(meta.msgParams?.status);
        if (Number.isFinite(status) && status > 0) return status;
      }
    }
    const text = String(raw || "");
    const m = /^(?:[^:\n]+: )?HTTP (\d{3})(?:[，,]|$)/.exec(text) || /（HTTP (\d{3})）/.exec(text);
    return m ? Number(m[1]) : null;
  }
  function localizeModels(locale, models) {
    if (!models || typeof models !== "object") return models;
    const out = { ...models };
    for (const kind of ["cn", "ent", "intl"]) {
      const value = models[kind];
      if (!value || typeof value !== "object") continue;
      const copy = { ...value };
      if (typeof value.error === "string") copy.error = localizeRecord(locale, { error: value.error, errorMsgId: value.errorMsgId, errorMsgParams: value.errorMsgParams }, "error", "errorMsgId", "errorMsgParams");
      if (value.plan && typeof value.plan === "object") {
        copy.plan = { ...value.plan, ...(typeof value.plan.name === "string" && value.plan.name === MESSAGES["label.enterprisePlan"].zh ? { name: renderMessage(locale, "label.enterprisePlan") } : {}) };
      }
      if (Array.isArray(value.models)) copy.models = value.models.map(model => localizeModel(locale, model));
      out[kind] = copy;
    }
    return out;
  }
  function localizeModel(locale, model) {
    if (!model || typeof model !== "object") return model;
    const out = { ...model };
    if (model.promo && typeof model.promo.hours === "string" && model.promo.hours) {
      const parts = model.promo.hours.split("、").map(part => part === MESSAGES["label.offPeak"].zh ? renderMessage(locale, "label.offPeak") : part);
      out.promo = { ...model.promo, hours: parts.join(locale === "en" ? ", " : "、") };
    }
    return out;
  }
  function localizeJob(locale, job, strip) {
    if (!job || typeof job !== "object") return job;
    const out = { ...job };
    if (Array.isArray(job.logs)) out.logs = job.logs.map(entry => {
      const copy = { ...entry };
      if (typeof entry.message === "string") copy.message = localizeRecord(locale, entry);
      if (!strip && locale === "en") copy.logFailed = entry.level === "error" || (!entry.level && /失败|限流|中断|错误|HTTP [45]/.test(String(entry.message || "")));
      return copy;
    });
    if (Array.isArray(job.queue)) out.queue = job.queue.map(row => ({ ...row, ...(typeof row.message === "string" ? { message: localizeRecord(locale, row) } : {}) }));
    if (Array.isArray(job.results)) out.results = job.results.map(result => {
      const copy = { ...result };
      if (typeof result.error === "string") copy.error = localizeRecord(locale, { error: result.error, errorMsgId: result.errorMsgId, errorMsgParams: result.errorMsgParams }, "error", "errorMsgId", "errorMsgParams");
      if (result.data && typeof result.data === "object" && !Array.isArray(result.data)) {
        const data = { ...result.data };
        if (typeof data.error === "string") data.error = localizeText(locale, data.error);
        if (typeof data.message === "string") data.message = localizeRecord(locale, data);
        copy.data = data;
      }
      return copy;
    });
    return out;
  }
  function localizeRow(locale, row, strip) {
    if (!row || typeof row !== "object") return row;
    const out = { ...row };
    if (row.errors && typeof row.errors === "object") {
      const meta = row.errorMeta && typeof row.errorMeta === "object" ? row.errorMeta : {};
      const errors = {}, status = {};
      for (const [key, value] of Object.entries(row.errors)) {
        errors[key] = localizeRecord(locale, { error: value, errorMsgId: meta[key]?.msgId, errorMsgParams: meta[key]?.msgParams }, "error", "errorMsgId", "errorMsgParams");
        const code = errorStatusOf(meta[key], value);
        if (code) status[key] = code;
      }
      out.errors = errors;
      if (!strip) out.errorStatus = status;
    }
    if (!strip && row.errorMeta) out.errorMeta = row.errorMeta;
    if (row.balance && typeof row.balance === "object") {
      const balance = { ...row.balance };
      if (Array.isArray(balance.packages)) balance.packages = balance.packages.map(item => ({ ...item, ...(typeof item.name === "string" ? { name: localizeName(locale, item.name) } : {}) }));
      if (Array.isArray(balance.grants)) balance.grants = balance.grants.map(item => ({ ...item, ...(typeof item.name === "string" ? { name: localizeName(locale, item.name) } : {}) }));
      out.balance = balance;
    }
    if (Array.isArray(row.campaigns)) out.campaigns = row.campaigns.map(c => ({
      ...c,
      ...(typeof c.label === "string" ? { label: campaignText(locale, c.label) } : {}),
      ...(typeof c.error === "string" ? { error: localizeText(locale, c.error) } : {}),
      ...(Array.isArray(c.tasks) ? { tasks: c.tasks.map(task => ({ ...task, ...(typeof task.label === "string" ? { label: campaignText(locale, task.label) } : {}) })) } : {})
    }));
    if (row.ledger && typeof row.ledger === "object") {
      const ledger = { ...row.ledger };
      if (Array.isArray(ledger.sources)) ledger.sources = ledger.sources.map(item => Array.isArray(item) && typeof item[0] === "string" ? [localizeSource(locale, item[0]), ...item.slice(1)] : item);
      if (Array.isArray(ledger.entries)) ledger.entries = ledger.entries.map(entry => ({
        ...entry,
        // Older ledgers marked reasonless Bonus Packs only by their Chinese source.
        ...(!strip && entry.source === MESSAGES["source.active"].zh ? { activityReward: true } : {}),
        ...(typeof entry.source === "string" ? { source: localizeSource(locale, entry.source) } : {}),
        ...(typeof entry.name === "string" ? { name: localizeName(locale, entry.name) } : {})
      }));
      out.ledger = ledger;
    }
    if (row.tasks && typeof row.tasks === "object" && Array.isArray(row.tasks.open)) {
      out.tasks = { ...row.tasks, open: row.tasks.open.map(task => {
        let note = task.note;
        if (task.noteId === "events.intlUsageNote" || task.noteId === "board.taskUnsupportedNote") note = renderMessage(locale, task.noteId);
        else if (typeof note === "string") note = localizeText(locale, note);
        return { ...task, note };
      }) };
    }
    if (row.usage && typeof row.usage === "object") {
      const usage = { ...row.usage };
      const modelName = value => value === MESSAGES["board.unknownModel"].zh ? renderMessage(locale, "board.unknownModel") : value;
      if (Array.isArray(usage.models)) usage.models = usage.models.map(item => ({ ...item, ...(typeof item.model === "string" ? { model: modelName(item.model) } : {}) }));
      if (Array.isArray(usage.recent)) usage.recent = usage.recent.map(item => ({ ...item, ...(typeof item.model === "string" ? { model: modelName(item.model) } : {}) }));
      if (Array.isArray(usage.days)) usage.days = usage.days.map(day => ({ ...day, ...(Array.isArray(day.models) ? { models: day.models.map(item => ({ ...item, ...(typeof item.model === "string" ? { model: modelName(item.model) } : {}) })) } : {}) }));
      out.usage = usage;
    }
    for (const key of ["restricted", "webPaused"]) {
      if (row[key] && typeof row[key] === "object" && typeof row[key].message === "string") out[key] = { ...row[key], message: localizeRecord(locale, row[key]) };
    }
    return out;
  }
  function localizeView(locale, view, options = {}) {
    if (!view || typeof view !== "object") return view;
    const strip = options.stripMetadata === true;
    if (locale !== "en" && !strip) return view;
    const out = { ...view };
    if (view.fault) out.fault = localizeFault(locale, view.fault);
    for (const key of ["networkPaused", "signin"]) if (view[key] && typeof view[key] === "object") {
      out[key] = { ...view[key], ...(typeof view[key].message === "string" ? { message: localizeRecord(locale, view[key]) } : {}) };
    }
    for (const key of ["request", "usageBackfill"]) if (view[key] && typeof view[key] === "object") {
      const copy = { ...view[key] };
      if (typeof view[key].error === "string") copy.error = localizeRecord(locale, { error: view[key].error, errorMsgId: view[key].errorMsgId, errorMsgParams: view[key].errorMsgParams }, "error", "errorMsgId", "errorMsgParams");
      if (typeof view[key].message === "string") copy.message = localizeRecord(locale, view[key]);
      out[key] = copy;
    }
    if (Array.isArray(view.pageReceipts)) out.pageReceipts = view.pageReceipts.map(note => {
      const copy = { ...note };
      if (typeof note.error === "string") copy.error = localizeRecord(locale, { error: note.error, errorMsgId: note.errorMsgId, errorMsgParams: note.errorMsgParams }, "error", "errorMsgId", "errorMsgParams");
      if (typeof note.message === "string") copy.message = localizeRecord(locale, note);
      return copy;
    });
    if (view.sync && typeof view.sync === "object") out.sync = localizeSync(locale, view.sync);
    if (Array.isArray(view.accounts)) out.accounts = view.accounts.map(row => localizeRow(locale, row, strip));
    if (Array.isArray(view.jobs)) out.jobs = view.jobs.map(job => localizeJob(locale, job, strip));
    if (Array.isArray(view.pastPrizeJobs)) out.pastPrizeJobs = view.pastPrizeJobs.map(job => localizeJob(locale, job, strip));
    if (view.models && typeof view.models === "object") out.models = localizeModels(locale, view.models);
    if (Array.isArray(view.intlModels)) out.intlModels = view.intlModels.map(model => localizeModel(locale, model));
    return strip ? stripMetadata(out) : out;
  }
  function stripMetadata(value) {
    if (Array.isArray(value)) return value.map(stripMetadata);
    if (!value || typeof value !== "object") return value;
    const out = {};
    for (const key of Object.keys(value)) {
      if (MCP_META_KEYS.has(key)) continue;
      out[key] = stripMetadata(value[key]);
    }
    return out;
  }

  const listeners = new Set();
  const texts = new WeakMap(), attrs = new WeakMap();
  let locale = "zh", started = false;

  function normalize(lang) {
    return /^zh(?:[-_]|$)/i.test(String(lang || "")) ? "zh" : "en";
  }
  function format(value, vars) {
    if (typeof value === "function") return String(value(vars || {}));
    let text = String(value);
    if (vars) text = text.replace(/\{(\w+)\}/g, (match, key) => Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match);
    return text;
  }
  function t(source, vars) {
    const key = String(source);
    const entry = locale === "en" && Object.prototype.hasOwnProperty.call(EN, key) ? EN[key] : key;
    return format(entry, vars);
  }
  function around(source) {
    const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(source);
    return match ? [match[1], match[2], match[3]] : ["", source, ""];
  }
  function applyDom(scope) {
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    const root = scope || document;
    for (const node of root.querySelectorAll("[data-i18n]")) {
      if (!texts.has(node)) texts.set(node, node.textContent);
      const [lead, core, trail] = around(texts.get(node));
      const next = core ? lead + t(core) + trail : texts.get(node);
      if (node.textContent !== next) node.textContent = next;
    }
    for (const node of root.querySelectorAll("[data-i18n-text]")) {
      for (const child of node.childNodes || []) {
        if (child.nodeType !== 3) continue;
        if (!texts.has(child)) texts.set(child, child.nodeValue);
        const [lead, core, trail] = around(texts.get(child));
        if (!core) continue;
        const next = lead + t(core) + trail;
        if (child.nodeValue !== next) child.nodeValue = next;
      }
    }
    for (const node of root.querySelectorAll("[data-i18n-attr]")) {
      let store = attrs.get(node);
      if (!store) attrs.set(node, store = {});
      for (const name of (node.getAttribute("data-i18n-attr") || "").split(/[\s,]+/).filter(Boolean)) {
        if (!(name in store)) store[name] = node.getAttribute(name) || "";
        const next = t(store[name]);
        if (node.getAttribute(name) !== next) node.setAttribute(name, next);
      }
    }
  }
  function publish(next, force = false) {
    const value = normalize(next);
    // Magpie can reset the document language even when both locales use English.
    if (typeof document !== "undefined" && document.documentElement) document.documentElement.lang = value === "zh" ? "zh-CN" : "en";
    if (!force && started && value === locale) return;
    locale = value;
    started = true;
    applyDom();
    for (const listener of [...listeners]) {
      try { listener(locale); }
      catch (error) { globalThis.console?.error?.("[workbuddy-plus]", error); }
    }
  }
  globalThis.WBI18n = {
    get locale() { return locale; },
    normalize,
    format,
    t,
    intl: () => locale === "zh" ? "zh-CN" : "en-US",
    list: items => items.join(locale === "zh" ? "、" : ", "),
    clauses: items => items.join(locale === "zh" ? "，" : ", "),
    onLocale(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    applyDom,
    setLang(lang) { publish(lang, true); },
    catalog: EN,
    messages: MESSAGES,
    text: (lang, id, params, fallback) => renderMessage(lang, id, params, fallback),
    render: (id, params, lang = locale) => renderMessage(lang, id, params),
    cleanParams, cleanParamText,
    localizeText: (lang, value) => localizeText(lang, value),
    localizeError: (lang, value) => localizeError(lang, value),
    localizeRecord: (lang, record, textField, idField, paramsField) => localizeRecord(lang, record, textField, idField, paramsField),
    localizeSource: (lang, value) => localizeSource(lang, value),
    localizeName: (lang, value) => lang === "en" ? localizeName(lang, value) : String(value ?? ""),
    localizeView: (lang, view, options) => localizeView(lang, view, options),
    localizeSync: (lang, view) => localizeSync(lang, view),
    localizeFault: (lang, fault) => lang === "en" ? localizeFault(lang, fault) : fault,
    localizeModel: (lang, model) => lang === "en" ? localizeModel(lang, model) : model
  };
  // Node imports this file for the backend message catalog; it must not pick
  // a UI language from Node's navigator or touch any host bridge.
  if (typeof document !== "undefined") {
    const host = globalThis.magpie;
    if (host) {
      let pushed = false;
      try { host.onTheme?.(theme => { pushed = true; if (theme && theme.lang) publish(theme.lang); }); } catch {}
      const known = host.theme && host.theme.lang;
      if (known) publish(known, true);
      else {
        publish(locale, true);
        Promise.resolve(host.ready).then(theme => { if (!pushed && theme && theme.lang) publish(theme.lang); }).catch(() => {});
      }
    } else {
      const nav = globalThis.navigator;
      const wanted = nav && ((nav.languages && nav.languages[0]) || nav.language);
      publish(wanted || "zh", true);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => applyDom());
  }
})();
