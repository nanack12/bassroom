// Production bundle smoke test. Uses Playwright and an optional installed Chrome.
// Offline sandbox mode serves files through Playwright routing (no network calls).
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const base = process.env.TEST_URL || 'http://127.0.0.1:4173/';
const intercepted = process.env.INTERCEPT === '1';
const dist = path.resolve(__dirname, '../dist');
function createTone() {
  const rate = 48000,
    count = rate * 6,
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
  const weak = process.env.WEAK_BASS === '1';
  for (let i = 0; i < count; i++)
    buffer.writeInt16LE(
      Math.round(
        weak
          ? 36 * Math.sin((4 * Math.PI * 41.203444 * i) / rate) +
              4 * Math.sin((6 * Math.PI * 41.203444 * i) / rate) +
              13 * Math.sin((8 * Math.PI * 41.203444 * i) / rate)
          : 8500 * Math.sin((2 * Math.PI * 41.203444 * i) / rate) +
              4500 * Math.sin((4 * Math.PI * 41.203444 * i) / rate),
      ),
      44 + i * 2,
    );
  const file = path.join(os.tmpdir(), `bassroom-${process.pid}.wav`);
  fs.writeFileSync(file, buffer);
  return file;
}
async function routeStatic(context) {
  if (!intercepted) return;
  await context.route(base + '**', async (route) => {
    const url = new URL(route.request().url());
    const filename = path.resolve(
      dist,
      '.' + (url.pathname === '/' ? '/index.html' : url.pathname),
    );
    if (!filename.startsWith(dist + path.sep)) {
      await route.abort();
      return;
    }
    const types = {
      '.html': 'text/html',
      '.js': 'text/javascript',
      '.css': 'text/css',
      '.webmanifest': 'application/manifest+json',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
    };
    try {
      await route.fulfill({ path: filename, contentType: types[path.extname(filename)] });
    } catch {
      await route.abort();
    }
  });
}
async function run() {
  const tone = createTone(),
    browser = await chromium.launch({
      executablePath: process.env.CHROME_PATH || undefined,
      headless: true,
      args: [
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        `--use-file-for-fake-audio-capture=${tone}`,
      ],
    });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
      permissions: ['microphone'],
    });
    await routeStatic(context);
    const page = await context.newPage(),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base);
    await page.waitForSelector('.string');
    assert.equal(await page.locator('.string').count(), 4);
    if (process.env.PREVIEW_DIR)
      await page.screenshot({
        path: path.join(process.env.PREVIEW_DIR, 'mobile.png'),
        fullPage: true,
      });
    await page.getByRole('button', { name: '데모', exact: true }).click();
    await page.locator('#demoCents').fill('0');
    assert.match(await page.locator('.status').textContent(), /튜닝 완료/);
    await page.getByRole('button', { name: 'G2 현 선택' }).click();
    assert.equal(await page.locator('.note').textContent(), 'G2');
    await page.getByRole('button', { name: '데모 종료' }).click();
    await page.getByRole('button', { name: '튜닝 프리셋 선택' }).click();
    await page.getByRole('button', { name: '5현', exact: true }).click();
    await page.locator('.preset-row').filter({ hasText: 'Drop A' }).click();
    assert.equal(await page.locator('.string').count(), 5);
    await page.getByRole('button', { name: '튜닝 프리셋 선택' }).click();
    await page.getByRole('button', { name: '커스텀 튜닝 추가', exact: true }).first().click();
    await page.getByPlaceholder('나의 튜닝').fill('My custom');
    await page.getByRole('button', { name: '저장 및 선택' }).click();
    assert.match(await page.locator('.preset-trigger').textContent(), /My custom/);
    await page.reload();
    assert.match(await page.locator('.preset-trigger').textContent(), /My custom/);
    await page.getByRole('button', { name: '튜닝 프리셋 선택' }).click();
    await page.getByRole('button', { name: '4현', exact: true }).click();
    await page.locator('.preset-row').filter({ hasText: 'Standard' }).first().click();
    await page.getByRole('button', { name: '자동', exact: true }).click();
    await page.getByRole('button', { name: '마이크 켜기' }).click();
    await page.waitForFunction(
      () => document.querySelector('.status')?.textContent.includes('튜닝 완료'),
      {},
      { timeout: 12000 },
    );
    const hz = Number(await page.locator('.frequency>span').first().textContent());
    assert(Math.abs(hz - 41.203) < 0.3);
    if (process.env.PREVIEW_DIR)
      await page.screenshot({
        path: path.join(process.env.PREVIEW_DIR, 'live.png'),
        fullPage: true,
      });
    await page.getByRole('button', { name: '마이크 끄기' }).click();
    await page.getByRole('button', { name: '설정', exact: true }).click();
    await page.locator('input[type=number]').fill('442');
    await page.locator('input[type=number]').blur();
    await page.getByRole('button', { name: '뒤로' }).click();
    assert.match(await page.locator('.target-frequency').textContent(), /41\.39/);
    if (!intercepted) {
      await page.evaluate(() => navigator.serviceWorker.ready);
      await context.setOffline(true);
      await page.reload();
      assert.equal(await page.locator('.string').count(), 4);
      await context.setOffline(false);
    }
    assert.deepEqual(errors, []);
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await routeStatic(desktop);
    const dp = await desktop.newPage();
    await dp.goto(base);
    await dp.waitForSelector('.string');
    if (process.env.PREVIEW_DIR)
      await dp.screenshot({
        path: path.join(process.env.PREVIEW_DIR, 'desktop.png'),
        fullPage: true,
      });
    console.log(
      'Production browser smoke tests passed: mobile and desktop, demo, presets, persistence, fake microphone, settings' +
        (intercepted ? ' (network/offline installation not tested)' : ' and offline reload'),
    );
  } finally {
    await browser.close();
    fs.unlinkSync(tone);
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
