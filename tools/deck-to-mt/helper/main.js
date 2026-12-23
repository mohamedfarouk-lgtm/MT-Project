// Deck → MT helper. Start: node main.js     The pairing code again: node main.js code
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { loadConfig, defaultDir, PORT } from './config.js'; import { startServer } from './server.js'; import { createCompiler } from './compile.js'; import { createDrawer } from './draw.js'; import { createStatus } from './status.js';

const say = t => console.log(`${new Date().toTimeString().slice(0, 8)} ${t}`);
try {
  const config = loadConfig(process.env.D2M_HELPER_DIR || defaultDir());
  if (process.argv[2] === 'code') { console.log(config.code); process.exit(0); }
  const compiler = createCompiler(config), drawer = createDrawer(config), status = createStatus(config, { slots: compiler.slots, busy: compiler.busy });
  const server = await startServer({ port: +process.env.D2M_HELPER_PORT || PORT, code: config.code, status, compile: compiler.compile, question: drawer.draw, log: say });
  // folders of a helper that was ended by force (the port is ours now, so no other helper uses them)
  const work = path.join(os.tmpdir(), 'deck-to-mt-helper'); if (fs.existsSync(work)) for (const d of fs.readdirSync(work)) if (/^[sc]-/.test(d)) fs.rmSync(path.join(work, d), { recursive: true, force: true });
  let ending = false; const end = async () => { if (ending) return; ending = true; server.close(); server.closeAllConnections(); await Promise.all([compiler.close(), drawer.close()]); process.exit(0); };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, end);
  const s = await status(); say(`TeX: ${s.tex || 'not found'}`); say(`Class files: ${s.classFiles ? s.classFiles.date : 'not found'}`); say(`Chrome: ${s.chrome || 'not found'}`);
  if (config.isNew) console.log(`\nConnect the script on this PC with this code:  ${config.code}\n(Tampermonkey menu → "Deck → MT: connect the helper on this PC")\n`);
  const w = await compiler.warmUp(); say(w.ok ? 'Ready.' : `Slides can't be made: ${w.error}`);
} catch (e) { console.error(String((e && e.message) || e)); process.exit(1); }
