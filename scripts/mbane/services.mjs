import { spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import { createServer } from 'node:net';
import assert from 'node:assert/strict';
import { api, url, web, front, build, server, runner, session, node, read, run, verifyRunner, identity } from './common.mjs';

const log = (id, name) => join(build, 'logs', id, name);
function launch(id, name, args, cwd, detached = false) {
  const fd = openSync(log(id, name + '.log'), 'a');
  try {
    return spawn(node, args, { cwd, detached, windowsHide: true, stdio: ['ignore',fd,fd] });
  } finally { closeSync(fd); }
}
async function available(port) {
  const probe = createServer();
  await new Promise((resolve, reject) => probe.once('error', reject).listen(port, '127.0.0.1', resolve));
  await new Promise(resolve => probe.close(resolve));
}
const state = () => existsSync(session) && JSON.parse(read(session));
const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function stop() {
  const entry = state();
  if (!entry) return;
  const { id, pid } = entry;
  if (!alive(pid)) {
    rmSync(session, { force: true });
    console.log('Session expirée, aucun signal envoyé.');
    return;
  }
  writeFileSync(log(id, 'stop'), '');
  for (let i = 0; i < 300; i++) {
    if (state()?.id !== id) return;
    await pause(100);
  }
  throw Error('Arrêt non confirmé, consulter ' + log(id, 'session.log'));
}
async function ready() {
  for (const address of [api + '/api/v1/health', api + '/api/v2/guiers-atelier/status',
    'http://127.0.0.1:4420/api/v1/health', url]) {
    const response = await fetch(address, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw Error(address + ' HTTP ' + response.status);
    if (address.endsWith('/health')) {
      const health = await response.json();
      assert.ok(health.status === 'ok' && health.runner.available);
    } else await response.arrayBuffer();
  }
}
async function supervise(id) {
  const children = [];
  let stopping = false;
  const signal = () => { stopping = true; };
  process.on('SIGINT', signal);
  process.on('SIGTERM', signal);
  const apiStop = log(id, 'api.stop');
  try {
    writeFileSync(session, JSON.stringify({ id, pid: process.pid }), { flag: 'wx' });
    process.env.GUIERS_API_STOP_FILE = apiStop;
    children.push(launch(id, 'api', [server], web));
    children.push(launch(id, 'web', ['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','4420'], front));
    for (const child of children) {
      child.once('error', error => { console.error(error); signal(); });
      child.once('exit', signal);
    }
    while (!stopping && !existsSync(log(id, 'stop'))) await pause(250);
  } finally {
    writeFileSync(apiStop, '');
    children[1]?.kill('SIGTERM');
    const active = child => child.exitCode === null && child.signalCode === null;
    for (let i = 0; i < 200 && children.some(active); i++) await pause(100);
    for (const child of children) if (active(child)) child.kill('SIGKILL');
    if (state()?.id === id) rmSync(session);
  }
}
async function start() {
  if (state() && !alive(state().pid)) await stop();
  if (state()) {
    await ready();
    console.log('Déjà en service', url, log(state().id, ''));
    return;
  }
  for (const port of [4420,4421]) await available(port);
  const file = join(build, 'installation.json');
  if (!existsSync(file)) throw Error('Exécuter scripts/setup avant de démarrer.');
  const info = JSON.parse(read(file));
  for (const [key, value] of Object.entries(identity())) assert.equal(info[key], value, key + ' modifié, relancer setup');
  verifyRunner();
  Object.assign(process.env, { GUIERS_BUILD_COMMIT: info.commit, GUIERS_BUILD_DIRTY: info.dirty ? '1' : '0',
    GUIERS_BUILD_ENVIRONMENT: info.environment, GUIERS_CONTRACTS_SHA256: info.contracts });
  const id = randomUUID();
  mkdirSync(log(id, ''), { recursive: true });
  console.log('Journaux', log(id, ''));
  const child = launch(id, 'session', [import.meta.filename, 'supervise', id], process.cwd(), true);
  child.unref();
  const deadline = Date.now() + 90000;
  try {
    while (true) {
      if (!alive(child.pid)) throw Error('Processus arrêté, voir les journaux');
      try { await ready(); break; }
      catch (error) {
        if (Date.now() > deadline) throw error;
        await pause(500);
      }
    }
    assert.equal(state().id, id);
    run(node, ['scripts/guiers/verifier-mbane.mjs', runner, api, log(id, 'temoin.json')]);
    console.log(url, '\nAPI', api + '/api/v1/health');
  } catch (error) {
    if (state()?.id === id) await stop();
    throw error;
  }
}
switch (process.argv[2]) {
  case 'start': await start(); break;
  case 'stop': await stop(); break;
  case 'supervise': await supervise(process.argv[3]); break;
  default: throw Error('start | stop');
}
