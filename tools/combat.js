// Combat: initiative order, turns and rounds. The DM runs it; players see the order, whose turn it is,
// their own HP and only "Healthy / Bloodied / Near death" for everyone else.
import { OBR, IN_OBR } from "../shared.js";
import { esc, updateDB, watchData, rollExpr, mod, fmt, initBonus, uid, send, roll, CONDITIONS, hpState } from "../core.js";
import { sortCombat } from "../engine.js";
import { mountView, hpBar, opts, status, stateClass } from "../ui.js";
import { openWindow } from "../wm.js";

export default async function (root, { me }) {
  return me.isGM ? dm(root, me) : player(root, me);
}

function hpOf(f) { try { return Math.max(1, rollExpr(String(f)).total); } catch { return Number(f) || 1; } }
export function monsterEntry(m, n) {
  const hp = hpOf(m.hp), dex = mod(m.abilities?.dex);
  return { id: uid(), name: n ? `${m.name} ${n}` : m.name, monsterId: m.id, init: rollExpr(`d20${dex ? fmt(dex) : ""}`).total, dex: m.abilities?.dex || 10, hp, maxHp: hp, ac: m.ac, conditions: [], hidden: false };
}

async function dm(root, me) {
  let d = null, amount = "";
  const render = () => {
    const c = d.combat, order = c.order;
    const cur = order[c.turn];
    return `<div class="row between" style="margin-bottom:10px">
        <div>${c.active ? `<b>Round ${c.round}</b> · ${cur ? `${esc(cur.name)}'s turn` : "no one in the order"}` : `<b>No combat running</b>`}</div>
        <div class="row">${c.active ? `<button class="ghost" data-act="prev" aria-label="Previous turn">Back</button><button data-act="next">Next turn</button><button class="ghost" data-act="end">End combat</button>`
          : `<button data-act="start">Start combat</button>`}</div></div>
      <section><div class="row"><button class="ghost small" data-act="addParty">Add the party</button>
        <select id="mon" aria-label="Monster">${opts(d.monsters.map((m) => [m.id, m.name]))}</select><input type="number" id="monQty" value="1" min="1" max="20" style="width:52px" aria-label="How many"><button class="ghost small" data-act="addMon">Add</button>
        ${IN_OBR ? `<button class="ghost small" data-act="addSel" title="Adds the tokens you have selected on the map">Add selected tokens</button>` : ""}
        <button class="ghost small" data-act="askInit">Ask players for initiative</button></div></section>
      <div class="row" style="margin-bottom:6px"><span class="muted">Amount</span><input type="number" id="amt" min="0" value="${esc(amount)}" style="width:64px" aria-label="Damage or healing amount"><span class="muted">then press − or + on a row</span></div>
      ${order.length ? `<table>${order.map((o, i) => { const pc = o.charId && d.characters.find((x) => x.id === o.charId); const hp = pc ? pc.hp : o.hp, max = pc ? pc.maxHp : o.maxHp, mon = o.monsterId && d.monsters.find((m) => m.id === o.monsterId);
        return `<tr class="${i === c.turn && c.active ? "current" : ""}">
          <td style="width:58px"><input type="number" data-path="${o.id}.init" value="${o.init ?? ""}" placeholder="—" aria-label="Initiative for ${esc(o.name)}" style="width:52px"></td>
          <td><div class="row nowrap"><b class="ellip">${esc(o.name)}</b>${o.hidden ? '<span class="pill" title="Players can\'t see this one">hidden</span>' : ""}</div>
            <div class="muted">${pc ? "Character" : mon ? `AC ${o.ac}` : `AC ${o.ac ?? "?"}`} ${(pc ? pc.conditions : o.conditions || []).map((k) => `<span class="pill">${esc(k)}${pc ? "" : `<button data-act="uncond" data-id="${o.id}" data-k="${esc(k)}" aria-label="Remove ${esc(k)}">×</button>`}</span>`).join("")}</div></td>
          <td style="width:130px"><div class="row between nowrap"><span><b>${hp}</b>/${max}</span><span class="${stateClass(hpState(hp, max))}" style="font-size:12px">${hpState(hp, max)}</span></div>${hpBar(hp, max)}</td>
          <td class="num"><div class="row nowrap" style="justify-content:flex-end">
            <button class="ghost small" data-act="hurt" data-id="${o.id}" aria-label="Damage ${esc(o.name)}">−</button><button class="ghost small" data-act="mend" data-id="${o.id}" aria-label="Heal ${esc(o.name)}">+</button>
            ${pc ? `<button class="ghost small" data-act="sheet" data-id="${pc.id}">Sheet</button>` : `<select data-act-cond="${o.id}" aria-label="Add condition" style="width:96px;padding:3px;font-size:12px"><option value="">Condition…</option>${opts(CONDITIONS)}</select>
              ${mon ? `<button class="ghost small" data-act="atk" data-id="${o.id}">Attack</button>` : ""}<button class="ghost small" data-act="hide" data-id="${o.id}">${o.hidden ? "Show" : "Hide"}</button>`}
            <button class="danger small" data-act="rm" data-id="${o.id}" aria-label="Remove ${esc(o.name)}">×</button></div></td></tr>
          ${o.showAtk && mon ? `<tr><td></td><td colspan="3" style="border-top:0"><div class="row">${mon.attacks.map((a, k) => `<button class="ghost small" data-act="matk" data-id="${o.id}" data-k="${k}">${esc(a.name)}${a.hit != null ? ` ${fmt(a.hit)}` : ""}, ${esc(a.dmg)}</button>`).join("")}</div></td></tr>` : ""}`; }).join("")}</table>`
        : `<div class="empty">Add the party and some monsters, then start combat. Initiative is rolled for monsters straight away.</div>`}`;
  };
  const entry = (db, id) => db.combat.order.find((o) => o.id === id);
  const amt = () => Math.max(0, Math.floor(Number(root.querySelector("#amt")?.value || 0)));
  async function turnNotice(db) {
    const o = db.combat.order[db.combat.turn]; if (!o) return;
    const pc = o.charId && db.characters.find((x) => x.id === o.charId);
    if (pc?.playerId) send("notify", { text: `Your turn: ${pc.name}`, variant: "SUCCESS" }, pc.playerId);
    const nx = db.combat.order[(db.combat.turn + 1) % db.combat.order.length], npc = nx?.charId && db.characters.find((x) => x.id === nx.charId);
    if (npc?.playerId && npc.id !== pc?.id) send("notify", { text: `${npc.name}, you're up next.` }, npc.playerId);
  }
  const addParty = (db) => db.characters.forEach((c) => { if (!db.combat.order.some((o) => o.charId === c.id)) db.combat.order.push({ id: uid(), name: c.name, charId: c.id, init: null, dex: c.abilities.dex, conditions: [] }); });
  const refresh = mountView(root, render, { acts: {
    start: async () => { let snap; await updateDB((db) => { if (!db.combat.order.length) addParty(db); sortCombat(db); db.combat.active = true; db.combat.round = 1; db.combat.turn = 0; snap = db; });
      send("notify", { text: "Combat! Roll initiative from the Combat window.", variant: "WARNING" }, "all"); turnNotice(snap); },
    end: async () => { const keep = confirm("Combat over. Clear the initiative order too?\n\nOK clears it, Cancel keeps it for later."); await updateDB((db) => { db.combat.active = false; if (keep) { db.combat.order = []; db.combat.round = 1; db.combat.turn = 0; } }); },
    next: async () => { let snap; await updateDB((db) => { const n = db.combat.order.length; if (!n) return; db.combat.turn++; if (db.combat.turn >= n) { db.combat.turn = 0; db.combat.round++; } snap = db; }); if (snap) turnNotice(snap); },
    prev: () => updateDB((db) => { if (!db.combat.order.length) return; db.combat.turn--; if (db.combat.turn < 0) { db.combat.turn = db.combat.order.length - 1; db.combat.round = Math.max(1, db.combat.round - 1); } }),
    addParty: () => updateDB((db) => { addParty(db); sortCombat(db); }),
    addMon: async () => { const id = root.querySelector("#mon").value, q = Math.max(1, Number(root.querySelector("#monQty").value || 1));
      await updateDB((db) => { const m = db.monsters.find((x) => x.id === id); if (!m) return; const have = db.combat.order.filter((o) => o.monsterId === id).length;
        for (let i = 0; i < q; i++) db.combat.order.push(monsterEntry(m, q > 1 || have ? have + i + 1 : 0)); sortCombat(db); }); },
    addSel: async () => { const ids = await OBR.player.getSelection(); if (!ids?.length) return status("Select some tokens on the map first.");
      const items = await OBR.scene.items.getItems(ids);
      await updateDB((db) => { for (const it of items) { if (db.combat.order.some((o) => o.tokenId === it.id)) continue; const pc = db.characters.find((c) => c.name.toLowerCase() === (it.name || "").toLowerCase());
        if (pc) { if (!db.combat.order.some((o) => o.charId === pc.id)) db.combat.order.push({ id: uid(), name: pc.name, charId: pc.id, init: null, dex: pc.abilities.dex, conditions: [], tokenId: it.id }); }
        else db.combat.order.push({ id: uid(), name: it.name || "Creature", tokenId: it.id, init: rollExpr("d20").total, dex: 10, hp: 10, maxHp: 10, ac: 10, conditions: [], hidden: false }); } sortCombat(db); }); },
    askInit: async () => { const pids = new Set(); d.combat.order.forEach((o) => { const pc = o.charId && d.characters.find((x) => x.id === o.charId); if (pc?.playerId && o.init == null) pids.add(pc.playerId); });
      for (const p of pids) await send("rollcall", { id: uid(), kind: "init", label: "Initiative" }, p); status(pids.size ? `Asked ${pids.size} player(s).` : "Everyone with a player already has initiative."); },
    hurt: (b) => change(b.dataset.id, -amt()), mend: (b) => change(b.dataset.id, amt()),
    hide: (b) => updateDB((db) => { const o = entry(db, b.dataset.id); o.hidden = !o.hidden; }),
    rm: (b) => updateDB((db) => { const i = db.combat.order.findIndex((o) => o.id === b.dataset.id); if (i < 0) return; db.combat.order.splice(i, 1); if (db.combat.turn >= i && db.combat.turn > 0) db.combat.turn--; }),
    uncond: (b) => updateDB((db) => { const o = entry(db, b.dataset.id); o.conditions = (o.conditions || []).filter((k) => k !== b.dataset.k); }),
    sheet: (b) => openWindow("sheet", { id: b.dataset.id }),
    atk: (b) => updateDB((db) => { const o = entry(db, b.dataset.id); o.showAtk = !o.showAtk; }),
    matk: async (b) => { const o = d.combat.order.find((x) => x.id === b.dataset.id), m = d.monsters.find((x) => x.id === o.monsterId), a = m.attacks[+b.dataset.k];
      const hit = a.hit != null ? await roll(`d20${fmt(a.hit)}`, { label: `${a.name} to hit`, who: o.name, priv: true }) : null;
      const dmg = await roll(a.dmg, { label: `${a.name} damage (${a.type})`, who: o.name, priv: true });
      status(`${o.name}: ${hit ? `${hit.total} to hit${hit.crit ? " (natural 20)" : ""}, ` : ""}${dmg.total} ${a.type}`); },
  }, change: (el, v) => { const [id] = el.dataset.path.split("."); updateDB((db) => { const o = entry(db, id); if (o) { o.init = v === "" ? null : v; sortCombat(db); } }); } });
  async function change(id, n) { if (!n) return status("Type an amount first.");
    await updateDB((db) => { const o = entry(db, id); if (!o) return; const pc = o.charId && db.characters.find((x) => x.id === o.charId);
      const t = pc || o; if (n < 0) { let left = -n; if (pc) { const tmp = Math.min(pc.tempHp || 0, left); pc.tempHp -= tmp; left -= tmp; } t.hp = Math.max(0, t.hp - left); } else { if (pc && pc.hp <= 0) pc.deathSaves = { s: 0, f: 0 }; t.hp = Math.min(t.maxHp, Math.max(0, t.hp) + n); } }); }
  root.addEventListener("change", (e) => { const id = e.target.dataset.actCond; if (id && e.target.value) { const k = e.target.value; updateDB((db) => { const o = entry(db, id); o.conditions = [...new Set([...(o.conditions || []), k])]; }); } });
  root.addEventListener("input", (e) => { if (e.target.id === "amt") amount = e.target.value; });
  watchData((x) => { d = x; refresh(); });
}

