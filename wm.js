// Tool list, icons, and opening tools in their own windows (Owlbear popovers, or floating frames in the preview).
import { OBR, IN_OBR, NS, pageUrl } from "./shared.js";

const hex = (glyph, filled = false) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
  <path d="M12 2.5 20.5 7.25v9.5L12 21.5 3.5 16.75v-9.5z"/>${filled ? glyph.replace("<path", '<path fill="currentColor"') : glyph}</svg>`;
export const TOOLS = [
  { id: "characters", label: "Characters", menu: true, desc: "Pick a character to open their sheet: stats, skills, spells, inventory", gm: true, player: true, w: 580, h: 720,
    icon: hex('<circle cx="12" cy="10" r="2.2"/><path d="M8.3 16.2c.8-2 2.1-3 3.7-3s2.9 1 3.7 3"/>') },
  { id: "party", label: "Party", desc: "Everyone's HP, AC and conditions at a glance; damage, healing, rests and XP", gm: true, w: 620, h: 520,
    icon: hex('<circle cx="9.6" cy="10.4" r="1.7"/><circle cx="14.6" cy="10.4" r="1.7"/><path d="M6.8 15.8c.6-1.5 1.6-2.3 2.8-2.3s2.2.8 2.8 2.3M11.8 15.8c.6-1.5 1.6-2.3 2.8-2.3s2.2.8 2.8 2.3"/>') },
  { id: "combat", label: "Combat", desc: "Initiative order, turns and rounds, monster HP", gm: true, player: true, w: 520, h: 600,
    icon: hex('<path d="M8.4 8.4l7.2 7.2M15.6 8.4l-7.2 7.2M7.8 13.6l2.6 2.6M13.6 16.2l2.6-2.6"/>') },
  { id: "monsters", label: "Monsters", desc: "Your bestiary: stat blocks to roll attacks from and add to combat", gm: true, w: 560, h: 640,
    icon: hex('<path d="M9.2 8.4l1.4 7.6M12.1 8l.9 8M15 8.6l-.6 7.4"/>') },
  { id: "requests", label: "Requests", desc: "Players asking to use, buy, sell or give items: accept or reject", gm: true, w: 520, h: 560,
    icon: hex('<path d="M7.8 13h2.6l1 1.6h1.2l1-1.6h2.6M7.8 13l1.3-4.6h5.8l1.3 4.6v3H7.8z"/>') },
  { id: "messages", label: "Messages", desc: "Private messages between you and each player", gm: true, player: true, w: 460, h: 560,
    icon: hex('<path d="M7.8 8.8h8.4v5.4h-4.3l-2.6 2v-2H7.8z"/>') },
  { id: "shop", label: "Shop", desc: "Items for sale; purchases come to the DM to approve", gm: true, player: true, w: 520, h: 560,
    icon: hex('<path d="M9.2 10.3h5.6l.9 5.9H8.3zM10.4 10.3a1.6 1.6 0 0 1 3.2 0"/>') },
  { id: "dice", label: "Dice", desc: "Roll any dice; everyone sees the result unless it's private", gm: true, player: true, w: 380, h: 520,
    icon: hex('<path d="M12 7.8l4.2 6.8H7.8zM7.8 14.6l4.2 1.8 4.2-1.8"/>') },
  { id: "journal", label: "Journal", desc: "Quests and notes. Players see the quests you share", gm: true, player: true, w: 500, h: 560,
    icon: hex('<path d="M8.2 8.6h3.1a.9.9 0 0 1 .9.9v6.7a.9.9 0 0 0-.9-.9H8.2zM15.8 8.6h-3.1a.9.9 0 0 0-.9.9v6.7a.9.9 0 0 1 .9-.9h3.1z"/>') },
  { id: "handouts", label: "Handouts", desc: "Letters, maps and clues you send to players", gm: true, player: true, w: 500, h: 560,
    icon: hex('<path d="M9.4 8.4h5.8v6.4a1.6 1.6 0 0 1-1.6 1.6H9.8M9.4 8.4a1 1 0 0 0-1 1v1.1h1M10.6 11h3M10.6 13h3"/>') },
  { id: "cutscenes", label: "Cutscenes", desc: "Boss intros and story cutscenes with choices", gm: true, w: 460, h: 520,
    icon: hex('<path d="M10.4 9.1v5.8l4.7-2.9z"/>', true) },
  { id: "world", label: "3D and maps", desc: "Open the 3D view, give maps 3D scenes, give tokens 3D models", gm: true, player: true, w: 460, h: 560,
    icon: hex('<path d="M12 7.9l3.6 2v4.2L12 16.1l-3.6-2V9.9zM8.4 9.9L12 12l3.6-2.1M12 12v4.1"/>') },
  { id: "settings", label: "Settings and backup", desc: "What players may edit, back up or restore your campaign", gm: true, w: 440, h: 460,
    icon: hex('<circle cx="12" cy="12" r="1.9"/><path d="M12 8v1.2M12 14.8V16M8 12h1.2M14.8 12H16M9.2 9.2l.8.8M14 14l.8.8M9.2 14.8l.8-.8M14 10l.8-.8"/>') },
];
// Windows that aren't on the bar: a character's sheet, a roll the DM asked for, a handout that arrived.
export const EXTRA = { sheet: { label: "Character", w: 580, h: 720, icon: TOOLS[0].icon }, rollcall: { label: "Roll", w: 360, h: 300, icon: TOOLS.find((t) => t.id === "dice").icon },
  handout: { label: "Handout", w: 480, h: 560, icon: TOOLS.find((t) => t.id === "handouts").icon } };
export const toolsFor = (isGM) => TOOLS.filter((t) => (isGM ? t.gm : t.player));

// Remember where each window was so it reopens in the same place.
const posKey = (id) => `cfx-win-${id}`;
export function savedPos(id) { try { return JSON.parse(localStorage.getItem(posKey(id))); } catch { return null; } }
export function savePos(id, p) { localStorage.setItem(posKey(id), JSON.stringify(p)); }
let cascade = 0;

export function winId(tool, params = {}) { return `${NS}/w/${tool}${params.id ? "-" + params.id : ""}`; }
// Open a tool in its own window. Several can be open at once; opening one that's already open brings it back.
export async function openWindow(tool, params = {}) {
  const t = TOOLS.find((x) => x.id === tool) || EXTRA[tool] || { w: 460, h: 520 };
  const id = winId(tool, params);
  const p = savedPos(id) || { left: 90 + (cascade % 8) * 34, top: 80 + (cascade % 8) * 30, w: t.w, h: t.h }; cascade++;
  const demo = {}; if (!IN_OBR) for (const k of ["as", "pid", "pname"]) { const v = new URLSearchParams(location.search).get(k); if (v) demo[k] = v; }
  const url = pageUrl("win.html", { tool, ...params, ...demo, wid: id });
  savePos(id, p);
  if (IN_OBR) {
    await OBR.popover.open({ id, url, width: p.w || t.w, height: p.h || t.h, anchorReference: "POSITION", anchorPosition: { left: p.left, top: p.top },
      anchorOrigin: { horizontal: "LEFT", vertical: "TOP" }, transformOrigin: { horizontal: "LEFT", vertical: "TOP" }, disableClickAway: true, marginThreshold: 4 });
  } else {
    (window.top || window).postMessage({ cfx: "open", id, url, ...p, w: p.w || t.w, h: p.h || t.h }, "*");
  }
  return id;
}
