import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const PG_CTL = 'C:\\Program Files\\PostgreSQL\\18\\bin\\pg_ctl.exe';
const PG_ISREADY = 'C:\\Program Files\\PostgreSQL\\18\\bin\\pg_isready.exe';
const PG_PORT = 5433;
const REDIS_PORT = 6379;
const BE_PORT = 4000;
const FE_PORT = 3000;

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function waitForPort(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isPortOpen(port)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function waitForPostgresReady(timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (existsSync(PG_ISREADY)) {
      const check = spawnSync(PG_ISREADY, ['-h', '127.0.0.1', '-p', String(PG_PORT)], {
        cwd: rootDir,
        stdio: 'ignore',
      });
      if (check.status === 0) return true;
    } else if (await isPortOpen(PG_PORT)) {
      return true;
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

function prefixStream(stream, label) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.trim().length > 0) {
        console.log(`[${label}] ${line}`);
      }
    }
  });
}

async function ensurePostgres() {
  if (await isPortOpen(PG_PORT)) {
    console.log(`[DB] PostgreSQL already running on localhost:${PG_PORT}`);
    return;
  }

  const pgDataDir = path.join(rootDir, '.pgdata');
  if (!existsSync(pgDataDir) || !existsSync(PG_CTL)) {
    console.warn(
      `[DB] Local PostgreSQL cluster not found at ${pgDataDir}. Run 'pnpm infra:up' or configure wellnest-be/.env.`,
    );
    return;
  }

  const logFile = path.join(pgDataDir, 'postgres.log');
  console.log(`[DB] Starting isolated PostgreSQL cluster on localhost:${PG_PORT}...`);
  const child = spawn(PG_CTL, ['-D', pgDataDir, '-l', logFile, '-o', `-p ${PG_PORT}`, 'start'], {
    cwd: rootDir,
    detached: true,
    stdio: 'ignore',
  });
  child.unref();

  const ready = await waitForPostgresReady(25000);
  if (!ready) {
    console.error(`[DB] PostgreSQL did not listen on port ${PG_PORT} in time. Check ${logFile}`);
    process.exit(1);
  }
  console.log(`[DB] PostgreSQL ready on localhost:${PG_PORT}`);
}

async function ensureRedis() {
  if (await isPortOpen(REDIS_PORT)) {
    console.log(`[REDIS] Redis already running on localhost:${REDIS_PORT}`);
  } else {
    console.warn(
      `[REDIS] Redis is not listening on localhost:${REDIS_PORT}. API readiness will show degraded until Redis starts.`,
    );
  }
}

function ensurePackagesBuilt() {
  const contractsDist = path.join(rootDir, 'packages', 'contracts', 'dist', 'index.cjs');
  if (existsSync(contractsDist)) return;

  console.log('[BUILD] Building shared workspace packages...');
  const pnpmCmd = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
  const build = spawnSync(pnpmCmd, ['--filter', './packages/*', 'build'], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (build.status !== 0) {
    process.exit(build.status ?? 1);
  }
}

async function main() {
  if (process.argv.includes('--db-stop')) {
    const pgDataDir = path.join(rootDir, '.pgdata');
    const res = spawnSync(PG_CTL, ['-D', pgDataDir, 'stop', '-m', 'fast'], {
      cwd: rootDir,
      stdio: 'inherit',
    });
    process.exit(res.status ?? 0);
  }

  await ensurePostgres();
  if (process.argv.includes('--db-only')) {
    return;
  }

  await ensureRedis();
  ensurePackagesBuilt();

  const pnpmCmd = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
  const children = [];

  if (await isPortOpen(BE_PORT)) {
    console.log(`[BE] Backend already running at http://localhost:${BE_PORT}`);
  } else {
    console.log('[BE] Starting Wellnest backend (NestJS)...');
    const be = spawn(pnpmCmd, ['--filter', '@wellnest/be', 'dev'], {
      cwd: rootDir,
      shell: process.platform === 'win32',
    });
    prefixStream(be.stdout, 'BE');
    prefixStream(be.stderr, 'BE');
    children.push(be);
  }

  if (await isPortOpen(FE_PORT)) {
    console.log(`[FE] Web portal already running at http://localhost:${FE_PORT}`);
  } else {
    console.log('[FE] Starting Wellnest web app (Next.js)...');
    const fe = spawn(pnpmCmd, ['--filter', '@wellnest/fe', 'dev'], {
      cwd: rootDir,
      shell: process.platform === 'win32',
    });
    prefixStream(fe.stdout, 'FE');
    prefixStream(fe.stderr, 'FE');
    children.push(fe);
  }

  console.log('\n==================================================');
  console.log(' Wellnest Local Environment');
  console.log(' Web Portal     : http://localhost:3000');
  console.log(' Swagger Docs   : http://localhost:4000/docs');
  console.log(' Health Check   : http://localhost:4000/v1/health/ready');
  console.log(' Mobile (Expo)  : pnpm dev:mobile');
  console.log('==================================================\n');

  if (children.length === 0) {
    console.log('All services are already running in the background.');
    return;
  }

  const shutdown = () => {
    for (const child of children) {
      child.kill('SIGTERM');
    }
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

void main();
