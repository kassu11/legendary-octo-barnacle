import { createSignal } from "solid-js";
import { safeParseJson, safeStringifyJson } from "./jsonUtils";
import { isTypeFunction } from "./functionUtils";

export function getSessionStorageJson(key, defaultValue) {
  const data = get(key);
  if (!data) return defaultValue;

  return safeParseJson(data, defaultValue);
}

export function getOrInsertSessionStorageInt(key, defaultValue) {
  const data = +get(key);
  if (!data) {
    set(key, defaultValue);
    return defaultValue;
  }

  return data;
}

export function setSessionStorageJson(key, value, defaultValue) {
  set(key, safeStringifyJson(value, defaultValue));
}

const keysKeptOnClear = ["LOB-session-time", "LOB-global-edits", "LOB-deleted-activity-ids", "LOB-token", "LOB-tokens", "LOB-max-page-height"];

function set(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Probably hit session storage limit, so lets clean sessionStorage
    const keptValues = keysKeptOnClear.map(keptKey => [keptKey, get(keptKey)]);
    sessionStorage.clear();
    for (const [keptKey, keptValue] of keptValues) {
      if (keptValue != null) sessionStorage.setItem(keptKey, keptValue);
    }
    sessionStorage.setItem(key, value);
  }
}

function get(key, fallback) {
  return sessionStorage.getItem(key) ?? fallback;
}

export function createOneTimeSessionStorageSignal(key, initialValue) {
  const [value, _setValue] = createSignal(get(key) ?? initialValue);
  sessionStorage.removeItem(key);

  const setValue = mutate => {
    _setValue(v => {
      if (isTypeFunction(mutate)) mutate = mutate(v);
      return mutate;
    });
  }

  window.addEventListener("beforeunload", () => {
    const val = value();
    if (val) set(key, val);
  });

  return [value, setValue];
}

export function createOneTimeSessionStorageJsonSignal(key, initialValue) {
  const [value, _setValue] = createSignal(getSessionStorageJson(key, initialValue));
  sessionStorage.removeItem(key);

  const setValue = mutate => {
    _setValue(v => {
      if (isTypeFunction(mutate)) mutate = mutate(v);
      return mutate;
    });
  }

  window.addEventListener("beforeunload", () => {
    const val = value();
    if (val) setSessionStorageJson(key, val);
  });

  return [value, setValue];
}
