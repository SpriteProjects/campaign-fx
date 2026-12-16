// A character sheet (5e). The DM can change everything. A player can change what the DM allows;
// items and money only change through requests the DM accepts.
import { esc, ABILITIES, ABILITY_NAMES, SKILLS, CONDITIONS, mod, fmt, prof, saveBonus, skillBonus, initBonus, passive, spellAttack, spellDC,
  roll, uid, send, players, toCp, priceText, purseText, newItem, updateDB } from "../core.js";
import { mountView, hpBar, opts, status, when } from "../ui.js";
import { charStore } from "./charstore.js";
import { openWindow } from "../wm.js";

const CARRY = (c) => Number(c.abilities.str || 10) * 15;
const LEVELS = ["Cantrip", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"];

export default async function (root, { me, params, setTitle }) {
  const store = charStore(me, params.id);
  const ui = JSON.parse(sessionStorage.getItem(`cfx-sheet-${params.id}`) || '{"tab":"main","mode":"","priv":false}');
  const saveUI = () => sessionStorage.setItem(`cfx-sheet-${params.id}`, JSON.stringify(ui));
  let c = null, data = null, roster = [], useFor = null, giveFor = null;
  if (me.isGM) roster = await players();

  const may = (p) => store.may(p);
  const inp = (path, val, { type = "text", cls = "", w = "", ph = "", min = "", max = "" } = {}) =>
    may(path) ? `<input type="${type}" data-path="${path}" data-key="${path}" value="${esc(val ?? "")}" ${cls ? `class="${cls}"` : ""} ${w ? `style="width:${w}"` : ""} ${ph ? `placeholder="${esc(ph)}"` : ""} ${min !== "" ? `min="${min}"` : ""} ${max !== "" ? `max="${max}"` : ""} aria-label="${esc(ph || path)}">`
      : `<span>${esc(val ?? "") || '<span class="muted">—</span>'}</span>`;
  const chk = (path, on, label = "") => `<input type="checkbox" data-path="${path}" ${on ? "checked" : ""} ${may(path) ? "" : "disabled"} aria-label="${esc(label || path)}">`;
  const rollBtn = (expr, label, text, cls = "ghost small") => `<button class="${cls}" data-act="roll" data-expr="${esc(expr)}" data-label="${esc(label)}">${text}</button>`;
  const d20 = (b) => `d20${b ? fmt(b) : ""}`;

  async function doRoll(expr, label) {
    const e = await roll(`${expr}${ui.mode && /^d20/.test(expr) ? " " + ui.mode : ""}`, { label, who: c.name, priv: ui.priv });
    status(`${label}: ${e.total}${e.crit ? " (natural 20)" : e.fumble ? " (natural 1)" : ""}`);
    return e;
  }

  // ----------------------------------------------------------------- tabs
  function head() {
    const lvlLine = [c.race, c.cls && `${c.cls}${c.subclass ? ` (${c.subclass})` : ""}`, `level ${c.level}`].filter(Boolean).join(" · ");
    return `<div class="row between nowrap" style="align-items:flex-start">
      <div class="grow">${me.isGM ? `<input data-path="name" data-key="name" value="${esc(c.name)}" style="font-size:17px;font-weight:700;width:100%" aria-label="Character name">` : `<h1>${esc(c.name)}</h1>`}
        <div class="muted" style="margin-top:2px">${esc(lvlLine)}${me.isGM ? ` · ${c.playerId ? `played by ${esc(roster.find((p) => p.id === c.playerId)?.name || c.playerName || "a player who's offline")}` : "no player yet"}` : ""}</div></div>
      <div class="col" style="align-items:flex-end">
        <div class="row" role="radiogroup" aria-label="Roll mode">${[["", "Normal"], ["adv", "Advantage"], ["dis", "Disadvantage"]].map(([v, l]) => `<label class="inline"><input type="radio" name="mode" data-act="mode" value="${v}" ${ui.mode === v ? "checked" : ""}>${l}</label>`).join("")}</div>
        <label class="inline"><input type="checkbox" data-act="priv" ${ui.priv ? "checked" : ""}>${me.isGM ? "Only I see the roll" : "Only the DM sees the roll"}</label>
      </div></div>
    <div class="tabs" role="tablist">${[["main", "Stats"], ["combat", "Attacks and spells"], ["inv", "Inventory"], ["notes", "Features and notes"], ...(me.isGM ? [["setup", "Details"]] : [])]
      .map(([k, l]) => `<button role="tab" aria-selected="${ui.tab === k}" data-act="tab" data-tab="${k}">${l}</button>`).join("")}</div>`;
  }

  function hpBlock() {
    const down = c.hp <= 0;
    return `<section>
      <div class="row between"><div><span class="big">${c.hp}</span> <span class="muted">/ ${c.maxHp} HP</span>${c.tempHp ? ` <span class="muted">+ ${c.tempHp} temporary</span>` : ""}</div>
        <div class="row">${may("hp") ? `<input type="number" data-key="amt" id="amt" min="0" placeholder="0" aria-label="Amount" style="width:64px">
          <button class="ghost small" data-act="dmg">Damage</button><button class="ghost small" data-act="heal">Heal</button><button class="ghost small" data-act="temp">Temp HP</button>` : ""}</div></div>
      <div style="margin:6px 0">${hpBar(c.hp, c.maxHp)}</div>
      <div class="row muted">${me.isGM ? `<span>Max ${inp("maxHp", c.maxHp, { type: "number" })}</span>` : ""}
        <span>Hit dice: ${Math.max(0, c.level - c.hitDiceUsed)} of ${c.level} d${c.hitDie} left</span>
        <button class="ghost small" data-act="hitdie" ${c.level - c.hitDiceUsed <= 0 ? "disabled" : ""}>Spend a hit die</button></div>
      ${down ? `<div class="row" style="margin-top:8px"><b class="t-bad">Down.</b> Death saves:
        <span>Successes ${[0, 1, 2].map((i) => `<input type="checkbox" data-act="ds" data-k="s" data-i="${i}" ${c.deathSaves.s > i ? "checked" : ""} aria-label="Success ${i + 1}">`).join("")}</span>
        <span>Failures ${[0, 1, 2].map((i) => `<input type="checkbox" data-act="ds" data-k="f" data-i="${i}" ${c.deathSaves.f > i ? "checked" : ""} aria-label="Failure ${i + 1}">`).join("")}</span>
        <button class="ghost small" data-act="deathsave">Roll death save</button></div>` : ""}
    </section>`;
  }

  function mainTab() {
    const cond = c.conditions || [];
    return `${hpBlock()}
    <div class="grid3" style="grid-template-columns:repeat(6,minmax(0,1fr));margin-bottom:10px">
      <div class="box"><div class="k">AC</div>${may("ac") ? inp("ac", c.ac, { type: "number" }) : `<div class="v">${c.ac}</div>`}</div>
      <div class="box"><div class="k">Initiative</div><div class="v">${fmt(initBonus(c))}</div>${rollBtn(d20(initBonus(c)), "Initiative", "Roll")}</div>
      <div class="box"><div class="k">Speed</div>${may("speed") ? inp("speed", c.speed, { type: "number" }) : `<div class="v">${c.speed}</div>`}</div>
      <div class="box"><div class="k">Proficiency</div><div class="v">${fmt(prof(c))}</div></div>
      <div class="box"><div class="k">Passive Perc.</div><div class="v">${passive(c)}</div></div>
      <div class="box"><div class="k">Inspiration</div><div style="padding-top:5px">${chk("inspiration", c.inspiration, "Inspiration")}</div></div>
    </div>
    <div class="stats" style="margin-bottom:10px">${ABILITIES.map((a) => `<div class="stat"><div class="k">${a}</div><div class="m">${fmt(mod(c.abilities[a]))}</div>
      ${may(`abilities.${a}`) ? `<input type="number" data-path="abilities.${a}" data-key="ab-${a}" value="${c.abilities[a]}" aria-label="${ABILITY_NAMES[a]} score">` : `<div class="muted">${c.abilities[a]}</div>`}
      ${rollBtn(d20(mod(c.abilities[a])), `${ABILITY_NAMES[a]} check`, "Check")}
      <div class="row nowrap" style="justify-content:center;gap:3px;margin-top:3px">${chk(`saves.${a}`, c.saves?.[a], `${ABILITY_NAMES[a]} save proficiency`)}<button class="ghost small" data-act="roll" data-expr="${d20(saveBonus(c, a))}" data-label="${ABILITY_NAMES[a]} save" style="margin:0;width:auto">Save ${fmt(saveBonus(c, a))}</button></div></div>`).join("")}</div>
    <section><h3>Skills</h3><div class="skills">${SKILLS.map(([k, n, a]) => { const lv = c.skills?.[k] || 0;
      return `<div>${may(`skills.${k}`) ? `<select data-path="skills.${k}" aria-label="${n} proficiency" style="padding:1px 2px;font-size:11px">${opts([[0, "–"], [1, "P"], [2, "E"]], lv)}</select>` : `<span class="muted" style="width:14px">${["", "P", "E"][lv]}</span>`}
        <span class="b">${fmt(skillBonus(c, k))}</span><button class="link" data-act="roll" data-expr="${d20(skillBonus(c, k))}" data-label="${n}">${n}</button><span class="muted">${a}</span></div>`; }).join("")}</div>
      <p class="muted" style="margin:6px 0 0">P proficient, E expertise. Passive Insight ${passive(c, "insight")} · Passive Investigation ${passive(c, "investigation")}</p></section>
    <section><h3>Conditions</h3>
      <div>${cond.length ? cond.map((k) => `<span class="pill">${esc(k)}${may("conditions") ? `<button data-act="uncond" data-k="${esc(k)}" aria-label="Remove ${esc(k)}">×</button>` : ""}</span>`).join("") : '<span class="muted">None</span>'}</div>
      ${may("conditions") ? `<div class="row" style="margin-top:6px"><select id="condAdd" aria-label="Add a condition"><option value="">Add a condition…</option>${opts(CONDITIONS.filter((k) => !cond.includes(k)))}</select>
        <label class="inline">Exhaustion <select data-path="exhaustion" aria-label="Exhaustion level">${opts([0, 1, 2, 3, 4, 5, 6], c.exhaustion)}</select></label></div>` : c.exhaustion ? `<p class="muted">Exhaustion level ${c.exhaustion}</p>` : ""}
      <div class="row" style="margin-top:6px"><span class="muted">Concentrating on</span>${inp("concentration", c.concentration, { ph: "nothing" })}</div>
    </section>`;
  }

  function combatTab() {
    const atkHit = (a) => (a.ability && a.ability !== "none" ? mod(c.abilities[a.ability === "spell" ? c.spellAbility || "int" : a.ability]) : 0) + (a.prof ? prof(c) : 0) + Number(a.bonus || 0);
    const atkMod = (a) => (a.ability && a.ability !== "none" ? mod(c.abilities[a.ability === "spell" ? c.spellAbility || "int" : a.ability]) : 0) + Number(a.dmgBonus || 0);
    const canEd = may("attacks") || may("spells"), ed = may("attacks") && ui.edit;
    const attacks = c.attacks.length ? `<table><tr><th>Attack</th><th class="num">To hit</th><th>Damage</th><th></th></tr>${c.attacks.map((a, i) => `<tr>
      <td>${ed ? `<input data-path="attacks.${i}.name" data-key="atk${i}n" value="${esc(a.name)}" aria-label="Attack name">` : `<b>${esc(a.name)}</b>`}<div class="muted">${esc(a.note || "")}</div></td>
      <td class="num">${fmt(atkHit(a))}</td><td>${esc(a.dmg)}${atkMod(a) ? fmt(atkMod(a)) : ""} ${esc(a.type || "")}</td>
      <td class="num"><div class="row nowrap" style="justify-content:flex-end">${rollBtn(d20(atkHit(a)), `${a.name} attack`, "Attack")}${rollBtn(`${a.dmg}${atkMod(a) ? fmt(atkMod(a)) : ""}`, `${a.name} damage`, "Damage")}
        <button class="ghost small" data-act="crit" data-i="${i}" title="Critical hit: dice doubled">Crit</button></div></td></tr>
      ${ed ? `<tr><td colspan="4" style="border-top:0;padding-top:0"><div class="row muted">
        <label class="inline">Ability <select data-path="attacks.${i}.ability">${opts([["str", "STR"], ["dex", "DEX"], ["spell", "Spell"], ["none", "None"]], a.ability)}</select></label>
        <label class="inline">${chk(`attacks.${i}.prof`, a.prof, "Proficient")} Proficient</label>
        <label class="inline">Damage dice <input data-path="attacks.${i}.dmg" value="${esc(a.dmg)}" style="width:64px"></label>
        <label class="inline">Type <input data-path="attacks.${i}.type" value="${esc(a.type || "")}" style="width:84px"></label>
        <label class="inline">Note <input data-path="attacks.${i}.note" value="${esc(a.note || "")}" style="width:120px"></label>
        <button class="danger small" data-act="delrow" data-list="attacks" data-i="${i}">Remove</button></div></td></tr>` : ""}`).join("")}</table>` : `<div class="empty">No attacks yet.</div>`;

    const sa = spellAttack(c), dc = spellDC(c), sed = may("spells") && ui.edit;
    const slots = c.slots.slice(1).map((s, i) => ({ ...s, lvl: i + 1 })).filter((s) => s.max > 0 || (ui.edit && may(`slots.${s.lvl}.max`)));
    return `<section><div class="row between"><h3 style="margin:0">Attacks</h3><div class="row">${ed ? `<button class="ghost small" data-act="addrow" data-list="attacks">Add attack</button>` : ""}${canEd ? `<button class="${ui.edit ? "" : "ghost "}small" data-act="editmode">${ui.edit ? "Done editing" : "Edit"}</button>` : ""}</div></div>${attacks}</section>
    <section><div class="row between"><h3 style="margin:0">Spellcasting</h3>${sed ? `<button class="ghost small" data-act="addrow" data-list="spells">Add spell</button>` : ""}</div>
      <div class="row" style="margin:6px 0">
        <label class="inline muted">Ability ${may("spellAbility") && (ui.edit || !c.spellAbility) ? `<select data-path="spellAbility">${opts([["", "None"], ["int", "INT"], ["wis", "WIS"], ["cha", "CHA"]], c.spellAbility)}</select>` : esc((c.spellAbility || "none").toUpperCase())}</label>
        ${dc ? `<span>Save DC <b>${dc}</b></span><span>Spell attack <b>${fmt(sa)}</b></span>${rollBtn(d20(sa), "Spell attack", "Roll spell attack")}` : `<span class="muted">Not a spellcaster</span>`}</div>
      ${slots.length ? `<h3>Spell slots</h3><div class="row">${slots.map((s) => `<div class="box" style="min-width:78px"><div class="k">${LEVELS[s.lvl]}</div>
        <div>${Array.from({ length: s.max }, (_, k) => `<input type="checkbox" data-act="slot" data-l="${s.lvl}" data-k="${k}" ${s.used > k ? "checked" : ""} aria-label="${LEVELS[s.lvl]} slot ${k + 1} used">`).join("") || '<span class="muted">none</span>'}</div>
        ${ui.edit && may(`slots.${s.lvl}.max`) ? `<input type="number" data-path="slots.${s.lvl}.max" value="${s.max}" min="0" max="9" style="width:44px;font-size:12px" aria-label="${LEVELS[s.lvl]} slots">` : ""}</div>`).join("")}</div>
        <p class="muted">Ticked boxes are used. A long rest clears them.</p>` : ""}
      ${c.spells.length ? `<h3>Spells</h3><table>${[...c.spells].map((s, i) => [s, i]).sort((a, b) => a[0].level - b[0].level).map(([s, i]) => `<tr>
        <td style="width:24px">${s.level > 0 ? chk(`spells.${i}.prepared`, s.prepared, "Prepared") : ""}</td>
        <td>${sed ? `<input data-path="spells.${i}.name" value="${esc(s.name)}" aria-label="Spell name">` : `<b>${esc(s.name)}</b>`}
          <div class="muted">${sed ? `<input data-path="spells.${i}.note" value="${esc(s.note || "")}" placeholder="What it does" style="width:100%">` : esc(s.note || "")}</div></td>
        <td style="width:90px">${sed ? `<select data-path="spells.${i}.level">${opts(LEVELS.map((l, k) => [k, l]), s.level)}</select>` : LEVELS[s.level]}</td>
        <td class="num"><div class="row nowrap" style="justify-content:flex-end"><button class="ghost small" data-act="cast" data-i="${i}">Cast</button>${sed ? `<button class="danger small" data-act="delrow" data-list="spells" data-i="${i}">×</button>` : ""}</div></td></tr>`).join("")}</table>` : ""}
    </section>`;
  }

  function invTab() {
    const pend = (data?.requests || []).filter((r) => r.charId === c.id && (r.status === "pending" || Date.now() - (r.doneAt || 0) < 60000)).slice(-5);
    const weight = c.inventory.reduce((s, i) => s + Number(i.weight || 0) * Number(i.qty || 1), 0);
    const others = me.isGM ? (data?.characters || []).filter((x) => x.id !== c.id) : data?.others || [];
    const coin = (k) => me.isGM ? `<label class="box" style="padding:4px"><div class="k">${k}</div><input type="number" data-path="coins.${k}" value="${c.coins[k] || 0}" min="0" aria-label="${k}"></label>`
      : `<div class="box" style="padding:4px"><div class="k">${k}</div><div class="v">${c.coins[k] || 0}</div></div>`;
    return `${pend.length ? `<section><h3>Your requests</h3><div class="list">${pend.map((r) => `<div class="row between"><span>${esc(r.summary)}</span>
        <span class="${r.status === "accepted" ? "t-good" : r.status === "rejected" ? "t-bad" : "muted"}">${r.status === "pending" ? "waiting for the DM" : r.status}${r.reply ? ` · ${esc(r.reply)}` : ""}${r.result ? ` · ${esc(r.result)}` : ""}</span></div>`).join("")}</div></section>` : ""}
    <section><div class="row between"><h3 style="margin:0">Money</h3><span class="muted">worth ${purseText(c.coins)} in all</span></div>
      <div class="grid3" style="grid-template-columns:repeat(5,minmax(0,1fr));margin-top:6px">${["pp", "gp", "ep", "sp", "cp"].map(coin).join("")}</div>
      ${me.isGM ? "" : `<p class="muted" style="margin:6px 0 0">Money changes when the DM accepts a purchase or sale.</p>`}</section>
    <section><div class="row between"><h3 style="margin:0">Items</h3><span class="muted ${weight > CARRY(c) ? "t-bad" : ""}">${Math.round(weight * 10) / 10} / ${CARRY(c)} lb${weight > CARRY(c) ? " (over the limit)" : ""}</span></div>
      ${c.inventory.length ? `<table><tr><th title="Equipped">Eq.</th><th>Item</th><th class="num">Qty</th><th class="num">lb</th><th></th></tr>${c.inventory.map((it, i) => `<tr>
        <td style="width:30px">${chk(`inventory.${i}.equipped`, it.equipped, "Equipped")}</td>
        <td>${me.isGM ? `<input data-path="inventory.${i}.name" value="${esc(it.name)}" aria-label="Item name"><input data-path="inventory.${i}.note" value="${esc(it.note || "")}" placeholder="Note" style="margin-top:3px;font-size:12px">`
          : `<b>${esc(it.name)}</b>${it.note ? `<div class="muted">${esc(it.note)}</div>` : ""}`}</td>
        <td class="num">${me.isGM ? `<input type="number" data-path="inventory.${i}.qty" value="${it.qty}" min="0" style="width:52px" aria-label="Quantity">` : it.qty}</td>
        <td class="num">${me.isGM ? `<input type="number" data-path="inventory.${i}.weight" value="${it.weight || 0}" min="0" step="0.1" style="width:52px" aria-label="Weight">` : it.weight || ""}</td>
        <td class="num"><div class="row nowrap" style="justify-content:flex-end">${me.isGM
          ? `<label class="inline muted" title="Kept when used, e.g. a weapon or tool">${chk(`inventory.${i}.keep`, it.keep, "Kept when used")}Keep</label><button class="ghost small" data-act="give" data-i="${i}">Give</button><button class="danger small" data-act="delitem" data-i="${i}" aria-label="Remove ${esc(it.name)}">×</button>`
          : `<button class="ghost small" data-act="use" data-i="${i}">Use</button>${others.length ? `<button class="ghost small" data-act="give" data-i="${i}">Give</button>` : ""}`}</div></td></tr>
        ${useFor === it.id ? `<tr><td></td><td colspan="4" style="border-top:0"><div class="row">
          ${it.qty > 1 ? `<label class="inline muted">How many <input type="number" id="useQty" value="1" min="1" max="${it.qty}" style="width:52px"></label>` : ""}
          <input id="useNote" class="grow" data-key="useNote" placeholder="What you do with it (optional)" data-enter="sendUse"><button data-act="sendUse" data-i="${i}">Ask the DM</button><button class="ghost small" data-act="cancel">Cancel</button></div></td></tr>` : ""}
        ${giveFor === it.id ? `<tr><td></td><td colspan="4" style="border-top:0"><div class="row"><select id="giveTo" aria-label="Give to">${opts(others.map((o) => [o.id, o.name]))}</select>
          ${it.qty > 1 ? `<input type="number" id="giveQty" value="1" min="1" max="${it.qty}" style="width:52px" aria-label="How many">` : ""}
          <button data-act="sendGive" data-i="${i}">${me.isGM ? "Give" : "Ask the DM"}</button><button class="ghost small" data-act="cancel">Cancel</button></div></td></tr>` : ""}`).join("")}</table>`
        : `<div class="empty">Nothing carried.</div>`}
      ${me.isGM ? `<div class="row" style="margin-top:8px"><input id="newItem" class="grow" placeholder="Add an item" data-enter="additem" data-key="newItem"><input type="number" id="newQty" value="1" min="1" style="width:56px" aria-label="Quantity">
        <input id="newHeal" placeholder="Heals (e.g. 2d4+2)" style="width:130px" aria-label="Heals when used, optional"><button data-act="additem">Add</button></div>
        <p class="muted" style="margin:6px 0 0">Items without Keep are used up when you accept a player's Use request. Items with a Heals amount heal the character automatically.</p>`
      : `<div class="row" style="margin-top:10px"><input id="askText" class="grow" placeholder="Ask the DM for something else (search the chest, take the gem…)" data-enter="ask" data-key="askText"><button class="ghost" data-act="ask">Send</button></div>`}
    </section>`;
  }

  function notesTab() {
    const fed = may("features");
    return `<section><div class="row between"><h3 style="margin:0">Features and traits</h3>${fed ? `<button class="ghost small" data-act="addrow" data-list="features">Add</button>` : ""}</div>
      <div class="list" style="margin-top:6px">${c.features.length ? c.features.map((f, i) => fed ? `<div class="col"><div class="row nowrap"><input class="grow" data-path="features.${i}.name" value="${esc(f.name)}" aria-label="Feature name"><button class="danger small" data-act="delrow" data-list="features" data-i="${i}">×</button></div>
        <textarea data-path="features.${i}.text" aria-label="${esc(f.name)} description">${esc(f.text || "")}</textarea></div>` : `<div><b>${esc(f.name)}</b><div class="muted" style="white-space:pre-wrap">${esc(f.text || "")}</div></div>`).join("") : '<div class="empty">None yet.</div>'}</div></section>
    <section><h3>Proficiencies</h3>${may("proficiencies") ? `<textarea data-path="proficiencies">${esc(c.proficiencies)}</textarea>` : `<p style="white-space:pre-wrap">${esc(c.proficiencies) || '<span class="muted">—</span>'}</p>`}
      <h3>Languages</h3>${inp("languages", c.languages, { ph: "Common" })}</section>
    <section><h3>Notes</h3><textarea data-path="notes" style="min-height:120px" placeholder="Anything you want to remember">${esc(c.notes)}</textarea>
      ${me.isGM ? "" : `<p class="muted" style="margin:6px 0 0">The DM can read these.</p>`}</section>`;
  }

  function setupTab() {
    return `<section><h3>Who plays this character</h3><select data-act-change="player" id="playerSel" aria-label="Player">${opts([["", "Nobody yet"], ...roster.map((p) => [p.id, p.name]),
        ...(c.playerId && !roster.some((p) => p.id === c.playerId) ? [[c.playerId, `${c.playerName || "Player"} (offline)`]] : [])], c.playerId)}</select>
      <p class="muted" style="margin:6px 0 0">That player sees this sheet and can ask to use its items. Players who are in the room are listed.</p></section>
    <section><div class="grid2">
      ${[["race", "Race / species"], ["cls", "Class"], ["subclass", "Subclass"], ["background", "Background"], ["alignment", "Alignment"]].map(([k, l]) => `<label class="field">${l}<input data-path="${k}" value="${esc(c[k] || "")}"></label>`).join("")}
      <label class="field">Level<input type="number" data-path="level" value="${c.level}" min="1" max="20"></label>
      <label class="field">XP<input type="number" data-path="xp" value="${c.xp}" min="0"></label>
      <label class="field">Hit die<select data-path="hitDie">${opts([6, 8, 10, 12].map((n) => [n, "d" + n]), c.hitDie)}</select></label>
      <label class="field">Initiative bonus (extra)<input type="number" data-path="initMisc" value="${c.initMisc || 0}"></label>
      <label class="field">Proficiency override<input data-path="profOverride" value="${esc(c.profOverride || "")}" placeholder="from level: ${fmt(prof({ ...c, profOverride: "" }))}"></label>
    </div></section>
    <section><h3>Remove</h3><button class="danger" data-act="delchar">Delete this character</button></section>`;
  }

  const render = () => {
    if (!c) return `<div class="empty">${me.isGM ? "This character was deleted." : "This character isn't yours, or the DM hasn't shared it yet."}</div>`;
    setTitle(c.name);
    return head() + ({ main: mainTab, combat: combatTab, inv: invTab, notes: notesTab, setup: me.isGM ? setupTab : mainTab }[ui.tab] || mainTab)();
  };

  // ----------------------------------------------------------------- actions
  const amount = () => Math.max(0, Math.floor(Number(root.querySelector("#amt")?.value || 0)));
  const list = (name) => JSON.parse(JSON.stringify(c[name] || []));
  const acts = {
    editmode: () => { ui.edit = !ui.edit; saveUI(); refresh(); },
    tab: (b) => { ui.tab = b.dataset.tab; saveUI(); useFor = giveFor = null; refresh(); },
    mode: (b) => { ui.mode = b.value; saveUI(); },
    priv: (b) => { ui.priv = b.checked; saveUI(); },
    roll: (b) => doRoll(b.dataset.expr, b.dataset.label),
    crit: (b) => { const a = c.attacks[+b.dataset.i]; const ab = a.ability === "spell" ? c.spellAbility || "int" : a.ability; const m = (ab && ab !== "none" ? mod(c.abilities[ab]) : 0) + Number(a.dmgBonus || 0);
      const dice = String(a.dmg).replace(/(\d*)d(\d+)/g, (_, n, s) => `${2 * (+n || 1)}d${s}`); doRoll(`${dice}${m ? fmt(m) : ""}`, `${a.name} critical damage`); },
    dmg: () => { let n = amount(); if (!n) return; let temp = Number(c.tempHp || 0); const fromTemp = Math.min(temp, n); temp -= fromTemp; n -= fromTemp;
      const hp = Math.max(0, c.hp - n); const pairs = [["tempHp", temp], ["hp", hp]];
      if (c.concentration && (n + fromTemp) > 0) status(`Concentration check: DC ${Math.max(10, Math.floor((n + fromTemp) / 2))} Constitution save`);
      store.editMany(pairs); },
    heal: () => { const n = amount(); if (!n) return; const pairs = [["hp", Math.min(c.maxHp, Math.max(0, c.hp) + n)]]; if (c.hp <= 0) pairs.push(["deathSaves.s", 0], ["deathSaves.f", 0]); store.editMany(pairs); },
    temp: () => { const n = amount(); store.edit("tempHp", Math.max(Number(c.tempHp || 0), n)); },
    hitdie: async () => { const e = await doRoll(`1d${c.hitDie}${mod(c.abilities.con) ? fmt(mod(c.abilities.con)) : ""}`, "Hit die");
      const pairs = [["hitDiceUsed", c.hitDiceUsed + 1]]; if (store.may("hp")) pairs.push(["hp", Math.min(c.maxHp, c.hp + Math.max(0, e.total))]); await store.editMany(pairs);
      if (!store.may("hp")) status(`Rolled ${e.total}. The DM adds it to your HP.`); },
    ds: (b) => { const k = b.dataset.k, i = +b.dataset.i; store.edit(`deathSaves.${k}`, b.checked ? i + 1 : i); },
    deathsave: async () => { const e = await doRoll("d20", "Death save"); const s = { ...c.deathSaves };
      if (e.nat === 20) { await store.editMany([["hp", 1], ["deathSaves.s", 0], ["deathSaves.f", 0]]); return status("Natural 20: back up with 1 HP."); }
      if (e.nat === 1) s.f = Math.min(3, s.f + 2); else if (e.total >= 10) s.s = Math.min(3, s.s + 1); else s.f = Math.min(3, s.f + 1);
      await store.editMany([["deathSaves.s", s.s], ["deathSaves.f", s.f]]);
      status(s.s >= 3 ? "Three successes: stable." : s.f >= 3 ? "Three failures." : `${s.s} successes, ${s.f} failures`); },
    uncond: (b) => store.edit("conditions", c.conditions.filter((k) => k !== b.dataset.k)),
    slot: (b) => store.edit(`slots.${b.dataset.l}.used`, b.checked ? +b.dataset.k + 1 : +b.dataset.k),
    cast: async (b) => { const s = c.spells[+b.dataset.i]; if (s.level > 0) { const sl = c.slots[s.level]; if (sl.used >= sl.max) return status(`No ${LEVELS[s.level]}-level slots left.`); await store.edit(`slots.${s.level}.used`, sl.used + 1); }
      await send("roll", { id: uid(), at: Date.now(), who: c.name, byId: me.id, label: `casts ${s.name}`, priv: ui.priv, expr: "", detail: s.note || "", total: s.level ? `${LEVELS[s.level]} level` : "cantrip" }, "all");
      status(`${c.name} casts ${s.name}.`); },
    addrow: (b) => { const n = b.dataset.list, l = list(n);
      l.push(n === "attacks" ? { id: uid(), name: "New attack", ability: "str", prof: true, dmg: "1d6", type: "", note: "" } : n === "spells" ? { id: uid(), name: "New spell", level: 1, prepared: true, note: "" } : { id: uid(), name: "New feature", text: "" });
      store.edit(n, l); },
    delrow: (b) => { const n = b.dataset.list, l = list(n); l.splice(+b.dataset.i, 1); store.edit(n, l); },
    use: (b) => { useFor = c.inventory[+b.dataset.i].id; giveFor = null; refresh(); setTimeout(() => root.querySelector("#useNote")?.focus(), 0); },
    give: (b) => { giveFor = c.inventory[+b.dataset.i].id; useFor = null; refresh(); },
    cancel: () => { useFor = giveFor = null; refresh(); },
    sendUse: async () => { const it = c.inventory.find((x) => x.id === useFor); if (!it) return; const qty = Number(root.querySelector("#useQty")?.value || 1), note = root.querySelector("#useNote")?.value.trim() || "";
      await send("req", { kind: "use", charId: c.id, charName: c.name, itemId: it.id, itemName: it.name, qty, note, keep: !!it.keep, heal: it.heal || "", summary: `${c.name} uses ${qty > 1 ? qty + " × " : ""}${it.name}` });
      useFor = null; refresh(); status("Sent to the DM."); },
    sendGive: async () => { const it = c.inventory.find((x) => x.id === giveFor); if (!it) return; const to = root.querySelector("#giveTo").value, qty = Math.min(it.qty, Number(root.querySelector("#giveQty")?.value || 1));
      const toName = (me.isGM ? data.characters : data.others).find((o) => o.id === to)?.name || "someone";
      if (me.isGM) { await updateDB((d) => { const a = d.characters.find((x) => x.id === c.id), t = d.characters.find((x) => x.id === to); const src = a.inventory.find((x) => x.id === it.id); if (!t || !src) return;
          src.qty -= qty; if (src.qty <= 0) a.inventory = a.inventory.filter((x) => x.id !== src.id); const have = t.inventory.find((x) => x.name.toLowerCase() === src.name.toLowerCase());
          if (have) have.qty = Number(have.qty) + qty; else t.inventory.push({ ...src, id: uid(), qty, equipped: false }); }); status(`Gave ${it.name} to ${toName}.`); }
      else { await send("req", { kind: "give", charId: c.id, charName: c.name, itemId: it.id, itemName: it.name, qty, targetCharId: to, summary: `${c.name} gives ${qty > 1 ? qty + " × " : ""}${it.name} to ${toName}` }); status("Sent to the DM."); }
      giveFor = null; refresh(); },
    ask: async () => { const el = root.querySelector("#askText"); const t = el.value.trim(); if (!t) return; await send("req", { kind: "custom", charId: c.id, charName: c.name, note: t, summary: `${c.name}: ${t.slice(0, 80)}` }); el.value = ""; status("Sent to the DM."); },
    additem: async () => { const n = root.querySelector("#newItem").value.trim(); if (!n) return; const qty = Number(root.querySelector("#newQty").value || 1), heal = root.querySelector("#newHeal").value.trim();
      await store.dm((x) => { const have = x.inventory.find((i) => i.name.toLowerCase() === n.toLowerCase()); if (have) have.qty = Number(have.qty) + qty; else x.inventory.push(newItem(n, { qty, ...(heal ? { heal, note: `Heals ${heal}` } : {}) })); });
      if (c.playerId) send("notify", { text: `${c.name} received ${qty > 1 ? qty + " × " : ""}${n}`, variant: "INFO" }, c.playerId); },
    delitem: (b) => store.dm((x) => x.inventory.splice(+b.dataset.i, 1)),
    delchar: async () => { if (!confirm(`Delete ${c.name}? This can't be undone (unless you have a backup).`)) return; await updateDB((d) => { d.characters = d.characters.filter((x) => x.id !== c.id); d.combat.order = d.combat.order.filter((o) => o.charId !== c.id); }); },
  };
  const refresh = mountView(root, render, {
    acts,
    change: (el, v) => {
      const path = el.dataset.path;
      if (path === "level") return store.dm((x) => { x.level = Math.max(1, Math.min(20, v || 1)); });
      store.edit(path, v);
    },
  });
  root.addEventListener("change", async (e) => {
    if (e.target.id === "condAdd" && e.target.value) store.edit("conditions", [...(c.conditions || []), e.target.value]);
    if (e.target.id === "playerSel") { const p = roster.find((x) => x.id === e.target.value); store.dm((x) => { x.playerId = e.target.value; x.playerName = p?.name || ""; }); }
  });
  store.watch((ch, d) => { c = ch; data = d; refresh(); });
}
