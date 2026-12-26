import { SCENTS, byId, TITLES, AVATARS, BOX_COUNT, NEW_YEAR } from "/data.js";
import { Room, el, makeSky, confetti, fireworks, toast, vibrate, roomName } from "/common.js";

makeSky();

// ------------------------------------------------------------------ identity
const LS = (k) => `sniff:${roomName()}:${k}`;
let playerId = localStorage.getItem(LS("id"));
if (!playerId) {
  playerId = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
  localStorage.setItem(LS("id"), playerId);
}
let myName = localStorage.getItem(LS("name")) || "";
let myAvatar = localStorage.getItem(LS("avatar")) || AVATARS[(Math.random() * AVATARS.length) | 0];
let myRound = Number(localStorage.getItem(LS("round"))) || 0; // the round our name belongs to

// ------------------------------------------------------------------ state
let server = null;          // last state from the room
let guesses = {};           // bottle number -> scent id (local copy)
let finalized = false;
let lastLocalEdit = 0;      // ms timestamp of our last change
let selected = null;        // scent id that is "picked up" by a tap
let drag = null;            // active drag info
let pendingRender = false;
let popBox = null;          // box to bounce on next render

const BANK_ORDER = [...SCENTS].sort((a, b) => a.name.localeCompare(b.name)).map((c) => c.id);

const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------------ room
const room = new Room({
  onState(s) {
    server = s;
    if (s.round !== myRound) {
      if (!s.me) forgetMe();
      myRound = s.round;
      localStorage.setItem(LS("round"), myRound);
    }
    if (s.me) {
      if (room.hello) room.hello.round = myRound; // used when we reconnect
      const idle = Date.now() - lastLocalEdit > 1500;
      if (idle || s.me.finalized !== finalized) {
        guesses = { ...s.me.guesses };
        finalized = s.me.finalized;
      }
    }
    requestRender();
  },
  onStatus(ok) {
    $("conn").classList.toggle("ok", ok);
  },
});

function boxOf(id) {
  for (const [box, cid] of Object.entries(guesses)) if (cid === id) return Number(box);
  return null;
}
function filledCount() {
  return Object.keys(guesses).length;
}
function pushGuesses() {
  lastLocalEdit = Date.now();
  room.send({ type: "guesses", guesses });
}

// The host started a new round: this phone may be someone else's now.
function forgetMe() {
  myName = "";
  localStorage.removeItem(LS("name"));
  room.hello = null;
  guesses = {};
  finalized = false;
  selected = null;
}

// ------------------------------------------------------------------ join screen
function showJoin() {
  if (!$("join").classList.contains("hidden")) return; // don't wipe a half-typed name
  $("join").classList.remove("hidden");
  $("name").value = myName;
  const grid = $("avatars");
  grid.innerHTML = "";
  for (const a of AVATARS) {
    const b = el("button", { type: "button", class: a === myAvatar ? "on" : "" }, a);
    b.addEventListener("click", () => {
      myAvatar = a;
      grid.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      vibrate();
    });
    grid.append(b);
  }
}

function join() {
  room.setHello({ type: "join", playerId, name: myName, avatar: myAvatar, round: myRound });
}

$("go").addEventListener("click", () => {
  const n = $("name").value.trim();
  if (!n) {
    $("name").focus();
    toast("Type your name first! ✏️");
    return;
  }
  myName = n;
  localStorage.setItem(LS("name"), myName);
  localStorage.setItem(LS("avatar"), myAvatar);
  $("join").classList.add("hidden");
  join();
  confetti(1600, 60);
});
$("name").addEventListener("keydown", (e) => e.key === "Enter" && $("go").click());

if (myName) join();
else showJoin();

// ------------------------------------------------------------------ actions
function place(id, toBox) {
  const from = boxOf(id);
  const occupant = guesses[toBox];
  if (from === toBox) return;
  if (from != null) delete guesses[from];
  guesses[toBox] = id;
  if (occupant && occupant !== id && from != null) guesses[from] = occupant; // swap
  popBox = toBox;
  vibrate(15);
  pushGuesses();
}
function toBank(id) {
  const from = boxOf(id);
  if (from == null) return;
  delete guesses[from];
  vibrate(8);
  pushGuesses();
}

