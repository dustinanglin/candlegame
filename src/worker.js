import { DurableObject } from "cloudflare:workers";
import { CANDLE_IDS, byId, TITLES, BOX_COUNT } from "../public/data.js";

// ---------------------------------------------------------------------------
// HTTP entry point. Static files come from ./public via the ASSETS binding;
// only /api/* reaches this code.
// ---------------------------------------------------------------------------
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/api\/room\/([a-z0-9-]{1,32})\/ws$/i);
    if (m) {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected a websocket", { status: 426 });
      }
      const room = m[1].toLowerCase();
      const stub = env.ROOMS.get(env.ROOMS.idFromName(room));
      return stub.fetch(request);
    }
    if (url.pathname === "/api/health") return Response.json({ ok: true });
    return env.ASSETS.fetch(request);
  },
};

// ---------------------------------------------------------------------------
// One GameRoom per room name. Holds the box order, every player's guesses,
// and whether the host has revealed the answers.
// ---------------------------------------------------------------------------
const DEFAULT_STATE = () => ({
  order: [...CANDLE_IDS], // order[i] = candle id inside wrapped box #(i+1)
  hostPin: null,
  round: 0, // goes up on every "New round", so phones know to ask for names again
  revealed: false, // final: all candles shown and scores out
  revealedAt: null, // when the reveal started (identifies a reveal session)
  revealedBoxes: [], // box numbers the host has revealed so far
  players: {}, // id -> { name, avatar, guesses: {boxNo: candleId}, finalized, joinedAt }
});

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.state = null;
    ctx.blockConcurrencyWhile(async () => {
      this.state = { ...DEFAULT_STATE(), ...((await ctx.storage.get("state")) || {}) };
      if (this.state.revealed && !this.state.revealedBoxes.length) this.state.revealedBoxes = allBoxes();
    });
  }

  async fetch(request) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ role: "guest" });
    server.send(this.viewFor({ role: "guest" }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async save() {
    await this.ctx.storage.put("state", this.state);
  }

  // ---- messages ----------------------------------------------------------
  async webSocketMessage(ws, raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const att = ws.deserializeAttachment() || { role: "guest" };
    const s = this.state;

    switch (msg.type) {
      case "ping":
        ws.send(JSON.stringify({ type: "pong" }));
        return;

      case "join": {
        const id = cleanId(msg.playerId);
        if (!id) return;
        // A phone that slept through a "New round" would rejoin with its old name.
        // Refuse, and let the state tell it to ask who's playing.
        if (msg.round != null && msg.round !== s.round) {
          ws.send(this.viewFor({ role: "guest" }));
          return;
        }
        const name = String(msg.name || "").trim().slice(0, 24) || "Mystery Guest";
        const avatar = String(msg.avatar || "🐭").slice(0, 8);
        const p = s.players[id] || { guesses: {}, finalized: false, joinedAt: Date.now() };
        p.name = name;
        p.avatar = avatar;
        s.players[id] = p;
        ws.serializeAttachment({ role: "player", playerId: id });
        await this.save();
        break;
      }

      case "guesses": {
        if (att.role !== "player") return;
        const p = s.players[att.playerId];
        if (!p || s.revealedBoxes.length || p.finalized) break;
        p.guesses = cleanGuesses(msg.guesses);
        await this.save();
        break;
      }

      case "finalize": {
        if (att.role !== "player") return;
        const p = s.players[att.playerId];
        if (!p || s.revealedBoxes.length) break;
        if (msg.value) {
          if (Object.keys(p.guesses).length !== BOX_COUNT) break;
          p.finalized = true;
        } else {
          p.finalized = false;
        }
        await this.save();
        break;
      }

      case "host": {
        const pin = String(msg.pin || "").trim();
        if (pin.length < 3) {
          ws.send(JSON.stringify({ type: "hostError", error: "Pick a PIN with at least 3 characters." }));
          return;
        }
        if (!s.hostPin) {
          s.hostPin = pin;
          await this.save();
        } else if (s.hostPin !== pin) {
          ws.send(JSON.stringify({ type: "hostError", error: "That PIN doesn't match this room." }));
          return;
        }
        ws.serializeAttachment({ role: "host" });
        ws.send(this.viewFor({ role: "host" }));
        return;
      }

      // ---- host-only actions ----
      case "setOrder":
      case "reveal":
      case "revealBox":
      case "hide":
      case "resetGuesses":
      case "kick": {
        if (att.role !== "host") return;
        if (msg.type === "setOrder") {
          const order = Array.isArray(msg.order) ? msg.order.map(String) : [];
          const valid =
            order.length === BOX_COUNT &&
            new Set(order).size === BOX_COUNT &&
            order.every((id) => byId[id]);
          if (!valid) return;
          if (s.revealedBoxes.length) return; // order is fixed once the reveal starts
          s.order = order;
        } else if (msg.type === "revealBox" || msg.type === "reveal") {
          const boxes = msg.type === "reveal" ? allBoxes() : [Number(msg.box)];
          for (const box of boxes) {
            if (box >= 1 && box <= BOX_COUNT && !s.revealedBoxes.includes(box)) s.revealedBoxes.push(box);
          }
          if (!s.revealedAt) s.revealedAt = Date.now();
          s.revealed = s.revealedBoxes.length === BOX_COUNT;
        } else if (msg.type === "hide" || msg.type === "resetGuesses") {
          s.revealed = false;
          s.revealedAt = null;
          s.revealedBoxes = [];
        }
        if (msg.type === "resetGuesses") {
          s.players = {};
          s.round += 1;
        }
        if (msg.type === "kick") {
          delete s.players[cleanId(msg.playerId)];
        }
        await this.save();
        break;
      }
      default:
        return;
    }
    this.broadcast();
  }

  async webSocketClose(ws, code) {
    try {
      ws.close(code, "bye");
    } catch {}
    this.broadcast(ws);
  }

  async webSocketError(ws) {
    this.broadcast(ws);
  }

  // ---- views -------------------------------------------------------------
  broadcast(closing = null) {
    this.closing = closing;
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === closing) continue;
      try {
        ws.send(this.viewFor(ws.deserializeAttachment() || {}));
      } catch {}
    }
    this.closing = null;
  }

  onlinePlayerIds() {
    const ids = new Set();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === this.closing) continue;
      const a = ws.deserializeAttachment();
      if (a && a.role === "player") ids.add(a.playerId);
    }
    return ids;
  }

  viewFor(att) {
    const s = this.state;
    const online = this.onlinePlayerIds();
    const isHost = att.role === "host";
    const showAnswers = s.revealed || isHost;

    const roster = Object.entries(s.players)
      .sort((a, b) => a[1].joinedAt - b[1].joinedAt)
      .map(([id, p]) => {
        const entry = {
          id,
          name: p.name,
          avatar: p.avatar,
          filled: Object.keys(p.guesses).length,
          finalized: p.finalized,
          online: online.has(id),
        };
        if (showAnswers) {
          entry.score = scoreOf(p.guesses, s.order);
          entry.title = TITLES[entry.score].title;
        }
        if (showAnswers) entry.guesses = p.guesses;
        return entry;
      });

    const view = {
      type: "state",
      role: att.role || "guest",
      revealed: s.revealed,
      revealing: s.revealedBoxes.length > 0,
      revealedAt: s.revealedAt,
      revealedBoxes: s.revealedBoxes,
      hasHost: !!s.hostPin,
      round: s.round,
      roster,
    };
    // what the candle in each box looks like, so the board matches the real ones
    view.jars = s.order.map((id) => ({ jar: byId[id].jar, lid: byId[id].lid }));
    if (showAnswers) view.order = s.order;
    // answers for just the boxes revealed so far
    view.answers = Object.fromEntries(s.revealedBoxes.map((box) => [box, s.order[box - 1]]));
    if (att.role === "player") {
      const me = s.players[att.playerId];
      view.me = me
        ? { id: att.playerId, name: me.name, avatar: me.avatar, guesses: me.guesses, finalized: me.finalized }
        : null;
    }
    return JSON.stringify(view);
  }
}

// ---------------------------------------------------------------------------
function cleanId(v) {
  const s = String(v || "");
  return /^[a-z0-9-]{6,64}$/i.test(s) ? s : null;
}

function cleanGuesses(g) {
  const out = {};
  const used = new Set();
  if (!g || typeof g !== "object") return out;
  for (let box = 1; box <= BOX_COUNT; box++) {
    const id = g[box];
    if (id && byId[id] && !used.has(id)) {
      out[box] = id;
      used.add(id);
    }
  }
  return out;
}

function allBoxes() {
  return Array.from({ length: BOX_COUNT }, (_, i) => i + 1);
}

function scoreOf(guesses, order) {
  let n = 0;
  for (let box = 1; box <= BOX_COUNT; box++) if (guesses[box] && guesses[box] === order[box - 1]) n++;
  return n;
}
