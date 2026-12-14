import cors from 'cors';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { Server } from 'socket.io';
import { LanRoomManager } from './game/LanRoomManager';
import {
  getLanIPv4Address,
  getLanIPv4Candidates,
  printLanStartupBanner,
} from './utils/network';

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(cors());
app.use(express.json());

// Resolve paths cleanly whether running via tsx (src/) or compiled tsc (dist/server/src/)
function resolveRepoRoot(): string {
  const candidates = [
    path.resolve(__dirname, '../../..'),
    path.resolve(__dirname, '../..'),
    process.cwd(),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'version.json'))) {
      return dir;
    }
  }
  return process.cwd();
}

const repoRoot = resolveRepoRoot();
const clientDistDir = path.join(repoRoot, 'client', 'dist');
const versionJsonPath = path.join(repoRoot, 'version.json');

const lanIp = getLanIPv4Address();

function readAppVersion(): string {
  try {
    const raw = fs.readFileSync(versionJsonPath, 'utf-8');
    const parsed = JSON.parse(raw) as { version?: string };
    return parsed.version ?? '1.0.0';
  } catch {
    return '1.0.0';
  }
}

app.get('/version.json', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  if (fs.existsSync(versionJsonPath)) {
    res.sendFile(versionJsonPath);
  } else {
    res.json({ version: '1.0.0' });
  }
});

app.get('/api/lan-info', (_req, res) => {
  const currentIp = getLanIPv4Address();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ip: currentIp,
    port: PORT,
    url: `http://${currentIp}:${PORT}`,
    candidates: getLanIPv4Candidates(),
    version: readAppVersion(),
  });
});

if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/socket.io') || req.path.startsWith('/api/')) {
      return next();
    }
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res
      .status(200)
      .send(
        '<h1>Winding Works Server Running</h1><p>Build the client with <code>npm run build</code> to serve the 3D WebGL client.</p>'
      );
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const roomManager = new LanRoomManager(io, PORT);

io.on('connection', (socket) => {
  roomManager.registerSocket(socket);
});

server.listen(PORT, '0.0.0.0', () => {
  printLanStartupBanner(lanIp, PORT);
});
