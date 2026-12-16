// DM: what players may change, and backing up the campaign.
import { esc, watchData, updateDB, exportDB, importDB, emptyDB } from "../core.js";
import { seed } from "../data.js";
import { mountView, status, download } from "../ui.js";

export default async function (root, { me }) {
  if (!me.isGM) { root.innerHTML = `<div class="empty">Only the DM can open this.</div>`; return; }
  let d = null;
  const render = () => `<section><h3>Players</h3>
      <label class="inline"><input type="checkbox" data-path="playersEdit" ${d.settings.playersEdit !== false ? "checked" : ""}>Players can change their own sheet (HP, stats, attacks, spells, features)</label>
      <p class="muted" style="margin:6px 0 0">Either way, players can always tick spell slots, death saves and inspiration, write notes, and equip items. Items, money, XP and level only change through you.</p></section>
    <section><h3>Where your campaign is kept</h3>
      <p class="muted">Everything (characters, inventories, monsters, quests, messages) is saved in this browser on this computer, one copy per Owlbear room. Players get only what they're allowed to see.
      If you switch computer or browser, or clear your browser data, it won't be there: download a backup after each session.</p>
      <div class="row"><button data-act="export">Download a backup</button><label class="ghost" style="border:1px solid var(--line);border-radius:7px;padding:6px 10px;font-weight:600;font-size:13px;cursor:pointer">Restore from a backup<input type="file" id="imp" accept=".json,application/json" class="hidden"></label></div>
      <p class="muted" style="margin:8px 0 0">${d.characters.length} characters · ${d.monsters.length} monsters · ${d.quests.length} quests · ${d.requests.filter((r) => r.status === "pending").length} requests waiting</p></section>
    <section><h3>Start over</h3><button class="danger" data-act="reset">Clear this campaign</button>
      <p class="muted" style="margin:6px 0 0">Removes everything in this room. Download a backup first.</p></section>
    <section><h3>Good to know</h3><p class="muted">Hiding is done by the add-on, not by Owlbear: players only see their own sheets, but someone who opens their browser's developer tools could still read what the add-on sends them. Keep real secrets in your head or your DM notes.</p></section>`;
  const refresh = mountView(root, render, { acts: {
    export: async () => { download(`campaign-fx-backup-${new Date().toISOString().slice(0, 10)}.json`, await exportDB()); status("Backup downloaded."); },
    reset: async () => { if (!confirm("Clear everything in this campaign? This can't be undone.")) return; if (!confirm("Really? Characters, inventories, quests and messages will all be gone.")) return;
      await updateDB((x) => { const fresh = seed(emptyDB()); for (const k of Object.keys(x)) delete x[k]; Object.assign(x, fresh); }); status("Cleared."); },
  }, change: (el, v) => updateDB((x) => { x.settings[el.dataset.path] = v; }) });
  root.addEventListener("change", async (e) => {
    if (e.target.id !== "imp" || !e.target.files[0]) return;
    try { const text = await e.target.files[0].text(); if (!confirm("Replace this campaign with the backup?")) return; await importDB(text); status("Backup restored."); }
    catch (err) { status(err.message || "That file couldn't be read."); }
  });
  watchData((x) => { d = x; refresh(); });
}
