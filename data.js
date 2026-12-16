// Starting content for a new campaign: a small bestiary, a general shop, and (preview only) two sample characters.
import { uid, newCharacter, newItem } from "./core.js";

const A = (name, hit, dmg, type, note = "") => ({ id: uid(), name, hit, dmg, type, note });
const ab = (str, dex, con, int, wis, cha) => ({ str, dex, con, int, wis, cha });

export function starterMonsters() {
  return [
    { id: uid(), name: "The Winged Sentinel", cr: "boss", ac: 14, hp: "90", speed: "30 ft, fly 60 ft", abilities: ab(14, 16, 14, 10, 14, 12),
      attacks: [A("Wing Strike", 5, "1d10+3", "slashing", "Reach 10 ft. Multiattack: two Wing Strikes, or one Wing Strike and one Gale Bolt."),
        A("Gale Bolt", 5, "2d6", "thunder", "Range 60 ft. Target is pushed 10 ft away."),
        A("Downdraft (recharge 5–6)", null, "3d6", "bludgeoning", "Point within 30 ft, 15 ft radius. Strength save DC 13: prone in the water on a fail, half damage on a success.")],
      traits: "Large guardian. Saving throws: Dexterity +5, Wisdom +4. Resistant to thunder damage.\nTake Flight (bonus action): flies up to half his speed without provoking opportunity attacks.\nWind Ward (reaction): +3 AC against a ranged attack that would hit.\nPhase 2 at 45 hit points.", notes: "" },
    { id: uid(), name: "Storm Orb", cr: "—", ac: 12, hp: "5", speed: "fly 30 ft", abilities: ab(1, 14, 10, 1, 10, 1),
      attacks: [A("Gust", null, "1d6", "thunder", "Start of the Sentinel's turn: hits a creature within 30 ft, no roll.")], traits: "Circles the arena.", notes: "" },
    { id: uid(), name: "Goblin", cr: "1/4", ac: 15, hp: "2d6", speed: "30 ft", abilities: ab(8, 14, 10, 10, 8, 8),
      attacks: [A("Scimitar", 4, "1d6+2", "slashing"), A("Shortbow", 4, "1d6+2", "piercing", "Range 80/320 ft.")], traits: "Nimble Escape: Disengage or Hide as a bonus action.", notes: "" },
    { id: uid(), name: "Wolf", cr: "1/4", ac: 13, hp: "2d8+2", speed: "40 ft", abilities: ab(12, 15, 12, 3, 12, 6),
      attacks: [A("Bite", 4, "2d4+2", "piercing", "Strength save DC 11 or knocked prone.")], traits: "Pack Tactics: advantage when an ally is within 5 ft of the target.", notes: "" },
    { id: uid(), name: "Skeleton", cr: "1/4", ac: 13, hp: "2d8+4", speed: "30 ft", abilities: ab(10, 14, 15, 6, 8, 5),
      attacks: [A("Shortsword", 4, "1d6+2", "piercing"), A("Shortbow", 4, "1d6+2", "piercing", "Range 80/320 ft.")], traits: "Vulnerable to bludgeoning. Immune to poison.", notes: "" },
    { id: uid(), name: "Bandit", cr: "1/8", ac: 12, hp: "2d8+2", speed: "30 ft", abilities: ab(11, 12, 12, 10, 10, 10),
      attacks: [A("Scimitar", 3, "1d6+1", "slashing"), A("Light crossbow", 3, "1d8+1", "piercing", "Range 80/320 ft.")], traits: "", notes: "" },
  ];
}

export function starterShop() {
  const I = (name, price, extra = {}) => ({ id: uid(), name, price, stock: null, weight: 0, note: "", hidden: false, ...extra });
  return { open: false, name: "The Last Lantern", items: [
    I("Potion of Healing", 50, { weight: 0.5, note: "Heals 2d4+2", heal: "2d4+2" }), I("Ale (mug)", 0.04), I("Rations (1 day)", 0.5, { weight: 2 }),
    I("Torch", 0.01, { weight: 1 }), I("Rope, hempen (50 ft)", 1, { weight: 10 }), I("Arrows (20)", 1, { weight: 1 }),
    I("Healer's kit", 5, { weight: 3, note: "10 uses" }), I("Antitoxin", 50), I("Oil (flask)", 0.1, { weight: 1 }), I("Bedroll", 1, { weight: 7 }) ] };
}

