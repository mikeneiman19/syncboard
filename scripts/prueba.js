import WebSocket from 'ws';
import { randomUUID } from 'node:crypto';

const connect = (user) => new Promise((resolve, reject) => {
  const socket = new WebSocket('ws://localhost:3000');
  socket.on('error', reject);
  socket.on('open', () => {
    socket.once('message', () => resolve(socket));
    socket.send(JSON.stringify({ type: 'join', room: 'ABC123', user }));
  });
});

const ana = await connect('Ana');
const luis = await connect('Luis');
const id = randomUUID();

luis.on('message', (data) => {
  const msg = JSON.parse(data);
  if (msg.type === 'state' && msg.state.elements[id]) {
    console.log('✅ Luis recibió la nota de Ana:', msg.state.elements[id].text);
    ana.close();
    luis.close();
  }
});

ana.send(JSON.stringify({
  type: 'operation',
  requestId: randomUUID(),
  operation: { type: 'create', id, x: 10, y: 20, text: 'Hola Luis' },
}));