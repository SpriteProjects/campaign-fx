// =====================================================================
//  CAMPAIGN FX — YOUR SETTINGS
//  This is the only file you need to edit to add or change cutscenes.
// =====================================================================
//
// Each cutscene needs:
//   id        a short unique name (no spaces), e.g. "dragon-intro"
//   title     the boss name that slams onto the screen
//   subtitle  the line under the name
//   color     the boss's glow colour (any CSS colour, e.g. "#ff5a1f")
//   duration  length in seconds (12–20 works well)
//
// Optional extras (leave as null if you don't have them):
//   model     a 3D boss model (.glb) to use instead of the built-in shadow beast,
//             e.g. "models/dragon.glb"  (put the file in a "models" folder)
//   music     a music/sound file to play instead of the built-in rumble,
//             e.g. "audio/boss-theme.mp3"
//   page      a custom cutscene page, like the hand-drawn "drawn/sentinel.html"
//   video     a finished video to play instead of the 3D scene,
//             e.g. "videos/dragon-intro.mp4"  (overrides everything else)

export const CUTSCENES = [
  {
    // Hand-drawn intro made from your sketch. "page" points to its own scene file.
    id: "sentinel",
    title: "The Winged Sentinel",
    subtitle: "",
    page: "drawn/sentinel.html",
  },
  {
    id: "ember-tyrant",
    title: "VARGAZ",
    subtitle: "The Ember Tyrant",
    color: "#ff5a1f",
    duration: 15,
    model: null,
    music: null,
    video: null,
  },
  {
    id: "hollow-queen",
    title: "MORVAINE",
    subtitle: "Queen of the Hollow Crypt",
    color: "#5ef2c4",
    duration: 15,
    model: null,
    music: null,
    video: null,
  },
];

// =====================================================================
//  MAP 3D SCENES
//  A 3D model for a map. Upload the .glb and its battle map image to a "scenes" folder,
//  add the battle map to Owlbear, then pick the scene for that map in the Campaign FX menu.
//    name     shown in the menu
//    model    the .glb file
//    map      the matching top-down battle map image (used for the preview button)
//    squares  the battle map's size in grid squares [wide, tall]
// =====================================================================
export const SCENES = [
  {
    name: "The Winged Sentinel's arena",
    model: "scenes/sentinel_arena.glb",
    map: "scenes/sentinel_arena_battlemap.jpg",
    squares: [32, 36],
    previewTokens: "Fighter,19,3;Ranger,21,3;The Winged Sentinel,18,15,1,#2b2b33",
  },
];

// =====================================================================
//  STORY CUTSCENES (with choices, like Telltale or Minecraft Story Mode)
//  A story is a set of nodes. Each node plays a video (or shows a text card), then goes to
//  `next`, offers a `choice`, or `end`s. While a choice is open the cutscene waits; only the
//  chooser's player can pick (the DM can always pick for them). Everyone sees the result.
//    video    a video file in the repo, e.g. "videos/opening_1.mp4"
//    card     big text on black (also shown if the video is missing), with `sub` underneath
//    seconds  how long a card stays up
//    choice   { prompt, chooser, options: [{ label, next }], seconds?, default? }
//             chooser = a character's name as written on the DM screen, "any", or "dm".
//             If nobody is linked to that character yet, anyone can choose.
//  Every choice is recorded on the DM screen under Story choices.
// =====================================================================
export const STORIES = [
  {
    id: "opening",
    title: "The opening",
    start: "world",
    nodes: {
      world: { video: "videos/opening_world.mp4", card: "Aethos", sub: "Twenty years ago", seconds: 4, next: "letter" },
      letter: {
        card: "The Last Lantern", seconds: 3,
        choice: {
          prompt: "Theron slides a folded letter and a map across the bar. \"Got a job for you.\"",
          chooser: "Character A",        // change to Character A's real name once your player has made the character
          options: [
            { label: "Take the letter", next: "took", flag: "took the job" },
            { label: "Leave it on the bar", next: "left", flag: "left the letter" },
          ],
        },
      },
      took: { card: "You take the letter.", seconds: 2.5, end: true },
      left: { card: "The letter stays on the bar.", sub: "Theron doesn't take it back.", seconds: 3, end: true },
    },
  },
];