async function player(root, me) {
  let v = null, mode = "";
  const render = () => {
    const c = v?.combat;
    if (!v) return `<div class="empty">Waiting for the DM.</div>`;
    if (!c?.active && !c?.order?.length) return `<div class="empty">No combat right now.</div>`;
    const mine = c.order.filter((o) => o.mine && o.init == null);
    return `<p>${c.active ? `<b>Round ${c.round}</b> · ${esc(c.order.find((o) => o.current)?.name || "")}'s turn` : "Combat hasn't started yet."}</p>
      ${mine.length ? `<section><div class="row" role="radiogroup" aria-label="Roll mode">${[["", "Normal"], ["adv", "Advantage"], ["dis", "Disadvantage"]].map(([val, l]) => `<label class="inline"><input type="radio" name="mode" data-act="mode" value="${val}" ${mode === val ? "checked" : ""}>${l}</label>`).join("")}</div>
        <div class="row" style="margin-top:6px">${mine.map((o) => `<button data-act="init" data-name="${esc(o.name)}">Roll initiative: ${esc(o.name)}</button>`).join("")}</div></section>` : ""}
      <table>${c.order.map((o) => `<tr class="${o.current && c.active ? "current" : ""}"><td style="width:40px" class="num"><b>${o.init ?? "—"}</b></td>
        <td><b>${esc(o.name)}</b>${o.mine ? ' <span class="muted">(you)</span>' : ""}<div>${(o.conditions || []).map((k) => `<span class="pill">${esc(k)}</span>`).join("")}</div></td>
        <td class="num">${o.hp ? `<b>${esc(o.hp)}</b> HP` : `<span class="${stateClass(o.state)}">${esc(o.state || "")}</span>`}</td></tr>`).join("")}</table>`;
  };
  const refresh = mountView(root, render, { acts: {
    mode: (b) => (mode = b.value),
    init: async (b) => { const ch = v.chars.find((x) => x.name === b.dataset.name); if (!ch) return; const bn = initBonus(ch);
      const e = await roll(`d20${bn ? fmt(bn) : ""}${mode ? " " + mode : ""}`, { label: "Initiative", who: ch.name }); await send("initroll", { charId: ch.id, total: e.total }, "dm"); status(`Initiative ${e.total}`); },
  } });
  watchData((x) => { v = x; refresh(); });
}
