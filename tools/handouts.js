// Handouts: letters, maps and clues. The DM writes one and sends it; it pops open on the player's screen.
import { esc, watchData, updateDB, send, uid, players } from "../core.js";
import { assetUrl } from "../shared.js";
import { mountView, status, when, opts } from "../ui.js";
import { openWindow } from "../wm.js";

export const showHandout = (h) => `<h2 style="font-family:Georgia,serif;font-size:19px">${esc(h.title)}</h2>
  ${h.image ? `<img src="${esc(assetUrl(h.image))}" alt="${esc(h.title)}" style="max-width:100%;border-radius:8px;margin-bottom:10px">` : ""}
  <div style="white-space:pre-wrap;font-family:Georgia,serif;font-size:15px;line-height:1.55">${esc(h.text)}</div>`;

export default async function (root, { me }) {
  let d = null, roster = me.isGM ? await players() : [], draft = { title: "", text: "", image: "", to: "all" };
  const hreadKey = `cfx-hread-${me.room}-${me.id}`;
  const render = () => {
    if (!d) return `<div class="empty">Waiting for the DM to join.</div>`;
    const hs = [...(d.handouts || [])].reverse();
    if (!me.isGM) return hs.length ? `<div class="list">${hs.map((h) => `<div class="row between"><button class="link" data-act="open" data-id="${h.id}">${esc(h.title)}</button><span class="muted">${when(h.at)}</span></div>`).join("")}</div>`
      : `<div class="empty">Nothing yet. Handouts from your DM appear here.</div>`;
    const ps = [...roster]; d.characters.forEach((c) => c.playerId && !ps.some((p) => p.id === c.playerId) && ps.push({ id: c.playerId, name: c.playerName || "Player" }));
    const toName = (to) => (to === "all" ? "everyone" : ps.find((p) => p.id === to)?.name || "a player");
    return `<section><h3>New handout</h3><input id="ht" placeholder="Title, e.g. The letter" value="${esc(draft.title)}" style="width:100%" aria-label="Title">
      <textarea id="hx" style="min-height:120px;margin-top:6px" placeholder="What it says">${esc(draft.text)}</textarea>
      <input id="hi" placeholder="Picture (optional): handouts/map.jpg or a web address" value="${esc(draft.image)}" style="width:100%;margin-top:6px" aria-label="Picture">
      <div class="row" style="margin-top:6px"><label class="inline">Send to <select id="hto">${opts([["all", "Everyone"], ...ps.map((p) => [p.id, p.name])], draft.to)}</select></label><span class="grow"></span><button data-act="sendNew">Send</button></div></section>
      <h3>Sent</h3>${hs.length ? `<div class="list">${hs.map((h) => `<div class="row between nowrap"><span class="ellip"><button class="link" data-act="open" data-id="${h.id}">${esc(h.title)}</button> <span class="muted">to ${esc(toName(h.to))} · ${when(h.at)}</span></span>
        <span class="row nowrap"><button class="ghost small" data-act="resend" data-id="${h.id}">Show again</button><button class="danger small" data-act="del" data-id="${h.id}" aria-label="Delete">×</button></span></div>`).join("")}</div>` : `<div class="empty">Nothing sent yet.</div>`}`;
  };
  const push = (h) => send("handout", { id: h.id }, h.to);
  const refresh = mountView(root, render, { acts: {
    open: (b) => openWindow("handout", { id: b.dataset.id }),
    sendNew: async () => { const h = { id: uid(), at: Date.now(), title: root.querySelector("#ht").value.trim() || "Handout", text: root.querySelector("#hx").value, image: root.querySelector("#hi").value.trim(), to: root.querySelector("#hto").value };
      await updateDB((db) => db.handouts.push(h)); setTimeout(() => push(h), 400); draft = { title: "", text: "", image: "", to: h.to }; refresh(); status("Sent."); },
    resend: (b) => { const h = d.handouts.find((x) => x.id === b.dataset.id); push(h); status("Shown again."); },
    del: (b) => updateDB((db) => { db.handouts = db.handouts.filter((x) => x.id !== b.dataset.id); }),
  } });
  root.addEventListener("input", (e) => { if (e.target.id === "ht") draft.title = e.target.value; if (e.target.id === "hx") draft.text = e.target.value; if (e.target.id === "hi") draft.image = e.target.value; if (e.target.id === "hto") draft.to = e.target.value; });
  watchData((x) => { d = x; if (!me.isGM) localStorage.setItem(hreadKey, String(Math.max(0, ...(x?.handouts || []).map((h) => h.at)))); refresh(); });
}
