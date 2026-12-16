// Dice for everyone. Results pop up on every screen; private rolls only for the DM (and the roller).
import { esc, watchData, roll, onNet } from "../core.js";
import { mountView, status, when, opts } from "../ui.js";

export default async function (root, { me }) {
  let stored = [], live = [], chars = [], who = "", mode = "", priv = false, expr = "";
  const ui = JSON.parse(sessionStorage.getItem("cfx-dice") || "{}"); who = ui.who || ""; mode = ui.mode || "";
  const save = () => sessionStorage.setItem("cfx-dice", JSON.stringify({ who, mode }));
  const render = () => {
    const names = me.isGM ? ["DM", ...chars.map((c) => c.name)] : chars.map((c) => c.name).concat(chars.length ? [] : [me.name]);
    if (!names.includes(who)) who = names[0];
    const seen = new Set(), log = [...live, ...stored].filter((e) => !seen.has(e.id) && seen.add(e.id)).sort((a, b) => b.at - a.at).slice(0, 40);
    return `<div class="row" style="margin-bottom:8px"><label class="inline muted">Rolling as <select id="who" aria-label="Rolling as">${opts(names, who)}</select></label></div>
      <div class="dicebtns">${[4, 6, 8, 10, 12, 20, 100].map((n) => `<button class="ghost" data-act="q" data-e="d${n}">d${n}</button>`).join("")}</div>
      <div class="row nowrap" style="margin-top:8px"><input id="expr" class="grow" placeholder="e.g. 2d6+3, 4d6kh3, d20+5" value="${esc(expr)}" data-enter="go" data-key="expr" aria-label="Dice to roll"><button data-act="go">Roll</button></div>
      <div class="row" style="margin-top:8px" role="radiogroup" aria-label="Roll mode">${[["", "Normal"], ["adv", "Advantage"], ["dis", "Disadvantage"]].map(([v, l]) => `<label class="inline"><input type="radio" name="mode" data-act="mode" value="${v}" ${mode === v ? "checked" : ""}>${l}</label>`).join("")}
        <label class="inline"><input type="checkbox" data-act="priv" ${priv ? "checked" : ""}>${me.isGM ? "Only I see it" : "Only the DM sees it"}</label></div>
      <h3>Recent rolls</h3><ul class="log">${log.map((e) => `<li><div class="row between nowrap"><span><b>${esc(e.who)}</b>${e.label ? ` · ${esc(e.label)}` : ""}${e.priv ? '<span class="priv">private</span>' : ""}</span><span class="muted">${when(e.at)}</span></div>
        <div><span class="total ${e.crit ? "crit" : e.fumble ? "fumble" : ""}">${esc(e.total)}</span>${e.crit ? ' <span class="crit">natural 20</span>' : e.fumble ? ' <span class="fumble">natural 1</span>' : ""} <span class="detail">${esc(e.expr || "")} ${esc(e.detail || "")}</span></div></li>`).join("") || '<li class="muted">No rolls yet.</li>'}</ul>`;
  };
  async function go(e) {
    try { await roll(`${e}${mode && /^1?d20\b/.test(e) ? " " + mode : ""}`, { who, priv }); }
    catch (err) { status(err.message); }
  }
  const refresh = mountView(root, render, { acts: {
    q: (b) => go(b.dataset.e), go: () => { expr = root.querySelector("#expr").value.trim(); if (expr) go(expr); },
    mode: (b) => { mode = b.value; save(); }, priv: (b) => (priv = b.checked),
  } });
  root.addEventListener("change", (e) => { if (e.target.id === "who") { who = e.target.value; save(); } });
  onNet((env) => { if (env.t !== "roll") return; const r = env.data; if (r.priv && !me.isGM && r.byId !== me.id) return; live.unshift(r); live = live.slice(0, 40); refresh(); });
  watchData((x) => { stored = x?.rolls || []; chars = (me.isGM ? x?.characters : x?.chars) || []; refresh(); });
}
