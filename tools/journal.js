// Quests everyone can see, plus private notes (the DM's own, and each player's own).
import { esc, watchData, updateDB, uid } from "../core.js";
import { mountView, opts } from "../ui.js";

const STATUS = ["Active", "Done", "Failed"];
const tone = (s) => (s === "Done" ? "t-good" : s === "Failed" ? "t-bad" : "");

export default async function (root, { me }) {
  let d = null; const noteKey = `cfx-notes-${me.room}-${me.id}`;
  const render = () => {
    if (!d) return `<div class="empty">Waiting for the DM to join.</div>`;
    const qs = d.quests || [];
    if (!me.isGM) return `<h3>Quests</h3>${qs.length ? `<div class="list">${[...qs].sort((a, b) => STATUS.indexOf(a.status) - STATUS.indexOf(b.status)).map((q) => `<div><div class="row between"><b>${esc(q.title)}</b><span class="${tone(q.status)}">${q.status}</span></div>
        <div style="white-space:pre-wrap;font-size:13px">${esc(q.text)}</div></div>`).join("")}</div>` : `<div class="empty">No quests yet.</div>`}
      <h3>My notes</h3><textarea id="mine" style="min-height:160px" placeholder="Only you see these">${esc(localStorage.getItem(noteKey) || "")}</textarea>`;
    return `<div class="row between"><h3 style="margin:0">Quests</h3><button class="ghost small" data-act="add">Add quest</button></div>
      <div style="margin-top:6px">${qs.map((q, i) => `<section><div class="row nowrap"><input class="grow" data-path="${i}.title" value="${esc(q.title)}" style="font-weight:600" aria-label="Quest title">
        <select data-path="${i}.status" aria-label="Status">${opts(STATUS, q.status)}</select><label class="inline muted" title="Players can't see hidden quests"><input type="checkbox" data-path="${i}.hidden" ${q.hidden ? "checked" : ""}>Hidden</label>
        <button class="danger small" data-act="del" data-i="${i}" aria-label="Delete quest">×</button></div>
        <textarea data-path="${i}.text" style="margin-top:6px" placeholder="What the players know">${esc(q.text)}</textarea></section>`).join("") || `<div class="empty">No quests yet.</div>`}</div>
      <h3>DM notes</h3><textarea data-path="notes" style="min-height:160px" placeholder="Only you see these">${esc(d.notes || "")}</textarea>`;
  };
  const refresh = mountView(root, render, { acts: {
    add: () => updateDB((db) => db.quests.push({ id: uid(), title: "New quest", status: "Active", text: "", hidden: true })),
    del: (b) => { if (confirm("Delete this quest?")) updateDB((db) => db.quests.splice(+b.dataset.i, 1)); },
  }, change: (el, v) => updateDB((db) => { const p = el.dataset.path; if (p === "notes") db.notes = v; else { const [i, k] = p.split("."); db.quests[+i][k] = v; } }) });
  root.addEventListener("input", (e) => { if (e.target.id === "mine") localStorage.setItem(noteKey, e.target.value); });
  watchData((x) => { d = x; refresh(); });
}
