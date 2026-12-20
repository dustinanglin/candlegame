import { CANDLES, byId, TITLES, AVATARS, BOX_COUNT } from "/data.js";
import { Room, el, makeSky, confetti, toast, vibrate, roomName } from "/common.js";

makeSky();

// ------------------------------------------------------------------ identity
const LS = (k) => `candle:${roomName()}:${k}`;
let playerId = localStorage.getItem(LS("id"));
if (!playerId) {
  playerId = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
  localStorage.setItem(LS("id"), playerId);
}
let myName = localStorage.getItem(LS("name")) || "";
let myAvatar = localStorage.getItem(LS("avatar")) || AVATARS[(Math.random() * AVATARS.length) | 0];

// ------------------------------------------------------------------ state
let server = null;          // last state from the room
let guesses = {};           // box number -> candle id (local copy)
let finalized = false;
let lastLocalEdit = 0;      // ms timestamp of our last change
let selected = null;        // candle id that is "picked up" by a tap
let drag = null;            // active drag info
let pendingRender = false;
let revealShownFor = null;  // revealedAt we've already set up
let popBox = null;          // box to bounce on next render

const BANK_ORDER = [...CANDLES].sort((a, b) => a.answer.localeCompare(b.answer)).map((c) => c.id);
const JAR_COLORS = ["#e4108c", "#26b9bf", "#9b5de5", "#f4a72b", "#2e86de", "#16a085", "#c0392b", "#6c3fa0", "#27ae60", "#f15bb5"];

const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------------ room
const room = new Room({
  onState(s) {
    server = s;
    if (s.me) {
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

// ------------------------------------------------------------------ join screen
function showJoin() {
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
  room.setHello({ type: "join", playerId, name: myName, avatar: myAvatar });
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
  if (finalized || server?.revealed) return;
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
  if (finalized || server?.revealed) return;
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
    el("span", { class: "e" }, c.emoji),
    el("span", {}, c.answer, el("span", { class: "k" }, c.kind)),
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
  if (finalized || server?.revealed) return;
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

  if (server.revealed) {
    renderReveal();
    return;
  }
  $("reveal").classList.add("hidden");
  revealShownFor = null;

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
      ? `Now tap the candle that smells like ${byId[selected].answer}!`
      : "Tap a scent below, then tap a candle. Or drag it right on!";

  // board
  const board = $("board");
  board.classList.toggle("locked", finalized);
  board.innerHTML = "";
  for (let box = 1; box <= BOX_COUNT; box++) {
    const id = guesses[box];
    const slot = el(
      "div",
      { class: "slot" + (selected && !finalized ? " target" : "") + (popBox === box ? " pop" : ""), dataset: { box } },
      el(
        "div",
        { class: "candle", style: `--c:${JAR_COLORS[box - 1]}` },
        el("div", { class: "flame" }),
        el("div", { class: "wick" }),
        el("div", { class: "jar" }, el("div", { class: "num" }, box)),
      ),
      el("div", { class: "dropzone" + (id ? " filled" : "") }, id ? chip(id, true) : "Drop a guess"),
    );
    slot.addEventListener("click", () => onSlotTap(box));
    board.append(slot);
  }
  popBox = null;

  // bank
  const unused = BANK_ORDER.filter((id) => boxOf(id) == null);
  const bank = $("bank");
  bank.classList.toggle("hidden", finalized);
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
        el("div", { class: "big" }, "Locked in! 🔒"),
        el("p", {}, "Waiting for the rest of the family. The host will reveal the answers soon."),
        el("button", { class: "btn ghost small", onclick: () => { lastLocalEdit = Date.now(); finalized = false; room.send({ type: "finalize", value: false }); render(); } }, "Wait, let me change something"),
      ),
    );
  } else if (n === BOX_COUNT) {
    lock.append(
      el("div", { style: "text-align:center;margin-top:18px" },
        el("button", { class: "btn gold pulse", onclick: () => { lastLocalEdit = Date.now(); finalized = true; selected = null; room.send({ type: "finalize", value: true }); confetti(1800, 90); render(); } }, "Lock in my answers 🔒"),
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
let revealTimers = [];

function renderReveal() {
  $("join").classList.add("hidden");
  $("game").classList.add("hidden");
  $("bank").classList.add("hidden");
  $("reveal").classList.remove("hidden");

  if (revealShownFor === server.revealedAt) {
    // already playing or played; just refresh the family list
    if (!$("family-results").classList.contains("hidden")) renderRoster($("family-list"), true);
    return;
  }
  revealShownFor = server.revealedAt;
  const seenKey = LS("seen-reveal");
  const alreadySeen = localStorage.getItem(seenKey) === String(server.revealedAt);
  localStorage.setItem(seenKey, String(server.revealedAt));
  playReveal(!alreadySeen);
}

function playReveal(animate) {
  revealTimers.forEach(clearTimeout);
  revealTimers = [];
  window.scrollTo(0, 0);
  const order = server.order;
  const mine = server.me ? server.me.guesses : null;
  const list = $("reveal-list");
  list.innerHTML = "";
  $("result").innerHTML = "";
  $("family-results").classList.add("hidden");
  $("replay").classList.add("hidden");
  $("skip").classList.toggle("hidden", !animate);
  $("reveal-sub").textContent = "And the scents are…";

  let score = 0;
  const cards = [];
  for (let box = 1; box <= BOX_COUNT; box++) {
    const c = byId[order[box - 1]];
    const g = mine ? mine[box] : null;
    const right = g === c.id;
    if (right) score++;
    const yours = mine
      ? g
        ? right ? `You said ${byId[g].answer}. Nailed it!` : `You said ${byId[g].answer}.`
        : "You left this one blank."
      : "";
    const card = el("div", { class: "rcard" },
      el("div", { class: "inner" },
        el("div", { class: "face front" }, `🎁 Candle #${box}`),
        el("div", { class: "face back " + (mine ? (right ? "right" : "wrong") : "") },
          el("div", { class: "n" }, box),
          el("div", { class: "e" }, c.emoji),
          el("div", { class: "txt" },
            el("div", { class: "ans" }, c.answer),
            el("div", { class: "alias" }, `On the label: “${c.candle}”`),
            yours && el("div", { class: "yours" }, yours),
          ),
          mine && el("div", { class: "mark" }, right ? "✅" : "❌"),
        ),
      ),
    );
    card.dataset.right = right ? "1" : "";
    list.append(card);
    cards.push(card);
  }

  const finish = () => {
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
    cards.forEach((c) => c.classList.add("flipped"));
    $("skip").classList.add("hidden");
    $("reveal-sub").textContent = "Here's how everyone's nose did!";
    if (mine) {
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
      if (animate) $("result").scrollIntoView({ behavior: "smooth", block: "center" });
    }
    $("family-results").classList.remove("hidden");
    renderRoster($("family-list"), true);
    $("replay").classList.remove("hidden");
    if (animate) {
      confetti(4500, 220);
      setTimeout(() => confetti(3000, 140), 900);
    }
  };

  if (!animate) {
    finish();
    return;
  }
  const step = 1600;
  cards.forEach((card, i) => {
    revealTimers.push(setTimeout(() => {
      card.classList.add("flipped");
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      vibrate(card.dataset.right ? [20, 40, 20] : 15);
      if (card.dataset.right) confetti(900, 30);
    }, 1200 + i * step));
  });
  revealTimers.push(setTimeout(finish, 1200 + cards.length * step + 600));
  $("skip").onclick = finish;
}

$("replay").addEventListener("click", () => playReveal(true));
