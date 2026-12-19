#!/usr/bin/env node

const { execSync, spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
const { createInterface } = require('node:readline');

const backend = path.join(__dirname, 'backend-nest');
const frontend = path.join(__dirname, 'frontend');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function checkEnvironment() {
  const env = path.join(backend, '.env');
  if (!fs.existsSync(env) && !process.env.DATABASE_URL) {
    fs.copyFileSync(path.join(backend, '.env.example'), env, fs.constants.COPYFILE_EXCL);
    console.log('Created backend-nest/.env from the development template.');
  }

  const local = fs.existsSync(env) ? parseEnv(fs.readFileSync(env, 'utf8')) : {};
  if (!(process.env.DATABASE_URL ?? local.DATABASE_URL)?.trim()) {
    console.error('Set DATABASE_URL in backend-nest/.env or your shell, then run node run.js again.');
    process.exit(1);
  }
}

function installIfMissing(cwd) {
  if (fs.existsSync(path.join(cwd, 'node_modules'))) return;
  console.log('Installing dependencies in ' + path.basename(cwd));
  execSync(npm + ' ci', { cwd, stdio: 'inherit' });
}

function start(cwd, script) {
  const name = path.basename(cwd);
  const child = spawn(npm + ' run ' + script, {
    cwd,
    shell: true,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  for (const stream of [child.stdout, child.stderr]) {
    const output = stream === child.stderr ? process.stderr : process.stdout;
    createInterface({ input: stream }).on('line', line => {
      output.write('[' + name + '] ' + line + '\n');
    });
  }
  child.on('error', error => {
    console.error('Failed to start ' + name, error);
    shutdown(1);
  });
  child.on('exit', code => shutdown(code ?? 1));
  return child;
}

function shutdown(code) {
  if (stopping) return;
  stopping = true;
  for (const child of servers) {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) continue;
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(child.pid), '/f', '/t'], { stdio: 'ignore' });
    } else {
      // Terminate the shell, npm and the dev server in the same process group.
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch (error) {
        if (error.code !== 'ESRCH') throw error;
      }
    }
  }
  process.exitCode = code;
}

checkEnvironment();
installIfMissing(backend);
installIfMissing(frontend);

let stopping = false;
const servers = [start(backend, 'start:dev'), start(frontend, 'dev')];
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
