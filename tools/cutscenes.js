// DM: play boss intros and story cutscenes on everyone's screen, and see the choices players made.
import { OBR, IN_OBR, CHANNEL, pageUrl } from "../shared.js";
import * as CFG from "../config.js";
import { esc, watchData } from "../core.js";
import { mountView, status, when } from "../ui.js";

export default async function (root, { me }) {
  if (!me.isGM) { root.innerHTML = `<div class="empty">Only the DM can open this.</div>`; return; }
  const CUTS = CFG.CUTSCENES || [], STORIES = CFG.STORIES || [];
  let d = null;
  const cast = (data) => (IN_OBR ? OBR.broadcast.sendMessage(CHANNEL, data, { destination: "ALL" }) : null);
  const render = () => `<section><h3>Boss cutscenes</h3><div class="list">${CUTS.map((c) => `<div class="row between nowrap"><span><b>${esc(c.title)}</b>${c.subtitle ? `<div class="muted">${esc(c.subtitle)}</div>` : ""}</span>
      <button data-act="cut" data-id="${esc(c.id)}">Play for everyone</button></div>`).join("") || '<div class="muted">None yet. Add them in config.js.</div>'}</div></section>
    <section><h3>Story cutscenes with choices</h3><div class="list">${STORIES.map((s) => `<div class="row between nowrap"><span><b>${esc(s.title || s.id)}</b><div class="muted">${Object.values(s.nodes).filter((n) => n.choice).length} choice point(s)</div></span>
      <button data-act="story" data-id="${esc(s.id)}">Play for everyone</button></div>`).join("") || '<div class="muted">None yet. Add them to STORIES in config.js.</div>'}</div></section>
    <button class="ghost" data-act="stop">Stop the cutscene for everyone</button>
    <h3>Choices made</h3>${d?.storyLog?.length ? `<div class="list">${d.storyLog.map((x) => `<div><b>${esc(x.choice)}</b> <span class="muted">· ${esc(x.by || "")} · ${when(x.at)}</span><div class="muted">${esc(x.prompt || "")}</div></div>`).join("")}</div>` : `<div class="empty">None yet.</div>`}`;
  const refresh = mountView(root, render, { acts: {
    cut: async (b) => { if (!IN_OBR) return open(pageUrl(CUTS.find((c) => c.id === b.dataset.id)?.page || "cutscene.html", { id: b.dataset.id, demo: 1 }), "_blank"); await cast({ type: "cutscene", id: b.dataset.id }); status("Playing for everyone."); },
    story: async (b) => { if (!IN_OBR) return open(pageUrl("story.html", { id: b.dataset.id, demo: 1 }), "_blank"); await cast({ type: "story", id: b.dataset.id }); status("Playing for everyone."); },
    stop: async () => { await cast({ type: "stop-cutscene" }); await cast({ type: "stop-story" }); status("Stopped."); },
  } });
  watchData((x) => { d = x; refresh(); });
}
