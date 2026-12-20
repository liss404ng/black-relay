const puppeteer = require('C:/dhswork/.tools/node_modules/puppeteer-core');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://127.0.0.1:4173';

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu'],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__BLACK_RELAY__?.battle);

  const result = await page.evaluate(async () => {
    const debug = window.__BLACK_RELAY__;
    await debug.start();
    const battle = debug.battle;
    const attacker = battle.getPlayerUnits().find((unit) => unit.tag === 'H-01');
    const target = battle.getHostiles().find((unit) => unit.tag === 'B-01');
    const profile = battle.getAttackProfile(attacker, target);
    const attack = await battle.attack(attacker, target);
    const hostileBefore = battle.getHostiles().length;
    const rounds = [];

    for (let index = 0; index < 3; index += 1) {
      const ended = await battle.endPlayerRound();
      rounds.push({
        ok: ended.ok,
        round: battle.round,
        phase: battle.phase,
        hostiles: battle.getHostiles().length,
      });
    }

    return {
      profile: { valid: profile.valid, chance: profile.chance, distance: profile.distance },
      attack: attack.ok ? { hit: attack.hit, damage: attack.damage, killed: attack.killed } : attack,
      hostileBefore,
      afterWaves: battle.getHostiles().length,
      spawned: battle.stats.spawns,
      rounds,
      phase: battle.phase,
      round: battle.round,
    };
  });
  await page.screenshot({ path: 'C:/dhswork/black-relay/tests/artifacts/map-after-waves.png' });
  console.log(JSON.stringify({ result, errors }, null, 2));
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
