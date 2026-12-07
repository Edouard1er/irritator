import { buildApp } from './app.js';
import { readConfig } from './config/index.js';
import { existsSync } from 'node:fs';

const config=readConfig();
const app=buildApp(config, undefined, {level:process.env.GUIERS_PROFILE_HTTP === '1' ? 'info' : 'error'});
for(const signal of ['SIGINT','SIGTERM'] as const) process.once(signal,()=>{void app.close();});
const stopFile = process.env.GUIERS_API_STOP_FILE;
if (stopFile) {
  const timer = setInterval(() => {
    if (!existsSync(stopFile)) return;
    clearInterval(timer);
    void app.close();
  }, 250);
  timer.unref();
}
try {
  await app.listen({host:config.host,port:config.port});
  console.log(`Irritator API: ${app.listeningOrigin}`);
} catch(error) {
  console.error(error); await app.close(); process.exitCode=1;
}
