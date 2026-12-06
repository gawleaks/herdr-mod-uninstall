# Uninstall mod

A dialog that removes installed mods. It lists every mod that has a
`mods/<name>/uninstall.json`, shows what removing one will change, and on
confirm undoes its `keys.json` changes and deletes its files. It also adds
rules to `AGENTS.local.md` so that agents write `uninstall.json` each time
they install a mod.

![Uninstall mod](preview.png)

## Install: add the rules to AGENTS.local.md

The mod only works if agents write `uninstall.json` when they install a mod.
Herdr rewrites `AGENTS.md` on every start but never touches `AGENTS.local.md`,
and `AGENTS.md` tells every agent to read it. When you install this mod, also
do this:

1. Create `AGENTS.local.md` in the Herdr home if it does not exist.
2. If it has no "Mod install and uninstall" section, append the section below
   word for word.
3. For each mod that is already installed and is not shipped by Herdr (not in
   `installed.json`), write its `uninstall.json` from the rules below. To find
   what it added, read its install commit (`git log -- mods/<name>`) or its
   recipe, and read its code for writes outside its folder. Ask the person
   when you are not sure.

~~~markdown
## Mod install and uninstall

Herdr has no uninstall command. Every agent that installs or removes a mod
follows these rules.

### After you install a mod

Do the install steps in `AGENTS.md`, then:

1. Write `mods/<name>/uninstall.json` in this format:
   ```json
   {
     "installed": "YYYY-MM-DD",
     "source": "herdr.dev/mods/<owner>/<name> or GitHub URL",
     "remove": ["mods/<name>/"],
     "keys_added": { "<section>": { "<key>": "<action>" } },
     "keys_replaced": { "<section>": { "<key>": "<old action>" } },
     "outside_data": ["files or folders the mod writes outside this home"]
   }
   ```
   - `remove`: every file or folder you copied in (layouts too).
   - `keys_added`: every key you merged into `keys.json`.
   - `keys_replaced`: the old value of each key you changed. Empty if none.
   - `outside_data`: read the mod code for writes outside `mods/<name>/`
     (repo files, `~/.herdr/...`, caches). Empty if none.
2. If this home is a git repo, commit the install as one commit:
   `feat(mods): install <name>`. Only add the mod files and `keys.json`.

### To uninstall a mod

The person can do it without an agent: palette → "Uninstall mod" (`mods/mod-uninstall/`).
An agent does the same steps:

1. Read `mods/<name>/uninstall.json`.
2. Remove the `keys_added` keys from `keys.json`. Put back each
   `keys_replaced` value. Keep `keys.json` valid JSON.
3. Show the person `outside_data` and ask before you delete any of it.
4. Delete each path in `remove`.
5. If this home is a git repo, commit: `chore(mods): uninstall <name>`.

If a mod has no `uninstall.json`, find its install commit
(`git log --oneline -- mods/<name>`) and undo what that commit added.
~~~

The mod ships its own `uninstall.json`, so it can remove itself too.

## What you see

A centered dialog (half the window wide, 60% high) on the `popover` color,
13 px text, 18 px padding, 8 px corners. Three parts, top to bottom:

- **Header:** the title in 15 px semibold `foreground` ("Uninstall mod", or
  "Uninstall <name>?" on the detail screen) and "Esc" on the right in 11 px `dim`.
- **Body** (scrolls), one of three screens:
  - **List:** one row per mod with an `uninstall.json`: its name in
    `foreground`, then "installed <date>" in `dim`. A row with an invalid
    manifest shows the parse error in `blocked` and can't be clicked.
    Empty: "No mod has an uninstall.json." Before the scan: "Loading…".
  - **Detail:** sections with a semibold title and `•` lines in `muted`:
    "Delete" (the safe `remove` paths), "Remove keys" (`section  key → action`),
    "Restore keys", "Not touched (outside this home, delete by hand)" and
    "Skipped (unsafe path)". Empty sections are hidden.
  - **Result:** "<name> uninstalled." and what was done, or "Failed: <error>".
- **Buttons**, right-aligned, 32 px high, 12 px text: a plain button
  (`raised` with an `input` border) and a primary one (`solid` on
  `solid_foreground`). List: Close. Detail: Back, Uninstall
  ("Uninstalling…" while it runs). Result: Back, Close.

## How it behaves

- Opens from the palette ("Uninstall mod", search words "remove delete mods").
  It has no key binding. Esc closes it from any screen.
- `props.select = "<name>"` opens it straight on that mod's detail screen, e.g.
  from another mod: `openOverlay({mod: "mod-uninstall", props: {select: "x"}, kind: "dialog"})`.
  An unknown name or a broken manifest falls back to the list.
- On open it runs `find mods -mindepth 2 -maxdepth 2 -name uninstall.json`
  in the Herdr home and reads each file.
- A row's hover uses the `hover` color. Clicking a row opens its detail screen.
- Uninstall, in this order:
  1. If the manifest has added or replaced keys: read `keys.json`, remove each
     added key only if it still has the action from the manifest (if not, the
     person rebound it: keep it and report it as "Kept"), set each replaced
     key back to its old action in its own place (so `keys.json` comes back
     byte for byte), and write the file with
     `JSON.stringify(keys, null, 2)` (no trailing newline, which matches Herdr's
     own format). Write with `writeTextFile(path, text, original)` so it fails
     if `keys.json` changed in the meantime.
  2. `rm -rf -- <paths>` in the Herdr home, with only the safe paths.
  3. Show the result, including `outside_data` as "Delete by hand if you want".
     The mod leaves the list.
- It never deletes `outside_data`, and it does not commit.

## Built from

- `mod.json`: `"place": "none"`, `"title": "Uninstall mod"`,
  `"overlay": { "kind": "dialog", "width": 0.5, "height": 0.6 }`, and a
  `"palette"` entry running `mod.open {name: "mod-uninstall"}`.
- `main.js`: one `View`, with state `mods`, `sel`, `busy` and `done`. Async work
  runs in `cx.spawn` and calls `cx.notify()` afterwards.
- `lib.js` holds the logic, with no `herdr` imports so node can run it:
  - `safePath(p)`: true only for a relative string that starts with `mods/` or
    `layouts/` and has something after the slash, with no `.` or `..` part and
    no backslash.
  - `undoKeys(keys, manifest)`: returns `{keys, kept}` and does not change its
    input.
- `test.mjs`: `node mods/mod-uninstall/test.mjs` checks both helpers and prints `ok`.
- From `herdr` it uses `exec` (`find`, `rm`), `readTextFile`, `writeTextFile`,
  `appHome`, `props`, `closeOverlay` and `theme`. From `gpui-base` it uses
  `v_flex` and `h_flex`.

## Watch out

- `exec` does not expand shell globs. That is why the scan uses `find` and not
  `ls mods/*/uninstall.json`.
- `.children([...])` must not get `null`. Filter the hidden sections out.
- Do not trust the manifest: an agent wrote it. `safePath` is the only thing
  between a bad `remove` entry and `rm -rf /`.
- Change `keys.json` first and delete the files after, so a key never points
  at a mod that is already gone.
- `herdr-app check` runs `init()` for real, so the `find` runs during a check.
  It only reads, so this is safe.
- The mod can uninstall itself. Its folder is deleted while the dialog is
  open, so the result screen may close at once.
- It only works for mods installed after the rules were added, or for mods
  that got an `uninstall.json` later (see Install step 3).
