// HOOPS ONLINE - rooms + relay. Host-authoritative sim, server keeps rooms honest.
const express = require('express');
const http = require('http');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const app = express();
app.use(express.static(path.join(__dirname, 'public'), { maxAge: 0 }));
app.get('/health', (_, res) => res.status(200).send('ok'));
app.get('/rooms', (_, res) => res.json({ rooms: rooms.size, players: [...rooms.values()].reduce((n, r) => n + r.slots.filter(Boolean).length, 0) }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

let nextId = 1;
const rooms = new Map();      // roomId -> { slots:[a,b], hostId }
const queue = [];             // waiting sockets
const byId = new Map();

function send(ws, obj) {
  if (ws && ws.readyState === 1) {
    try { ws.send(JSON.stringify(obj)); } catch (_) {}
  }
}
function makeId() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

function matchQueue() {
  while (queue.length >= 2) {
    const a = queue.shift();
    const b = queue.shift();
    if (!a || !b || a.readyState !== 1 || b.readyState !== 1) continue;
    const id = makeId();
    const room = { id, slots: [a, b], hostId: a.pid };
    a.room = id; b.room = id;
    rooms.set(id, room);
    send(a, { t: 'matched', room: id, host: true, you: 0 });
    send(b, { t: 'matched', room: id, host: false, you: 1 });
  }
}

wss.on('connection', (ws) => {
  ws.pid = nextId++;
  ws.room = null;
  byId.set(ws.pid, ws);
  send(ws, { t: 'hello', pid: ws.pid });

  ws.on('message', (buf) => {
    let m;
    try { m = JSON.parse(buf.toString()); } catch (_) { return; }

    if (m.t === 'queue') {
      if (ws.room) return;
      if (!queue.includes(ws)) queue.push(ws);
      send(ws, { t: 'queued', size: queue.length });
      matchQueue();
      return;
    }

    if (m.t === 'leave') {
      const i = queue.indexOf(ws);
      if (i >= 0) queue.splice(i, 1);
      leaveRoom(ws);
      return;
    }

    if (!ws.room) return;
    const room = rooms.get(ws.room);
    if (!room) return;
    const other = room.slots.find((s) => s !== ws);
    if (!other) return;

    // relay everything else to the other player. host drives the sim, so its
    // 'state' is trusted; guest tells the host what it did.
    if (m.t === 'input' || m.t === 'move' || m.t === 'state' || m.t === 'event' || m.t === 'rematch') {
      send(other, m);
    }
  });

  ws.on('close', () => {
    const i = queue.indexOf(ws);
    if (i >= 0) queue.splice(i, 1);
    leaveRoom(ws);
    byId.delete(ws.pid);
  });
});

function leaveRoom(ws) {
  if (!ws.room) return;
  const room = rooms.get(ws.room);
  ws.room = null;
  if (!room) return;
  const other = room.slots.find((s) => s !== ws);
  rooms.delete(room.id);
  if (other) {
    other.room = null;
    send(other, { t: 'opponent_left' });
  }
}

server.listen(PORT, () => console.log('hoops online on ' + PORT));
