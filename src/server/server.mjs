import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { toString as qrToString } from 'qrcode';
import { WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_PAYLOAD = 16 * 1024;
const RATE_LIMIT = 40;
const TOKEN_TTL = 10 * 60 * 1000;

const tokens = new Map(); // token -> { createdAt, paired, phone, desktop }
const rate = new Map();

function lanUrls() {
  const urls = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    if (name.startsWith('lo') || !addrs) continue;
    for (const addr of addrs) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      urls.push({ ip: addr.address, url: `http://${addr.address}:${PORT}` });
    }
  }
  const score = (ip) => {
    if (ip.startsWith('10.')) return 0;
    if (ip.startsWith('172.')) return 1;
    if (ip.startsWith('192.168.')) return 2;
    if (ip.startsWith('169.254.')) return 5;
    return 3;
  };
  return urls.sort((a, b) => score(a.ip) - score(b.ip));
}

function newToken() {
  const token = crypto.randomBytes(16).toString('hex');
  tokens.set(token, { createdAt: Date.now(), paired: false, phone: null, desktop: null });
  return token;
}

function validToken(token) {
  const entry = tokens.get(token);
  if (!entry) return null;
  if (Date.now() - entry.createdAt > TOKEN_TTL) {
    tokens.delete(token);
    return null;
  }
  return entry;
}

function send(ws, payload) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(payload));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
  if (req.method === 'OPTIONS') {
    res.writeHead(204, cors);
    res.end();
    return;
  }
  const json = (status, payload) => {
    res.writeHead(status, { ...cors, 'Content-Type': 'application/json' });
    res.end(JSON.stringify(payload));
  };

  if (url.pathname === '/api/info') {
    return json(200, { port: PORT, lanUrls: lanUrls() });
  }
  if (url.pathname === '/api/pair/new' && req.method === 'POST') {
    const token = newToken();
    return json(200, { token, expiresIn: TOKEN_TTL / 1000 });
  }
  if (url.pathname === '/api/pair/status') {
    const entry = validToken(url.searchParams.get('token') ?? '');
    return json(200, { paired: Boolean(entry?.paired), controllerConnected: Boolean(entry?.phone) });
  }
  if (url.pathname === '/api/qr.svg') {
    const target = url.searchParams.get('url') ?? '';
    if (!target) return json(400, { error: 'missing url' });
    qrToString(target, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 260,
      color: { dark: '#2b241c', light: '#ffffff' },
    })
      .then((svg) => {
        res.writeHead(200, { ...cors, 'Content-Type': 'image/svg+xml' });
        res.end(svg);
      })
      .catch((error) => {
        console.error('QR generation failed', error);
        json(500, { error: 'qr failed' });
      });
    return;
  }
  if (url.pathname === '/controller' || url.pathname === '/') {
    const file = url.pathname === '/' ? '/controller' : url.pathname;
    const target = path.join(PUBLIC_DIR, file + '.html');
    if (fs.existsSync(target)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fs.readFileSync(target));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><title>KOST LIFE controller</title><p>Controller page not built.</p>');
    return;
  }
  if (url.pathname.startsWith('/assets/') || url.pathname.endsWith('.css') || url.pathname.endsWith('.js')) {
    const target = path.join(PUBLIC_DIR, url.pathname.slice(1));
    if (fs.existsSync(target) && fs.statSync(target).isFile()) {
      const ext = path.extname(target);
      const type = ext === '.css' ? 'text/css' : ext === '.js' ? 'text/javascript' : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type });
      res.end(fs.readFileSync(target));
      return;
    }
  }
  json(404, { error: 'not found' });
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_PAYLOAD });
wss.on('connection', (socket, request) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const token = url.searchParams.get('token') ?? '';
  const role = url.searchParams.get('role') ?? '';
  const entry = validToken(token);
  if (!entry || (role !== 'desktop' && role !== 'phone')) {
    socket.close(4401, 'invalid token');
    return;
  }
  let clientRate = 0;
  let clientWindow = Date.now();
  socket.isAlive = true;
  const hello = () => {
    send(socket, { type: 'hello-ok', role });
    if (role === 'desktop') {
      entry.desktop = socket;
      if (entry.phone) send(socket, { type: 'phone-connected' });
    } else {
      entry.phone = socket;
      entry.paired = true;
      if (entry.desktop) send(entry.desktop, { type: 'phone-connected' });
      send(socket, { type: 'desktop-connected' });
    }
  };
  socket.on('message', (raw) => {
    let message;
    try {
      message = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (message.type === 'hello') {
      if (role !== (message.role ?? role)) return;
      hello();
      return;
    }
    if (message.type === 'input') {
      if (role !== 'phone') return;
      const now = Date.now();
      if (now - clientWindow > 1000) {
        clientWindow = now;
        clientRate = 0;
      }
      clientRate += 1;
      if (clientRate > RATE_LIMIT) return;
      const state = message.state ?? {};
      const move = state.move ?? { x: 0, y: 0 };
      const buttons = state.buttons ?? {};
      const validMove = Number.isFinite(move.x) && Number.isFinite(move.y) && Math.abs(move.x) <= 1.5 && Math.abs(move.y) <= 1.5;
      if (!validMove) return;
      const validButtons = ['A', 'B', 'X', 'Y', 'RUN', 'MAP'].filter((key) => typeof buttons[key] === 'boolean');
      if (entry.desktop) {
        send(entry.desktop, {
          type: 'input',
          state: {
            move: { x: Math.max(-1, Math.min(1, move.x)), y: Math.max(-1, Math.min(1, move.y)) },
            buttons: Object.fromEntries(validButtons.map((key) => [key, buttons[key]])),
            timestamp: Date.now(),
          },
        });
      }
      return;
    }
    if (message.type === 'state' && role === 'desktop') {
      if (entry.phone) send(entry.phone, { type: 'state', paused: Boolean(message.paused) });
    }
  });
  socket.on('close', () => {
    if (role === 'desktop') entry.desktop = null;
    if (role === 'phone') {
      entry.phone = null;
      entry.paired = false;
      if (entry.desktop) send(entry.desktop, { type: 'phone-disconnected' });
    }
  });
  socket.on('error', () => socket.close());
});

server.listen(PORT, HOST, () => {
  console.log(`KOST LIFE controller server listening on http://${HOST}:${PORT}`);
  for (const url of lanUrls()) console.log(`  LAN: ${url.url}`);
});
