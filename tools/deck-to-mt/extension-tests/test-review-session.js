// node test-review-session.js ../extension — which session “Check & edit slides” opens (v1.31.3, Mohamed): the one Deck → MT is
// building or last built (an unfinished run of the last 12 h), not the old session the Session tool's page last had open;
// the window shows the ID in a box, and another ID can be typed and opened.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const extDir = process.argv[2] || path.join(__dirname, '../extension');
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`); if (!c) fails++; };
const OLD = '111111111111', BUILD = '222222222222', OTHER = '333333333333';

async function open(runs) {
  const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  if (!w.crypto || !w.crypto.randomUUID) Object.defineProperty(w, 'crypto', { value: globalThis.crypto, configurable: true });
  w.document.execCommand = () => true;
  Object.assign(w, { Response });
  const asked = [];
  w.fetch = async url => {
    const u = new URL(url, 'https://content-tools.nagwa.com'), P = u.pathname.replace('/session-authoring-tool/api', '');
    const J = x => new Response(JSON.stringify(x), { status: 200, headers: { 'content-type': 'application/json' } });
    if (P === '/new-session') { const sid = u.searchParams.get('session_id'); asked.push(sid); return J({ session: { sessionId: sid, meta: {}, items: [{ kind: 'slide', slideId: 'S' + sid.slice(0, 1) }], slideRefs: {} } }); }
    return J({});
  };
  w.localStorage.setItem('session-builder.last-active-session-id', OLD);
  if (runs) w.localStorage.setItem('d2m-runs', JSON.stringify(runs));
  for (const f of ['sat-editor.js', 'layout-parts.js', 'engine.js']) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8'));
  const R = w.document.getElementById('d2m-host').shadowRoot;
  R.getElementById('d2m-review').click();
  for (let i = 0; i < 100 && !R.querySelector('#d2m-rv .item'); i++) await new Promise(r => setTimeout(r, 10));
  return { w, R, asked };
}

(async () => {
  const now = Date.now();
  // 1. a Build waiting for Graphic in this browser (page reloaded since): its session, not the Session tool's old one
  let t = await open({ [BUILD]: { deck: 'd', outcome: 'waiting for Graphic', exported: false, at: now - 5 * 60000 } });
  ok(t.asked[0] === BUILD, 'opens the session Deck → MT is building (waiting for Graphic), not the Session tool\'s old one', t.asked);
  const box = t.R.querySelector('#rv-sidin');
  ok(box && box.value === BUILD, 'the window shows that session ID in a box', box && box.value);
  // 2. type another ID and open it
  box.value = OTHER; t.R.querySelector('#rv-go').click();
  for (let i = 0; i < 100 && t.asked.length < 2; i++) await new Promise(r => setTimeout(r, 10));
  ok(t.asked[1] === OTHER, 'another typed session ID opens', t.asked);
  // 3. an exported (finished) or old run doesn't count: the Session tool's open session is used
  t = await open({ [BUILD]: { deck: 'd', outcome: 'done', exported: true, at: now - 5 * 60000 }, [OTHER]: { deck: 'd', outcome: 'stopped', exported: false, at: now - 2 * 86400000 } });
  ok(t.asked[0] === OLD, 'with no unfinished run of the last 12 h: the session open in the Session tool', t.asked);
  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
