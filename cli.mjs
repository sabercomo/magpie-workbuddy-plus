import { dataDir, initialize } from "./storage.mjs";
import { envLocale, error, localizeError, text } from "./i18n.mjs";

const locale = envLocale();
const fail = (id, params) => {
  const err = error(id, params);
  err.message = text(locale, id, params);
  return err;
};

const [command, argument, task] = process.argv.slice(2);
if (command === "recover-legacy-lock") {
  if (argument !== "--confirm-all-stopped" || task !== undefined) throw fail("cli.confirmAllStopped");
  const { recoverLegacyLock } = await import("./server.mjs");
  try { console.log(text(locale, "cli.legacyLockBackedUp", { dir: recoverLegacyLock(dataDir) })); }
  catch (e) { throw new Error(localizeError(locale, e)); }
} else if (command === "tui") {
  const { runTui } = await import("./tui.mjs");
  process.exitCode = await runTui({ args: process.argv.slice(3), locale });
} else if (["status", "board", "run", "pause", "resume"].includes(command)) {
  initialize();
  const { WorkBuddyPlusPlugin } = await import("./index.mjs");
  const { tool } = await WorkBuddyPlusPlugin();
  const result = command === "status" ? await tool.status.execute({}) : command === "board" ? await tool.board.execute({}) : command === "run" ? await tool.run.execute({ action: argument || "all", ...(task ? { task } : {}) }) : await tool.schedules.execute({ enabled: command === "resume", intlEnabled: command === "resume" });
  console.log(JSON.stringify(result, null, 2));
} else throw fail("cli.usage");