function onChipTap(id) {
  if (finalized || server?.revealing) return;
  const from = boxOf(id);
  if (selected === id) selected = null;
  else if (selected && from != null) {
    place(selected, from);
    selected = null;
  } else {
    selected = id;
    vibrate(6);
  }
  render();
}
function onSlotTap(box) {
  if (finalized || server?.revealing) return;
  if (selected) {
    place(selected, box);
    selected = null;
  } else if (guesses[box]) {
    selected = guesses[box];
  }
  render();
}
function onBankTap() {
  if (selected && boxOf(selected) != null) {
    toBank(selected);
    selected = null;
    render();
  }
}

// ------------------------------------------------------------------ chips + drag
function chip(id, inSlot) {
  const c = byId[id];
  const node = el(
    "div",
    { class: "chip" + (inSlot ? " in-slot" : "") + (selected === id ? " selected" : ""), style: `--c:${c.color}`, dataset: { id } },
    el("span", { class: "band" }, el("span", { class: "e" }, c.emoji), c.name),
    el("span", { class: "k" }, c.hint),
  );
  node.addEventListener("click", (e) => {
    e.stopPropagation();
    if (drag?.justEnded) return;
    onChipTap(id);
  });
  node.addEventListener("pointerdown", (e) => startPress(e, id, node));
  return node;
}

function startPress(e, id, node) {
  if (finalized || server?.revealing) return;
  if (e.button != null && e.button !== 0) return;
  drag = { id, node, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, active: false, pointerId: e.pointerId };
}

window.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.pointerId) return;
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (!drag.active) {
    if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 8) return;
    beginDrag();
  }
  e.preventDefault();
  moveGhost();
}, { passive: false });

window.addEventListener("pointerup", (e) => finishDrag(e));
window.addEventListener("pointercancel", (e) => finishDrag(e, true));

function beginDrag() {
  drag.active = true;
  selected = null;
  const r = drag.node.getBoundingClientRect();
  drag.dx = drag.x0 - r.left;
  drag.dy = drag.y0 - r.top;
  drag.ghost = drag.node.cloneNode(true);
  drag.ghost.classList.add("ghost");
  drag.ghost.classList.remove("selected");
  drag.ghost.style.width = r.width + "px";
  document.body.append(drag.ghost);
  drag.node.classList.add("dragging-src");
  document.querySelectorAll(".chip.selected").forEach((n) => n.classList.remove("selected"));
  vibrate(10);
  autoScroll();
}

function dropTargetAt(x, y) {
  if (drag.ghost) drag.ghost.style.display = "none";
  const under = document.elementFromPoint(x, y);
  if (drag.ghost) drag.ghost.style.display = "";
  if (!under) return null;
  const slot = under.closest(".slot");
  if (slot) return { box: Number(slot.dataset.box), node: slot };
  if (under.closest("#bank")) return { bank: true, node: $("bank") };
  return null;
}

function moveGhost() {
  drag.ghost.style.left = drag.x - drag.dx + "px";
  drag.ghost.style.top = drag.y - drag.dy + "px";
  const t = dropTargetAt(drag.x, drag.y);
  document.querySelectorAll(".slot.over").forEach((n) => n !== t?.node && n.classList.remove("over"));
  $("bank").classList.toggle("target", !!t?.bank);
  if (t?.box) t.node.classList.add("over");
}

function autoScroll() {
  if (!drag?.active) return;
  const bankTop = $("bank").getBoundingClientRect().top;
  const edge = 90;
  let dy = 0;
  if (drag.y < edge) dy = -Math.ceil((edge - drag.y) / 6);
  else if (drag.y > bankTop - edge && drag.y < bankTop) dy = Math.ceil((drag.y - (bankTop - edge)) / 6);
  if (dy) {
    window.scrollBy(0, dy);
    moveGhost();
  }
  requestAnimationFrame(autoScroll);
}