export function sampleCharacters() {
  const a = Object.assign(newCharacter("Aster"), { playerId: "p1", playerName: "Player 1", race: "Human", cls: "Fighter", subclass: "Champion", background: "Soldier", level: 3, xp: 900,
    abilities: { str: 16, dex: 13, con: 15, int: 10, wis: 12, cha: 9 }, saves: { str: true, con: true }, skills: { athletics: 1, perception: 1, intimidation: 1, survival: 1 },
    ac: 18, hp: 31, maxHp: 31, hitDie: 10, languages: "Common, Dwarvish", proficiencies: "All armour, shields, simple and martial weapons",
    attacks: [{ id: uid(), name: "Longsword", ability: "str", prof: true, dmg: "1d8", type: "slashing", note: "Versatile 1d10" }, { id: uid(), name: "Javelin", ability: "str", prof: true, dmg: "1d6", type: "piercing", note: "Thrown 30/120 ft" }],
    features: [{ id: uid(), name: "Second Wind", text: "Bonus action: regain 1d10 + fighter level hit points. Once per short rest." }, { id: uid(), name: "Action Surge", text: "One extra action on your turn. Once per short rest." }, { id: uid(), name: "Improved Critical", text: "Your weapon attacks score a critical hit on a roll of 19 or 20." }],
    inventory: [newItem("Longsword", { weight: 3, equipped: true, keep: true }), newItem("Chain mail", { weight: 55, equipped: true, keep: true }), newItem("Shield", { weight: 6, equipped: true, keep: true }),
      newItem("Javelin", { qty: 4, weight: 2 }), newItem("Potion of Healing", { qty: 1, weight: 0.5, heal: "2d4+2", note: "Heals 2d4+2" }), newItem("Rations (1 day)", { qty: 5, weight: 2 })],
    coins: { pp: 0, gp: 23, ep: 0, sp: 8, cp: 4 } });
  const b = Object.assign(newCharacter("Brin"), { playerId: "p2", playerName: "Player 2", race: "Wood elf", cls: "Ranger", subclass: "Hunter", background: "Outlander", level: 3, xp: 900,
    abilities: { str: 12, dex: 16, con: 13, int: 10, wis: 15, cha: 8 }, saves: { str: true, dex: true }, skills: { perception: 1, stealth: 1, survival: 1, nature: 1, athletics: 1 },
    ac: 15, hp: 26, maxHp: 26, hitDie: 10, speed: 35, spellAbility: "wis", languages: "Common, Elvish", proficiencies: "Light and medium armour, shields, simple and martial weapons",
    slots: Array.from({ length: 10 }, (_, i) => ({ max: i === 1 ? 3 : 0, used: 0 })),
    spells: [{ id: uid(), name: "Hunter's Mark", level: 1, prepared: true, note: "Bonus action, concentration. +1d6 damage to the target." }, { id: uid(), name: "Cure Wounds", level: 1, prepared: true, note: "Touch: 1d8 + Wisdom modifier healing." }],
    attacks: [{ id: uid(), name: "Longbow", ability: "dex", prof: true, dmg: "1d8", type: "piercing", note: "Range 150/600 ft" }, { id: uid(), name: "Shortsword", ability: "dex", prof: true, dmg: "1d6", type: "piercing", note: "Finesse, light" }],
    features: [{ id: uid(), name: "Favoured Enemy", text: "Beasts: advantage on Survival to track them." }, { id: uid(), name: "Colossus Slayer", text: "Once per turn, +1d8 damage to a creature below its hit point maximum." }],
    inventory: [newItem("Longbow", { weight: 2, equipped: true, keep: true }), newItem("Arrows", { qty: 20, weight: 0.05 }), newItem("Shortsword", { qty: 2, weight: 2, equipped: true, keep: true }),
      newItem("Scale mail", { weight: 45, equipped: true, keep: true }), newItem("Hunting trap", { weight: 25 })],
    coins: { pp: 0, gp: 11, ep: 0, sp: 4, cp: 0 } });
  return [a, b];
}

// Fill a brand-new campaign with starting content (once).
export function seed(d, { demo = false } = {}) {
  if (d.seeded) return d;
  d.monsters = starterMonsters(); d.shop = starterShop();
  d.quests = [{ id: uid(), title: "The letter", status: "Active", text: "Theron at the Last Lantern has a job. Read the letter.", hidden: false }];
  if (demo) d.characters = sampleCharacters();
  d.seeded = true; return d;
}
