// Run: node mods/mod-uninstall/test.mjs
import assert from "node:assert/strict";
import { safePath, undoKeys } from "./lib.js";

for (const p of ["mods/redline/", "mods/x", "layouts/x.json"]) assert.ok(safePath(p), p);
for (const p of ["/", "/etc", "mods/", "mods/../x", "mods/./", "../mods/x", "~/x", "keys.json", "mods\\x", null])
  assert.ok(!safePath(p), String(p));

const keys = { global: { a: "mod.open:x", b: "mine", c: "x.new" } };
const { keys: out, kept } = undoKeys(keys, {
  keys_added: { global: { a: "mod.open:x", b: "mod.open:x" }, terminal: { z: "y" } },
  keys_replaced: { global: { c: "old" } },
});
assert.deepEqual(out, { global: { b: "mine", c: "old" } });
assert.deepEqual(kept, ["global b"]);
assert.equal(keys.global.a, "mod.open:x"); // input untouched

// A replaced key listed in keys_added goes back in its own place (key order kept).
const r = undoKeys({ g: { p: "x", q: "y" } }, { keys_added: { g: { p: "mod.open:t" } }, keys_replaced: { g: { p: "x" } } });
assert.deepEqual(Object.keys(r.keys.g), ["p", "q"]);
const s = undoKeys({ g: { p: "mod.open:t", q: "y" } }, { keys_added: { g: { p: "mod.open:t" } }, keys_replaced: { g: { p: "x" } } });
assert.deepEqual(Object.entries(s.keys.g), [["p", "x"], ["q", "y"]]);
// Rebound since install: kept, not restored.
const u = undoKeys({ g: { p: "mine" } }, { keys_added: { g: { p: "mod.open:t" } }, keys_replaced: { g: { p: "x" } } });
assert.deepEqual([u.keys.g.p, u.kept], ["mine", ["g p"]]);
console.log("ok");
