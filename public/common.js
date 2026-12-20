// Shared bits for the player and host pages: the starry sky, the live
// connection to the game room, confetti, and tiny DOM helpers.

export function roomName() {
  const q = new URLSearchParams(location.search).get("room");
  return (q || "xmas").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32) || "xmas";
}

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") node.className = v;
    else if (k === "style") node.style.cssText = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "dataset") Object.assign(node.dataset, v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

export function toast(text, ms = 2200) {
  const t = el("div", { class: "toast" }, text);
  document.body.append(t);
  setTimeout(() => t.remove(), ms);
}

// ---------------------------------------------------------------- sky
export function makeSky() {
  const sky = el("div", { id: "sky" });
  document.body.prepend(sky);
  const n = Math.min(90, Math.round((innerWidth * innerHeight) / 9000));
  for (let i = 0; i < n; i++) {
    const s = el("div", { class: "star" + (Math.random() < 0.12 ? " big" : "") });
    s.style.left = Math.random() * 100 + "%";
    s.style.top = Math.random() * 100 + "%";
    s.style.setProperty("--d", 2 + Math.random() * 4 + "s");
    s.style.setProperty("--delay", -Math.random() * 5 + "s");
    sky.append(s);
  }
  const shoot = () => {
    const s = el("div", { class: "shooting" });
    s.style.left = Math.random() * 60 + "%";
    s.style.top = Math.random() * 40 + "%";
    sky.append(s);
    setTimeout(() => s.remove(), 1500);
    setTimeout(shoot, 5000 + Math.random() * 9000);
  };
  setTimeout(shoot, 2500);
}

// ---------------------------------------------------------------- connection
// Keeps a websocket open to the room, reconnecting with backoff, and replays
// the "hello" message (join or host login) after every reconnect.
export class Room {
  constructor({ onState, onStatus, onMessage }) {
    this.onState = onState;
    this.onStatus = onStatus || (() => {});
    this.onMessage = onMessage || (() => {});
    this.hello = null;
    this.ws = null;
    this.backoff = 500;
    this.connect();
    setInterval(() => this.send({ type: "ping" }), 25000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && (!this.ws || this.ws.readyState > 1)) this.connect();
    });
  }
  connect() {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${location.host}/api/room/${roomName()}/ws`);
    this.ws = ws;
    ws.addEventListener("open", () => {
      this.backoff = 500;
      this.onStatus(true);
      if (this.hello) ws.send(JSON.stringify(this.hello));
    });
    ws.addEventListener("message", (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      if (msg.type === "state") this.onState(msg);
      else this.onMessage(msg);
    });
    ws.addEventListener("close", () => {
      if (this.ws !== ws) return;
      this.onStatus(false);
      setTimeout(() => this.connect(), this.backoff);
      this.backoff = Math.min(this.backoff * 2, 8000);
    });
  }
  setHello(msg) {
    this.hello = msg;
    this.send(msg);
  }
  send(msg) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(msg));
  }
}

// ---------------------------------------------------------------- confetti
export function confetti(duration = 3500, burst = 160) {
  let canvas = document.getElementById("confetti");
  if (!canvas) {
    canvas = el("canvas", { id: "confetti" });
    document.body.append(canvas);
  }
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.scale(dpr, dpr);
  const colors = ["#e4108c", "#26b9bf", "#ffd166", "#ffffff", "#9b5de5", "#2ecc71"];
  const shapes = ["rect", "circle", "star"];
  const parts = Array.from({ length: burst }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 120,
    y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 14 - 4,
    r: 4 + Math.random() * 6,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    c: colors[(Math.random() * colors.length) | 0],
    s: shapes[(Math.random() * shapes.length) | 0],
  }));
  const end = performance.now() + duration;
  function star(r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      const rr = i % 2 ? r / 2.2 : r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }
  function frame(t) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.32;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      if (p.s === "rect") ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      else if (p.s === "circle") { ctx.beginPath(); ctx.arc(0, 0, p.r / 1.5, 0, 7); ctx.fill(); }
      else star(p.r);
      ctx.restore();
    }
    if (t < end) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, innerWidth, innerHeight);
  }
  requestAnimationFrame(frame);
}

export function vibrate(ms = 12) {
  if (navigator.vibrate) try { navigator.vibrate(ms); } catch {}
}
