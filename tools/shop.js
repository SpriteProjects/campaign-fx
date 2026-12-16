// The shop. The DM stocks it and opens it; players ask to buy or sell, and the DM accepts in Requests.
import { esc, watchData, updateDB, send, uid, toCp, priceText, purseText } from "../core.js";
import { mountView, status, opts } from "../ui.js";

export default async function (root, { me }) { return me.isGM ? dm(root) : player(root, me); }

async function dm(root) {
  let d = null;
  const render = () => { const s = d.shop;
    return `<section><div class="row"><input data-path="name" value="${esc(s.name)}" class="grow" aria-label="Shop name" style="font-weight:600">
        <span class="${s.open ? "t-good" : "muted"}">${s.open ? "Open to players" : "Closed"}</span><button data-act="toggle">${s.open ? "Close the shop" : "Open the shop"}</button></div>
        <p class="muted" style="margin:6px 0 0">Players only see the shop while it's open. Their purchases and sales come to Requests for you to accept.</p></section>
      <table><tr><th>Item</th><th class="num">Price (gp)</th><th class="num" title="Leave blank for unlimited">Stock</th><th class="num">lb</th><th title="Players can't see hidden items">Hidden</th><th></th></tr>
      ${s.items.map((it, i) => `<tr><td><input data-path="items.${i}.name" value="${esc(it.name)}" aria-label="Item name"><input data-path="items.${i}.note" value="${esc(it.note || "")}" placeholder="Note shown to players" style="margin-top:3px;font-size:12px">
          <input data-path="items.${i}.heal" value="${esc(it.heal || "")}" placeholder="Heals (e.g. 2d4+2)" style="margin-top:3px;font-size:12px"></td>
        <td class="num"><input type="number" data-path="items.${i}.price" value="${it.price}" min="0" step="0.01" style="width:70px" aria-label="Price"></td>
        <td class="num"><input type="number" data-path="items.${i}.stock" value="${it.stock ?? ""}" min="0" placeholder="∞" style="width:52px" aria-label="Stock"></td>
        <td class="num"><input type="number" data-path="items.${i}.weight" value="${it.weight || 0}" min="0" step="0.1" style="width:52px" aria-label="Weight"></td>
        <td><input type="checkbox" data-path="items.${i}.hidden" ${it.hidden ? "checked" : ""} aria-label="Hidden"></td>
        <td><button class="danger small" data-act="del" data-i="${i}" aria-label="Remove ${esc(it.name)}">×</button></td></tr>`).join("")}</table>
      <div class="row" style="margin-top:8px"><input id="nn" class="grow" placeholder="New item" data-enter="add"><input type="number" id="np" placeholder="gp" min="0" step="0.01" style="width:70px" aria-label="Price"><button data-act="add">Add</button></div>`; };
  const refresh = mountView(root, render, { acts: {
    toggle: async () => { let open; await updateDB((db) => { db.shop.open = !db.shop.open; open = db.shop.open; }); if (open) send("notify", { text: `${d.shop.name} is open. Open the Shop window to buy.`, variant: "INFO" }, "all"); },
    del: (b) => updateDB((db) => db.shop.items.splice(+b.dataset.i, 1)),
    add: async () => { const n = root.querySelector("#nn").value.trim(); if (!n) return; const p = Number(root.querySelector("#np").value || 0);
      await updateDB((db) => db.shop.items.push({ id: uid(), name: n, price: p, stock: null, weight: 0, note: "", hidden: false })); },
  }, change: (el, v) => { const p = el.dataset.path; updateDB((db) => { if (p === "name") { db.shop.name = v; return; } const [, i, k] = p.split(".");
      db.shop.items[+i][k] = k === "stock" && v === "" ? null : v; }); } });
  watchData((x) => { d = x; refresh(); });
}

