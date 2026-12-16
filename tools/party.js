// DM: the whole party at a glance. Damage and healing, rests, XP, and asking everyone for a roll.
import { esc, updateDB, watchData, ABILITIES, ABILITY_NAMES, SKILLS, passive, saveBonus, skillBonus, initBonus, mod, fmt, rollExpr, send, uid, XP_LEVELS, players } from "../core.js";
import { mountView, hpBar, opts, status, when } from "../ui.js";
import { openWindow } from "../wm.js";

export default async function (root, { me }) {
  if (!me.isGM) { root.innerHTML = `<div class="empty">Only the DM can open this.</div>`; return; }
  let d = null; const sel = new Set(); let secret = null, call = { kind: "skill:perception", dc: "" };
  let roster = await players();

  const ROLLS = [["init", "Initiative"], ...ABILITIES.map((a) => [`check:${a}`, `${ABILITY_NAMES[a]} check`]), ...ABILITIES.map((a) => [`save:${a}`, `${ABILITY_NAMES[a]} save`]), ...SKILLS.map(([k, n]) => [`skill:${k}`, n])];
  const label = (k) => ROLLS.find((r) => r[0] === k)?.[1] || k;
  const bonus = (c, k) => { const [t, x] = k.split(":"); return t === "init" ? initBonus(c) : t === "check" ? mod(c.abilities[x]) : t === "save" ? saveBonus(c, x) : skillBonus(c, x); };
  const targets = () => d.characters.filter((c) => !sel.size || sel.has(c.id));

  const render = () => {
    const chars = d.characters;
    const recent = d.rolls.filter((r) => r.label === label(call.kind) && Date.now() - r.at < 10 * 60000).slice(0, 8);
    return `<section style="padding:0;overflow:auto">${chars.length ? `<table>
      <tr><th style="width:26px"><input type="checkbox" data-act="all" ${sel.size && sel.size === chars.length ? "checked" : ""} aria-label="Select everyone"></th><th>Character</th><th style="min-width:130px">HP</th><th class="num">AC</th><th class="num" title="Passive Perception / Insight / Investigation">Passive</th><th>Conditions</th></tr>
      ${chars.map((c) => `<tr><td><input type="checkbox" data-act="sel" data-id="${c.id}" ${sel.has(c.id) ? "checked" : ""} aria-label="Select ${esc(c.name)}"></td>
        <td><button class="link" data-act="open" data-id="${c.id}">${esc(c.name)}</button><div class="muted">${esc([c.cls && `${c.cls} ${c.level}`, roster.find((p) => p.id === c.playerId)?.name || c.playerName || "no player"].filter(Boolean).join(" · "))}</div></td>
        <td><div class="row between nowrap"><b>${c.hp} / ${c.maxHp}</b>${c.tempHp ? `<span class="muted">+${c.tempHp}</span>` : ""}</div>${hpBar(c.hp, c.maxHp)}
          ${c.hp <= 0 ? `<div class="muted t-bad">Down · saves ${c.deathSaves.s}/${c.deathSaves.f}</div>` : ""}</td>
        <td class="num">${c.ac}</td><td class="num">${passive(c)} / ${passive(c, "insight")} / ${passive(c, "investigation")}</td>
        <td>${[...(c.conditions || []), c.exhaustion ? `Exhaustion ${c.exhaustion}` : "", c.concentration ? `Concentrating: ${c.concentration}` : ""].filter(Boolean).map((k) => `<span class="pill">${esc(k)}</span>`).join("") || '<span class="muted">—</span>'}</td></tr>`).join("")}
      </table>` : `<div class="empty">No characters yet. Make one from the Characters icon.</div>`}</section>
    <p class="muted">${sel.size ? `${sel.size} selected.` : "Nothing selected: buttons below affect everyone."}</p>
    <section><div class="row"><input type="number" id="amt" min="0" placeholder="0" style="width:70px" aria-label="Amount">
      <button class="ghost" data-act="dmg">Damage</button><button class="ghost" data-act="heal">Heal</button>
      <span class="grow"></span><button class="ghost" data-act="short">Short rest</button><button class="ghost" data-act="long">Long rest</button></div>
      <div class="row" style="margin-top:8px"><input type="number" id="xp" min="0" placeholder="XP" style="width:80px" aria-label="XP to award"><button class="ghost" data-act="xp">Award XP (split)</button>
      <span class="muted">Shares the amount between ${sel.size ? "the selected characters" : "everyone"}.</span></div></section>
    <section><h3>Call for a roll</h3><div class="row"><select id="callKind" aria-label="Roll">${opts(ROLLS, call.kind)}</select>
      <input type="number" id="callDc" placeholder="DC" value="${esc(call.dc)}" style="width:64px" aria-label="Difficulty (optional)">
      <button data-act="call">Ask the players</button><button class="ghost" data-act="secret">Roll secretly for them</button></div>
      <p class="muted" style="margin:6px 0 0">Asking opens a roll window on each player's screen with their bonus filled in. A secret roll is only shown to you, here.</p>
      ${secret ? `<h3>Secret ${esc(secret.label)}${secret.dc ? ` (DC ${secret.dc})` : ""}</h3><div class="list">${secret.rows.map((r) => `<div class="row between"><span>${esc(r.name)}</span>
        <span><b class="${secret.dc ? (r.total >= secret.dc ? "t-good" : "t-bad") : ""}">${r.total}</b> <span class="muted">${esc(r.detail)}${secret.dc ? (r.total >= secret.dc ? " · pass" : " · fail") : ""}</span></span></div>`).join("")}</div>` : ""}
      ${recent.length ? `<h3>Latest ${esc(label(call.kind))} rolls</h3><div class="list">${recent.map((r) => `<div class="row between"><span>${esc(r.who)}</span><span><b>${r.total}</b> <span class="muted">${when(r.at)}</span></span></div>`).join("")}</div>` : ""}
    </section>`;
  };
  const amt = (id) => Math.max(0, Math.floor(Number(root.querySelector(id)?.value || 0)));
  const tell = (c, text, variant = "INFO") => c.playerId && send("notify", { text, variant }, c.playerId);
  const refresh = mountView(root, render, { acts: {
    all: (b) => { sel.clear(); if (b.checked) d.characters.forEach((c) => sel.add(c.id)); refresh(); },
    sel: (b) => { b.checked ? sel.add(b.dataset.id) : sel.delete(b.dataset.id); refresh(); },
    open: (b) => openWindow("sheet", { id: b.dataset.id }),
    dmg: async () => { const n = amt("#amt"); if (!n) return; const ids = targets().map((c) => c.id);
      await updateDB((db) => db.characters.filter((c) => ids.includes(c.id)).forEach((c) => { let left = n; const t = Math.min(c.tempHp || 0, left); c.tempHp -= t; left -= t; c.hp = Math.max(0, c.hp - left); }));
      status(`${n} damage to ${ids.length === d.characters.length ? "everyone" : ids.length + " character(s)"}.`); },
    heal: async () => { const n = amt("#amt"); if (!n) return; const ids = targets().map((c) => c.id);
      await updateDB((db) => db.characters.filter((c) => ids.includes(c.id)).forEach((c) => { if (c.hp <= 0) c.deathSaves = { s: 0, f: 0 }; c.hp = Math.min(c.maxHp, Math.max(0, c.hp) + n); })); },
    short: () => { targets().forEach((c) => tell(c, "Short rest: spend hit dice from your character sheet if you want to heal.")); status("Players told to spend hit dice on their sheets."); },
    long: async () => { if (!confirm("Long rest: full HP, spell slots back, half your hit dice back, one level of exhaustion removed. Go ahead?")) return; const ids = targets().map((c) => c.id);
      await updateDB((db) => db.characters.filter((c) => ids.includes(c.id)).forEach((c) => { c.hp = c.maxHp; c.tempHp = 0; c.deathSaves = { s: 0, f: 0 };
        c.hitDiceUsed = Math.max(0, c.hitDiceUsed - Math.max(1, Math.floor(c.level / 2))); c.slots.forEach((s) => (s.used = 0)); c.exhaustion = Math.max(0, (c.exhaustion || 0) - 1); }));
      targets().forEach((c) => tell(c, "Long rest: you're back to full health.", "SUCCESS")); status("Long rest done."); },
    xp: async () => { const n = amt("#xp"); if (!n) return; const t = targets(); const each = Math.floor(n / t.length); const up = [];
      await updateDB((db) => db.characters.filter((c) => t.some((x) => x.id === c.id)).forEach((c) => { c.xp = Number(c.xp || 0) + each; if (c.level < 20 && c.xp >= XP_LEVELS[c.level]) up.push(c); }));
      t.forEach((c) => tell(c, `${c.name} gains ${each} XP.`)); up.forEach((c) => tell(c, `${c.name} has enough XP to reach level ${c.level + 1}. Your DM will level you up.`, "SUCCESS"));
      status(`${each} XP each.${up.length ? ` Ready to level up: ${up.map((c) => c.name).join(", ")} (change their level under Details).` : ""}`); },
    call: async () => { call = { kind: root.querySelector("#callKind").value, dc: root.querySelector("#callDc").value }; const pids = [...new Set(targets().map((c) => c.playerId).filter(Boolean))];
      if (!pids.length) return status("None of these characters has a player yet.");
      for (const pid of pids) await send("rollcall", { id: uid(), kind: call.kind, label: label(call.kind), dc: "" }, pid);
      status(`Asked ${pids.length} player(s) for ${label(call.kind)}.`); refresh(); },
    secret: () => { call = { kind: root.querySelector("#callKind").value, dc: root.querySelector("#callDc").value };
      secret = { label: label(call.kind), dc: Number(call.dc) || 0, rows: targets().map((c) => { const b = bonus(c, call.kind), r = rollExpr(`d20${b ? fmt(b) : ""}`); return { name: c.name, total: r.total, detail: r.detail }; }) }; refresh(); },
  } });
  root.addEventListener("change", (e) => { if (e.target.id === "callKind") { call.kind = e.target.value; refresh(); } });
  watchData((x) => { d = x; refresh(); });
}
