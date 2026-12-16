// Party data (characters, HP, inventory), the shared dice roller and story choices.
// Inside Owlbear everything lives in the room's metadata, so it survives scene changes and every player sees the same thing.
// Outside Owlbear (preview) it lives in this browser's localStorage.
import { OBR, IN_OBR, NS, CHANNEL } from "./shared.js";

export const PARTY_KEY = `${NS}/party`;
export const ROLLS_KEY = `${NS}/rolls`;
export const STORY_KEY = `${NS}/story`;
export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"];
export const ABILITY_NAMES = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
export const CONDITIONS = ["Blinded", "Charmed", "Deafened", "Frightened", "Grappled", "Incapacitated", "Invisible", "Paralyzed",
  "Petrified", "Poisoned", "Prone", "Restrained", "Stunned", "Unconscious", "Exhaustion"];
export const mod = (score) => Math.floor((Number(score) - 10) / 2);
export const fmtMod = (m) => (m >= 0 ? `+${m}` : `${m}`);
export const uid = () => Math.random().toString(36).slice(2, 10);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function newCharacter(name = "New character") {
  return { id: uid(), name, playerId: "", cls: "", level: 1, hp: 10, maxHp: 10, tempHp: 0, ac: 10, speed: 30,
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, prof: 2, saveProf: [], conditions: [], gold: 0, inventory: [], notes: "" };
}

// ------------------------------------------------------------------ storage
const local = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { localStorage.setItem(key, JSON.stringify(value)); window.dispatchEvent(new CustomEvent("cfx-meta", { detail: key })); },
};
export async function read(key, fallback) {
  if (!IN_OBR) return local.get(key, fallback);
  const meta = await OBR.room.getMetadata(); return meta[key] ?? fallback;
}
export async function write(key, value) {
  if (!IN_OBR) return local.set(key, value);
  await OBR.room.setMetadata({ [key]: value });
}
export function watch(key, fallback, cb) {
  if (!IN_OBR) {
    const h = (e) => { if (!e.detail || e.detail === key) cb(local.get(key, fallback)); };
    window.addEventListener("cfx-meta", h); window.addEventListener("storage", (e) => e.key === key && cb(local.get(key, fallback)));
    cb(local.get(key, fallback)); return () => window.removeEventListener("cfx-meta", h);
  }
  read(key, fallback).then(cb);
  return OBR.room.onMetadataChange((meta) => cb(meta[key] ?? fallback));
}

export const getParty = () => read(PARTY_KEY, { characters: [] });
export async function updateParty(fn) {
  const p = await getParty(); const next = structuredClone(p); fn(next); await write(PARTY_KEY, next); return next;
}
export async function updateCharacter(id, fn) {
  return updateParty((p) => { const c = p.characters.find((x) => x.id === id); if (c) fn(c); });
}

// ------------------------------------------------------------------ dice
// Expressions: "d20", "2d6+3", "1d8+1d6+2", "4d6kh3" (keep highest), "d20 adv", "d20 dis"
export function rollExpr(expr) {
  const src = String(expr).toLowerCase().replace(/\s+/g, " ").trim();
  let adv = /\badv/.test(src) ? 1 : /\bdis/.test(src) ? -1 : 0;
  const body = src.replace(/\b(adv\w*|dis\w*)\b/g, "").replace(/\s/g, "") || "d20";
  const terms = body.match(/[+-]?[^+-]+/g) || [];
  const rnd = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return 1 + (a[0] % n); };
  const parts = []; let total = 0;
  for (let t of terms) {
    const sign = t.startsWith("-") ? -1 : 1; t = t.replace(/^[+-]/, "");
    const m = t.match(/^(\d*)d(\d+)(k[hl]\d+)?$/);
    if (m) {
      let n = Math.min(100, +(m[1] || 1)); const sides = Math.min(1000, +m[2]); let keep = m[3];
      if (adv && sides === 20 && n === 1) { n = 2; keep = adv > 0 ? "kh1" : "kl1"; }
      const rolls = Array.from({ length: n }, () => rnd(sides));
      let kept = rolls.map((v, i) => ({ v, i }));
      if (keep) { const k = +keep.slice(2); kept = [...kept].sort((a, b) => (keep[1] === "h" ? b.v - a.v : a.v - b.v)).slice(0, k); }
      const keptIdx = new Set(kept.map((x) => x.i));
      const sum = kept.reduce((s, x) => s + x.v, 0) * sign; total += sum;
      parts.push({ dice: `${n}d${sides}${keep || ""}`, sides, rolls, kept: rolls.map((_, i) => keptIdx.has(i)), sign });
    } else if (/^\d+$/.test(t)) { total += sign * +t; parts.push({ flat: sign * +t }); }
    else throw new Error(`I can't read "${t}". Try something like 2d6+3.`);
  }
  if (!parts.length) throw new Error("Type a roll, like d20 or 2d6+3.");
  const d20 = parts.find((p) => p.sides === 20 && p.rolls);
  const natural = d20 ? d20.rolls.filter((_, i) => d20.kept[i])[0] : null;
  return { expr: body + (adv > 0 ? " (advantage)" : adv < 0 ? " (disadvantage)" : ""), parts, total, crit: natural === 20, fumble: natural === 1 };
}
export function describe(r) {
  return r.parts.map((p) => p.rolls ? `${p.sign < 0 ? "−" : ""}[${p.rolls.map((v, i) => (p.kept[i] ? v : `~${v}~`)).join(", ")}]` : `${p.flat < 0 ? "−" : "+"}${Math.abs(p.flat)}`).join(" ");
}
// Roll, add it to the shared log, and tell everyone (or only the DM when private).
export async function roll(expr, { who = "Someone", label = "", priv = false, byId = "" } = {}) {
  const r = rollExpr(expr);
  const entry = { id: uid(), at: Date.now(), who, label, priv, byId, expr: r.expr, detail: describe(r), total: r.total, crit: r.crit, fumble: r.fumble };
  const log = await read(ROLLS_KEY, []); log.unshift(entry); await write(ROLLS_KEY, log.slice(0, 30));
  if (IN_OBR) await OBR.broadcast.sendMessage(CHANNEL, { type: "roll", entry }, { destination: "ALL" });
  return entry;
}
export function rollText(e) {
  return `${e.who}${e.label ? ` · ${e.label}` : ""}: ${e.total}${e.crit ? " (natural 20)" : e.fumble ? " (natural 1)" : ""}`;
}
