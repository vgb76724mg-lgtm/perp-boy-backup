// TV MODE v1 relay: a tiny, dependency-free WebSocket relay that pairs one TV screen (/tv) with one phone pad (/pad).
// Rooms are random 4-letter codes (no O/0/I/1 look-alikes). Only small JSON text frames are accepted; stale rooms are swept.
import { createHash, randomInt } from "node:crypto";

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
export const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I, no O (and no digits at all)
const INPUTS = new Set(["steer", "speed", "throw", "pause", "start", "retry"]);
const MAX_FRAME = 1024;          // bytes per message; controller messages are ~40 bytes
const MAX_ROOMS = 2000;
const PING_MS = 10_000;          // server ping + app heartbeat cadence
const DEAD_MS = 30_000;          // no traffic for this long = socket is gone
const EMPTY_ROOM_MS = 90_000;    // a room whose TV left is kept this long so the TV can reload and keep its code
const ROOM_MAX_MS = 12 * 3600_000;
const MSG_PER_SEC = 120;         // flood guard per socket

/** @type {Map<string, {code:string, tv:any, pad:any, created:number, tvGoneAt:number}>} */
const rooms = new Map();

function newCode() {
  for (let n = 0; n < 50; n++) {
    let c = "";
    for (let i = 0; i < 4; i++) c += ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)];
    if (!rooms.has(c)) return c;
  }
  return null;
}

