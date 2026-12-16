# Campaign FX: an Owlbear Rodeo add-on

Runs a D&D game inside your Owlbear Rodeo room: character sheets, inventories, combat, a shop, private messages, handouts, dice, boss cutscenes, story cutscenes with choices, and a 3D view of the map.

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

Click the add-on's button in the top-left toolbar. A bar of icons opens; point at one to see what it's for. Each icon opens its own window, and you can have several open at once. Drag a window's title bar to move it, and its bottom-right corner to resize it.

**The DM's icons**

| Icon | What it does |
|---|---|
| Characters | A list of characters. Pick one to open their sheet in its own window, or make a new one. Under **Details**, choose which player plays them. |
| Party | Everyone's HP, AC, passive scores and conditions. Damage or heal several at once, short and long rests, split XP, and **call for a roll** (it pops up on the players' screens with their bonus filled in), or roll secretly for them. |
| Combat | Initiative order. Add the party, monsters or selected tokens, ask players to roll initiative, then **Next turn**. Players are told when it's their turn and see monsters only as Healthy, Bloodied or Near death. Hide a monster to keep it off their list. |
| Monsters | Your bestiary (the Winged Sentinel and a few basics are already in). Roll attacks and add them to combat. |
| Requests | When a player presses **Use**, **Buy**, **Sell** or **Give**, it lands here. Accept and it happens: the item is used up (untick "Use it up" for a sword or a tool), potions heal by themselves, gold is paid, items change hands. Reject with a reply like "roll Sleight of Hand first". The icon shows how many are waiting. |
| Messages | Private messages with each player. |
| Shop | Stock it, set prices, open or close it. |
| Dice | Any dice, with advantage and disadvantage. "Only I see it" keeps a roll secret. |
| Journal | Quests (hide the ones the players haven't found yet) and your own notes. |
| Handouts | Write a letter or clue (with a picture if you like) and send it to everyone or one player. It pops open on their screen. |
| Cutscenes | Boss intros and story cutscenes, played on everyone's screen. Choices players make are listed here. |
| 3D and maps | The 3D view, map 3D scenes and token 3D models. |
| Settings and backup | Whether players may change their own sheets, and **Download a backup**. |

**Players** see their own character, combat, messages, the shop (only while it's open), dice, journal, handouts and the 3D view. On their sheet they can roll anything with one click, tick spell slots and death saves, and write notes. Items and money only change when you accept a request.

**Where it's saved.** The campaign is saved in the DM's browser, on the DM's computer, one copy per room. Players are sent only what they're allowed to see. If you change computer or browser, or clear your browser's data, it won't be there, so download a backup after each session (Settings and backup).

**About secrets.** Players can only see their own sheets in the add-on, but someone who opens their browser's developer tools could still read what's sent to them. Keep real secrets in your head or your DM notes.

> **Test tip:** open your room link in a private/incognito window to see exactly what a player sees. Outside Owlbear, open the add-on's web address in two tabs, one as the DM and one with `?as=player&pid=p1` on the end, and they'll talk to each other.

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
| `index.html` | The icon bar |
| `win.html` | A window; `tools/` holds what goes in each one |
| `background.html` | Runs out of sight: keeps the campaign on the DM's computer, sends each player their view, opens cutscenes |
| `core.js`, `engine.js` | Saving, sending, the D&D rules (modifiers, proficiency, skills) and the dice |
| `wm.js` | The list of tools and their icons, and opening windows |
| `data.js` | Starting monsters and shop |
| `ui.css`, `ui.js` | The look shared by every window |
| `config.js` | **Your settings**: cutscenes, story cutscenes, map 3D scenes |
| `story.html`, `cutscene.html`, `drawn/` | Story and boss cutscenes |
| `view3d.html`, `scenes/` | The 3D view and the arena |
