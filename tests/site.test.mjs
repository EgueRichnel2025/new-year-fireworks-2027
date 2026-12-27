import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const scriptMatch = html.match(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/i);
assert.ok(scriptMatch, 'the standalone page must contain its browser script');
const script = scriptMatch[1];

const asset = (name) => resolve(root, 'assets/images/realistic', name);

test('the standalone browser script parses without a build step', () => {
  assert.doesNotThrow(() => new Function(script));
});

test('the three primary dock actions remain available', () => {
  for (const label of ['MON VŒU', 'PLEIN ÉCRAN', 'PARTAGER']) {
    assert.ok(html.includes(label), `missing primary action: ${label}`);
  }
});

test('the winter scene uses local photographs rather than vector grass patches', () => {
  for (const name of [
    'snowy-grass-field.webp',
    'frosted-grass-foreground.webp',
    'hand-match.webp',
    'firework-tube-cutout.png',
  ]) {
    assert.ok(existsSync(asset(name)), `missing local visual asset: ${name}`);
    assert.ok(statSync(asset(name)).size > 4_000, `unexpectedly small visual asset: ${name}`);
  }
  assert.match(script, /snowyGrassImage\.src=.*snowy-grass-field\.webp/);
  assert.match(script, /frostedGrassImage\.src=.*frosted-grass-foreground\.webp/);
  assert.match(script, /function rebuildFrostForeground\(/);
  assert.match(script, /globalCompositeOperation='destination-in'/);
  assert.doesNotMatch(script, /groundBlades|snowPatches/);
});

test('snow falls continuously from the first scene frame', () => {
  assert.match(script, /const groundTubes=\[\],snowflakes=\[\]/);
  assert.match(script, /function drawSnowfall\(dt,now\)/);
  assert.match(script, /flake\.y\+=flake\.speed\*step/);
  assert.match(script, /flake\.x\+=\(flake\.drift/);
  assert.match(script, /drawSnowfall\(dt,now\);/);
});

test('the photographed hand and lit match remain draggable', () => {
  assert.match(script, /handMatchImage\.src=.*hand-match\.webp/);
  assert.match(script, /ctx\.drawImage\(handMatchImage/);
  assert.match(script, /globalCompositeOperation='screen'/);
  assert.match(script, /addEventListener\('pointerdown'/);
  assert.match(script, /addEventListener\('pointermove'/);
  assert.match(script, /w<600\?w\*\.56:w\*\.76/);
});

test('four photographed cylindrical launch tubes are placed in the snow', () => {
  assert.match(script, /fireworkTubeImage\.src=.*firework-tube-cutout\.png/);
  assert.match(script, /\[\.13,\.36,\.64,\.87\]/);
  assert.match(script, /ctx\.drawImage\(fireworkTubeImage/);
  assert.match(script, /groundTubes\.forEach/);
});

test('the shared fuse is textured and follows an irregular ground path', () => {
  assert.match(script, /function drawFuseCurve\(/);
  assert.match(script, /#304936/);
  assert.match(script, /for\(let i=0;i<=25;i\+\+\)/);
  assert.match(script, /drawFuseCurve\(junction/);
  assert.match(script, /Math\.max\(junction\.y,end\.y\)/);
});

test('the four ground launches remain staggered and the camera rises smoothly', () => {
  for (const delay of [720, 1280, 1840, 2400]) assert.ok(script.includes(String(delay)));
  assert.match(script, /cameraProgress/);
  assert.match(script, /requestAnimationFrame\(frame\)/);
});

test('the countdown starts in the sky and lasts exactly fifteen seconds', () => {
  assert.match(script, /finaleDuration\s*=\s*15_000/);
  assert.match(script, /introPhase==='sky'/);
  assert.match(html, /finale-countdown/);
});

test('the finale keeps its two distinct photographic-style shell patterns', () => {
  assert.match(script, /chrysanthemum/);
  assert.match(script, /brocade/);
  assert.match(script, /230/);
});

test('the finale keeps its cached rendering path', () => {
  for (const token of ['letterSpriteCache', 'letterLayer', 'smokeSpriteCache', 'cityLayer']) {
    assert.ok(script.includes(token), `missing cached rendering primitive: ${token}`);
  }
  assert.match(script, /messageSparks\.length=0/);
});

test('the four New Year messages and elevated final line are preserved', () => {
  for (const message of [
    'BONNE ANNÉE 2027',
    'MEILLEURS VŒUX 2027',
    'SANTÉ • BONHEUR • RÉUSSITE',
    'PAIX • AMOUR • PROSPÉRITÉ',
  ]) assert.ok(html.includes(message) || script.includes(message), `missing finale message: ${message}`);
  assert.doesNotMatch(html, /Joyeux Noël|Merry Christmas/i);
});

test('the visual theme remains the Cosmos night palette', () => {
  assert.match(html, /Cosmos/);
  assert.match(script, /palette/);
  assert.ok((script.match(/#[0-9a-f]{3,8}\b/gi) || []).length >= 8, 'the night palette should keep multiple explicit color values');
});

test('native sharing, clipboard and WhatsApp fallbacks remain available', () => {
  assert.match(script, /navigator\.share/);
  assert.match(script, /navigator\.clipboard/);
  assert.match(script, /wa\.me/);
});

test('the copy fallback remains selectable when clipboard APIs are unavailable', () => {
  assert.match(script, /execCommand\(['"]copy['"]\)/);
  assert.match(script, /select\(\)/);
});


test('the photographic assets have explicit author and license credits', () => {
  const credits = readFileSync(resolve(root, 'IMAGE-CREDITS.md'), 'utf8');
  assert.match(credits, /Pexels License/);
  assert.match(credits, /Anna Shvets/);
  assert.match(credits, /Victoria Piskareva/);
  assert.match(credits, /Bryce Carithers/);
});
