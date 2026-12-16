// 3D view, map 3D scenes and token 3D models.
import { OBR, IN_OBR, CHANNEL, MODEL_KEY, VIEW3D_MODAL, pageUrl } from "../shared.js";
import * as CFG from "../config.js";
import { esc } from "../core.js";
import { status } from "../ui.js";

export default async function (root, { me }) {
  const SCENES = CFG.SCENES || [];
  const cast = (data) => OBR.broadcast.sendMessage(CHANNEL, data, { destination: "ALL" });
  root.innerHTML = `<section><h3>3D view</h3><p class="muted">See the map in 3D. Move tokens on the normal map and the characters walk there.</p>
      <div class="row"><button data-a="me">Open for me</button>${me.isGM ? `<button class="ghost" data-a="all">Open for everyone</button><button class="ghost" data-a="close">Close for everyone</button>` : ""}</div></section>
    ${me.isGM ? `<section><h3>Map 3D scenes</h3><p class="muted">Give a map a 3D scene (.glb), e.g. <code>scenes/sentinel_arena.glb</code>. The 3D view then shows the model instead of the flat map.</p><div id="maps" class="list"></div>
      <datalist id="sceneOptions">${SCENES.map((s) => `<option value="${esc(s.model)}">${esc(s.name)}</option>`).join("")}</datalist></section>
    <section><h3>Character 3D models</h3><p class="muted">Optional. A .glb path for a token, e.g. <code>models/knight.glb</code>. Blank uses a stand-up figure of the token art.</p><div id="tokens" class="list"></div></section>` : ""}`;
  root.addEventListener("click", async (e) => {
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    if (!IN_OBR) { const s = SCENES[0]; return open(pageUrl("view3d.html", s ? { demo: 1, scene: s.model, map: s.map || "", w: s.squares?.[0] || 32, h: s.squares?.[1] || 36, tokens: s.previewTokens || "" } : { demo: 1 }), "_blank"); }
    if (a === "me") OBR.modal.open({ id: VIEW3D_MODAL, url: pageUrl("view3d.html", { t: Date.now() }), fullScreen: true });
    if (a === "all") { await cast({ type: "open-3d" }); status("3D view opened for everyone."); }
    if (a === "close") { await cast({ type: "close-3d" }); status("3D view closed for everyone."); }
  });
  if (!me.isGM) return;
  if (!IN_OBR) {
    root.querySelector("#maps").innerHTML = SCENES.map((s) => `<div class="row between"><span><b>${esc(s.name)}</b><div class="muted">${esc(s.model)}</div></span><button class="ghost small" data-a="preview">Preview</button></div>`).join("") || '<div class="muted">Inside Owlbear, your maps are listed here.</div>';
    root.querySelector("#tokens").innerHTML = `<div class="muted">Inside Owlbear, your character tokens are listed here.</div>`;
    return;
  }
  const rows = (items, kind) => items.map((i) => `<div class="row nowrap"><div class="grow"><b class="ellip">${esc(i.name || (kind === "map" ? "Unnamed map" : "Unnamed token"))}</b>
      <input data-id="${esc(i.id)}" ${kind === "map" ? 'list="sceneOptions" placeholder="scenes/sentinel_arena.glb"' : 'placeholder="models/knight.glb"'} value="${esc(i.metadata?.[MODEL_KEY] ?? "")}" style="width:100%;margin-top:3px" aria-label="3D file for ${esc(i.name || "")}"></div>
      <button class="ghost small" data-save="${esc(i.id)}" style="align-self:flex-end">Save</button></div>`).join("");
  let sig = "";
  async function refresh() {
    if (root.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return;
    if (!(await OBR.scene.isReady())) { sig = ""; root.querySelector("#maps").innerHTML = root.querySelector("#tokens").innerHTML = `<div class="muted">Open a scene first.</div>`; return; }
    const maps = await OBR.scene.items.getItems((i) => i.layer === "MAP" && i.type === "IMAGE");
    const toks = await OBR.scene.items.getItems((i) => i.layer === "CHARACTER" && i.type === "IMAGE");
    const s = [...maps, ...toks].map((i) => `${i.id}|${i.name}|${i.metadata?.[MODEL_KEY] ?? ""}`).join(";"); if (s === sig) return; sig = s;
    root.querySelector("#maps").innerHTML = rows(maps, "map") || `<div class="muted">No maps in this scene.</div>`;
    root.querySelector("#tokens").innerHTML = rows(toks, "token") || `<div class="muted">No character tokens on this map.</div>`;
  }
  root.addEventListener("click", async (e) => {
    const id = e.target.closest("[data-save]")?.dataset.save; if (!id) return;
    const value = root.querySelector(`input[data-id="${CSS.escape(id)}"]`).value.trim();
    await OBR.scene.items.updateItems([id], (ds) => { for (const d of ds) { if (value) d.metadata[MODEL_KEY] = value; else delete d.metadata[MODEL_KEY]; } });
    status(value ? "Saved." : "Removed.");
  });
  let t; const soon = () => { clearTimeout(t); t = setTimeout(refresh, 250); };
  OBR.scene.onReadyChange(soon); OBR.scene.items.onChange(soon); refresh();
}
