// Chrome extension smoke test. Loads dist-extension (run `npm run build:extension` first)
// in a throwaway profile with a fake microphone. Needs Playwright (same as browser-smoke.cjs).
// Branded Chrome 137+ ignores --load-extension, so this uses Playwright's bundled Chromium
// unless CHROME_PATH is set.
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('playwright-core'));
}
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const ext = path.resolve(__dirname, '../dist-extension');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const E1 = 41.203444;

function createWav(name, partials) {
  const rate = 48000,
    count = rate * 8,
    buffer = Buffer.alloc(44 + count * 2);
  buffer.write('RIFF');
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++) {
    let s = 0;
    for (const [mult, amp] of partials) s += amp * Math.sin((2 * Math.PI * E1 * mult * i) / rate);
    buffer.writeInt16LE(Math.round(s), 44 + i * 2);
  }
  const file = path.join(os.tmpdir(), `bassroom-ext-${process.pid}-${name}.wav`);
  fs.writeFileSync(file, buffer);
  return file;
}

async function launch(wav) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bassroom-ext-profile-'));
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROME_PATH || undefined,
    headless: false, // extensions do not load in old headless mode
    viewport: null,
    args: [
      `--disable-extensions-except=${ext}`,
      `--load-extension=${ext}`,
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      `--use-file-for-fake-audio-capture=${wav}`,
    ],
  });
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  return { context, worker, id: new URL(worker.url()).host, profile };
}

async function run() {
  assert(fs.existsSync(path.join(ext, 'manifest.json')), 'run `npm run build:extension` first');
  const manifest = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.permissions, undefined, 'extension must not request permissions');

  const normal = createWav('normal', [[1, 8500], [2, 4500]]);
  const missingFundamental = createWav('missing', [[2, 3600], [3, 400], [4, 1300]]);
  const cases = [
    ['normal E1', normal],
    ['E1 without fundamental', missingFundamental],
  ];

  for (const [index, [label, wav]] of cases.entries()) {
    const { context, worker, id, profile } = await launch(wav);
    try {
      const errors = [];
      context.on('page', (page) => {
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      });
      const tuners = () => context.pages().filter((p) => p.url().startsWith(`chrome-extension://${id}/index.html`));
      const popups = () =>
        worker.evaluate(async () => (await chrome.windows.getAll()).filter((w) => w.type === 'popup'));

      if (index === 0) {
        // Window lifecycle: open once, never duplicate, restore when minimized, reopen after close.
        await worker.evaluate(() => launch());
        await sleep(1500);
        assert.equal(tuners().length, 1, 'first launch opens one window');
        await Promise.all([worker.evaluate(() => launch()), worker.evaluate(() => launch())]);
        await sleep(800);
        assert.equal(tuners().length, 1, 'concurrent launches must not duplicate');
        const [win] = await popups();
        assert.equal(win.width, 428);
        await worker.evaluate((windowId) => chrome.windows.update(windowId, { state: 'minimized' }), win.id);
        await sleep(400);
        await worker.evaluate(() => launch());
        await sleep(800);
        assert.equal((await popups())[0].state, 'normal', 'minimized window is restored');
        assert.equal(tuners().length, 1);
        await tuners()[0].close();
        await sleep(600);
        assert.equal(tuners().length, 0);
      }

      await worker.evaluate(() => launch());
      await sleep(1500);
      const page = tuners()[0];
      assert(page, `${label}: tuner window opened`);
      await page.getByRole('button', { name: '마이크 켜기' }).click();
      await page.waitForFunction(
        () => document.querySelector('.status')?.textContent.includes('튜닝 완료'),
        null,
        { timeout: 10000 },
      );
      assert.equal(await page.locator('.note').textContent(), 'E1', `${label}: detected note`);
      const readings = [...(await page.locator('.reading').innerText()).matchAll(/(\d+\.\d+)\s*Hz/g)];
      const hz = Number(readings.at(-1)?.[1]);
      assert(Math.abs(hz - E1) < 0.3, `${label}: detected ${hz} Hz`);
      assert.deepEqual(errors, [], `${label}: no console errors`);
      console.log(`ok - ${label}`);
    } finally {
      await context.close();
      fs.rmSync(profile, { recursive: true, force: true });
      fs.rmSync(wav, { force: true });
    }
  }
  console.log('extension smoke test passed');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
