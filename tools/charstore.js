// Reading and changing one character, the same way from the DM's side and a player's side.
import { db, updateDB, view, setView, send, getPath, setPath, playerMayEdit, watchData } from "../core.js";

export function charStore(m, id) {
  let settings = { playersEdit: true };
  const find = (data) => (m.isGM ? data?.characters : data?.chars)?.find((c) => c.id === id) || null;
  return {
    watch(cb) { return watchData((data) => { settings = data?.settings || settings; cb(find(data), data); }); },
    may(path) { return m.isGM || playerMayEdit(path, settings); },
    async edit(path, value) {
      if (m.isGM) return updateDB((d) => { const c = find(d); if (c) setPath(c, path, value); });
      if (!playerMayEdit(path, settings)) return;
      const v = await view(); const c = find(v); if (c) { setPath(c, path, value); await setView(v); }   // show it straight away
      await send("edit", { charId: id, path, value });
    },
    async editMany(pairs) { for (const [p, v] of pairs) await this.edit(p, v); },
    async dm(fn) { if (m.isGM) return updateDB((d) => { const c = find(d); if (c) fn(c, d); }); },
    get: async () => find(m.isGM ? await db() : await view()),
    getPath,
  };
}
