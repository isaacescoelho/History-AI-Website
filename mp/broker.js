// Local MQTT-over-WebSocket broker for multiplayer tests
const { Aedes } = require('aedes');
const http = require('http');
const { WebSocketServer, createWebSocketStream } = require('ws');
(async () => {
  const aedes = await Aedes.createBroker();
  const server = http.createServer();
  const wss = new WebSocketServer({ server });
  wss.on('connection', ws => aedes.handle(createWebSocketStream(ws)));
  let n = 0;
  aedes.on('publish', (p, c) => { if (c) n++; });
  aedes.on('clientDisconnect', c => console.log('disconnect', c && c.id));
  setInterval(() => { if (n) { console.log('msgs', n); n = 0; } }, 5000);
  server.listen(9001, '127.0.0.1', () => console.log('broker on ws://127.0.0.1:9001'));
})();
