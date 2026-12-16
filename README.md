# Campaign FX: an Owlbear Rodeo add-on

Adds two things to your Owlbear Rodeo room:

- **Boss cutscenes**: the DM presses Play and a full-screen cinematic boss intro plays on every player's screen at the same moment.
- **3D view**: a live 3D version of the current map. Character tokens become stand-up figures, or real animated 3D models if you add them, and they walk to wherever a token is moved on the normal map. Hidden tokens stay hidden from players; the DM sees them as see-through ghosts.

---

## 1. Put it online (free, about 10 minutes)

1. Sign in to **github.com** and click **New repository**.
   - Name it `campaign-fx` and set it to **Public**. Click **Create repository**.
2. On the new repo page, click **uploading an existing file**.
   - Drag in **all the files from this folder**: the files themselves, not the folder they're in. Click **Commit changes**.
3. Go to **Settings → Pages**.
   - Under *Build and deployment*, set **Source: Deploy from a branch**, **Branch: main**, **/(root)**, then click **Save**.
4. Wait a minute or two, then open:
   `https://YOUR-GITHUB-NAME.github.io/campaign-fx/manifest.json`
   If you see some text starting with `{ "name": "Campaign FX"`, it's live.

You can also open `https://YOUR-GITHUB-NAME.github.io/campaign-fx/` to see the preview menu outside Owlbear.

## 2. Install it in Owlbear Rodeo

1. On owlbear.rodeo, open your **Profile** and click **Add Extension**.
2. Paste your manifest link (`https://YOUR-GITHUB-NAME.github.io/campaign-fx/manifest.json`) and confirm.
3. Open your room, go to the room's **Extensions** menu, and switch **Campaign FX** on.
   Everyone in the room gets it automatically. Players don't install anything.
4. A new purple ▶ icon appears in the top-left toolbar. Click it to open the menu.

## 3. Use it

**As the DM** you'll see:
- **Boss cutscenes**: click ▶ Play on a boss. It plays for everyone. "Stop" ends it early for everyone.
- **3D view**: *Open for me*, *Open for everyone*, or *Close for everyone*.
- **Character 3D models**: optional, see section 5.

**Players** see only the "Open 3D view" button. Anyone can press **Skip** or **Esc** to leave a cutscene early on their own screen.

> **Test tip:** open your room link in a private/incognito window to see exactly what a player sees.

## 4. Change or add cutscenes

Everything is in **`config.js`**. On GitHub, open the file, click the ✏️ pencil, edit it, and click **Commit changes**. Wait a minute, then refresh Owlbear.

Each boss has a name, a subtitle, a glow colour and a length. Optional extras for each boss:
- `model`: your own 3D boss (`.glb`) instead of the built-in shadow beast
- `music`: your own music or sound file instead of the built-in rumble
- `video`: a finished video file. This replaces the whole 3D scene.

Put those files in folders in the repo (e.g. `models/`, `audio/`, `videos/`) and write the path, like `"models/dragon.glb"`.
GitHub's website lets you upload files up to 25 MB each, so keep videos short or compressed.

## 5. Real 3D characters (optional)

By default each token becomes a stand-up figure of its token art. To give a token a proper animated model:

1. Get a `.glb` model with animations named something like *Idle* and *Walk*. Free packs like **Quaternius** and **KayKit** are a good start; check each pack's licence. You can also add animations to any humanoid model with **Mixamo**, then export it as `.glb` from **Blender**.
2. Upload it to a `models/` folder in your repo.
3. In Owlbear, open Campaign FX, find the token under **Character 3D models**, type `models/yourfile.glb`, and click **Save**.

The model turns to face where it's going, and it plays its walk animation while moving and its idle animation when standing.

## 6. 3D scenes for maps (optional)

A map can have a full 3D scene (a `.glb` model) instead of the flat picture. Tokens then stand on it: in the water, up the steps, on top of the pillar.

1. Upload the scene's `.glb` and its battle map image to a `scenes/` folder in the repo (the Winged Sentinel's arena is already there: `scenes/sentinel_arena.glb` and `scenes/sentinel_arena_battlemap.jpg`).
2. In Owlbear, add the battle map image as a map. In the map's grid settings, set the grid to **32 × 36 squares** (each square is 128 pixels in the image) so the 2D grid lines up with the 3D scene.
3. Open Campaign FX. Under **Map 3D scenes**, find the map, pick `scenes/sentinel_arena.glb`, and click **Save**.
4. Open the 3D view.

To preview a scene outside Owlbear, open the add-on's page and press **Preview** under Map 3D scenes. Scenes are listed in `config.js` under `SCENES`.

## Files

| File | What it does |
|---|---|
| `manifest.json` | Tells Owlbear about the add-on |
| `index.html` | The menu (popover) |
| `background.html` | Runs invisibly for every player and opens cutscenes or the 3D view when the DM says so |
| `cutscene.html` | The boss cinematic |
| `view3d.html` | The live 3D map |
| `config.js` | **Your settings: edit this one** |
| `shared.js` | Shared bits used by the pages |
| `scenes/` | 3D scenes for maps and their battle map images |