function finishDrag(e, cancelled = false) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const d = drag;
  if (!d.active) {
    drag = null;
    return;
  }
  const t = cancelled ? null : dropTargetAt(d.x, d.y);
  d.ghost.remove();
  $("bank").classList.remove("target");
  drag = { justEnded: true };
  setTimeout(() => {
    if (drag?.justEnded) drag = null;
  }, 50);
  if (t?.box) place(d.id, t.box);
  else if (t?.bank) toBank(d.id);
  render();
}

// ------------------------------------------------------------------ render
function requestRender() {
  if (drag?.active) {
    pendingRender = true;
    return;
  }
  render();
}

function render() {
  pendingRender = false;
  if (!server) return;

  if (server.revealing) {
    renderReveal();
    return;
  }
  $("reveal").classList.add("hidden");
  resetReveal();

  if (!server.me) {
    if (myName) join();
    else showJoin();
    $("game").classList.add("hidden");
    $("bank").classList.add("hidden");
    return;
  }
  $("join").classList.add("hidden");
  $("game").classList.remove("hidden");

  $("me-ava").textContent = server.me.avatar;
  $("me-name").textContent = server.me.name;
  const n = filledCount();
  $("count").textContent = `${n}/${BOX_COUNT}`;
  $("meter").style.width = (n / BOX_COUNT) * 100 + "%";
  $("hint").textContent = finalized
    ? "Your answers are locked in. Fingers crossed! 🤞"
    : selected
      ? `Now tap the bottle that smells like ${byId[selected].name}!`
      : "Drag a scent onto a bottle, or tap one then the other.";

  // board
  const board = $("board");
  board.classList.toggle("locked", finalized);
  board.innerHTML = "";
  for (let box = 1; box <= BOX_COUNT; box++) {
    const id = guesses[box];
    const slot = el(
      "div",
      { class: "slot" + (selected && !finalized ? " target" : "") + (popBox === box ? " pop" : ""), dataset: { box } },
      el("div", { class: "bottle" },
        el("div", { class: "puff" }), el("div", { class: "puff" }), el("div", { class: "puff" }),
        el("div", { class: "cap" }),
        el("div", { class: "glass" },
          el("div", { class: "label" },
            el("div", { class: "no" }, el("small", {}, "No."), box),
            el("div", { class: "dropzone" + (id ? " filled" : "") }, id ? chip(id, true) : "Drop a label"),
          ),
        ),
      ),
    );
    slot.addEventListener("click", () => onSlotTap(box));
    board.append(slot);
  }
  popBox = null;

  // bank
  const unused = BANK_ORDER.filter((id) => boxOf(id) == null);
  const bank = $("bank");
  bank.classList.toggle("hidden", finalized || unused.length === 0); // all matched: get the bank out of the way of the lock button
  const chips = $("chips");
  chips.innerHTML = "";
  for (const id of unused) chips.append(chip(id, false));
  if (!unused.length) chips.append(el("div", { class: "empty" }, "All matched! Drag one here to take it back."));
  $("bank-note").textContent = unused.length ? `${unused.length} left` : "🎉";

  // lock box
  const lock = $("lockbox");
  lock.innerHTML = "";
  if (finalized) {
    lock.append(
      el(
        "div",
        { class: "stamp" },
        el("div", { class: "big" }, "Locked in!"),
        el("p", {}, "Waiting for the rest of the party. The host will start the countdown soon."),
        el("button", { class: "btn outline small", onclick: () => { lastLocalEdit = Date.now(); finalized = false; room.send({ type: "finalize", value: false }); render(); } }, "Wait, let me change something"),
      ),
    );
  } else if (n === BOX_COUNT) {
    lock.append(
      el("div", { style: "text-align:center;margin-top:18px" },
        el("button", { class: "btn gold pulse", onclick: () => { lastLocalEdit = Date.now(); finalized = true; selected = null; room.send({ type: "finalize", value: true }); confetti(1800, 90); render(); } }, "Lock in my answers"),
      ),
    );
  }

  renderRoster($("roster"), false);
}

