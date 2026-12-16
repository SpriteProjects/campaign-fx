// The engine runs invisibly for everyone (background page inside Owlbear, the launcher page in preview).
// DM: applies players' actions, queues their requests and sends each player their own view.
// Player: says hello, stores the view the DM sends, and shows pop-ups.
import { OBR, IN_OBR, NS, pageUrl } from "./shared.js";
import { seed } from "./data.js";
import { openWindow } from "./wm.js";
import { playerMayEdit, me, onNet, send, notify, db, updateDB, setView, watchKey, dbKey, uid, hpState, getPath, setPath, rollText, players, onPlayers } from "./core.js";

export function buildView(d, pid) {
  const mine = d.characters.filter((c) => c.playerId === pid);
  const c = d.combat;
  return {
    at: Date.now(), chars: mine,
    party: d.characters.map((x) => ({ id: x.id, name: x.name, state: hpState(x.hp, x.maxHp), conditions: x.conditions, mine: x.playerId === pid })),
    combat: { active: c.active, round: c.round, turn: c.turn,
      order: c.order.map((o, i) => { const pc = o.charId && d.characters.find((x) => x.id === o.charId);
        return { id: o.id, name: o.name, init: o.init, current: i === c.turn, pc: !!pc, mine: !!pc && pc.playerId === pid,
          hp: pc && pc.playerId === pid ? `${pc.hp}/${pc.maxHp}` : null, state: pc ? hpState(pc.hp, pc.maxHp) : o.hidden ? "" : hpState(o.hp, o.maxHp),
          conditions: pc ? pc.conditions : o.conditions || [], hidden: !!o.hidden }; }).filter((o) => !o.hidden) },
    shop: d.shop.open ? { open: true, name: d.shop.name, items: d.shop.items.filter((i) => !i.hidden && (i.stock ?? 1) !== 0) } : { open: false },
    quests: d.quests.filter((q) => !q.hidden),
    messages: (d.messages[pid] || []).slice(-80),
    requests: d.requests.filter((r) => r.pid === pid).slice(-25),
    rolls: d.rolls.filter((r) => !r.priv || r.byId === pid).slice(0, 30),
    handouts: d.handouts.filter((h) => h.to === "all" || h.to === pid).slice(-20),
    others: d.characters.filter((x) => x.playerId !== pid).map((x) => ({ id: x.id, name: x.name })),
    settings: { playersEdit: d.settings.playersEdit },
  };
}

export async function startEngine() {
  const m = await me();
  if (m.isGM) startDM(m); else startPlayer(m);
  onNet((env) => {             // roll pop-ups for everyone
    if (env.t !== "roll") return;
    const e = env.data;
    if (e.priv && !m.isGM && e.byId !== m.id) return;
    notify(rollText(e) + (e.priv ? " (private)" : ""), e.crit ? "SUCCESS" : e.fumble ? "ERROR" : "DEFAULT");
  });
}

function startDM(m) {
  let known = [];
  updateDB((d) => seed(d, { demo: !IN_OBR }));
  const refreshPlayers = async () => { known = await players(); };
  refreshPlayers(); onPlayers((p) => { known = p; publishAll(); });
  async function publish(pid) { const d = await db(); await send("view", buildView(d, pid), pid); }
  let t; async function publishAll() { clearTimeout(t); t = setTimeout(async () => { const d = await db();
    const pids = new Set([...known.map((p) => p.id), ...d.characters.map((c) => c.playerId).filter(Boolean)]);
    for (const pid of pids) await send("view", buildView(d, pid), pid); }, 250); }
  watchKey(dbKey(m.room), publishAll);
  publishAll();

  onNet(async (env) => {
    if (env.to !== "dm" && env.to !== "all") return;
    if (env.from === m.id) return;
    const pid = env.from, who = env.fromName;
    switch (env.t) {
      case "hello": publish(pid); break;
      case "edit": {
        const { charId, path, value } = env.data || {};
        const ok = await updateDB((d) => {
          const c = d.characters.find((x) => x.id === charId && x.playerId === pid); if (!c) return false;
          if (!playerMayEdit(path, d.settings)) return false;
          setPath(c, path, value); return true;
        });
        if (!ok) publish(pid);
        break;
      }
      case "req": {
        const r = { id: uid(), at: Date.now(), pid, who, status: "pending", ...env.data };
        await updateDB((d) => { d.requests.push(r); d.requests = d.requests.slice(-200); });
        notify(`Request from ${who}: ${r.summary || r.kind}`, "INFO");
        break;
      }
      case "msg": {
        await updateDB((d) => { (d.messages[pid] ||= []).push({ id: uid(), at: Date.now(), from: "player", who, text: String(env.data?.text || "").slice(0, 2000) }); d.unread = { ...(d.unread || {}), [pid]: (d.unread?.[pid] || 0) + 1 }; });
        notify(`Message from ${who}: ${String(env.data?.text || "").slice(0, 80)}`, "INFO");
        break;
      }
      case "roll": await updateDB((d) => { d.rolls.unshift(env.data); d.rolls = d.rolls.slice(0, 60); }); break;
      case "initroll": {
        const { charId, total } = env.data || {};
        await updateDB((d) => { const o = d.combat.order.find((x) => x.charId === charId); if (o) { o.init = total; sortCombat(d); } });
        break;
      }
      case "story-choice": await updateDB((d) => { d.storyLog.unshift({ at: Date.now(), ...env.data, by: who }); d.storyLog = d.storyLog.slice(0, 50); }); break;
    }
  });
}

