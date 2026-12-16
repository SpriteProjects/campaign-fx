// DM: the bestiary. Stat blocks you can roll from and drop into combat.
import { esc, updateDB, watchData, ABILITIES, mod, fmt, roll, uid, newMonster } from "../core.js";
import { sortCombat } from "../engine.js";
import { monsterEntry } from "./combat.js";
import { mountView, status } from "../ui.js";

export default async function (root, { me }) {
  if (!me.isGM) { root.innerHTML = `<div class="empty">Only the DM can open this.</div>`; return; }
  let d = null, pick = null, editing = false, q = "", priv = true;
  const render = () => {
    const list = d.monsters.filter((m) => !q || m.name.toLowerCase().includes(q.toLowerCase()));
    const m = d.monsters.find((x) => x.id === pick) || list[0]; pick = m?.id;
    return `<div class="row nowrap" style="align-items:stretch;gap:10px;height:100%">
      <div style="width:170px;flex:none" class="col">
        <input id="q" placeholder="Search" value="${esc(q)}" data-key="q" aria-label="Search monsters">
        <div class="list" data-scroll="mlist" style="overflow:auto;flex:1;margin-top:4px">${list.map((x) => `<div><button class="link" data-act="pick" data-id="${x.id}" style="${x.id === pick ? "text-decoration-color:var(--accent)" : ""}">${esc(x.name)}</button><div class="muted">CR ${esc(x.cr)} · AC ${x.ac}</div></div>`).join("") || '<div class="muted">None</div>'}</div>
        <button class="ghost small" data-act="new" style="margin-top:6px">New monster</button></div>
      <div class="grow">${m ? (editing ? editor(m) : block(m)) : `<div class="empty">No monsters yet.</div>`}</div></div>`;
  };
  const block = (m) => `<div class="row between"><h2 style="margin:0">${esc(m.name)}</h2><div class="row"><button class="ghost small" data-act="edit">Edit</button><button class="ghost small" data-act="dup">Copy</button><button class="danger small" data-act="del">Delete</button></div></div>
    <div class="muted">CR ${esc(m.cr)} · AC ${m.ac} · HP ${esc(m.hp)} · Speed ${esc(m.speed)}</div>
    <div class="stats" style="margin:8px 0">${ABILITIES.map((a) => `<div class="stat"><div class="k">${a}</div><div class="m">${fmt(mod(m.abilities[a]))}</div><div class="muted">${m.abilities[a]}</div>
      <button class="ghost small" data-act="check" data-a="${a}">Roll</button></div>`).join("")}</div>
    <h3>Actions</h3><div class="list">${m.attacks.map((a, i) => `<div><div class="row between nowrap"><b>${esc(a.name)}</b><div class="row nowrap">${a.hit != null ? `<button class="ghost small" data-act="hit" data-i="${i}">To hit ${fmt(a.hit)}</button>` : ""}
      <button class="ghost small" data-act="dmg" data-i="${i}">${esc(a.dmg)} ${esc(a.type)}</button></div></div>${a.note ? `<div class="muted">${esc(a.note)}</div>` : ""}</div>`).join("") || '<div class="muted">None</div>'}</div>
    ${m.traits ? `<h3>Traits</h3><p style="white-space:pre-wrap;font-size:13px">${esc(m.traits)}</p>` : ""}
    <div class="row" style="margin-top:10px"><label class="inline"><input type="checkbox" data-act="priv" ${priv ? "checked" : ""}>Only I see these rolls</label></div>
    <section style="margin-top:10px"><div class="row"><span>Add to combat</span><input type="number" id="qty" value="1" min="1" max="20" style="width:56px" aria-label="How many"><button data-act="add">Add</button></div>
      <p class="muted" style="margin:6px 0 0">Each one gets its own rolled HP and initiative.</p></section>`;
  const editor = (m) => `<div class="row between"><h2 style="margin:0">Edit</h2><button data-act="done">Done</button></div>
    <div class="grid2" style="margin-top:8px">
      <label class="field">Name<input data-path="name" value="${esc(m.name)}"></label><label class="field">Challenge rating<input data-path="cr" value="${esc(m.cr)}"></label>
      <label class="field">Armour class<input type="number" data-path="ac" value="${m.ac}"></label><label class="field">Hit points (number or dice, e.g. 2d8+2)<input data-path="hp" value="${esc(m.hp)}"></label>
      <label class="field">Speed<input data-path="speed" value="${esc(m.speed)}"></label></div>
    <div class="stats" style="margin:8px 0">${ABILITIES.map((a) => `<label class="stat"><div class="k">${a}</div><input type="number" data-path="abilities.${a}" value="${m.abilities[a]}"></label>`).join("")}</div>
    <h3>Actions</h3>${m.attacks.map((a, i) => `<div class="card" style="padding:8px"><div class="row nowrap"><input class="grow" data-path="attacks.${i}.name" value="${esc(a.name)}" aria-label="Action name">
      <button class="danger small" data-act="delatk" data-i="${i}">×</button></div><div class="row" style="margin-top:4px">
      <label class="inline muted">To hit <input type="number" data-path="attacks.${i}.hit" value="${a.hit ?? ""}" placeholder="none" style="width:56px"></label>
      <label class="inline muted">Damage <input data-path="attacks.${i}.dmg" value="${esc(a.dmg)}" style="width:72px"></label>
      <label class="inline muted">Type <input data-path="attacks.${i}.type" value="${esc(a.type)}" style="width:90px"></label></div>
      <input data-path="attacks.${i}.note" value="${esc(a.note || "")}" placeholder="Range, save DC, effects" style="width:100%;margin-top:4px"></div>`).join("")}
    <button class="ghost small" data-act="addatk">Add action</button>
    <h3>Traits</h3><textarea data-path="traits" style="min-height:100px">${esc(m.traits)}</textarea>`;
  const cur = () => d.monsters.find((x) => x.id === pick);
  const upd = (fn) => updateDB((db) => { const m = db.monsters.find((x) => x.id === pick); if (m) fn(m, db); });
  const refresh = mountView(root, render, { acts: {
    pick: (b) => { pick = b.dataset.id; editing = false; refresh(); },
    new: async () => { const m = newMonster(); await updateDB((db) => db.monsters.push(m)); pick = m.id; editing = true; refresh(); },
    edit: () => { editing = true; refresh(); }, done: () => { editing = false; refresh(); },
    dup: async () => { const m = { ...JSON.parse(JSON.stringify(cur())), id: uid(), name: cur().name + " (copy)" }; await updateDB((db) => db.monsters.push(m)); pick = m.id; refresh(); },
    del: async () => { if (!confirm(`Delete ${cur().name} from the bestiary?`)) return; await updateDB((db) => { db.monsters = db.monsters.filter((x) => x.id !== pick); }); pick = null; },
    priv: (b) => (priv = b.checked),
    check: (b) => { const m = cur(), x = mod(m.abilities[b.dataset.a]); roll(`d20${x ? fmt(x) : ""}`, { label: `${b.dataset.a.toUpperCase()} check`, who: m.name, priv }).then((e) => status(`${e.total}`)); },
    hit: (b) => { const m = cur(), a = m.attacks[+b.dataset.i]; roll(`d20${fmt(a.hit)}`, { label: `${a.name} to hit`, who: m.name, priv }).then((e) => status(`${a.name}: ${e.total} to hit${e.crit ? " (natural 20)" : ""}`)); },
    dmg: (b) => { const m = cur(), a = m.attacks[+b.dataset.i]; roll(a.dmg, { label: `${a.name} damage (${a.type})`, who: m.name, priv }).then((e) => status(`${a.name}: ${e.total} ${a.type}`)); },
    add: async () => { const n = Math.max(1, Number(root.querySelector("#qty").value || 1)); await updateDB((db) => { const m = db.monsters.find((x) => x.id === pick); const have = db.combat.order.filter((o) => o.monsterId === m.id).length;
      for (let i = 0; i < n; i++) db.combat.order.push(monsterEntry(m, n > 1 || have ? have + i + 1 : 0)); sortCombat(db); }); status(`Added to combat.`); },
    addatk: () => upd((m) => m.attacks.push({ id: uid(), name: "New action", hit: 3, dmg: "1d6+1", type: "slashing", note: "" })),
    delatk: (b) => upd((m) => m.attacks.splice(+b.dataset.i, 1)),
  }, change: (el, v) => { const p = el.dataset.path; upd((m) => { const ks = p.split("."); let o = m; for (const k of ks.slice(0, -1)) o = o[k];
      o[ks.at(-1)] = p.endsWith(".hit") && v === "" ? null : v; }); } });
  root.addEventListener("input", (e) => { if (e.target.id === "q") { q = e.target.value; clearTimeout(root._t); root._t = setTimeout(() => { const el = root.querySelector("#q"); const pos = el.selectionStart; el.blur(); refresh(); const n = root.querySelector("#q"); n.focus(); n.setSelectionRange(pos, pos); }, 250); } });
  watchData((x) => { d = x; refresh(); });
}
