import { byId, SCENT_IDS, BOX_COUNT } from "/data.js";
import { Room, el, makeSky, confetti, toast, roomName } from "/common.js";

makeSky();
const $ = (id) => document.getElementById(id);
const PIN_KEY = `sniff:${roomName()}:hostpin`;

let server = null;
let isHost = false;
let picked = null; // box index picked for swapping
let sawFirstState = false;

const room = new Room({
  onState(s) {
    server = s;
    if (s.role === "host") isHost = true;
    if (!sawFirstState) {
      sawFirstState = true;
      const saved = localStorage.getItem(PIN_KEY);
      if (saved) room.setHello({ type: "host", pin: saved });
    }
    render();
  },
  onMessage(m) {
    if (m.type === "hostError") {
      localStorage.removeItem(PIN_KEY);
      room.hello = null;
      $("login-err").textContent = m.error;
      isHost = false;
      render();
    }
  },
});

$("login-go").addEventListener("click", () => {
  const pin = $("pin").value.trim();
  if (pin.length < 3) {
    $("login-err").textContent = "Use at least 3 characters.";
    return;
  }
  $("login-err").textContent = "";
  localStorage.setItem(PIN_KEY, pin);
  room.setHello({ type: "host", pin });
});
$("pin").addEventListener("keydown", (e) => e.key === "Enter" && $("login-go").click());

function sendOrder(order) {
  room.send({ type: "setOrder", order });
  server.order = order; // optimistic
  render();
}

$("shuffle").addEventListener("click", () => {
  const o = [...server.order];
  for (let i = o.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [o[i], o[j]] = [o[j], o[i]];
  }
  picked = null;
  sendOrder(o);
  toast("Shuffled!");
});
$("unshuffle").addEventListener("click", () => {
  picked = null;
  sendOrder([...SCENT_IDS]);
});

// Before the first reveal, warn if anyone is still guessing (guesses lock then).
function okToStart() {
  if (server.revealing) return true;
  const notDone = server.roster.filter((p) => !p.finalized).map((p) => p.name);
  if (!notDone.length) return true;
  return confirm(
    `${notDone.join(", ")} ${notDone.length === 1 ? "hasn't" : "haven't"} locked in yet. ` +
      "Revealing a scent locks everyone's guesses. Go ahead?",
  );
}

$("reveal").addEventListener("click", () => {
  if (!okToStart()) return;
  if (server.revealing && !confirm("Reveal every remaining scent now?")) return;
  if (!server.revealing && !confirm("Reveal all 10 scents at once?")) return;
  room.send({ type: "reveal" });
  confetti(3000, 180);
});
$("hide").addEventListener("click", () => room.send({ type: "hide" }));
$("reset").addEventListener("click", () => {
  if (confirm("Start a new round? This clears all guesses and players, and everyone joins again with a new name.")) room.send({ type: "resetGuesses" });
});

function render() {
  if (!server) return;
  $("login").classList.toggle("hidden", isHost);
  $("host").classList.toggle("hidden", !isHost);
  if (!isHost) {
    $("login-title").textContent = server.hasHost ? "Enter the host PIN" : "Create a host PIN";
    $("login-sub").textContent = server.hasHost
      ? "This room already has a host. Enter the PIN you picked."
      : "Pick a PIN only you know. The first PIN set here becomes the host PIN for this game.";
    return;
  }

  const base = location.origin + "/" + (roomName() !== "newyear" ? `?room=${roomName()}` : "");
  $("link").textContent = base.replace(/^https?:\/\//, "");

  // order list
  const list = $("order");
  list.innerHTML = "";
  const locked = server.revealing;
  $("order-sub").style.opacity = locked ? 0.5 : 1;
  server.order.forEach((id, i) => {
    const c = byId[id];
    const move = (delta) => {
      const j = i + delta;
      if (j < 0 || j >= BOX_COUNT) return;
      const o = [...server.order];
      [o[i], o[j]] = [o[j], o[i]];
      picked = null;
      sendOrder(o);
    };
    const row = el("div", { class: "orow" + (picked === i ? " sel" : "") },
      el("div", { class: "n" }, i + 1),
      el("div", { class: "e" }, c.emoji),
      el("div", { class: "txt" }, el("div", { class: "cn band", style: `--c:${c.color}` }, c.name), el("div", { class: "rn" }, c.hint)),
      el("div", { class: "arrows" },
        el("button", { type: "button", disabled: locked || i === 0, onclick: (e) => { e.stopPropagation(); move(-1); } }, "▲"),
        el("button", { type: "button", disabled: locked || i === BOX_COUNT - 1, onclick: (e) => { e.stopPropagation(); move(1); } }, "▼"),
      ),
    );
    row.addEventListener("click", () => {
      if (locked) return;
      if (picked === null) picked = i;
      else if (picked === i) picked = null;
      else {
        const o = [...server.order];
        [o[picked], o[i]] = [o[i], o[picked]];
        picked = null;
        sendOrder(o);
        return;
      }
      render();
    });
    list.append(row);
  });
  $("shuffle").disabled = locked;
  $("unshuffle").disabled = locked;

  // players
  const players = $("players");
  players.innerHTML = "";
  $("pcount").textContent = `(${server.roster.length})`;
  if (!server.roster.length) players.append(el("div", { class: "person" }, "No one has joined yet."));
  for (const p of server.roster) {
    players.append(
      el("div", { class: "person" },
        el("span", { class: "dot" + (p.online ? " on" : "") }),
        el("span", { class: "ava" }, p.avatar),
        el("div", { class: "nm" },
          p.name,
          el("div", { class: "st" }, p.finalized ? "Locked in ✅" : `Sniffing… ${p.filled}/10`, ` · ${p.score}/10 right so far`),
        ),
        el("button", { class: "kick", title: "Remove player", onclick: () => confirm(`Remove ${p.name}?`) && room.send({ type: "kick", playerId: p.id }) }, "✕"),
      ),
    );
  }

  const done = server.roster.filter((p) => p.finalized).length;
  const shown = server.revealedBoxes.length;
  $("reveal-sub").textContent = server.revealed
    ? "All 10 revealed. Final scores are on everyone's phone! 🎉"
    : shown
      ? `${shown} of 10 revealed so far.`
      : `${done} of ${server.roster.length} players locked in.`;
  $("reveal").disabled = server.revealed;
  $("hide").disabled = !server.revealing;

  const grid = $("reveal-grid");
  grid.innerHTML = "";
  for (let box = 1; box <= BOX_COUNT; box++) {
    const isShown = server.revealedBoxes.includes(box);
    const c = byId[server.order[box - 1]];
    const b = isShown
      ? el("button", { type: "button", class: "done", title: c.name }, el("span", { class: "e" }, c.emoji), el("small", {}, `#${box}`))
      : el("button", { type: "button", title: `Reveal bottle #${box}` }, `#${box}`, el("small", {}, "reveal"));
    if (!isShown) {
      b.addEventListener("click", () => {
        if (!okToStart()) return;
        room.send({ type: "revealBox", box });
        confetti(900, 40);
      });
    }
    grid.append(b);
  }
}

// show the login form if the room never answers our saved PIN
setTimeout(render, 50);
