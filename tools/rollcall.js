// Player: the DM asked for a roll. Bonus already worked out; one click rolls it for everyone to see.
import { esc, watchData, ABILITY_NAMES, initBonus, mod, saveBonus, skillBonus, fmt, roll, send } from "../core.js";
import { mountView, status } from "../ui.js";

export default async function (root, { me, params, setTitle, close }) {
  const kind = params.kind || "init", label = params.label || "Roll";
  setTitle(`The DM asks for: ${label}`);
  let chars = [], done = {}, mode = "";
  const bonus = (c) => { const [t, x] = kind.split(":"); return t === "init" ? initBonus(c) : t === "check" ? mod(c.abilities[x]) : t === "save" ? saveBonus(c, x) : skillBonus(c, x); };
  const render = () => `<p><b>${esc(label)}</b>${params.dc ? ` · DC ${esc(params.dc)}` : ""}</p>
    <div class="row" role="radiogroup" aria-label="Roll mode" style="margin-bottom:10px">${[["", "Normal"], ["adv", "Advantage"], ["dis", "Disadvantage"]].map(([v, l]) => `<label class="inline"><input type="radio" name="mode" data-act="mode" value="${v}" ${mode === v ? "checked" : ""}>${l}</label>`).join("")}</div>
    ${chars.length ? `<div class="list">${chars.map((c) => `<div class="row between"><span><b>${esc(c.name)}</b> <span class="muted">${fmt(bonus(c))}</span></span>
      ${done[c.id] ? `<span><b class="big">${done[c.id].total}</b> <span class="muted">${esc(done[c.id].detail)}</span></span>` : `<button data-act="roll" data-id="${c.id}">Roll</button>`}</div>`).join("")}</div>`
      : `<div class="empty">You don't have a character yet.</div>`}
    ${Object.keys(done).length ? `<div class="row" style="margin-top:12px;justify-content:flex-end"><button class="ghost" data-act="close">Close</button></div>` : ""}`;
  const refresh = mountView(root, render, { acts: {
    mode: (b) => (mode = b.value),
    close: () => close(),
    roll: async (b) => { const c = chars.find((x) => x.id === b.dataset.id); const bn = bonus(c);
      const e = await roll(`d20${bn ? fmt(bn) : ""}${mode ? " " + mode : ""}`, { label, who: c.name });
      done[c.id] = e; if (kind === "init") await send("initroll", { charId: c.id, total: e.total }, "dm");
      refresh(); status(`${label}: ${e.total}`); },
  } });
  watchData((v) => { chars = v?.chars || []; refresh(); });
}