function renderRoster(container, withScores) {
  container.innerHTML = "";
  const roster = server.roster || [];
  if (!roster.length) container.append(el("div", { class: "person" }, "Nobody here yet!"));
  for (const p of roster) {
    const right = withScores
      ? el("div", { style: "text-align:right" }, el("div", { class: "score" }, `${p.score}/10`), el("div", { class: "ttl" }, p.title))
      : p.finalized
        ? el("span", { class: "badge done" }, "Locked in ✅")
        : el("span", { class: "badge sniff" }, `Sniffing… ${p.filled}/10`);
    container.append(
      el("div", { class: "person" },
        el("span", { class: "dot" + (p.online ? " on" : "") }),
        el("span", { class: "ava" }, p.avatar),
        el("span", { class: "nm" }, p.name + (p.id === playerId ? " (you)" : "")),
        right,
      ),
    );
  }
}

// ------------------------------------------------------------------ reveal
// The host reveals scents one at a time (or all at once). Each newly
// revealed box flips over here; after the last one we show the score.
let rv = null; // { key, cards: Map(box -> node), shown: Set, queue: [], timer, finished }
let wasOnGameScreen = false;

function resetReveal() {
  if (rv?.timer) clearTimeout(rv.timer);
  rv = null;
  wasOnGameScreen = true;
}

function renderReveal() {
  $("join").classList.add("hidden");
  $("game").classList.add("hidden");
  $("bank").classList.add("hidden");
  $("reveal").classList.remove("hidden");

  // Rebuild when a new reveal starts, or once we learn who we are (the first
  // update after loading arrives before our join is processed).
  if (!rv || rv.key !== server.revealedAt || rv.hasMe !== !!server.me) {
    if (rv?.timer) clearTimeout(rv.timer);
    // Animate if we watched the game turn into the reveal; on a fresh page
    // load, show what's already revealed without replaying it.
    const animate = wasOnGameScreen && !rv;
    buildRevealCards();
    if (!animate) {
      for (const box of server.revealedBoxes) flipCard(box, false);
    }
    window.scrollTo(0, 0);
  }
  wasOnGameScreen = false;

  for (const box of server.revealedBoxes) {
    if (!rv.shown.has(box) && !rv.queue.includes(box)) rv.queue.push(box);
  }
  pumpQueue();
  updateRevealHeader();
  if (rv.finished) renderRoster($("family-list"), true);
}

function buildRevealCards() {
  rv = { key: server.revealedAt, hasMe: !!server.me, cards: new Map(), shown: new Set(), queue: [], timer: null, finished: false };
  const list = $("reveal-list");
  list.innerHTML = "";
  $("result").innerHTML = "";
  $("family-results").classList.add("hidden");
  $("replay").classList.add("hidden");
  for (let box = 1; box <= BOX_COUNT; box++) {
    const card = el("div", { class: "rcard", dataset: { box } },
      el("div", { class: "inner" },
        el("div", { class: "face front" }, el("span", { class: "mini-label" }, `No. ${box}`), "What could it be?"),
        el("div", { class: "face back" }),
      ),
    );
    rv.cards.set(box, card);
    list.append(card);
  }
}

function myGuesses() {
  return server.me ? server.me.guesses : null;
}

function flipCard(box, animate) {
  const card = rv.cards.get(box);
  const id = server.answers[box] || (server.order && server.order[box - 1]);
  if (!card || !id) return;
  const c = byId[id];
  const mine = myGuesses();
  const g = mine ? mine[box] : null;
  const right = !!mine && g === c.id;
  const yours = mine
    ? g
      ? right ? `You said ${byId[g].name}. Nailed it!` : `You said ${byId[g].name}.`
      : "You left this one blank."
    : "";
  const back = card.querySelector(".back");
  back.className = "face back " + (mine ? (right ? "right" : "wrong") : "");
  back.innerHTML = "";
  back.style.setProperty("--c", c.color);
  back.append(
    el("div", { class: "n" }, box),
    el("div", { class: "e" }, c.emoji),
    el("div", { class: "txt" },
      el("div", { class: "ans band" }, c.name),
      el("div", { class: "alias" }, c.note),
      yours && el("div", { class: "yours" }, yours),
    ),
    mine && el("div", { class: "mark" }, right ? "✅" : "❌"),
  );
  card.dataset.right = right ? "1" : "";
  if (!animate) card.querySelector(".inner").style.transition = "none";
  card.classList.add("flipped");
  if (!animate) requestAnimationFrame(() => (card.querySelector(".inner").style.transition = ""));
  rv.shown.add(box);
  if (animate) {
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    vibrate(right ? [20, 40, 20] : 15);
    if (right) confetti(1100, 45);
  }
}

