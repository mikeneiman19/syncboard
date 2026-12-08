import { createServer } from 'node:http';
import express from 'express';
import { WebSocketServer } from 'ws';
import { Subject, Subscription, interval, filter, map, scan, groupBy, mergeMap, throttleTime, debounceTime } from 'rxjs';
import { initialState, applyOperation } from './core/board.js';
import { isRoomCode, isUserName, isCursor } from './core/validation.js';

const app = express();
app.use(express.static('public'));
const server = createServer(app);
const wss = new WebSocketServer({ server, maxPayload: 4096 });

const rooms = new Map();
const events$ = new Subject(); // por aquí pasan todos los mensajes
const subscriptions = new Subscription(); // para liberarlas al apagar

const send = (socket, data) => {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(data));
};
const broadcast = (room, data) => room.clients.forEach((client) => send(client, data));
const sendUsers = (room) =>
  broadcast(room, { type: 'users', users: [...room.clients].map((c) => c.session.user) });

const ofType = (type) => events$.pipe(filter((e) => e.msg.type === type));
// Si un mensaje causa un error, el servidor no se cae
const safe = (fn) => (event) => {
  try { fn(event); } catch (error) { console.error(error.message); }
};
const consume = (source$, fn) => subscriptions.add(source$.subscribe(safe(fn)));

// Entrar a una sala (si no existe, se crea)
consume(ofType('join'), ({ socket, msg }) => {
  if (socket.session || !isRoomCode(msg.room) || !isUserName(msg.user)) {
    return send(socket, { type: 'error', error: 'No se pudo entrar a la sala' });
  }
  if (!rooms.has(msg.room)) rooms.set(msg.room, { state: initialState, clients: new Set() });
  const room = rooms.get(msg.room);
  socket.session = { user: msg.user, room };
  room.clients.add(socket);
  send(socket, { type: 'state', state: room.state });
  sendUsers(room);
});

// Consumidor 1: sincronización
consume(ofType('operation'), ({ socket, msg }) => {
  if (!socket.session) return;
  const { user, room } = socket.session;
  const result = applyOperation(room.state, msg.operation, { user, at: Date.now() });
  if (!result.ok) {
    return send(socket, { type: 'error', requestId: msg.requestId, error: result.error });
  }
  room.state = result.state;
  send(socket, { type: 'ack', requestId: msg.requestId, version: result.state.version });
  broadcast(room, { type: 'state', state: room.state });
});

// Consumidor 2: métricas
consume(
  ofType('operation').pipe(map(() => 1), scan((total, one) => total + one, 0)),
  (total) => console.log('Operaciones recibidas:', total),
);

// Cursores: máximo uno cada 50 ms por usuario
consume(
  ofType('cursor').pipe(
    filter((e) => isCursor(e.msg)),
    groupBy((e) => e.socket, { duration: (group$) => group$.pipe(debounceTime(30000)) }),
    mergeMap((group$) => group$.pipe(throttleTime(50))),
  ),
  ({ socket, msg }) => {
    if (!socket.session) return;
    const { user, room } = socket.session;
    broadcast(room, { type: 'cursor', user, x: msg.x, y: msg.y });
  },
);

// Salir de la sala
consume(ofType('leave'), ({ socket }) => {
  if (!socket.session) return;
  const { room } = socket.session;
  room.clients.delete(socket);
  delete socket.session;
  sendUsers(room);
});

// Cada 15 s se cierran las conexiones que ya no responden
consume(interval(15000), () => {
  wss.clients.forEach((socket) => {
    if (!socket.alive) return socket.terminate();
    socket.alive = false;
    socket.ping();
  });
});

wss.on('connection', (socket) => {
  socket.alive = true;
  socket.on('pong', () => { socket.alive = true; });
  socket.on('message', (data) => {
    try {
      const msg = JSON.parse(data);
      if (msg) events$.next({ socket, msg });
    } catch {
      send(socket, { type: 'error', error: 'Mensaje inválido' });
    }
  });
  socket.on('close', () => events$.next({ socket, msg: { type: 'leave' } }));
  socket.on('error', (error) => console.error(error.message));
});

// Al presionar Ctrl + C se liberan las suscripciones
process.once('SIGINT', () => {
  subscriptions.unsubscribe();
  wss.clients.forEach((socket) => socket.terminate());
  wss.close();
  server.close();
  server.closeAllConnections();
  console.log('Servidor apagado');
});

server.listen(3001, () => console.log('Servidor en http://localhost:3001'));