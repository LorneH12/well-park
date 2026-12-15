// Renders a 12 s clip frame by frame (deterministic) for the hub card.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/lorne/.claude/skills/teardown/node_modules/playwright-core');
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto('file:///C:/Users/lorne/claude-projects/well-park/index.html#capture'); await p.waitForTimeout(2500);
const fps = 30, n = 12 * fps, a0 = Math.atan2(58, 78);
for (let i = 0; i < n; i++) {
  await p.evaluate(([dt, az]) => window.__tick(dt, az), [1 / fps, a0 + i / n * 0.9]);
  await p.screenshot({ path: `shots/clip/f${String(i).padStart(4, '0')}.jpg`, quality: 90 });
}
await b.close();
