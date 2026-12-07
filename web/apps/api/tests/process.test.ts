import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { buildApp } from '../src/app.js';
import { readConfig, type Config } from '../src/config/index.js';
import { ProcessEngine } from '../src/services/engine.js';
import { EngineSlots } from '../src/services/engine-slots.js';
import { checkLocalRunner, localGenericGraphProbe, localGraph6dProbe } from '../src/services/runner-preflight.js';
import { ApiError } from '../../../packages/contracts/index.js';
import { reference } from './fixtures.js';
import { wrapperAffine } from './wrapper-fixtures.js';

function fixture(mode: string, overrides: Partial<Config> = {}) {
  const children: ChildProcessWithoutNullStreams[]=[];
  const outputs: string[]=[];
  const engine=new ProcessEngine({...readConfig(),timeoutMs:2000,...overrides},(_exe,args)=>{
    const child=spawn(process.execPath,[fileURLToPath(new URL('./mock-runner.js',import.meta.url)),mode,...args],{shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});
    const i=children.length;outputs.push('');child.stdout.on('data', (chunk: Buffer) => { outputs[i] += chunk.toString('utf8'); });
    children.push(child);return child;
  });
  return {engine,children,outputs};
}
const errorCode=(code:string)=>(error:unknown)=>error instanceof ApiError && error.code===code;
test('real process launch failure',async()=>{
  const e=new ProcessEngine({...readConfig(),runnerPath:fileURLToPath(new URL('./missing.exe',import.meta.url))});
  try{await assert.rejects(e.run(reference()),errorCode('ENGINE_UNAVAILABLE'));}finally{await e.close();}
});
for(const [mode,code] of [['invalid','RUNNER_PROTOCOL_ERROR'],['success-on-failure','RUNNER_PROTOCOL_ERROR'],['failure-on-success','RUNNER_PROTOCOL_ERROR'],['failure','EXECUTION_ERROR'],['stdout','OUTPUT_LIMIT'],['stderr','OUTPUT_LIMIT']] as const) {
  test(`fixture process: ${mode}`,async()=>{
    const {engine}=fixture(mode,{maxStdoutBytes:1024,maxStderrBytes:1024});
    try{await assert.rejects(engine.run(reference()),errorCode(code));}finally{await engine.close();}
  });
}
test('timeout kills and reaps fixture process',async()=>{
  const {engine,children}=fixture('hang',{timeoutMs:100});
  try {await assert.rejects(engine.run(reference()),errorCode('ENGINE_TIMEOUT'));assert.ok(children[0]!.exitCode!==null || children[0]!.signalCode!==null);}finally{await engine.close();}
});
test('cancellation, concurrency and slot reuse after process close',async()=>{
  const {engine,children}=fixture('hang',{maxConcurrent:1});const abort=new AbortController();
  const pending=assert.rejects(engine.run(reference(),abort.signal),errorCode('CANCELLED'));
  await assert.rejects(engine.run(reference()),errorCode('ENGINE_BUSY'));
  abort.abort(); await pending;
  assert.ok(children[0]!.exitCode!==null || children[0]!.signalCode!==null);
  const next=new AbortController();const again=assert.rejects(engine.run(reference(),next.signal),errorCode('CANCELLED'));next.abort();await again;
  await engine.close();await assert.rejects(engine.describe(),errorCode('ENGINE_UNAVAILABLE'));
});
test('server shutdown reaps children',async()=>{
  const {engine,children}=fixture('hang');
  const running=engine.run(reference()).catch(()=>{});await engine.close();await running;
  assert.ok(children[0]!.exitCode!==null || children[0]!.signalCode!==null);
  assert.equal(engine.status().occupied, 0);
});

test('ecological queue waits for interactive release, removes cancellations and advances in order', async () => {
  const slots = new EngineSlots(1);
  const interactive = slots.openInteractive(1024);
  interactive.interactiveState = () => 'waiting';
  const abort = new AbortController();
  const queue = { waitMs: 1000 };
  const cancelled = assert.rejects(slots.run('cancelled', 1024, async () => assert.fail(), abort.signal, queue),
    errorCode('CANCELLED'));
  assert.equal(slots.status().activeSimulations, 0);
  assert.equal(slots.status().waitingSessions, 1);
  assert.equal(slots.status().queued, 1);
  await assert.rejects(slots.run('overflow', 1024, async () => assert.fail(), undefined, queue),
    (error: unknown) => errorCode('ENGINE_BUSY')(error) && (error as Error).message.includes('Places occupées : 1/1'));
  abort.abort();
  await cancelled;
  const order: string[] = [];
  let finish!: () => void;
  const running = new Promise<void>(resolve => { finish = resolve; });
  const first = slots.run('first', 1024, async () => { order.push('first'); await running; },
    undefined, queue);
  slots.release(interactive);
  const second = slots.run('second', 1024, async () => { order.push('second'); }, undefined, queue);
  assert.deepEqual(order, ['first']);
  finish();
  await Promise.all([first, second]);
  assert.deepEqual(order, ['first', 'second']);
  assert.equal(slots.status().occupied, 0);
  assert.equal(slots.status().queued, 0);
  slots.close();
});

