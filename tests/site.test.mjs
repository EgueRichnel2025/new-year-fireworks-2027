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

test('the page opens in the interactive ground scene', () => {
  assert.match(html, /<body class="is-intro">/);
  assert.match(html, /id="ignitionHint">GLISSE L'ALLUMETTE JUSQU'À LA MÈCHE/);
  assert.match(script, /const groundBlades=\[\],snowPatches=\[\],groundTubes=\[\]/);
  assert.match(script, /for\(let i=0;i<520;i\+\+\)/);
  assert.match(script, /for\(let i=0;i<13;i\+\+\)/);
  assert.match(script, /\.13,\.36,\.64,\.87/);
  assert.match(script, /function drawGroundScene\(now\)/);
  assert.match(script, /snowPatches\.push\(\{x:w\*rand\(\.025,\.975\),y:h\*rand\(\.66,\.985\),rx:rand\(w\*\.014,w\*\.055\)/);
});

test('the user drags one match to the shared fuse before any aerial show begins', () => {
  assert.match(script, /function drawMatchHand\(now\)/);
  assert.match(script, /function drawFuseCurve\(/);
  assert.match(script, /function startIgnition\(/);
  assert.match(script, /canvas\.addEventListener\('pointerdown'/);
  assert.match(script, /canvas\.addEventListener\('pointermove'/);
  assert.match(script, /canvas\.setPointerCapture/);
  assert.match(script, /function finishMatchDrag\(event\)/);
  assert.match(script, /if\(introPhase==='ground'\)startIgnition/);
  assert.match(script, /if\(introPhase==='sky'\)triggerUserFire/);
  assert.match(script, /introPhase='igniting';introStartedAt=now/);
});

test('four ground launches are synchronised with a smooth camera rise', () => {
  assert.match(script, /const ignitionTimes=\[720,1280,1840,2400\]/);
  assert.match(script, /function launchGroundTube\(index,now\)/);
  assert.match(script, /new Rocket\(tube\.x\+rand\(-3,3\),h\*\(\.25\+index\*\.025\)/);
  assert.match(script, /const cameraT=Math\.max\(0,Math\.min\(1,\(elapsed-680\)\/3650\)\)/);
  assert.match(script, /cameraProgress=cameraT\*cameraT\*\(3-2\*cameraT\)/);
  assert.match(script, /drawNightCity\(now,cameraProgress\)/);
  assert.match(script, /drawGroundScene\(now\)/);
  assert.match(script, /introPhase='sky'/);
});

test('the fifteen-second finale countdown starts only when the camera reaches the sky', () => {
  assert.match(html, /class="finale-countdown hidden" id="finaleCountdown"/);
  assert.match(script, /const finaleDuration\s*=\s*15_000/);
  assert.match(script, /finaleStartedAt=now;nextGrandFinale=now\+finaleDuration/);
  assert.match(script, /byId\('finaleCountdown'\)\.classList\.remove\('hidden'\)/);
  assert.match(script, /introPhase==='sky'&&finalePhase==='idle'/);
});

test('the grand finale launches exactly two distinct writing fireworks', () => {
  assert.match(script, /const shells=\[/);
  assert.match(script, /style:'chrysanthemum',power:1\.72/);
  assert.match(script, /style:'brocade',power:1\.82/);
  assert.match(script, /finalePairExploded>=2/);
  assert.match(script, /rockets\.length=0;particles\.length=0;smoke\.length=0;shellFlares\.length=0;waterReflections\.length=0;messageSparks\.length=0;/);
  assert.match(script, /origins:finaleExplosionOrigins/);
  assert.doesNotMatch(script, /finalePhase==='volley'/);
});

test('finale lettering uses pre-rendered spark sprites and one cached text layer', () => {
  assert.match(script, /const letterSpriteCache=new Map\(\)/);
  assert.match(script, /function getLetterSprite\(color\)/);
  assert.match(script, /const maxWidth=scratch\.width\*\(w<600\?\.76:\.9\)/);
  assert.match(script, /paint\.lineWidth=Math\.max\(w<600\?2\.2:3\.5,size\*\(w<600\?\.035:\.018\)\)/);
  assert.match(script, /paint\.strokeText\(line/);
  assert.doesNotMatch(script, /paint\.fillText\(line/);
  assert.match(script, /const sampleStep=w<600\?5:8,points=\[\]/);
  assert.match(script, /w<600\?1300:1800/);
  assert.match(script, /letterLayerContext\.drawImage\(spark\.sprite/);
  assert.match(script, /ctx\.drawImage\(letterLayer,0,0,w,h\)/);
  assert.match(script, /letterRevealDuration=1950/);
  assert.match(script, /letterElapsed<letterRevealDuration/);
  assert.match(script, /function rebuildCityLayer\(\)/);
  assert.match(script, /ctx\.drawImage\(cityLayer,0,0,w,h\)/);
  assert.match(script, /const smokeSpriteCache=new Map\(\)/);
  assert.match(script, /ctx\.drawImage\(this\.sprite,this\.x-radius,this\.y-radius,radius\*2,radius\*2\)/);
  assert.match(script, /this\.previousX=this\.x;this\.previousY=this\.y;this\.trail\.length=0/);
  assert.match(script, /if\(letterElapsed<letterRevealDuration\)\{/);
  assert.match(script, /messageSparks\.length=0;/);
  assert.match(script, /letterLayer&&letterElapsed<letterRevealDuration\+letterHoldDuration/);
  assert.match(script, /document\.body\.classList\.add\('is-finale'\)/);
  assert.match(script, /document\.body\.classList\.remove\('is-finale'\)/);
  assert.match(html, /body\.is-finale \.ambient-grain\{display:none\}/);
  assert.match(script, /spark\.radius\*=1\.45/);
  assert.match(script, /spark\.drawSize=spark\.radius\*\(spark\.emphasis\?6\.5:4\.6\)/);
  assert.match(script, /'PAIX • AMOUR • PROSPÉRITÉ'/);
});

test('the final greeting is raised and receives a stronger golden-white glow', () => {
  assert.match(script, /let cursor=scratch\.height\*\.39-totalHeight\*\.5/);
  assert.match(script, /\['#ffffff','#fff7d4','#ffe1a0','#ffc9f0'\]/);
  assert.match(script, /if\(lineBand===3\)\{spark\.emphasis=true/);
});

test('the fireworks use one fixed Cosmos palette and varied shells', () => {
  assert.match(script, /const activePalette=\['#fff5ff','#e7a4ff','#bd79ff','#8b62ff','#64d9ff','#ff79d2','#ffffff'\]/);
  for (const pattern of ['peony', 'chrysanthemum', 'palm', 'willow', 'brocade', 'ring', 'crossette', 'spider', 'strobe', 'pistil']) {
    assert.ok(script.includes(pattern), 'missing pattern ' + pattern);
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
