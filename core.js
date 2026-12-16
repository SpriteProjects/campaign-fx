// Campaign FX core: identity, messaging, storage, D&D 5e rules helpers and dice.
//
// How data flows
//  - The DM's browser holds the whole campaign (localStorage, one copy per Owlbear room). It is the only copy that is ever changed.
//  - Each player is sent a "view": their own characters in full, plus only what they are allowed to see.
//  - Players never change shared data directly. Their actions (use an item, buy, give, edit their sheet, message the DM, roll)
//    are sent to the DM's browser, which applies or queues them.
//  - Outside Owlbear (preview) the same thing runs between browser tabs: ?as=player&pid=p1 opens a player's side.
import { OBR, IN_OBR, NS } from "./shared.js";

export const NET = `${NS}/net`;
export const uid = () => Math.random().toString(36).slice(2, 10);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const params = new URLSearchParams(location.search);

// ------------------------------------------------------------------ who am I
let _me = null;
export async function me() {
  if (_me) return _me;
  if (IN_OBR) {
    await new Promise((r) => OBR.onReady(r));
    _me = { id: await OBR.player.getId(), name: await OBR.player.getName(), isGM: (await OBR.player.getRole()) === "GM", room: OBR.room.id };
  } else {
    const pid = params.get("pid") || "p1";
    _me = params.get("as") === "player" ? { id: pid, name: params.get("pname") || `Player ${pid.slice(1)}`, isGM: false, room: "demo" }
      : { id: "dm", name: "DM", isGM: true, room: "demo" };
  }
  return _me;
}
export async function players() {
  if (!IN_OBR) return [{ id: "p1", name: "Player 1" }, { id: "p2", name: "Player 2" }];
  return (await OBR.party.getPlayers()).filter((p) => p.role !== "GM").map((p) => ({ id: p.id, name: p.name }));
}
export function onPlayers(cb) { if (IN_OBR) return OBR.party.onChange(() => players().then(cb)); return () => {}; }

// ------------------------------------------------------------------ messaging (chunked: Owlbear limits one message to 16 kB)
const demoChan = !IN_OBR && "BroadcastChannel" in window ? new BroadcastChannel("cfx-net") : null;
const listeners = new Set(), parts = new Map();
function deliver(env) {
  if (env.chunk) {
    const p = parts.get(env.id) || []; p[env.chunk.i] = env.chunk.s; parts.set(env.id, p);
    if (p.filter((x) => x !== undefined).length < env.chunk.n) return;
    parts.delete(env.id); env = { ...env, data: JSON.parse(p.join("")), chunk: undefined };
  }
  for (const cb of listeners) cb(env);
}
if (IN_OBR) OBR.onReady(() => OBR.broadcast.onMessage(NET, ({ data }) => data && deliver(data)));
else if (demoChan) demoChan.onmessage = (e) => deliver(e.data);
export function onNet(cb) { listeners.add(cb); return () => listeners.delete(cb); }
// to: "dm", "all" or a player id. Everyone receives every message; pages only act on the ones addressed to them.
export async function send(t, data, to = "dm") {
  const m = await me(), id = uid();
  const base = { k: "cfx", t, to, from: m.id, fromName: m.name, id };
  const json = JSON.stringify(data ?? null), size = 12000;
  const envs = json.length <= size ? [{ ...base, data }] :
    Array.from({ length: Math.ceil(json.length / size) }, (_, i) => ({ ...base, chunk: { i, n: Math.ceil(json.length / size), s: json.slice(i * size, (i + 1) * size) } }));
  for (const env of envs) {
    if (IN_OBR) await OBR.broadcast.sendMessage(NET, env, { destination: "ALL" });
    else { demoChan?.postMessage(env); deliver(env); }
  }
}
export function notify(text, variant = "DEFAULT") {
  if (IN_OBR) return OBR.notification.show(text, variant);
  const el = document.createElement("div"); el.className = "toast"; el.textContent = text; document.body.appendChild(el); setTimeout(() => el.remove(), 4000);
}