test('ecological queue releases expired requests and rejects pending requests at shutdown', async () => {
  const slots = new EngineSlots(1);
  const held = slots.openInteractive(1024);
  await assert.rejects(slots.run('expiry', 1024, async () => assert.fail(), undefined, { waitMs: 25 }),
    errorCode('ENGINE_BUSY'));
  assert.equal(slots.status().queued, 0);
  const queued = assert.rejects(slots.run('stop', 1024, async () => assert.fail(), undefined, { waitMs: 1000 }),
    errorCode('ENGINE_UNAVAILABLE'));
  slots.close();
  slots.release(held);
  await queued;
  assert.equal(slots.status().occupied, 0);
  assert.equal(slots.status().queued, 0);
});
for (const [mode, code] of [['catalog-mismatch', 'RUNNER_INCOMPATIBLE'], ['capabilities-mismatch', 'RUNNER_INCOMPATIBLE'], ['malformed-v3', 'RUNNER_PROTOCOL_ERROR'], ['legacy-v3', 'RUNNER_PROTOCOL_ERROR'], ['v3-error', 'INVALID_FACTOR']] as const) {
  test(`v3 process boundary: ${mode}`, async () => {
    const { engine, children } = fixture(mode, { timeoutMs: 5000 });
    try { await assert.rejects(engine.run(wrapperAffine()), errorCode(code)); assert.ok(children.every(c => c.exitCode !== null || c.signalCode !== null)); }
    finally { await engine.close(); }
  });
}
test('synchronous launch failure is an unavailable engine', async () => {
  const engine = new ProcessEngine(readConfig(), () => { throw new Error('fixture spawn failure'); });
  try { await assert.rejects(engine.run(reference()), errorCode('ENGINE_UNAVAILABLE')); } finally { await engine.close(); }
});
test('local startup rejects an older runner despite its matching catalogue and general capabilities', async () => {
  const { engine, children } = fixture('graph6d-error:INVALID_ARGUMENT', { timeoutMs: 10000 });
  try {
    await assert.rejects(checkLocalRunner(engine), errorCode('RUNNER_INCOMPATIBLE'));
    assert.deepEqual(children.map(child => child.exitCode), [0, 0, 2]);
  } finally { await engine.close(); }
});

test('generic graph exposes the computation limit independently of the response budget', async () => {
  const { engine } = fixture('generic-error:COMPUTATION_LIMIT', { timeoutMs: 10000 });
  const app = buildApp(readConfig(), engine);
  try {
    const response = await app.inject({ method: 'POST', url: '/api/v1/graph-generic/run', payload: localGenericGraphProbe });
    assert.equal(response.statusCode, 422);
    assert.equal(response.json().error.code, 'COMPUTATION_LIMIT');
    assert.doesNotMatch(response.body, /D:\/private|fixture stderr/);
  } finally { await app.close(); }
});

test('generic graph cancellation terminates the native process on a real HTTP disconnect', async () => {
  const config = readConfig();
  const { engine, children } = fixture('hang', { timeoutMs: 10000, maxConcurrent: 1 });
  const app = buildApp(config, engine);
  try {
    const url = await app.listen({ host: '127.0.0.1', port: 0 });
    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const pending = assert.rejects(fetch(url + '/api/v1/graph-generic/run', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(localGenericGraphProbe), signal: controller.signal,
      }), { name: 'AbortError' });
      const until = Date.now() + 5000;
      while (!children[attempt] && Date.now() < until) await new Promise(resolve => setTimeout(resolve, 10));
      const child = children[attempt];
      assert.ok(child, 'The request should start one native invocation');
      const closed = new Promise<void>(resolve => child.once('close', () => resolve()));
      controller.abort();
      await pending;
      await closed;
      assert.ok(child.signalCode || child.exitCode !== null);
    }
  } finally { await app.close(); }
});

