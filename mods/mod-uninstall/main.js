// Uninstall mod: lists mods that have mods/<name>/uninstall.json (see AGENTS.local.md),
// shows what removing one does, and on confirm undoes its keys.json changes and deletes its
// files. Data outside this home (outside_data) is only listed: the person deletes it by hand.
// Opened from the palette ("Uninstall mod"). Esc closes. props.select = "<name>" opens
// straight on that mod's detail screen, e.g. openOverlay({mod: "mod-uninstall", props: {select}}).

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, theme, exec, appHome, readTextFile, writeTextFile } from "herdr";
import { safePath, undoKeys } from "./lib.js";

const msg = (e) => String(e?.message ?? e);

export default class Uninstall extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.mods = null; // [{ name, m, error }]
    this.sel = null;
    this.busy = false;
    this.done = null; // result text
    this.load(cx);
  }

  close() { closeOverlay(props().overlay); }

  load(cx) {
    cx.spawn(async (cx) => {
      try {
        const home = appHome();
        const r = await exec("find", ["mods", "-mindepth", "2", "-maxdepth", "2", "-name", "uninstall.json"], { cwd: home });
        const files = r.stdout.split("\n").filter(Boolean).sort();
        this.mods = await Promise.all(files.map(async (f) => {
          const name = f.split("/")[1];
          try { return { name, m: JSON.parse(await readTextFile(`${home}/${f}`)) }; }
          catch (e) { return { name, error: `uninstall.json: ${msg(e)}` }; }
        }));
      } catch (e) { this.mods = []; this.done = msg(e); }
      const want = props()?.select;
      if (want) this.sel = this.mods.find((x) => x.name === want && !x.error) ?? null;
      cx.notify();
    });
  }

  uninstall(cx) {
    const { name, m } = this.sel;
    this.busy = true;
    cx.notify();
    cx.spawn(async (cx) => {
      const out = [];
      try {
        const home = appHome();
        if (Object.keys(m.keys_added ?? {}).length || Object.keys(m.keys_replaced ?? {}).length) {
          const text = await readTextFile(`${home}/keys.json`);
          if (text != null) {
            const { keys, kept } = undoKeys(JSON.parse(text), m);
            await writeTextFile(`${home}/keys.json`, JSON.stringify(keys, null, 2), text);
            out.push("keys.json updated.");
            if (kept.length) out.push(`Kept (rebound since install): ${kept.join(", ")}`);
          }
        }
        const paths = (m.remove ?? []).filter(safePath);
        if (paths.length) {
          const r = await exec("rm", ["-rf", "--", ...paths], { cwd: home });
          if (r.code) throw new Error(r.stderr || `rm exited ${r.code}`);
          out.push(`Deleted: ${paths.join(", ")}`);
        }
        if (m.outside_data?.length) out.push(`Delete by hand if you want:\n• ${m.outside_data.join("\n• ")}`);
        this.done = `${name} uninstalled.\n\n${out.join("\n")}`;
        this.mods = this.mods.filter((x) => x.name !== name);
      } catch (e) { this.done = `Failed: ${msg(e)}\n\n${out.join("\n")}`; }
      this.busy = false;
      this.sel = null;
      cx.notify();
    });
  }

  render(cx) {
    const t = theme();
    const button = (id, label, primary, onClick) =>
      h_flex().id(id).h(32).px(14).items_center().rounded(8).border_1().border_color(primary ? t.solid : t.input)
        .bg(primary ? t.solid : t.raised).text_color(primary ? t.solid_foreground : t.foreground)
        .cursor_pointer().hover((s) => s.opacity(0.88)).on_click((_e, cx) => onClick(cx)).child(label);
    const section = (title, lines) => lines.length === 0 ? null : v_flex().gap(2)
      .child(div().text_color(t.foreground).font_semibold().child(title))
      .children(lines.map((l) => div().text_color(t.muted).child(`• ${l}`)));
    const keyLines = (obj) => Object.entries(obj ?? {}).flatMap(([s, map]) => Object.entries(map).map(([k, a]) => `${s}  ${k} → ${a}`));

    let body, buttons;
    if (this.done) {
      body = div().text_color(t.muted).child(this.done);
      buttons = [button("back", "Back", false, (cx) => { this.done = null; cx.notify(); }), button("close", "Close", true, () => this.close())];
    } else if (this.sel) {
      const m = this.sel.m;
      const bad = (m.remove ?? []).filter((p) => !safePath(p));
      body = v_flex().gap(10).children([
        section("Delete", (m.remove ?? []).filter(safePath)),
        section("Remove keys", keyLines(m.keys_added)),
        section("Restore keys", keyLines(m.keys_replaced)),
        section("Not touched (outside this home, delete by hand)", m.outside_data ?? []),
        section("Skipped (unsafe path)", bad),
      ].filter(Boolean));
      buttons = [
        button("back", "Back", false, (cx) => { this.sel = null; cx.notify(); }),
        button("go", this.busy ? "Uninstalling…" : "Uninstall", true, (cx) => { if (!this.busy) this.uninstall(cx); }),
      ];
    } else {
      body = !this.mods ? div().text_color(t.dim).child("Loading…")
        : this.mods.length === 0 ? div().text_color(t.dim).child("No mod has an uninstall.json.")
        : v_flex().gap(1).children(this.mods.map((x) =>
          h_flex().id(`row-${x.name}`).px(10).py(6).gap(8).rounded(6).items_center()
            .when(!x.error, (e) => e.cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => { this.sel = x; cx.notify(); }))
            .child(div().text_color(t.foreground).child(x.name))
            .child(div().flex_1().text_color(x.error ? t.blocked : t.dim).child(x.error ?? `installed ${x.m.installed ?? "?"}`))));
      buttons = [button("close", "Close", false, () => this.close())];
    }

    return v_flex()
      .id("uninstall")
      .track_focus(this.handle)
      .on_key_down((e, cx) => {
        if (e.key !== "escape") return;
        this.close();
        cx.stop_propagation();
      })
      .size_full().min_h(0).p(18).gap(12).rounded(8).bg(t.popover).text_size(13)
      .child(h_flex().items_center()
        .child(div().flex_1().text_size(15).font_semibold().text_color(t.foreground).child(this.sel ? `Uninstall ${this.sel.name}?` : "Uninstall mod"))
        .child(div().text_size(11).text_color(t.dim).child("Esc")))
      .child(div().id("uninstall-body").flex_1().min_h(0).overflow_y_scrollbar().child(body))
      .child(h_flex().justify_end().gap(8).text_size(12).children(buttons));
  }
}