// ------------------------------------------------------------------ storage
const local = new BroadcastChannel("cfx-local");
const watchers = new Map();
function fire(key) { for (const cb of watchers.get(key) || []) cb(); }
local.onmessage = (e) => fire(e.data);
addEventListener("storage", (e) => e.key && fire(e.key));
export function watchKey(key, cb) { if (!watchers.has(key)) watchers.set(key, new Set()); watchers.get(key).add(cb); return () => watchers.get(key).delete(cb); }
function getJSON(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function setJSON(key, v) { localStorage.setItem(key, JSON.stringify(v)); local.postMessage(key); fire(key); }

export const dbKey = (room) => `cfx-db-${room}`;
export const viewKey = (room, pid) => `cfx-view-${room}-${pid}`;
export function emptyDB() {
  return { v: 1, characters: [], monsters: [], combat: { active: false, round: 1, turn: 0, order: [] }, requests: [], messages: {}, rolls: [],
    shop: { open: false, name: "Shop", items: [] }, quests: [], notes: "", handouts: [], storyLog: [], settings: { playersEdit: true } };
}
export async function db() { const m = await me(); return { ...emptyDB(), ...getJSON(dbKey(m.room), {}) }; }
export async function updateDB(fn) {
  const m = await me(); const d = { ...emptyDB(), ...getJSON(dbKey(m.room), {}) };
  const r = fn(d); setJSON(dbKey(m.room), d); return r;
}
export async function view() { const m = await me(); return getJSON(viewKey(m.room, m.id), null); }
export async function setView(v) { const m = await me(); setJSON(viewKey(m.room, m.id), { ...v, got: Date.now() }); }
// Call cb now and whenever the data this page shows changes (the DM's campaign, or this player's view).
export async function watchData(cb) {
  const m = await me(); const key = m.isGM ? dbKey(m.room) : viewKey(m.room, m.id);
  const run = async () => cb(m.isGM ? await db() : await view()); run(); return watchKey(key, run);
}
export async function exportDB() { return JSON.stringify(await db(), null, 1); }
export async function importDB(json) { const d = JSON.parse(json); if (!d || !Array.isArray(d.characters)) throw new Error("That isn't a Campaign FX backup."); await updateDB((x) => Object.assign(x, d)); }

// Sheet fields a player may change on their own character. Inventory, coins, XP, level and name always go through the DM.
const ALWAYS = /^(notes|deathSaves\.[sf]|hitDiceUsed|slots\.\d+\.used|concentration|inspiration|spells\.\d+\.prepared|inventory\.\d+\.equipped)$/;
const WITH_EDIT = /^(hp|tempHp|ac|speed|abilities\.\w+|saves\.\w+|skills\.\w+|initMisc|conditions|exhaustion|(attacks|spells|features)(\.\d+\.\w+)?|languages|proficiencies|spellAbility|slots\.\d+\.max|hitDie|race|cls|subclass|background|alignment)$/;
export const playerMayEdit = (path, settings = {}) => ALWAYS.test(path) || (settings.playersEdit !== false && WITH_EDIT.test(path));

// ------------------------------------------------------------------ paths ("abilities.str", "spells.slots.2.used")
export function getPath(o, path) { return path.split(".").reduce((a, k) => (a == null ? a : a[k]), o); }
export function setPath(o, path, v) { const ks = path.split("."); let a = o; for (const k of ks.slice(0, -1)) { if (a[k] == null) a[k] = /^\d+$/.test(k) ? [] : {}; a = a[k]; } a[ks.at(-1)] = v; }

// ------------------------------------------------------------------ D&D 5e
export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"];
export const ABILITY_NAMES = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
export const SKILLS = [["acrobatics", "Acrobatics", "dex"], ["animal", "Animal Handling", "wis"], ["arcana", "Arcana", "int"], ["athletics", "Athletics", "str"],
  ["deception", "Deception", "cha"], ["history", "History", "int"], ["insight", "Insight", "wis"], ["intimidation", "Intimidation", "cha"],
  ["investigation", "Investigation", "int"], ["medicine", "Medicine", "wis"], ["nature", "Nature", "int"], ["perception", "Perception", "wis"],
  ["performance", "Performance", "cha"], ["persuasion", "Persuasion", "cha"], ["religion", "Religion", "int"], ["sleight", "Sleight of Hand", "dex"],
  ["stealth", "Stealth", "dex"], ["survival", "Survival", "wis"]];
export const CONDITIONS = ["Blinded", "Charmed", "Deafened", "Frightened", "Grappled", "Incapacitated", "Invisible", "Paralyzed", "Petrified",
  "Poisoned", "Prone", "Restrained", "Stunned", "Unconscious"];
export const XP_LEVELS = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];
export const mod = (s) => Math.floor((Number(s || 10) - 10) / 2);
export const fmt = (n) => (n >= 0 ? `+${n}` : `${n}`);
export const profFor = (lvl) => 2 + Math.floor((Math.max(1, Number(lvl || 1)) - 1) / 4);
export const prof = (c) => (c.profOverride ? Number(c.profOverride) : profFor(c.level));
export const saveBonus = (c, a) => mod(c.abilities[a]) + (c.saves?.[a] ? prof(c) : 0);
export const skillBonus = (c, k) => { const s = SKILLS.find((x) => x[0] === k); const lv = c.skills?.[k] || 0; return mod(c.abilities[s[2]]) + Math.floor(lv * prof(c)); };
export const initBonus = (c) => mod(c.abilities.dex) + Number(c.initMisc || 0);
export const passive = (c, k = "perception") => 10 + skillBonus(c, k);
export const spellAttack = (c) => (c.spellAbility ? mod(c.abilities[c.spellAbility]) + prof(c) : null);
export const spellDC = (c) => (c.spellAbility ? 8 + mod(c.abilities[c.spellAbility]) + prof(c) : null);
export const hpState = (hp, max) => (hp <= 0 ? "Down" : hp <= max / 2 ? (hp <= max / 4 ? "Near death" : "Bloodied") : "Healthy");
export const COINS = [["pp", 1000], ["gp", 100], ["ep", 50], ["sp", 10], ["cp", 1]];
export const toCp = (coins) => COINS.reduce((s, [k, v]) => s + Number(coins?.[k] || 0) * v, 0);
export function fromCp(cp) { const o = {}; let left = Math.max(0, Math.round(cp)); for (const [k, v] of [["gp", 100], ["sp", 10], ["cp", 1]]) { o[k] = Math.floor(left / v); left -= o[k] * v; } o.pp = 0; o.ep = 0; return o; }
export const purseText = (coins) => { const gp = toCp(coins) / 100; return `${Number.isInteger(gp) ? gp : gp.toFixed(2)} gp`; };
export const priceText = (gp) => { const cp = Math.round(Number(gp) * 100); return cp % 100 === 0 ? `${cp / 100} gp` : cp % 10 === 0 ? `${cp / 10} sp` : `${cp} cp`; };
export function pay(c, gp) {          // take a price (in gp) from a character's purse, making change; false if they can't afford it
  const total = toCp(c.coins), cost = Math.round(Number(gp) * 100);
  if (total < cost) return false;
  const keepPP = c.coins.pp || 0, keepEP = c.coins.ep || 0;
  let rest = total - cost;
  const ppKeep = Math.min(keepPP, Math.floor(rest / 1000)); rest -= ppKeep * 1000;
  const epKeep = Math.min(keepEP, Math.floor(rest / 50)); rest -= epKeep * 50;
  c.coins = { ...fromCp(rest), pp: ppKeep, ep: epKeep }; return true;
}

