// One handout, opened on its own.
import { watchData } from "../core.js";
import { showHandout } from "./handouts.js";

export default async function (root, { me, params, setTitle }) {
  watchData((d) => {
    const h = (d?.handouts || []).find((x) => x.id === params.id);
    if (!h) { root.innerHTML = `<div class="empty">${d ? "This handout isn't available." : "Loading…"}</div>`; return; }
    setTitle(h.title); root.innerHTML = showHandout(h);
    if (!me.isGM) localStorage.setItem(`cfx-hread-${me.room}-${me.id}`, String(Math.max(Number(localStorage.getItem(`cfx-hread-${me.room}-${me.id}`) || 0), h.at)));
  });
}
