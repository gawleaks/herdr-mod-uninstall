# mod-uninstall

A Herdr mod that removes other mods. Herdr has no uninstall command. This mod
adds one.

![Uninstall mod](preview.png)

## What it does

- Lists every installed mod that has a `mods/<name>/uninstall.json`.
- Shows what an uninstall will change: files to delete, keys to remove, keys
  to put back, and data outside the Herdr home that you must delete yourself.
- On confirm, it undoes the mod's changes to `keys.json` and deletes its files.

It also adds rules to `AGENTS.local.md`. These rules tell agents to write
`uninstall.json` each time they install a mod. Without that file, the mod
cannot remove a mod.

## Install

Give [RECIPE.md](RECIPE.md) to your Herdr agent and ask it to install the mod.
The agent:

1. Copies `mods/mod-uninstall/` into the Herdr home.
2. Adds the "Mod install and uninstall" section to `AGENTS.local.md`.
3. Writes `uninstall.json` for the mods that you already installed.

## Use

1. Open the palette and run **Uninstall mod**.
2. Click a mod to see what the uninstall will change.
3. Click **Uninstall**.

Esc closes the dialog. Other mods can open it on one mod:

```js
openOverlay({ mod: "mod-uninstall", props: { select: "<name>" }, kind: "dialog" })
```

## Safety

- It deletes only relative paths inside `mods/` or `layouts/`. It skips other
  paths and shows them as "Skipped (unsafe path)".
- It does not remove a key that you bound again after the install. It shows
  that key as "Kept".
- It does not delete data outside the Herdr home. It only lists it.
- It does not make a git commit.

## Uninstall this mod

The mod has its own `uninstall.json`, so it can remove itself: select
`mod-uninstall` in the list. Then remove the "Mod install and uninstall"
section from `AGENTS.local.md`.

## Files

| File | Purpose |
|------|---------|
| `mods/mod-uninstall/mod.json` | Dialog size and palette entry |
| `mods/mod-uninstall/main.js` | The dialog |
| `mods/mod-uninstall/lib.js` | Path check and `keys.json` undo, with no Herdr imports |
| `mods/mod-uninstall/test.mjs` | Tests for `lib.js` |
| `mods/mod-uninstall/uninstall.json` | Lets the mod remove itself |
| `RECIPE.md` | Full spec and install steps for agents |

## Test

```sh
node mods/mod-uninstall/test.mjs
```

It prints `ok` when all checks pass.

## License

[MIT](LICENSE)
