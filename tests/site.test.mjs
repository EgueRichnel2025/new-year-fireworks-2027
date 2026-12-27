import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? '';
const dock = html.match(/<div class="control-dock"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';

test('the standalone browser script parses without dependencies', () => {
  assert.ok(script.length > 1000, 'the main animation script should be present');
  assert.doesNotThrow(() => new Function(script));
});

test('the visible dock contains only the three requested actions', () => {
  const ids = [...dock.matchAll(/id="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(ids, ['wishButton', 'fullscreenButton', 'shareButton']);
  assert.match(dock, />MON VŒU</);
  assert.match(dock, />PLEIN ÉCRAN</);
  assert.match(dock, />PARTAGER</);
  assert.doesNotMatch(dock, /AUTO|LANCER UN FEU|FINALE|INTENSITÉ/);
});

test('the grand finale countdown is exactly fifteen seconds', () => {
  assert.match(html, /id="finaleTimer">00:15<\/strong>/);
  assert.match(script, /const finaleDuration\s*=\s*15_000/);
  assert.match(script, /finaleCountdown'\)\.classList\.add\('hidden'\)/);
});

test('the fireworks use one fixed Cosmos palette and varied shells', () => {
  assert.match(script, /const activePalette=\['#fff5ff','#e7a4ff','#bd79ff','#8b62ff','#64d9ff','#ff79d2','#ffffff'\]/);
  for (const pattern of ['peony', 'chrysanthemum', 'palm', 'willow', 'brocade', 'ring', 'crossette', 'spider', 'strobe', 'pistil']) {
    assert.ok(script.includes(pattern), `missing ${pattern} shell pattern`);
  }
});

test('the finale messages celebrate the New Year and never mention Christmas', () => {
  assert.match(script, /BONNE ANNÉE 2027/);
  assert.match(script, /MEILLEURS VŒUX 2027/);
  assert.match(script, /SANTÉ • BONHEUR • RÉUSSITE/);
  assert.doesNotMatch(script, /NOËL|CHRISTMAS|JOYEUX NOËL/i);
});

test('sharing supports native share, clipboard, copy fallback and WhatsApp', () => {
  assert.match(script, /navigator\.share/);
  assert.match(script, /navigator\.clipboard\.writeText/);
  assert.match(script, /document\.execCommand\('copy'\)/);
  assert.match(script, /https:\/\/wa\.me\/\?text=/);
  assert.match(script, /LIEN COPIÉ/);
});

test('sharing still gives a usable link when automatic copying is blocked', () => {
  assert.match(script, /COPIE CE LIEN POUR LE PARTAGER/);
  assert.match(script, /copyButton\.textContent='COPIER'/);
  assert.match(script, /PARTAGER SUR WHATSAPP/);
  assert.match(script, /field\.select\(\)/);
});
