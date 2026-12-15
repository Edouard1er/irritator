import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { web, front, build, data, kit, win, node, run, read, session, server, buildId, verifyRunner, identity, sha } from './common.mjs';
import { prepareResources } from './resources.mjs';

if (existsSync(session)) throw Error('Arrêtez la session avec scripts/stop avant de reconstruire.');
function version(tool, major, minor = 0) {
  const line = run(tool, ['--version'], undefined, true).split('\n')[0];
  const [, a, b] = line.match(/(\d+)\.(\d+)/) ?? [];
  if (!(+a > major || (+a === major && +b >= minor))) throw Error(tool + ' requis >= ' + major + '.' + minor);
  console.log(line);
}
version('git', 2, 20);
version('cmake', 3, 20);
version('ninja', 1, 10);
if (!win) version(process.env.CXX || 'c++', 13);
function npm(args, cwd, capture = false) {
  return win ? run('cmd.exe', ['/d', '/c', 'npm.cmd', ...args], cwd, capture) : run('npm', args, cwd, capture);
}
const npmVersion = npm(['--version'], web, true);
if (!(parseInt(npmVersion) >= 10)) throw Error('npm >= 10 requis');
console.log(process.version, 'npm', npmVersion);
run('git', ['submodule','update','--init','--recursive']);
await prepareResources(data, kit);

const jobs = process.env.CMAKE_BUILD_PARALLEL_LEVEL ?? '2';
if (!/^[1-9]\d*$/.test(jobs)) throw Error('CMAKE_BUILD_PARALLEL_LEVEL invalide');
const engine = join(build, 'engine');
function compile(source, dir, target, options) {
  run('cmake', ['-S',source,'-B',dir,'-G','Ninja','-DCMAKE_BUILD_TYPE=Release',...options]);
  run('cmake', ['--build',dir,'--target',target,'--parallel',jobs]);
}
compile('.', engine, 'libirritator', ['-DWITH_GUI=OFF','-DWITH_NATIVE_ARCH=OFF','-DCMAKE_CXX_STANDARD=20','-DCMAKE_CXX_STANDARD_REQUIRED=ON']);
compile('web/engine/runner', join(build, 'runner'), 'irritator-runner', ['-DIRRITATOR_BUILD_DIR=' + engine]);

function cached(name, fingerprint, outputs, action) {
  const stamp = join(build, name + '.sha256');
  if (existsSync(stamp) && read(stamp) === fingerprint && outputs.every(existsSync)) return;
  action();
  writeFileSync(stamp, fingerprint);
}
function sources(...paths) {
  const hash = createHash('sha256').update(process.version + npmVersion + process.platform + process.arch);
  const files = run('git', ['ls-files','--cached','--others','--exclude-standard','-z','--',...paths], undefined, true);
  for (const file of files.split('\0').filter(Boolean).sort()) {
    if (existsSync(file) && statSync(file).isFile()) hash.update(file + '\0').update(readFileSync(file));
  }
  return hash.digest('hex');
}
for (const [dir, name, output] of [[web, 'api', server],[front, 'frontend', buildId]]) {
  const deps = sources(join(dir, 'package.json'), join(dir, 'package-lock.json'));
  const dependencyStamp = join(dir, 'node_modules/.mbane');
  cached(name + '-npm', deps, [dependencyStamp, join(dir, 'node_modules/typescript/bin/tsc')], () => {
    npm(['ci','--include=dev','--no-fund','--no-audit'], dir);
    writeFileSync(dependencyStamp, deps);
  });
  const fingerprint = deps + sources('web/packages/contracts', ...(dir === web ? ['web/apps/api','web/examples'] : ['web/apps/frontend'])) +
    (dir === front ? process.env.IRRITATOR_API_URL + process.env.GUIERS_TIMEOUT_MS : '');
  cached(name, fingerprint, [output], () => npm(['run','build'], dir));
  if (dir === web) verifyRunner();
  else run(node, ['scripts/prepare-assets.mjs'], front);
}
const info = identity();
const interactive = ['I01', 'I02'].map(id => join(data, 'interactive', id + '.mbane.json'));
cached('interactive', info.runner + info.contracts + sha('scripts/mbane/interactive.mjs') +
  sha('resources/mbane/inventory.json') + read(join(build, 'api.sha256')), interactive,
  () => run(node, ['scripts/mbane/interactive.mjs']));
const compiler = read(join(engine, 'CMakeCache.txt')).match(/^CMAKE_CXX_COMPILER:FILEPATH=(.+)$/m)?.[1];
writeFileSync(join(build, 'installation.json'), JSON.stringify({ ...info,
  commit: run('git', ['rev-parse','HEAD'], undefined, true),
  dirty: Boolean(run('git', ['status','--porcelain'], undefined, true)),
  environment: 'CMake Release / ' + (win ? 'MSVC' : run(compiler || 'c++', ['--version'], undefined, true).split('\n')[0]) }, null, 2));
console.log('Installation Mbane prête', info);
