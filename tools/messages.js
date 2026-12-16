// Private messages between the DM and each player. Nobody else sees them.
import { esc, watchData, updateDB, send, uid, players } from "../core.js";
import { mountView, status, when } from "../ui.js";

export default async function (root, { me, params }) {
  return me.isGM ? dm(root, me, params) : player(root, me);
}

const thread = (list, mineFrom) => list.length ? `<div class="chat">${list.map((m) => `<div class="msg ${m.from === mineFrom ? "mine" : ""} ${m.pending ? "muted" : ""}">${esc(m.text)}
  <div class="when">${m.failed ? '<span class="t-bad">Not delivered: the DM isn\'t connected.</span>' : m.pending ? "sending…" : `${m.from === mineFrom ? "You" : esc(m.who || "DM")} · ${when(m.at)}`}</div></div>`).join("")}</div>`
  : `<div class="empty">No messages yet.</div>`;
const composer = `<div class="row nowrap" style="margin-top:10px"><textarea id="text" rows="2" placeholder="Write a message" style="min-height:40px" data-key="text" aria-label="Message"></textarea><button data-act="send">Send</button></div>
  <p class="muted" style="margin:4px 0 0">Enter sends, Shift+Enter for a new line.</p>`;
function enterSends(root, fn) { root.addEventListener("keydown", (e) => { if (e.target.id === "text" && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); fn(); } }); }
function scrollDown() { const b = document.getElementById("body"); requestAnimationFrame(() => (b.scrollTop = b.scrollHeight)); }

async function dm(root, me, params) {
  let d = null, roster = await players(), sel = params.pid || "";
  const people = () => { const m = new Map(roster.map((p) => [p.id, p.name]));
    d.characters.forEach((c) => c.playerId && !m.has(c.playerId) && m.set(c.playerId, c.playerName || "Player"));
    Object.keys(d.messages).forEach((pid) => !m.has(pid) && m.set(pid, d.messages[pid].find((x) => x.who && x.from === "player")?.who || "Player"));
    return [...m].map(([id, name]) => ({ id, name, chars: d.characters.filter((c) => c.playerId === id).map((c) => c.name).join(", ") })); };
  const render = () => {
    const ps = people(); if (!sel && ps.length) sel = ps[0].id;
    const p = ps.find((x) => x.id === sel);
    return ps.length ? `<div class="row" style="margin-bottom:10px">${ps.map((x) => `<button class="${x.id === sel ? "" : "ghost"} small" data-act="pick" data-id="${x.id}">${esc(x.name)}${d.unread?.[x.id] ? ` <span class="count">${d.unread[x.id]}</span>` : ""}</button>`).join("")}</div>
      ${p ? `<p class="muted">Private to ${esc(p.name)}${p.chars ? ` (${esc(p.chars)})` : ""}.</p>${thread(d.messages[sel] || [], "dm")}${composer}` : ""}`
      : `<div class="empty">No players in the room yet.</div>`;
  };
  const go = async () => { const el = root.querySelector("#text"); const t = el?.value.trim(); if (!t || !sel) return; el.value = "";
    await updateDB((db) => (db.messages[sel] ||= []).push({ id: uid(), at: Date.now(), from: "dm", who: "DM", text: t }));
    await send("notify", { text: `DM: ${t.slice(0, 100)}`, variant: "INFO" }, sel); scrollDown(); };
  const clearUnread = () => { if (sel && d?.unread?.[sel]) updateDB((db) => { db.unread = { ...(db.unread || {}), [sel]: 0 }; }); };
  const refresh = mountView(root, render, { acts: { pick: (b) => { sel = b.dataset.id; refresh(); clearUnread(); scrollDown(); }, send: go }, after: () => {} });
  enterSends(root, go);
  let first = true;
  watchData((x) => { d = x; refresh().then(() => { if (first) { first = false; scrollDown(); } if (document.hasFocus() || !document.hidden) clearUnread(); }); });
}

async function player(root, me) {
  let v = null; const pending = [];
  const readKey = `cfx-read-${me.room}-${me.id}`;
  const render = () => {
    if (!v) return `<div class="empty">Waiting for the DM to join.</div>`;
    const list = [...(v.messages || []), ...pending];
    return `<p class="muted">Only the DM sees these.</p>${thread(list, "player")}${composer}`;
  };
  const go = async () => { const el = root.querySelector("#text"); const t = el?.value.trim(); if (!t) return; el.value = "";
    const p = { id: uid(), at: Date.now(), from: "player", text: t, pending: true }; pending.push(p); refresh(); scrollDown();
    await send("msg", { text: t }, "dm");
    setTimeout(() => { if (pending.includes(p)) { p.failed = true; refresh(); } }, 6000); };
  const refresh = mountView(root, render, { acts: { send: go } });
  enterSends(root, go);
  let first = true;
  watchData((x) => { v = x;
    for (const p of [...pending]) if ((v?.messages || []).some((m) => m.from === "player" && m.text === p.text && m.at >= p.at - 60000)) pending.splice(pending.indexOf(p), 1);
    const last = Math.max(0, ...(v?.messages || []).map((m) => m.at)); localStorage.setItem(readKey, String(last));
    refresh().then(() => { if (first) { first = false; scrollDown(); } }); });
}
