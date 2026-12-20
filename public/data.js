// The 10 candles in the Magic Candle Company "Top 10 Small Candles" pack,
// paired with the real park thing each one is inspired by.
// The secret part of the game is which wrapped box holds which candle,
// and only the host (and the server) knows that.

export const CANDLES = [
  { id: "pirates",      candle: "Pirate Life",               answer: "Pirates of the Caribbean", kind: "Ride",   emoji: "🏴‍☠️", color: "#c0392b" },
  { id: "polynesian",   candle: "Polynesian",                answer: "Polynesian Resort",        kind: "Resort", emoji: "🌺",   color: "#e4108c" },
  { id: "haunted",      candle: "Haunted",                   answer: "Haunted Mansion",          kind: "Ride",   emoji: "👻",   color: "#6c3fa0" },
  { id: "passage",      candle: "Banshee Flight",            answer: "Flight of Passage",        kind: "Ride",   emoji: "🐉",   color: "#1fa0a8" },
  { id: "soarin",       candle: "Flying Over Orange Groves", answer: "Soarin'",                  kind: "Ride",   emoji: "🍊",   color: "#f39c12" },
  { id: "dolewhip",     candle: "Pineapple Whip",            answer: "Dole Whip",                kind: "Treat",  emoji: "🍍",   color: "#f1c40f" },
  { id: "contemporary", candle: "Contemporary",              answer: "Contemporary Resort",      kind: "Resort", emoji: "🚝",   color: "#2e86de" },
  { id: "cruise",       candle: "Magic Cruise Line",         answer: "Disney Cruise Line",       kind: "Cruise", emoji: "🚢",   color: "#1e3799" },
  { id: "wilderness",   candle: "Wilderness Resort",         answer: "Wilderness Lodge",         kind: "Resort", emoji: "🌲",   color: "#27ae60" },
  { id: "tiki",         candle: "Tiki Terrace",              answer: "Enchanted Tiki Room",      kind: "Show",   emoji: "🦜",   color: "#16a085" },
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
