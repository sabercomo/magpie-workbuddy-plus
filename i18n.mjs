// Backend internationalization helpers. The catalog and formatting runtime are
// shared with both frontends through page/i18n.js; everything here is a thin
// layer for locale resolution at process boundaries (HTTP request, environment,
// Magpie settings) and for tagging backend messages with stable IDs.
import "./page/i18n.js";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const i18n = globalThis.WBI18n;

export function detectLocale(tag) {
  const value = String(tag ?? "").trim();
  if (!value || value === "*" || /^(?:und|mul|zxx)$/i.test(value) || /^(?:C|POSIX)(?:\.|$)/i.test(value)) return null;
  return /^zh(?:[-_]|$)/i.test(value) ? "zh" : "en";
}

export function normalizeLocale(tag) {
  return detectLocale(tag) || "zh";
}

export function requestLocale(headers = {}) {
  let raw = typeof headers.get === "function" ? headers.get("accept-language") : headers["accept-language"] ?? headers["Accept-Language"];
  if (Array.isArray(raw)) raw = raw.join(",");
  let selected = "zh", best = 0;
  for (const part of String(raw || "").split(",")) {
    const [tag, ...params] = part.split(";");
    const locale = detectLocale(tag);
    const quality = params.find(p => /^\s*q\s*=/i.test(p));
    const weight = quality ? Number(quality.split("=")[1]) : 1;
    if (locale && weight > best && weight <= 1) {
      selected = locale;
      best = weight;
    }
  }
  return selected;
}

function envTag(env, key) {
  const value = env?.[key];
  return typeof value === "string" && value.trim() ? value.split(":")[0].trim() : "";
}

export function envLocale(env = process.env) {
  for (const key of ["LC_ALL", "LC_MESSAGES", "LANG", "LANGUAGE"]) {
    const tag = envTag(env, key);
    if (!tag) continue;
    const locale = detectLocale(tag);
    if (locale) return locale;
  }
  return "zh";
}

function appleLanguages(run) {
  try {
    const output = run();
    return String(output).split(/[(),\s"]+/).filter(Boolean);
  } catch { return []; }
}

// Mirrors Magpie's system-language choice: AppleLanguages on macOS (the host's
// own Settings language overrides it when lang is not "system"), then the
// traditional Unix locale variables. Undetermined defaults to Chinese.
export function systemLocale({ platform = process.platform, env = process.env, readAppleLanguages, runDefaults } = {}) {
  if (platform === "darwin") {
    let tags = [];
    try { tags = readAppleLanguages ? readAppleLanguages() : appleLanguages(runDefaults || (() => execFileSync("defaults", ["read", "-g", "AppleLanguages"], { timeout: 1000, encoding: "utf8" }))); }
    catch { tags = []; }
    for (const tag of Array.isArray(tags) ? tags : []) {
      const locale = detectLocale(tag);
      if (locale) return locale;
    }
  }
  for (const key of ["LC_ALL", "LC_MESSAGES", "LANG", "LANGUAGE"]) {
    const tag = envTag(env, key);
    if (!tag) continue;
    const locale = detectLocale(tag);
    if (locale) return locale;
  }
  return "zh";
}

function readSettings(dir, read) {
  try { return JSON.parse(read(join(dir, "settings.json"))); }
  catch { return null; }
}

// Magpie does not pass its chosen language to plugin hosts or MCP requests.
// The supported way to know it is the active settings directory Magpie hands
// the plugin at load: its settings.json has the same "lang" field the GUI
// edits (system | zh | zh-TW | en | ja | de).
export function hostLocale({ dir, env = process.env, platform = process.platform, read = file => readFileSync(file, "utf8"), appleLanguages: tags, runDefaults } = {}) {
  const settings = dir ? readSettings(dir, read) : null;
  const raw = settings && typeof settings.lang === "string" ? settings.lang.trim() : "";
  if (raw && raw !== "system") return detectLocale(raw) || "zh";
  return systemLocale({ platform, env, readAppleLanguages: tags ? () => tags : undefined, runDefaults });
}

export function text(locale, id, params, fallback) {
  return i18n.text(locale, id, params, fallback);
}

export const cleanText = i18n.cleanParamText;

// An upstream object is not a trusted nested translation reference.
export function upstreamDetail(payload, auth, prompt) {
  let value = payload.msg || payload.message;
  if (typeof value !== "string") {
    const code = payload.code;
    return typeof code === "number" || (typeof code === "string" && /^[\w.-]{1,48}$/.test(code)) ? `code=${code}` : "***";
  }
  for (const secret of [auth?.access, auth?.refresh, prompt]) {
    if (typeof secret === "string" && secret) value = value.replaceAll(secret, "***");
  }
  return value;
}

export function cleanParams(params) {
  return i18n.cleanParams(params);
}

// Nested message reference for parameters (localized with the outer message).
export function ref(id, params) {
  return { msgId: id, msgParams: cleanParams(params) };
}

// Persistable metadata placed next to the unchanged Chinese source fields.
export function meta(id, params) {
  return { msgId: id, msgParams: cleanParams(params) };
}

export function record(id, params) {
  const msgParams = cleanParams(params);
  return { message: i18n.text("zh", id, msgParams), msgId: id, msgParams };
}

export function error(id, params, props) {
  const msgParams = cleanParams(params);
  const err = new Error(i18n.text("zh", id, msgParams));
  err.msgId = id;
  err.msgParams = msgParams;
  if (props) Object.assign(err, props);
  return err;
}

export function tagError(err, id, params) {
  if (err && typeof err === "object" && id && err.msgId === undefined) {
    const msgParams = cleanParams(params);
    err.msgId = id;
    err.msgParams = msgParams;
  }
  return err;
}

export function detail(errorOrText) {
  if (errorOrText && typeof errorOrText === "object" && typeof errorOrText.msgId === "string") return ref(errorOrText.msgId, errorOrText.msgParams);
  if (errorOrText instanceof Error) return errorOrText.message;
  return errorOrText == null ? "" : String(errorOrText);
}

// Parameter for wrappers around generated or upstream text: localized when it
// matches a known message shape, otherwise kept as raw diagnostic text.
export function legacy(value) {
  return { legacy: value == null ? "" : cleanText(value) };
}

export function errorMeta(err) {
  return err && typeof err === "object" && typeof err.msgId === "string" ? meta(err.msgId, err.msgParams) : {};
}

export function localizeText(locale, value) {
  return i18n.localizeText(locale, value);
}

export function localizeError(locale, value) {
  return i18n.localizeError(locale, value);
}

export function localizeRecord(locale, value, field = "message", idField = "msgId", paramsField = "msgParams") {
  return i18n.localizeRecord(locale, value, field, idField, paramsField);
}

export function localizeView(locale, view, options) {
  return i18n.localizeView(locale, view, options);
}

export { i18n };