async function player(root, me) {
  let v = null, who = "";
  const render = () => {
    if (!v) return `<div class="empty">Waiting for the DM to join.</div>`;
    const chars = v.chars || []; if (!chars.find((c) => c.id === who)) who = chars[0]?.id || "";
    const c = chars.find((x) => x.id === who);
    if (!v.shop?.open) return `<div class="empty">The shop is closed. Your DM opens it when you're somewhere you can buy things.</div>`;
    if (!c) return `<div class="empty">You need a character to shop.</div>`;
    const purse = toCp(c.coins) / 100;
    return `<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">${esc(v.shop.name)}</h2>
        ${chars.length > 1 ? `<select id="who" aria-label="Shopping as">${opts(chars.map((x) => [x.id, x.name]), who)}</select>` : ""}<span class="muted">${esc(c.name)} has ${purseText(c.coins)}</span></div>
      <table><tr><th>Item</th><th class="num">Price</th><th class="num">Qty</th><th></th></tr>${v.shop.items.map((it) => `<tr><td><b>${esc(it.name)}</b>${it.note ? `<div class="muted">${esc(it.note)}</div>` : ""}${it.stock != null ? `<div class="muted">${it.stock} left</div>` : ""}</td>
        <td class="num ${it.price > purse ? "t-bad" : ""}">${priceText(it.price)}</td><td class="num"><input type="number" id="q-${it.id}" value="1" min="1" ${it.stock != null ? `max="${it.stock}"` : ""} style="width:52px" aria-label="How many ${esc(it.name)}"></td>
        <td class="num"><button class="small" data-act="buy" data-id="${it.id}">Buy</button></td></tr>`).join("") || `<tr><td class="muted">Nothing for sale.</td></tr>`}</table>
      <h3>Sell something</h3>${c.inventory.length ? `<div class="row"><select id="sellItem" aria-label="Item to sell">${opts(c.inventory.map((i) => [i.id, `${i.name}${i.qty > 1 ? ` (${i.qty})` : ""}`]))}</select>
        <input type="number" id="sellQty" value="1" min="1" style="width:52px" aria-label="How many"><input type="number" id="sellAsk" placeholder="Asking gp" min="0" step="0.1" style="width:96px" aria-label="Asking price, optional">
        <button class="ghost" data-act="sell">Offer it</button></div><p class="muted" style="margin:6px 0 0">The DM decides what you're paid.</p>` : `<p class="muted">You aren't carrying anything.</p>`}`;
  };
  const refresh = mountView(root, render, { acts: {
    buy: async (b) => { const c = v.chars.find((x) => x.id === who), it = v.shop.items.find((x) => x.id === b.dataset.id); const qty = Math.max(1, Number(root.querySelector(`#q-${it.id}`).value || 1));
      if (toCp(c.coins) < Math.round(it.price * qty * 100)) return status(`${c.name} can't afford that.`);
      await send("req", { kind: "buy", charId: c.id, charName: c.name, shopItemId: it.id, price: it.price, qty, summary: `${c.name} buys ${qty > 1 ? qty + " × " : ""}${it.name} for ${priceText(it.price * qty)}` });
      status("Sent to the DM. You pay when they accept."); },
    sell: async () => { const c = v.chars.find((x) => x.id === who), it = c.inventory.find((x) => x.id === root.querySelector("#sellItem").value); const qty = Math.min(it.qty, Math.max(1, Number(root.querySelector("#sellQty").value || 1)));
      const ask = root.querySelector("#sellAsk").value;
      await send("req", { kind: "sell", charId: c.id, charName: c.name, itemId: it.id, itemName: it.name, qty, offer: ask === "" ? null : Number(ask), summary: `${c.name} sells ${qty > 1 ? qty + " × " : ""}${it.name}${ask !== "" ? ` (asking ${priceText(Number(ask))})` : ""}` });
      status("Offer sent to the DM."); },
  } });
  root.addEventListener("change", (e) => { if (e.target.id === "who") { who = e.target.value; refresh(); } });
  watchData((x) => { v = x; refresh(); });
}
