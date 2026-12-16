// DM: what the players are asking for. Accepting applies it (item used up, gold paid, item handed over); the player is told either way.
import { esc, watchData, toCp, priceText, purseText } from "../core.js";
import { resolveRequest } from "../engine.js";
import { mountView, status, when } from "../ui.js";

const KIND = { use: "Use an item", buy: "Buy", sell: "Sell", give: "Give an item", custom: "Asks" };

export default async function (root, { me }) {
  if (!me.isGM) { root.innerHTML = `<div class="empty">Only the DM can open this.</div>`; return; }
  let d = null;
  const render = () => {
    const pending = d.requests.filter((r) => r.status === "pending");
    const done = d.requests.filter((r) => r.status !== "pending").slice(-25).reverse();
    return `${pending.length ? pending.map((r) => card(r)).join("") : `<div class="empty">Nothing waiting. When a player presses Use, Buy, Sell or Give, it lands here.</div>`}
      ${done.length ? `<h3>Earlier</h3><div class="list">${done.map((r) => `<div class="row between nowrap"><span class="ellip">${esc(r.summary)}</span>
        <span class="muted" style="white-space:nowrap"><span class="${r.status === "accepted" ? "t-good" : "t-bad"}">${r.status}</span> · ${when(r.doneAt || r.at)}</span></div>`).join("")}</div>` : ""}`;
  };
  function card(r) {
    const c = d.characters.find((x) => x.id === r.charId);
    const item = c?.inventory.find((i) => i.id === r.itemId), shop = d.shop.items.find((i) => i.id === r.shopItemId);
    let detail = "";
    if (r.kind === "use") detail = item ? `${item.heal ? `Heals ${esc(item.heal)} when accepted (rolled for you). ` : ""}They have ${item.qty}.` : `<span class="t-bad">They no longer have it.</span>`;
    if (r.kind === "buy") { const cost = (shop?.price || r.price) * (r.qty || 1), can = c && toCp(c.coins) >= Math.round(cost * 100);
      detail = `Costs ${priceText(cost)}. ${c ? `${esc(c.name)} has ${purseText(c.coins)}` : ""} ${can ? "" : '<span class="t-bad">(not enough)</span>'}`; }
    if (r.kind === "give") detail = `To ${esc(d.characters.find((x) => x.id === r.targetCharId)?.name || "?")}.`;
    return `<section data-req="${r.id}"><div class="row between nowrap"><b>${esc(r.who)}</b><span class="muted">${KIND[r.kind] || r.kind} · ${when(r.at)}</span></div>
      <div style="margin:4px 0 2px;font-size:15px">${esc(r.summary)}</div>
      ${r.note && r.kind !== "custom" ? `<div style="font-style:italic">"${esc(r.note)}"</div>` : ""}
      ${detail ? `<div class="muted">${detail}</div>` : ""}
      <div class="row" style="margin-top:8px">
        ${r.kind === "use" ? `<label class="inline"><input type="checkbox" class="consume" ${item?.keep ? "" : "checked"}>Use it up</label>` : ""}
        ${r.kind === "sell" ? `<label class="inline">Pay them <input type="number" class="offer" min="0" step="0.1" value="${r.offer ?? ""}" style="width:70px" aria-label="Gold to pay"> gp</label>` : ""}
        <input class="reply grow" placeholder="Reply (optional), e.g. Roll Sleight of Hand first" aria-label="Reply to the player">
        <button data-act="yes" data-id="${r.id}">Accept</button><button class="ghost" data-act="no" data-id="${r.id}">Reject</button></div></section>`;
  }
  async function decide(b, ok) {
    const box = b.closest("[data-req]"); const reply = box.querySelector(".reply")?.value.trim() || "";
    const res = await resolveRequest(b.dataset.id, ok, reply, { consume: box.querySelector(".consume")?.checked ?? true, offer: box.querySelector(".offer") ? Number(box.querySelector(".offer").value || 0) : null });
    status(res.text);
  }
  const refresh = mountView(root, render, { acts: { yes: (b) => decide(b, true), no: (b) => decide(b, false) } });
  watchData((x) => { d = x; refresh(); });
}