function frame(op, payload) {
  const len = payload.length;
  let head;
  if (len < 126) { head = Buffer.alloc(2); head[1] = len; }
  else if (len < 65536) { head = Buffer.alloc(4); head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  head[0] = 0x80 | op;
  return Buffer.concat([head, payload]);
}

function makeConn(socket, onMessage, onClose) {
  let buf = Buffer.alloc(0);
  let closed = false;
  let winStart = Date.now(), winCount = 0;
  const conn = {
    lastSeen: Date.now(),
    send(obj) { if (!closed && socket.writable) { try { socket.write(frame(1, Buffer.from(JSON.stringify(obj)))); } catch { /* gone */ } } },
    ping() { if (!closed && socket.writable) { try { socket.write(frame(9, Buffer.alloc(0))); } catch { /* gone */ } } },
    close(code = 1000) {
      if (closed) return;
      closed = true;
      try { const p = Buffer.alloc(2); p.writeUInt16BE(code, 0); socket.write(frame(8, p)); } catch { /* gone */ }
      try { socket.end(); } catch { /* gone */ }
      setTimeout(() => { try { socket.destroy(); } catch { /* gone */ } }, 1000).unref?.();
      onClose();
    },
    get closed() { return closed; },
  };
  socket.setNoDelay(true);
  socket.on("data", (chunk) => {
    if (closed) return;
    conn.lastSeen = Date.now();
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    if (buf.length > MAX_FRAME * 4) { conn.close(1009); return; }
    while (buf.length >= 2) {
      const b0 = buf[0], b1 = buf[1];
      const fin = (b0 & 0x80) !== 0, op = b0 & 0x0f, masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { conn.close(1009); return; }
      if (!masked || !fin || len > MAX_FRAME) { conn.close(1002); return; } // clients must mask; no fragments; small frames only
      if (buf.length < off + 4 + len) return;
      const mask = buf.subarray(off, off + 4);
      const data = Buffer.from(buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      buf = buf.subarray(off + 4 + len);
      if (op === 8) { conn.close(1000); return; }
      if (op === 9) { try { socket.write(frame(10, data)); } catch { /* gone */ } continue; }
      if (op === 10) continue;
      if (op !== 1) { conn.close(1003); return; }
      const now = Date.now();
      if (now - winStart > 1000) { winStart = now; winCount = 0; }
      if (++winCount > MSG_PER_SEC) continue; // drop floods quietly
      let msg = null;
      try { msg = JSON.parse(data.toString("utf8")); } catch { msg = null; }
      if (msg && typeof msg === "object") onMessage(msg);
    }
  });
  socket.on("error", () => conn.close(1011));
  socket.on("close", () => conn.close(1001));
  socket.on("end", () => conn.close(1001));
  return conn;
}

function sameOrigin(req) {
  const origin = String(req.headers.origin || "");
  if (!origin) return true; // non-browser clients (tests) send no Origin
  try {
    const o = new URL(origin).host;
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    return o === host;
  } catch { return false; }
}

function reject(socket, status) {
  try { socket.end("HTTP/1.1 " + status + "\r\nconnection: close\r\ncontent-length: 0\r\n\r\n"); } catch { /* gone */ }
}

function cleanInput(msg) {
  const k = String(msg.k || "");
  if (!INPUTS.has(k)) return null;
  const out = { t: "in", k };
  if (k === "steer" || k === "speed") { const v = Number(msg.v); out.v = v > 0 ? 1 : v < 0 ? -1 : 0; }
  return out;
}

function attachTv(conn, wanted) {
  let room = null;
  if (wanted && rooms.has(wanted)) {
    const r = rooms.get(wanted);
    if (!r.tv || r.tv.closed) room = r; // TV reloaded or reconnected: keep the same code
  }
  if (!room) {
    if (rooms.size >= MAX_ROOMS) { conn.send({ t: "error", reason: "full" }); conn.close(1013); return null; }
    const code = newCode();
    if (!code) { conn.close(1013); return null; }
    room = { code, tv: null, pad: null, created: Date.now(), tvGoneAt: 0 };
    rooms.set(code, room);
  }
  room.tv = conn; room.tvGoneAt = 0;
  conn.send({ t: "room", code: room.code, pad: !!(room.pad && !room.pad.closed) });
  if (room.pad && !room.pad.closed) room.pad.send({ t: "tv", connected: true });
  return room;
}

function attachPad(conn, code) {
  const room = rooms.get(code);
  if (!room) { conn.send({ t: "error", reason: "no_room" }); conn.close(4004); return null; }
  if (room.pad && room.pad !== conn && !room.pad.closed) { room.pad.send({ t: "error", reason: "replaced" }); room.pad.close(4001); }
  room.pad = conn;
  const tvOn = !!(room.tv && !room.tv.closed);
  conn.send({ t: "paired", code: room.code, tv: tvOn });
  if (tvOn) room.tv.send({ t: "pad", connected: true });
  return room;
}

/** Wire the relay onto an existing node:http server at /ws/tv. */
export function attachTvRelay(server) {
  server.on("upgrade", (req, socket) => {
    let url;
    try { url = new URL(req.url || "/", "http://127.0.0.1"); } catch { reject(socket, "400 Bad Request"); return; }
    if (url.pathname !== "/ws/tv") { reject(socket, "404 Not Found"); return; }
    const key = String(req.headers["sec-websocket-key"] || "");
    if (String(req.headers.upgrade || "").toLowerCase() !== "websocket" || !/^[A-Za-z0-9+/]{22}==$/.test(key)) { reject(socket, "400 Bad Request"); return; }
    if (!sameOrigin(req)) { reject(socket, "403 Forbidden"); return; }
    const role = url.searchParams.get("role");
    const code = String(url.searchParams.get("room") || "").toUpperCase();
    const validCode = new RegExp("^[" + ROOM_ALPHABET + "]{4}$").test(code);
    if (role !== "tv" && role !== "pad") { reject(socket, "400 Bad Request"); return; }
    if (role === "pad" && !validCode) { reject(socket, "400 Bad Request"); return; }
    const accept = createHash("sha1").update(key + GUID).digest("base64");
    socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n");
    let room = null;
    const conn = makeConn(socket, (msg) => {
      if (msg.t === "hb") { conn.send({ t: "hb", at: Date.now() }); return; }
      if (!room) return;
      if (role === "pad" && msg.t === "in" && room.pad === conn) {
        const ev = cleanInput(msg);
        if (ev && room.tv && !room.tv.closed) room.tv.send(ev);
      } else if (role === "tv" && msg.t === "state" && room.tv === conn && room.pad && !room.pad.closed) {
        room.pad.send({ t: "state", phase: String(msg.phase || "").slice(0, 16) }); // TV tells the pad which buttons make sense right now
      }
    }, () => {
      if (!room) return;
      if (role === "tv" && room.tv === conn) { room.tv = null; room.tvGoneAt = Date.now(); if (room.pad && !room.pad.closed) room.pad.send({ t: "tv", connected: false }); }
      if (role === "pad" && room.pad === conn) { room.pad = null; if (room.tv && !room.tv.closed) room.tv.send({ t: "pad", connected: false }); }
    });
    room = role === "tv" ? attachTv(conn, validCode ? code : "") : attachPad(conn, code);
  });

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms) {
      for (const side of ["tv", "pad"]) {
        const c = room[side];
        if (c && !c.closed) { if (now - c.lastSeen > DEAD_MS) c.close(1001); else c.ping(); }
      }
      const tvGone = !room.tv || room.tv.closed;
      if ((tvGone && room.tvGoneAt && now - room.tvGoneAt > EMPTY_ROOM_MS) || now - room.created > ROOM_MAX_MS) {
        if (room.pad && !room.pad.closed) { room.pad.send({ t: "error", reason: "room_closed" }); room.pad.close(4004); }
        if (room.tv && !room.tv.closed) room.tv.close(4004);
        rooms.delete(code);
      }
    }
  }, PING_MS);
  sweep.unref?.();
  return { rooms };
}
