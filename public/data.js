// The 10 candles in the Magic Candle Company "Top 10 Small Candles" pack,
// paired with the real park thing each one is inspired by.
// The secret part of the game is which wrapped box holds which candle,
// and only the host (and the server) knows that.

// `jar` and `lid` are the colors of the real candles. `color` is only the
// accent on the answer chips.
const JAR = {
  blue: "#2f7fe0",
  green: "#35a853",
  purple: "#7d3fc0",
  orange: "#f5821f",
  yellow: "#fbcf2c",
  red: "#d6322f",
  brown: "#8a5a35",
  tan: "#d9b98a",
};

export const CANDLES = [
  { id: "pirates",      candle: "Pirate Life",               answer: "Pirates of the Caribbean", kind: "Ride",   emoji: "🏴‍☠️", color: "#c0392b", jar: JAR.blue, lid: JAR.blue },
  { id: "polynesian",   candle: "Polynesian",                answer: "Polynesian Resort",        kind: "Resort", emoji: "🌺",   color: "#e4108c", jar: JAR.green, lid: JAR.tan },
  { id: "haunted",      candle: "Haunted",                   answer: "Haunted Mansion",          kind: "Ride",   emoji: "👻",   color: "#6c3fa0", jar: JAR.purple, lid: JAR.purple },
  { id: "passage",      candle: "Banshee Flight",            answer: "Flight of Passage",        kind: "Ride",   emoji: "🐉",   color: "#1fa0a8", jar: JAR.blue, lid: JAR.purple },
  { id: "soarin",       candle: "Flying Over Orange Groves", answer: "Soarin'",                  kind: "Ride",   emoji: "🍊",   color: "#f39c12", jar: JAR.orange, lid: JAR.orange },
  { id: "dolewhip",     candle: "Pineapple Whip",            answer: "Dole Whip",                kind: "Treat",  emoji: "🍍",   color: "#f1c40f", jar: JAR.yellow, lid: JAR.yellow },
  { id: "contemporary", candle: "Contemporary",              answer: "Contemporary Resort",      kind: "Resort", emoji: "🚝",   color: "#2e86de", jar: JAR.red, lid: JAR.orange },
  { id: "cruise",       candle: "Magic Cruise Line",         answer: "Disney Cruise Line",       kind: "Cruise", emoji: "🚢",   color: "#1e3799", jar: JAR.blue, lid: JAR.orange },
  { id: "wilderness",   candle: "Wilderness Resort",         answer: "Wilderness Lodge",         kind: "Resort", emoji: "🌲",   color: "#27ae60", jar: JAR.brown, lid: JAR.brown },
  { id: "tiki",         candle: "Tiki Terrace",              answer: "Enchanted Tiki Room",      kind: "Show",   emoji: "🦜",   color: "#16a085", jar: JAR.orange, lid: JAR.orange },
];

export const CANDLE_IDS = CANDLES.map((c) => c.id);
export const byId = Object.fromEntries(CANDLES.map((c) => [c.id, c]));

// Score titles, indexed by number correct (0..10).
export const TITLES = [
  { title: "Only Ever Been to Universal",   blurb: "Wrong park, friend. Wrong park." },
  { title: "Only Rode the Parking Tram",    blurb: "Hey, the tram counts as a ride. Kind of." },
  { title: "Still in the Security Line",    blurb: "Almost through the gates!" },
  { title: "Monorail Napper",               blurb: "You slept through the best part of the loop." },
  { title: "Rope Drop Rookie",              blurb: "You showed up early. That's half the battle." },
  { title: "Churro Connoisseur",            blurb: "Your nose knows snacks, at least." },
  { title: "FastPass Fanatic",              blurb: "Skipping the line on more than half!" },
  { title: "Lightning Lane Legend",         blurb: "Quick nose, sharp memory." },
  { title: "Annual Passholder",             blurb: "You clearly spend way too much time there." },
  { title: "Honorary Cast Member",          blurb: "One away from perfect. Have a magical day!" },
  { title: "Imagineer",                     blurb: "A perfect 10. You could have built the place." },
];

export const AVATARS = ["🦄", "🐭", "🦁", "🐘", "🐻", "🦊", "🐢", "🐙", "🦖", "🐧", "🐸", "🦉", "🐝", "🧚", "🧞", "🧜‍♀️"];

export const BOX_COUNT = 10;
