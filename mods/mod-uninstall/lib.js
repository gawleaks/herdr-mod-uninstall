// Pure helpers (no herdr imports), so `node mods/mod-uninstall/test.mjs` can check them.

// A manifest path this mod may delete: relative, inside mods/ or layouts/, no "." or "..".
export function safePath(p) {
  if (typeof p !== "string" || !/^(mods|layouts)\/[^/]/.test(p) || p.includes("\\")) return false;
  return !p.split("/").some((s) => s === "." || s === "..");
}

// keys.json after undoing a manifest. An added key is undone only if it still has the mod's
// action (else it's listed in `kept`: someone rebound it): a replaced key gets its old action
// back in its own place, any other key is deleted. A replaced key missing from keys_added is
// set back as well.
export function undoKeys(keys, m) {
  const out = JSON.parse(JSON.stringify(keys));
  const old = m.keys_replaced ?? {};
  const kept = [];
  for (const [sec, map] of Object.entries(m.keys_added ?? {}))
    for (const [k, action] of Object.entries(map)) {
      if (out[sec]?.[k] === action) {
        if (old[sec] && k in old[sec]) out[sec][k] = old[sec][k];
        else delete out[sec][k];
      } else if (out[sec] && k in out[sec]) kept.push(`${sec} ${k}`);
    }
  for (const [sec, map] of Object.entries(old))
    for (const [k, action] of Object.entries(map))
      if (!(m.keys_added?.[sec] && k in m.keys_added[sec])) (out[sec] ??= {})[k] = action;
  return { keys: out, kept };
}
