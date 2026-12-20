const fs = require('node:fs');
const path = require('node:path');
const puppeteer = require('C:/dhswork/.tools/node_modules/puppeteer-core');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://127.0.0.1:4173';
const OUT = path.join(__dirname, 'artifacts');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--force-device-scale-factor=1'],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__BLACK_RELAY__?.battle);
  await page.evaluate(async () => {
    await window.__BLACK_RELAY__.start();
  });
  await page.waitForFunction(() => window.__BLACK_RELAY__.battle.phase === 'player');
  await new Promise((resolve) => setTimeout(resolve, 700));

  const desktop = await page.evaluate(() => {
    const debug = window.__BLACK_RELAY__;
    const rect = document.getElementById('map-canvas').getBoundingClientRect();
    const tiles = debug.battle.level.map.tiles.flat();
    const roster = [...document.querySelectorAll('.roster-card')].map((card) => {
      const box = card.getBoundingClientRect();
      return {
        name: card.querySelector('.roster-name')?.textContent,
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        display: getComputedStyle(card).display,
      };
    });
    return {
      phase: debug.battle.phase,
      round: debug.battle.round,
      map: { ...debug.battle.level.map, tiles: undefined, rows: undefined },
      zoom: debug.renderer.zoom,
      canvas: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      spires: tiles.filter((tile) => tile.prop?.type === 'spire').length,
      gantries: tiles.filter((tile) => tile.terrain === 'gantry').length,
      rifts: tiles.filter((tile) => tile.terrain === 'rift').length,
      roster,
      leftPanel: (() => {
        const box = document.querySelector('.left-stack').getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      })(),
    };
  });
  await page.screenshot({ path: path.join(OUT, 'map-desktop.png') });
  await page.screenshot({
    path: path.join(OUT, 'map-desktop-close.png'),
    clip: {
      x: desktop.canvas.x,
      y: desktop.canvas.y,
      width: desktop.canvas.width,
      height: desktop.canvas.height,
    },
  });

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await new Promise((resolve) => setTimeout(resolve, 500));
  await page.evaluate(() => window.__BLACK_RELAY__.renderer.fit());
  await new Promise((resolve) => setTimeout(resolve, 300));
  const mobile = await page.evaluate(() => {
    const debug = window.__BLACK_RELAY__;
    const rect = document.getElementById('map-canvas').getBoundingClientRect();
    return {
      zoom: debug.renderer.zoom,
      canvas: { width: rect.width, height: rect.height },
      bodyScroll: document.documentElement.scrollWidth,
    };
  });
  await page.screenshot({ path: path.join(OUT, 'map-mobile.png') });

  console.log(JSON.stringify({ desktop, mobile, errors }, null, 2));
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