export function newCharacter(name = "New character") {
  return { id: uid(), name, playerId: "", race: "", cls: "", subclass: "", background: "", alignment: "", level: 1, xp: 0, profOverride: "",
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, saves: {}, skills: {}, initMisc: 0,
    ac: 10, speed: 30, hp: 10, maxHp: 10, tempHp: 0, hitDie: 8, hitDiceUsed: 0, deathSaves: { s: 0, f: 0 }, inspiration: false, concentration: "",
    conditions: [], exhaustion: 0, attacks: [], spellAbility: "", slots: Array.from({ length: 10 }, () => ({ max: 0, used: 0 })), spells: [],
    features: [], inventory: [], coins: { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 }, languages: "", proficiencies: "", notes: "", tokenId: "" };
}
export function newMonster(name = "New monster") {
  return { id: uid(), name, ac: 12, hp: "2d8+2", speed: "30 ft", abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, cr: "1/4",
    attacks: [{ id: uid(), name: "Claw", hit: 4, dmg: "1d6+2", type: "slashing" }], traits: "", notes: "" };
}
export function newItem(name, extra = {}) { return { id: uid(), name, qty: 1, weight: 0, equipped: false, attuned: false, note: "", ...extra }; }

// ------------------------------------------------------------------ dice ("d20+5", "2d6+3", "4d6kh3", "d20 adv")
export function rollExpr(expr) {
  const src = String(expr || "d20").toLowerCase().replace(/\s+/g, " ").trim();
  const adv = /\badv/.test(src) ? 1 : /\bdis/.test(src) ? -1 : 0;
  const body = src.replace(/\b(adv\w*|dis\w*)\b/g, "").replace(/\s/g, "") || "d20";
  const terms = body.match(/[+-]?[^+-]+/g) || [];
  const rnd = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return 1 + (a[0] % n); };
  const out = []; let total = 0;
  for (let t of terms) {
    const sign = t.startsWith("-") ? -1 : 1; t = t.replace(/^[+-]/, "");
    const m = t.match(/^(\d*)d(\d+)(k[hl]\d+)?$/);
    if (m) {
      let n = Math.min(100, +(m[1] || 1)); const sides = Math.min(1000, +m[2]); let keep = m[3];
      if (adv && sides === 20 && n === 1) { n = 2; keep = adv > 0 ? "kh1" : "kl1"; }
      const rolls = Array.from({ length: n }, () => rnd(sides)); let idx = rolls.map((v, i) => i);
      if (keep) { const k = +keep.slice(2); idx = [...idx].sort((a, b) => (keep[1] === "h" ? rolls[b] - rolls[a] : rolls[a] - rolls[b])).slice(0, k); }
      const kept = rolls.map((_, i) => idx.includes(i)), sum = rolls.reduce((s, v, i) => s + (kept[i] ? v : 0), 0) * sign;
      total += sum; out.push({ sides, rolls, kept, sign });
    } else if (/^\d+$/.test(t)) { total += sign * +t; out.push({ flat: sign * +t }); }
    else throw new Error(`I can't read "${t}". Try something like 2d6+3.`);
  }
  const d20 = out.find((p) => p.sides === 20 && p.rolls), nat = d20 ? d20.rolls.find((_, i) => d20.kept[i]) : null;
  const detail = out.map((p) => p.rolls ? `${p.sign < 0 ? "−" : ""}[${p.rolls.map((v, i) => (p.kept[i] ? v : `(${v})`)).join(", ")}]` : `${p.flat < 0 ? "−" : "+"}${Math.abs(p.flat)}`).join(" ");
  return { expr: body + (adv > 0 ? " adv" : adv < 0 ? " dis" : ""), detail, total, crit: nat === 20, fumble: nat === 1, nat };
}
export function rollText(e) { return `${e.who}${e.label ? ` · ${e.label}` : ""}: ${e.total}${e.crit ? " (natural 20)" : e.fumble ? " (natural 1)" : ""}`; }
// Roll and share: everyone gets a pop-up (private rolls: only the DM and the roller); the DM's browser keeps the log.
export async function roll(expr, { label = "", priv = false, who } = {}) {
  const m = await me(), r = rollExpr(expr);
  const entry = { id: uid(), at: Date.now(), who: who || m.name, byId: m.id, label, priv, expr: r.expr, detail: r.detail, total: r.total, crit: r.crit, fumble: r.fumble, nat: r.nat };
  if (m.isGM) await updateDB((d) => { d.rolls.unshift(entry); d.rolls = d.rolls.slice(0, 60); });
  await send("roll", entry, "all");
  return entry;
}
