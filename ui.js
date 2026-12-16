// Small helpers for tool windows: re-render without losing what someone is typing, and delegated buttons/inputs.
export { esc } from "./core.js";
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// mountView(root, render, {acts, change, input})
//  render(): returns HTML (sync or async). Call the returned refresh() whenever data changes.
//  acts:    { name(el, event) } for elements with data-act="name"
//  change:  (el, value) for inputs with data-path (fires on change/blur, Enter)
export function mountView(root, render, { acts = {}, change, after } = {}) {
  let pending = false, running = false, again = false;
  const editing = () => { const a = document.activeElement; return a && root.contains(a) && a.matches("input:not([type=checkbox]):not([type=radio]),textarea,select"); };
  async function refresh() {
    if (editing()) { pending = true; return; }
    if (running) { again = true; return; }
    running = true;
    try {
      const scrollers = [document.getElementById("body"), ...root.querySelectorAll("[data-scroll]")].filter(Boolean).map((el) => [el.id || el.dataset.scroll, el.scrollTop]);
      const focusKey = document.activeElement?.dataset?.key;
      root.innerHTML = await render();
      for (const [k, top] of scrollers) { const el = document.getElementById(k) || root.querySelector(`[data-scroll="${k}"]`); if (el) el.scrollTop = top; }
      if (focusKey) root.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus();
      after?.();
    } finally { running = false; if (again) { again = false; refresh(); } }
  }
  root.addEventListener("focusout", () => setTimeout(() => { if (pending && !editing()) { pending = false; refresh(); } }, 0));
  root.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]"); if (!el || !root.contains(el) || el.disabled) return;
    const fn = acts[el.dataset.act]; if (fn) { if (!el.matches("input")) e.preventDefault(); fn(el, e); }
  });
  const onChange = (e) => {
    const el = e.target; if (!el.matches("[data-path]")) return;
    const v = el.type === "checkbox" ? el.checked : el.type === "number" ? (el.value === "" ? "" : Number(el.value)) : el.value;
    change?.(el, v, e);
  };
  root.addEventListener("change", onChange);
  root.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches("input[data-enter]")) { e.preventDefault(); const fn = acts[e.target.dataset.enter]; fn?.(e.target, e); }
    else if (e.key === "Enter" && e.target.matches("input[data-path]")) e.target.blur();
  });
  return refresh;
}

export function status(text) {
  const el = document.createElement("div"); el.className = "toast"; el.textContent = text; document.body.appendChild(el); setTimeout(() => el.remove(), 3200);
}
export const when = (t) => { const d = new Date(t); const now = new Date();
  return d.toDateString() === now.toDateString() ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); };
export const hpClass = (hp, max) => { const f = hp / Math.max(1, max); return f > 0.5 ? "good" : f > 0.25 ? "warn" : "bad"; };
export const hpBar = (hp, max) => `<div class="hpbar" role="img" aria-label="${hp} of ${max} hit points"><div class="hp-${hpClass(hp, max)}" style="width:${Math.max(0, Math.min(100, (100 * hp) / Math.max(1, max)))}%"></div></div>`;
export const stateClass = (s) => (s === "Healthy" ? "t-good" : s === "Bloodied" ? "t-warn" : s ? "t-bad" : "");
export function download(name, text) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
export function opts(list, sel) { return list.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${String(v).replace(/"/g, "&quot;")}" ${String(v) === String(sel) ? "selected" : ""}>${String(l).replace(/</g, "&lt;")}</option>`; }).join(""); }