for (const [mode, code, status, exitCode] of [
  ['graph6d-error:INVALID_ARGUMENT', 'RUNNER_INCOMPATIBLE', 502, 2],
  ['graph6d-error:INVALID_MODEL', 'INVALID_MODEL', 400, 2],
  ['graph6d-error:NATIVE_PROJECT_NOT_FOUND', 'NATIVE_PROJECT_NOT_FOUND', 502, 2],
  ['graph6d-error:NATIVE_PROJECT_LOAD_ERROR', 'NATIVE_PROJECT_LOAD_ERROR', 502, 2],
  ['graph6d-error:INITIALIZATION_ERROR', 'INITIALIZATION_ERROR', 502, 2],
  ['graph6d-error:EXECUTION_ERROR', 'EXECUTION_ERROR', 502, 2],
  ['graph6d-error:LIMIT_EXCEEDED', 'OUTPUT_LIMIT', 502, 2],
  ['invalid', 'RUNNER_PROTOCOL_ERROR', 502, 0],
  ['legacy-v3', 'RUNNER_PROTOCOL_ERROR', 502, 0],
  ['stderr', 'OUTPUT_LIMIT', 502, null],
] as const) {
  test(`configured 6D reports ${code} for ${mode} and keeps diagnostics server-side`, async () => {
    const config = { ...readConfig(), maxStderrBytes: 8192, timeoutMs: 10000 };
    const { engine } = fixture(mode, config);
    let logs = '';
    const stream = new Writable({ write(chunk, _encoding, done) { logs += chunk.toString(); done(); } });
    const app = buildApp(config, engine, { stream, level: 'error' });
    try {
      const response = await app.inject({ method: 'POST', url: '/api/v2/graph6d/run', payload: localGraph6dProbe });
      assert.equal(response.statusCode, status, response.body);
      const body = response.json();
      assert.equal(body.error.code, code);
      assert.ok(!response.body.includes(config.runnerPath));
      assert.doesNotMatch(response.body, /D:\/private|fixture stderr/);
      const diagnostic = JSON.parse(logs);
      assert.equal(diagnostic.requestId, body.requestId);
      assert.equal(diagnostic.runnerPath, config.runnerPath);
      assert.equal(diagnostic.command, '--graph6d-configured');
      if (exitCode !== null) assert.equal(diagnostic.exitCode, exitCode);
      if (mode.startsWith('graph6d-error:')) {
        assert.equal(diagnostic.nativeCode, mode.split(':')[1]);
        assert.match(diagnostic.nativeMessage, /Only --describe|D:\/private/);
        assert.equal(diagnostic.engineCode, 8);
        assert.match(diagnostic.stderr, /fixture stderr/);
      }
      if (mode === 'stderr') assert.equal(diagnostic.stderr.length, 4096);
    } finally { await app.close(); }
  });
}
test('v3 forwards the complete document with all effective limits and leaves input intact', async () => {
  const config=readConfig();
  const { engine, outputs }=fixture('capture-v3', { timeoutMs:5000, engineLimits:{ ...config.engineLimits, maxRunCalls:100 }, maxDepth:4, maxInstances:256,
    wrapperLimits:{ maxWrappers:6, maxScenarios:16, maxTotalScenarios:50, maxTotalModels:4000, maxTotalConnections:16000, maxInternalPoints:100000, maxResultEvents:100, maxTrajectoryPoints:20000 } });
  const m=wrapperAffine();m.limits={ maxRunCalls:50, maxDepth:3, maxInstances:128, maxWrappers:4, maxScenarios:8, maxTotalScenarios:60, maxTotalModels:3000, maxTotalConnections:32000, maxInternalPoints:80000, maxResultEvents:40 };
  const before=structuredClone(m);
  try {
    await assert.rejects(engine.run(m),errorCode('RUNNER_PROTOCOL_ERROR'));
    const forwarded=JSON.parse(outputs.at(-1)!);
    assert.deepEqual(forwarded, { ...m, limits:{ ...config.engineLimits, maxRunCalls:50, maxDepth:3, maxInstances:128, maxWrappers:4, maxScenarios:8, maxTotalScenarios:50, maxTotalModels:3000, maxTotalConnections:16000, maxInternalPoints:80000, maxResultEvents:40, maxTrajectoryPoints:20000 } });
    assert.deepEqual(m,before);
  } finally { await engine.close(); }
});
