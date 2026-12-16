// The dice panel used in the menu and on the DM screen: quick dice, a free-form roll, advantage, private (DM) rolls and the shared log.
import { roll, watch, ROLLS_KEY, esc } from "./party.js";

export function mountDice(root, { who, byId = "", isGM = false, status = () => {} }) {
  root.innerHTML = `
    <div class="dicebtns">${["d4", "d6", "d8", "d10", "d12", "d20", "d100"].map((d) => `<button class="ghost" data-d="${d}">${d}</button>`).join("")}</div>
    <div class="row" style="margin-top:8px">
      <input class="grow" data-expr placeholder="e.g. 2d6+3 or d20+5" aria-label="Roll">
      <button data-roll>Roll</button>
    </div>
    <div class="row" style="margin-top:6px">
      <label class="muted"><input type="radio" name="adv-${byId || "x"}" value="" checked> Normal</label>
      <label class="muted"><input type="radio" name="adv-${byId || "x"}" value="adv"> Advantage</label>
      <label class="muted"><input type="radio" name="adv-${byId || "x"}" value="dis"> Disadvantage</label>
      ${isGM ? `<label class="muted"><input type="checkbox" data-priv> Only I see it</label>` : ""}
    </div>
    <h3>Recent rolls</h3>
    <ul class="log" data-log><li class="muted">No rolls yet.</li></ul>`;
  const q = (s) => root.querySelector(s);
  const adv = () => root.querySelector(`input[name="adv-${byId || "x"}"]:checked`)?.value || "";
  async function doRoll(expr, label = "") {
    try {
      const a = adv();
      const e = await roll(a && /d20/.test(expr) ? `${expr} ${a}` : expr, { who: who(), label, priv: !!q("[data-priv]")?.checked, byId });
      status(`${e.who}${e.label ? ` (${e.label})` : ""} rolled ${e.total}`);
    } catch (err) { status(err.message); }
  }
  root.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => doRoll(b.dataset.d)));
  q("[data-roll]").onclick = () => doRoll(q("[data-expr]").value || "d20");
  q("[data-expr]").addEventListener("keydown", (e) => { if (e.key === "Enter") q("[data-roll]").click(); });
  watch(ROLLS_KEY, [], (log) => {
    const shown = log.filter((e) => isGM || !e.priv);
    q("[data-log]").innerHTML = shown.length ? shown.map((e) => `
      <li><div class="row"><span class="grow">${esc(e.who)}${e.label ? ` · ${esc(e.label)}` : ""}${e.priv ? '<span class="priv">private</span>' : ""}</span>
        <span class="total ${e.crit ? "crit" : e.fumble ? "fumble" : ""}">${e.total}</span></div>
        <div class="detail">${esc(e.expr)} ${esc(e.detail)}${e.crit ? " · natural 20" : e.fumble ? " · natural 1" : ""}</div></li>`).join("")
      : `<li class="muted">No rolls yet.</li>`;
  });
  return { doRoll };
}