function pumpQueue() {
  if (rv.timer) return;
  if (!rv.queue.length) {
    maybeFinish();
    return;
  }
  const box = rv.queue.shift();
  flipCard(box, true);
  updateRevealHeader();
  // Space out flips when several arrive at once (e.g. "reveal all").
  rv.timer = setTimeout(() => {
    rv.timer = null;
    pumpQueue();
  }, rv.queue.length ? 1400 : 900);
}

function skipQueue() {
  if (rv.timer) clearTimeout(rv.timer);
  rv.timer = null;
  while (rv.queue.length) flipCard(rv.queue.shift(), false);
  updateRevealHeader();
  maybeFinish();
}

function scoreSoFar() {
  let n = 0;
  for (const box of rv.shown) if (rv.cards.get(box).dataset.right) n++;
  return n;
}

function updateRevealHeader() {
  const done = rv.shown.size;
  const mine = myGuesses();
  const queued = rv.queue.length > 1;
  $("skip").classList.toggle("hidden", !queued);
  dropBall(done);
  if (rv.finished) {
    $("reveal-sub").textContent = `Happy New Year! Here's how everyone's nose did in ${NEW_YEAR - 1}.`;
  } else if (done === 0) {
    $("reveal-sub").textContent = "Get ready! Every scent drops the ball one notch…";
  } else {
    $("reveal-sub").textContent = mine
      ? `${done} of ${BOX_COUNT} revealed · you've got ${scoreSoFar()} right so far!`
      : `${done} of ${BOX_COUNT} revealed`;
  }
}

// The New Year's ball slides down its pole, one notch per revealed scent.
function dropBall(done) {
  const left = BOX_COUNT - done;
  $("ball").style.setProperty("--drop", done / BOX_COUNT);
  $("ball-count").textContent = left || "🎉";
  $("ball-year").textContent = NEW_YEAR;
  $("ball-year").classList.toggle("lit", left === 0);
}

function maybeFinish() {
  if (rv.finished || !server.revealed || rv.shown.size < BOX_COUNT) return;
  rv.finished = true;
  updateRevealHeader();
  const mine = myGuesses();
  const animate = !localStorage.getItem(LS("seen-final")) || localStorage.getItem(LS("seen-final")) !== String(rv.key);
  localStorage.setItem(LS("seen-final"), String(rv.key));
  if (mine) {
    const score = scoreSoFar();
    const t = TITLES[score];
    $("result").innerHTML = "";
    $("result").append(
      el("div", { class: "result" },
        el("div", {}, `${server.me.avatar} ${server.me.name}, you got`),
        el("div", { class: "score" }, `${score}/10`),
        el("div", { class: "title" }, t.title),
        el("div", { class: "blurb" }, t.blurb),
      ),
    );
    if (animate) setTimeout(() => $("result").scrollIntoView({ behavior: "smooth", block: "center" }), 300);
  }
  $("family-results").classList.remove("hidden");
  renderRoster($("family-list"), true);
  $("replay").classList.remove("hidden");
  if (animate) {
    confetti(4500, 220);
    fireworks(9);
  }
}

$("skip").addEventListener("click", () => rv && skipQueue());
$("replay").addEventListener("click", () => {
  buildRevealCards();
  window.scrollTo(0, 0);
  for (let box = 1; box <= BOX_COUNT; box++) rv.queue.push(box);
  pumpQueue();
});
