// Loads the scene, checks for errors, checks the lights take turns and cars stop at red, takes screenshots.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/lorne/.claude/skills/teardown/node_modules/playwright-core');
const url = 'file:///C:/Users/lorne/claude-projects/well-park/index.html';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
let fail = 0; const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fail++ };
await p.goto(url); await p.waitForTimeout(4000);
const snap = () => p.evaluate(() => {
  const S = window.__scene;
  return { n: S.cars.length, states: S.inters.map(I => I.state.join('')),
    // any two legs green at once? any car past a red stop line by a lot, standing still inside a crossing?
    moving: S.cars.filter(c => c.v > 1).length, stopped: S.cars.filter(c => c.v < 0.3).length };
});
const seen = new Set(); let maxN = 0, conflicts = 0, stopsSeen = 0, movingSeen = 0;
for (let i = 0; i < 70; i++) {
  const s = await snap(); s.states.forEach(x => seen.add(x)); maxN = Math.max(maxN, s.n);
  conflicts += s.states.filter(x => x === 'GG' || x === 'GY' || x === 'YG' || x === 'YY').length;
  if (s.stopped > 0) stopsSeen++; if (s.moving > 0) movingSeen++;
  await p.waitForTimeout(500);
}
check(errs.length === 0, 'no page errors ' + (errs.join(' | ').slice(0, 300)));
check(maxN >= 8, 'cars on the roads (max ' + maxN + ')');
check(['GR', 'RG', 'YR', 'RY', 'RR'].every(x => seen.has(x)), 'lights cycle through all phases: ' + [...seen].join(','));
check(conflicts === 0, 'never green/yellow on both roads at one crossing');
check(stopsSeen > 5 && movingSeen === 70, 'cars stop and go (stopped in ' + stopsSeen + '/70 samples)');
// collision check: no two cars on crossing roads overlapping
const overlaps = await p.evaluate(() => { const C = window.__scene.cars; let o = 0;
  for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) { const a = C[i].obj.position, b = C[j].obj.position; if (a.distanceTo(b) < 2.5) o++; } return o; });
check(overlaps === 0, 'no cars overlapping (' + overlaps + ')');
await p.screenshot({ path: 'shots/overview.png' });
await p.click('#well'); await p.waitForTimeout(1500); await p.screenshot({ path: 'shots/well.png' });
await p.click('#follow'); await p.waitForTimeout(3000); await p.screenshot({ path: 'shots/ride.png' });
await p.setViewportSize({ width: 390, height: 844 }); await p.click('#follow'); await p.waitForTimeout(1500); await p.screenshot({ path: 'shots/phone.png' });
await b.close(); console.log(fail ? fail + ' FAILED' : 'ALL PASS');
