// Drone Park multiplayer server.
// The game runs in each browser. This server passes messages between players,
// picks a "host" (the player who has been connected longest) who runs the bots
// and decides when buildings fall, and hands that job to someone else if the host leaves.

const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 16;

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e6, pingInterval: 10000, pingTimeout: 20000 });

// three.js comes from node_modules so the game does not depend on an outside website
app.get('/three.min.js', (req, res) => {
  res.set('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(__dirname, 'node_modules', 'three', 'build', 'three.min.js'));
});
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => res.send('ok'));

let nextId = 1;
const clients = new Map(); // cid -> { socket, name, joinedAt, order }
let hostId = null;

function pickHost() {
  let best = null;
  for (const [cid, c] of clients) if (!best || c.order < clients.get(best).order) best = cid;
  return best;
}
function cleanName(s) {
  s = String(s || '').replace(/[^A-Za-z0-9_ ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return s.length >= 3 ? s : 'Player' + Math.floor(Math.random() * 900 + 100);
}
function uniqueName(want, selfId) {
  const taken = new Set();
  for (const [cid, c] of clients) if (cid !== selfId && c.name) taken.add(c.name.toLowerCase());
  let n = want, i = 2;
  while (taken.has(n.toLowerCase())) n = (want.slice(0, 13) + i++);
  return n;
}
const okObj = (v) => v && typeof v === 'object';

io.on('connection', (socket) => {
  if (clients.size >= MAX_PLAYERS) {
    socket.emit('full', MAX_PLAYERS);
    socket.disconnect(true);
    return;
  }
  const cid = 'c' + (nextId++).toString(36);
  const me = { socket, name: null, order: nextId };
  clients.set(cid, me);
  if (!hostId || !clients.has(hostId)) hostId = cid;

  const peers = [];
  for (const [id, c] of clients) if (id !== cid && c.name) peers.push({ cid: id, name: c.name });
  socket.emit('hello', { cid, host: hostId, peers });
  // the host sends the newcomer the current state of the buildings
  if (hostId !== cid) clients.get(hostId).socket.emit('needSync', cid);

  socket.on('join', (d) => {
    if (!okObj(d)) return;
    const first = !me.name;
    const name = uniqueName(cleanName(d.name), cid);
    me.name = name;
    socket.emit('named', name);
    if (first) socket.broadcast.emit('pjoin', { cid, name });
  });

  // fighter state, prop state and actions are relayed to everyone else
  socket.on('s', (d) => { if (Array.isArray(d)) socket.broadcast.emit('s', cid, d); });
  socket.on('p', (d) => { if (Array.isArray(d)) socket.broadcast.emit('p', cid, d); });
  socket.on('a', (d) => { if (okObj(d)) socket.broadcast.emit('a', cid, d); });
  socket.on('e', (d) => {
    if (!okObj(d)) return;
    if (d.t === 'chat' && typeof d.m === 'string') d.m = d.m.slice(0, 80);
    socket.broadcast.emit('e', cid, d);
  });
  // a message for one player only
  socket.on('eto', (to, d) => {
    if (!okObj(d)) return;
    const c = clients.get(to);
    if (c) c.socket.emit('e', cid, d);
  });
  // a message for the host only
  socket.on('eh', (d) => {
    if (!okObj(d)) return;
    const h = clients.get(hostId);
    if (h && hostId !== cid) h.socket.emit('e', cid, d);
  });
  // whoever touched an object last simulates it. Claims go out in one order to everyone
  // (including the sender) so all players agree on who owns what.
  socket.on('claim', (nid) => { if (typeof nid === 'string' && nid.length < 40) io.emit('claim', nid, cid); });

  socket.on('disconnect', () => {
    clients.delete(cid);
    io.emit('pleave', { cid, name: me.name, wasHost: hostId === cid });
    if (hostId === cid) {
      hostId = pickHost();
      if (hostId) io.emit('host', hostId);
    }
  });
});

server.listen(PORT, () => console.log('Drone Park is running on port ' + PORT));