export function sortCombat(d) {
  const cur = d.combat.order[d.combat.turn]?.id;
  d.combat.order.sort((a, b) => (Number(b.init ?? -99) - Number(a.init ?? -99)) || (Number(b.dex || 0) - Number(a.dex || 0)));
  const i = d.combat.order.findIndex((o) => o.id === cur); d.combat.turn = Math.max(0, i);
}

function startPlayer(m) {
  onNet(async (env) => {
    if (env.to !== m.id && env.to !== "all") return;
    if (env.t === "view") await setView(env.data);
    if (env.t === "notify") notify(env.data.text, env.data.variant || "INFO");
    if (env.t === "rollcall") openWindow("rollcall", { id: env.data.id, label: env.data.label, kind: env.data.kind, key: env.data.key || "", dc: env.data.dc || "" });
    if (env.t === "handout") setTimeout(() => openWindow("handout", { id: env.data.id }), 400);   // after the new view has arrived
  });
  const hello = () => send("hello", {}, "dm");
  hello(); setTimeout(hello, 3000);
  setInterval(hello, 60000);
}

// ------------------------------------------------------------------ DM actions used by several windows
export async function tellPlayer(pid, text, variant = "INFO") { if (pid) await send("notify", { text, variant }, pid); }
export async function resolveRequest(id, accept, reply = "", { consume = true, offer = null } = {}) {
  let result = { ok: true, text: "" }, req, healed = null;
  await updateDB((d) => {
    req = d.requests.find((r) => r.id === id); if (!req || req.status !== "pending") { result = { ok: false, text: "Already handled." }; return; }
    const c = d.characters.find((x) => x.id === req.charId);
    if (accept) {
      if (req.kind === "use") {
        const it = c?.inventory.find((i) => i.id === req.itemId);
        if (!it) { result = { ok: false, text: "That item is no longer in their inventory." }; return; }
        if (it.heal) { try { const r = rollExpr(it.heal); healed = r; c.hp = Math.min(c.maxHp, Number(c.hp) + r.total); if (c.hp > 0) c.deathSaves = { s: 0, f: 0 }; } catch {} }
        if (consume) { it.qty = Math.max(0, Number(it.qty || 1) - Number(req.qty || 1)); if (it.qty <= 0) c.inventory = c.inventory.filter((i) => i.id !== it.id); }
      } else if (req.kind === "buy") {
        const s = d.shop.items.find((i) => i.id === req.shopItemId); if (!s || !c) { result = { ok: false, text: "That item isn't in the shop any more." }; return; }
        const qty = Number(req.qty || 1);
        if (!payFor(c, s.price * qty)) { result = { ok: false, text: `${c.name} can't afford it.` }; return; }
        const have = c.inventory.find((i) => i.name.toLowerCase() === s.name.toLowerCase());
        if (have) have.qty = Number(have.qty || 0) + qty; else c.inventory.push({ id: uid(), name: s.name, qty, weight: s.weight || 0, equipped: false, attuned: false, note: s.note || "", ...(s.heal ? { heal: s.heal } : {}) });
        if (s.stock != null && s.stock >= 0) s.stock = Math.max(0, s.stock - qty);
      } else if (req.kind === "sell") {
        const it = c?.inventory.find((i) => i.id === req.itemId); if (!it) { result = { ok: false, text: "That item is gone." }; return; }
        it.qty = Math.max(0, Number(it.qty || 1) - Number(req.qty || 1)); if (it.qty <= 0) c.inventory = c.inventory.filter((i) => i.id !== it.id);
        const gp = Number(offer ?? req.offer ?? 0); req.offer = gp; c.coins.gp = Number(c.coins.gp || 0) + Math.floor(gp); c.coins.sp = Number(c.coins.sp || 0) + Math.round((gp % 1) * 10);
      } else if (req.kind === "give") {
        const to = d.characters.find((x) => x.id === req.targetCharId), it = c?.inventory.find((i) => i.id === req.itemId);
        if (!to || !it) { result = { ok: false, text: "The item or the other character is gone." }; return; }
        const qty = Math.min(Number(req.qty || 1), Number(it.qty || 1)); it.qty -= qty; if (it.qty <= 0) c.inventory = c.inventory.filter((i) => i.id !== it.id);
        const have = to.inventory.find((i) => i.name.toLowerCase() === it.name.toLowerCase());
        if (have) have.qty = Number(have.qty || 0) + qty; else to.inventory.push({ ...it, id: uid(), qty, equipped: false });
      }
    }
    req.status = accept ? "accepted" : "rejected"; req.reply = reply; req.doneAt = Date.now();
    if (healed) req.result = `healed ${healed.total} (${healed.detail})`;
    result.text = `${accept ? "Accepted" : "Rejected"}: ${req.summary}${healed ? ` · healed ${healed.total}` : ""}`;
  });
  if (req && result.ok) await tellPlayer(req.pid, `${req.summary}: ${accept ? "accepted" : "rejected"} by the DM${healed ? ` · healed ${healed.total} HP` : ""}${reply ? ` · ${reply}` : ""}`, accept ? "SUCCESS" : "WARNING");
  return result;
}
import { pay as payFor, rollExpr } from "./core.js";
