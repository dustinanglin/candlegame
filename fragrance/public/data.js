// The 10 Demeter Fragrance Library scents in the New Year's game.
// The secret part is which numbered bottle holds which scent, and only the
// host (and the server) knows that.

// `hint` sits under the name in the scent bank, so kids know what a word like
// "Petrichor" means. `note` is the fun line shown when the scent is revealed.
// `color` is the band on the real bottle's label.
export const SCENTS = [
  { id: "blueberry",    name: "Blueberry",             hint: "Sweet berries",       emoji: "🫐", color: "#1f3a93", note: "Fresh-picked and juicy. Pancakes not included." },
  { id: "cookie",       name: "Chocolate Chip Cookie", hint: "Straight from the oven", emoji: "🍪", color: "#8c3f22", note: "Warm from the oven. Please do not drink the bottle." },
  { id: "tree",         name: "Christmas Tree",        hint: "Fresh-cut pine",      emoji: "🎄", color: "#6b8e23", note: "One last sniff of the holidays before it goes to the curb." },
  { id: "earthworm",    name: "Earthworm",             hint: "Deep, dark dirt",     emoji: "🪱", color: "#a81e2e", note: "Not the worm, just its house: rich soil under old leaves." },
  { id: "eggnog",       name: "Egg Nog",               hint: "Creamy and spiced",   emoji: "🥛", color: "#83491f", note: "Creamy, with nutmeg and a dash of cinnamon." },
  { id: "lavarock",     name: "Lava Rock",             hint: "Warm volcano stone",  emoji: "🌋", color: "#ad4a1f", note: "Warm and earthy, inspired by a hike at Hawaii's volcanoes." },
  { id: "leather",      name: "Leather",               hint: "Jackets and saddles", emoji: "🧥", color: "#111111", note: "Like a brand new baseball glove." },
  { id: "paperback",    name: "Paperback",             hint: "Old bookstore",       emoji: "📖", color: "#9d8b81", note: "Dusty pages and a few violets pressed between them." },
  { id: "petrichor",    name: "Petrichor",             hint: "Rain on dry ground",  emoji: "🌦️", color: "#5b6e78", note: "The fancy word for how the ground smells when rain hits it." },
  { id: "thunderstorm", name: "Thunderstorm",          hint: "Big summer storm",    emoji: "⛈️", color: "#7a7d80", note: "The air in the middle of a wild summer storm." },
];

export const SCENT_IDS = SCENTS.map((c) => c.id);
export const byId = Object.fromEntries(SCENTS.map((c) => [c.id, c]));

// Score titles, indexed by number correct (0..10).
export const TITLES = [
  { title: "Asleep by 9 PM",             blurb: "You and your nose both missed the party." },
  { title: "Still Writing Last Year",    blurb: "It takes a few weeks to catch on. No rush." },
  { title: "Resolution Already Broken",  blurb: "Smell better next year. You know what we mean." },
  { title: "Party Horn Tooter",          blurb: "Not a lot of accuracy, but so much enthusiasm!" },
  { title: "Confetti Sweeper",           blurb: "Somebody has to do it, and you did it with style." },
  { title: "Halfway to Midnight",        blurb: "Five down, five to go. The night is young!" },
  { title: "Sparkler Twirler",           blurb: "More than half right. You're lighting up!" },
  { title: "Countdown Captain",          blurb: "Everyone follows your lead. And your nose." },
  { title: "Toast of the Town",          blurb: "Raise a glass of sparkling cider to that sniffer." },
  { title: "One Second to Midnight",     blurb: "So close to perfect we could smell it." },
  { title: "Nose of the Year",           blurb: "A perfect 10. Drop the ball, it's your party!" },
];

export const AVATARS = ["🥳", "🐭", "🦄", "🐧", "🦊", "🐻", "🦁", "🐙", "🦖", "🐸", "🦉", "🐝", "🐘", "🐢", "🤖", "👽"];

export const BOX_COUNT = 10;
export const NEW_YEAR = 2027;
