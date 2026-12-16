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
