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

test('the previously validated full-screen Cosmos interface is the default page', () => {
  assert.match(html, /<body class="winter-intro-active">\s*<canvas id="winterScene"/);
  assert.doesNotMatch(html, /winterPoster|city-winter-garden-loading\.webp/);
  assert.match(html, /<canvas id="sky"/);
  assert.match(html, /body\.winter-intro-active #sky/);
  assert.match(html, /<link rel="icon" href="data:,">/);
  assert.doesNotMatch(html, /is-intro|ignitionHint|matchState|class="app-bar"|class="navbar"/);
  assert.match(html, /<section class="control-room" id="controlRoom"/);
  assert.match(html, /<div class="control-dock" role="toolbar"/);
  assert.match(html, /<div class="finale-countdown" id="finaleCountdown"/);
  assert.doesNotMatch(html, /sound-control|soundToggle|soundLabel/);
  assert.match(html, /\.control-room\{position:fixed;z-index:6;inset:0;opacity:1;visibility:visible/);
  assert.match(html, /\.finale-countdown\{[^}]*display:flex/);
});

test('the grand finale countdown is exactly fifteen seconds', () => {
  assert.match(html, /id="finaleTimer">00:15<\/strong>/);
  assert.match(script, /const finaleDuration\s*=\s*15_000/);
  assert.match(script, /byId\('finaleTimer'\)\.textContent='00:00';\s*byId\('finaleCountdown'\)\.classList\.add\('hidden'\)/);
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

test('finale lettering uses bold typography and evenly packed luminous sparks', () => {
  assert.match(script, /paint\.font='900 '\+size\+'px "DejaVu Sans", "Arial Black"/);
  assert.match(script, /paint\.strokeText\(line/);
  assert.match(script, /for\(let sampleStep=\(w<600\?8:16\);sampleStep<=40;sampleStep\+=2\)/);
  assert.match(script, /new Uint8Array\(columns\*rows\),bestIndex=new Int32Array\(columns\*rows\)/);
  assert.match(script, /for\(let y=0;y<scratch\.height;y\+=4\)/);
  assert.match(script, /maxSparks=options\.maxSparks\|\|\(w<600\?1700:2900\)/);
  assert.match(script, /index===lines\.length-1&&line==='PAIX • AMOUR • PROSPÉRITÉ'\?Math\.min\(128,Math\.max\(48,w\*\.12\)\)/);
  assert.match(script, /if\(line==='PAIX • AMOUR • PROSPÉRITÉ'\)paint\.fillText\(line/);
  assert.match(script, /spark\.emphasis=lines\.length>1&&lineBand===lines\.length-1/);
  assert.match(script, /spark\.radius=spark\.emphasis\?/);
  assert.match(script, /\['#ffffff','#e5ffff','#00f5ff','#00b8d4'\]/);
  assert.match(script, /this\.emphasis \? \.92\+\.08\*/);
  assert.match(script, /finaleReadabilityOverlay=\{text:'PAIX • AMOUR • PROSPÉRITÉ',y:h\*\.68/);
  assert.match(script, /function drawFinaleReadabilityOverlay\(now\)/);
  assert.match(script, /const panelWidth=Math\.min\(w\*\.94,1280\),panelHeight=compact\?86:78/);
  assert.match(script, /const lines=compact\?\['PAIX • AMOUR','PROSPÉRITÉ'\]:\[overlay\.text\]/);
  assert.match(script, /drawFinaleReadabilityOverlay\(now\)/);
  assert.match(script, /ctx\.drawImage\(this\.stamp/);
  assert.match(script, /hold:Math\.round\(MUSIC_BEAT_SECONDS\*10_000\),maxSparks:w<600\?1700:2900,softTransition:true/);
  assert.match(script, /'PAIX • AMOUR • PROSPÉRITÉ'/);
  assert.match(script, /particle\.life=Math\.min\(particle\.life,850\)/);
  assert.match(script, /puff\.life=Math\.min\(puff\.life,780\)/);
});

test('the waterfront animates the photographed water without moving the skyline', () => {
  assert.match(script, /const CITY_WATERLINE_SOURCE_RATIO=\.835/);
  assert.match(script, /function refreshCityImageLayout\(\)/);
  assert.match(script, /waterlineY=Math\.max\(h\*\.55/);
  assert.match(script, /function makeWaterGlints\(\)/);
  assert.match(script, /function drawAnimatedWater\(now,targetCtx=ctx\)/);
  assert.match(script, /paint\.drawImage\(cityImage,layout\.sx,sourceY,layout\.sw,sourceHeight/);
  assert.match(script, /Math\.sin\(y\*\.021\+now\*\.00115\)\*amplitude/);
  assert.match(script, /paint\.quadraticCurveTo\(x,y\+Math\.sin\(phase\+\.8\)\*2\.8/);
  assert.match(script, /const count=Math\.min\(128,Math\.max\(62,Math\.round\(w\/12\.5\)\)\)/);
  assert.match(script, /rowHeight=reduced\?12:5\.8,amplitude=reduced\?1\.4:\(w<600\?4\.4:7\.4\)/);
  assert.match(script, /for\(let i=0;i<36;i\+\+\)waterWaveBands\.push/);
  assert.match(script, /alpha:rand\(\.14,\.25\),width:rand\(1\.15,1\.9\)/);
  assert.match(script, /this\.surface=waterlineY/);
  assert.match(script, /this\.life=rand\(1450,2050\)/);
  assert.match(script, /const count=Math\.round\(26\*power\)/);
  assert.match(script, /glow\(this\.x,this\.surface\+12,Math\.max\(38,Math\.min\(w\*\.14,108\)\)\*this\.power,this\.color,fade\*appear\*\.34,paint\)/);
  assert.match(script, /if\(!waterRendered\|\|now-lastWaterRender>=50\)/);
  assert.match(script, /drawAnimatedWater\(now,waterCtx\)/);
  assert.match(script, /drawWaterReflections\(waterElapsed,now,waterCtx\)/);
  assert.match(script, /ctx\.drawImage\(waterLayer,0,waterlineY,w,waterLayer\.height\)/);
  assert.match(script, /waterLayer\.height=Math\.max\(1,Math\.ceil\(h-waterlineY\)\)/);
  assert.match(script, /waterCtx\.setTransform\(1,0,0,1,0,-waterlineY\)/);
});

test('the fireworks use one fixed Cosmos palette and varied shells', () => {
  assert.match(script, /const activePalette=\['#fff5ff','#e7a4ff','#bd79ff','#8b62ff','#64d9ff','#ff79d2','#ffffff'\]/);
  for (const pattern of ['peony', 'chrysanthemum', 'palm', 'willow', 'brocade', 'ring', 'crossette', 'spider', 'strobe', 'pistil', 'heart', 'bouquet', 'gerbe', 'rose', 'rosace']) {
    assert.ok(script.includes(pattern), `missing ${pattern} shell pattern`);
  }
});

test('heart, bouquet, rose and rosace fireworks use distinct geometric particle patterns', () => {
  assert.ok(script.includes('heartX=16*Math.sin(t)**3'));
  assert.ok(script.includes('heartY=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)'));
  assert.ok(script.includes("style==='bouquet'||style==='gerbe'"));
  assert.ok(script.includes('stemAngle=rotation-Math.PI/2+spread*1.82'));
  assert.ok(script.includes("const petals=style==='rose'?5:8"));
  assert.ok(script.includes('heart:176,bouquet:156,gerbe:156,rose:196,rosace:220'));
  for (const style of ['heart', 'bouquet', 'gerbe', 'rose', 'rosace']) {
    assert.ok(script.includes(style), 'missing geometry for ' + style);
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

test('the waterfront leisure boat artwork is a scalable illustrated asset', async () => {
  const { readFile } = await import('node:fs/promises');
  const boat = await readFile(new URL('../assets/images/waterfront-boat.svg', import.meta.url), 'utf8');
  assert.match(boat, /<svg[^>]*viewBox="0 0 920 260"/);
  assert.match(boat, /id="hull"/);
  assert.match(boat, /id="glass"/);
  assert.match(boat, /navigation lights|id="deckGlow"/i);
  assert.equal((boat.match(/class="passenger"/g) || []).length, 1);
  assert.equal((boat.match(/<circle cx="(?:225|284|663|731)"/g) || []).length, 4);
  assert.match(boat, /phone|rect x="636"/i);
  assert.match(boat, /<path[^>]+fill="url\(#hull\)"/);
});


test('the waterfront boat is loaded and positioned from the true waterline', () => {
  assert.match(script, /const waterfrontBoatImage=new Image\(\);waterfrontBoatImage\.src='assets\/images\/waterfront-boat\.svg'/);
  assert.match(script, /function getWaterfrontBoatPose\(now\)/);
  assert.match(script, /const width=mobile\?Math\.min\(w\*\.6,250\):Math\.min\(w\*\.29,440\)/);
  assert.match(script, /y:waterlineY\+deckOffset-height\*\.5\+bob/);
  assert.match(script, /function drawWaterfrontBoat\(now\)/);
  assert.match(script, /function prepareWaterfrontBoatRaster\(pose\)/);
  assert.match(script, /waterfrontBoatRasterCtx\.drawImage\(waterfrontBoatImage,0,0,pixelWidth,pixelHeight\)/);
  assert.match(script, /if\(key===waterfrontBoatRasterKey\)return true/);
  assert.match(script, /ctx\.drawImage\(waterfrontBoatRaster,-pose\.width\*\.5,-pose\.height\*\.5,pose\.width,pose\.height\)/);
  assert.match(script, /ctx\.drawImage\(waterLayer,0,waterlineY,w,waterLayer\.height\);\s*drawWaterfrontBoat\(now\);/);
});


test('the leisure boat has a mirrored water reflection and a moving stern wake', () => {
  assert.match(script, /function drawWaterfrontBoatReflection\(now,targetCtx=waterCtx\)/);
  assert.match(script, /paint\.scale\(1,-\.32\)/);
  assert.match(script, /paint\.drawImage\(waterfrontBoatRaster,-pose\.width\*\.5,-pose\.height,pose\.width,pose\.height\)/);
  assert.match(script, /function drawWaterfrontBoatWake\(now,targetCtx=waterCtx\)/);
  assert.match(script, /const sternX=pose\.x\+pose\.width\*\.12/);
  assert.match(script, /paint\.quadraticCurveTo\(sternX-spread\*\.42,hullBottom\+side\*4/);
  assert.match(script, /drawWaterfrontBoatReflection\(now,waterCtx\)/);
  assert.match(script, /drawWaterfrontBoatWake\(now,waterCtx\)/);
});


test('the boat navigation lights glow and cast matching light onto the water', () => {
  assert.match(script, /function getWaterfrontBoatLights\(pose,now\)/);
  assert.match(script, /color:'#ffc77f'/);
  assert.match(script, /color:'#ff665f'/);
  assert.match(script, /color:'#dff7ff'/);
  assert.match(script, /function drawWaterfrontBoatLights\(pose,now\)/);
  assert.match(script, /function drawWaterfrontBoatLightReflections\(pose,now,targetCtx=waterCtx\)/);
  assert.match(script, /drawWaterfrontBoatLightReflections\(getWaterfrontBoatPose\(now\),now,waterCtx\)/);
  assert.match(script, /const boatPose=getWaterfrontBoatPose\(now\)/);
  assert.match(script, /drawWaterfrontBoatLights\(boatPose,now\)/);
});


test('the boat bobbing and roll are sampled from the animated water wave field', () => {
  assert.match(script, /function sampleWaterfrontSwell\(x,now\)/);
  assert.match(script, /for\(const band of waterWaveBands\)/);
  assert.match(script, /const crestX=band\.x\*w\+Math\.sin\(phase\*\.72\)\*band\.drift/);
  assert.match(script, /const swell=sampleWaterfrontSwell\(centerX,now\)/);
  assert.match(script, /const bob=baseBob\+swell\.lift/);
  assert.match(script, /const roll=Math\.max\(-\.008,Math\.min\(\.008,swell\.roll\*\.0026\)\)/);
});


test('the boat respects the reduced-motion preference without disabling its presence', () => {
  assert.match(script, /motionScale=reduced\?\.12:1/);
  assert.match(script, /const baseBob=\(Math\.sin\(now\*\.00175\)/);
  assert.match(script, /swell\.lift\*\(mobile\?\.38:\.72\)\*motionScale/);
  assert.match(script, /angle:\(Math\.sin\(now\*\.00105\)\*\.0022\+roll\)\*motionScale/);
});


test('boat pose and wave sampling are cached once per animation frame', () => {
  assert.match(script, /let cachedBoatPoseAt=-1,cachedBoatPoseViewport='',cachedBoatPose=null/);
  assert.match(script, /if\(cachedBoatPose&&cachedBoatPoseAt===now&&cachedBoatPoseViewport===viewportKey\)return cachedBoatPose/);
  assert.match(script, /const viewportKey=w\+'x'\+h\+'@'\+waterlineY/);
  assert.match(script, /cachedBoatPose=\{mobile,width,height,centerX,x:centerX-width\*\.5/);
  assert.match(script, /cachedBoatPoseAt=now;cachedBoatPoseViewport=viewportKey/);
});


test('firework bursts cast a matching coloured glow over the boat and passengers', () => {
  assert.match(script, /function drawWaterfrontBoatFireworkGlow\(pose\)/);
  assert.match(script, /for\(const flare of shellFlares\)/);
  assert.match(script, /const horizontal=Math\.max\(0,1-Math\.abs\(flare\.x-pose\.centerX\)\/\(w\*\.46\)\)/);
  assert.match(script, /const heightFactor=Math\.max\(0,Math\.min\(1,\(waterlineY-flare\.y\)\/\(h\*\.52\)\)\)/);
  assert.match(script, /glow\(pose\.centerX,pose\.y\+pose\.height\*\.48,pose\.width\*\.72,strongest/);
  assert.match(script, /drawWaterfrontBoatFireworkGlow\(boatPose\)/);
});


test('the boat wake and navigation-light pulses respect reduced motion', () => {
  assert.match(script, /wakeMotion=reduced\?\.12:1/);
  assert.match(script, /now\*\.0012\*wakeMotion/);
  assert.match(script, /Math\.sin\(phase\)\*3\*wakeMotion/);
  assert.match(script, /const pulse=reduced\?1:\.82\+\.18\*Math\.sin\(now\*\.0031\)/);
  assert.match(script, /now\*\.0014\*\(reduced\?\.12:1\)/);
});


test('the leisure boat artwork has warm cabin lighting and reflective glazing', async () => {
  const { readFile } = await import('node:fs/promises');
  const boat = await readFile(new URL('../assets/images/waterfront-boat.svg', import.meta.url), 'utf8');
  assert.match(boat, /Warm cabin interior and soft reflections/);
  assert.match(boat, /fill="#ffc879" opacity="\.2"/);
  assert.match(boat, /fill="#ffd28d" opacity="\.19"/);
  assert.match(boat, /stroke="#ffe2ae" stroke-width="2" opacity="\.5"/);
});


test('two boat passengers visibly record the fireworks with illuminated phones', async () => {
  const { readFile } = await import('node:fs/promises');
  const boat = await readFile(new URL('../assets/images/waterfront-boat.svg', import.meta.url), 'utf8');
  assert.match(boat, /rect x="247" y="46" width="8" height="13"/);
  assert.match(boat, /rect x="249" y="48" width="4" height="8"/);
  assert.match(boat, /rect x="636" y="36" width="8" height="14"/);
  assert.match(boat, /rect x="638" y="38" width="4" height="9"/);
});


test('the music passage uses the measured 69.8 BPM beat grid and rocket flight compensation', () => {
  assert.match(script, /const MUSIC_TEMPO_BPM=69\.8/);
  assert.match(script, /const MUSIC_BEAT_SECONDS=60\/MUSIC_TEMPO_BPM/);
  assert.match(script, /const MUSIC_BEAT_ANCHOR_SECONDS=70\.03/);
  assert.match(script, /const MUSIC_CUE_START_SECONDS=72\.26/);
  assert.match(script, /function estimateRocketFlightSeconds\(power\)/);
  assert.match(script, /return Math\.max\(\.62,\.897-\(power-1\.02\)\*\.76\)/);
  assert.match(script, /const synchronizedSalvoPlan=\[/);
  assert.match(script, /beatIndex:16\.5/);
  assert.match(script, /beatIndex:19,shots:3,power:1\.20/);
  assert.doesNotMatch(script, /beatIndex:20,shots:/);
  assert.match(script, /let synchronizedSalvos=\[\]/);
  assert.match(script, /function configureSynchronizedSalvos\(trackStartSeconds\)/);
  assert.match(script, /const hasMeasuredCue=musicLoopOffset===0&&Number\.isFinite\(trackStartSeconds\)&&trackStartSeconds>=MUSIC_CUE_START_SECONDS-1\.5/);
  assert.match(script, /const firstBeatIndex=Math\.ceil\(\(trackStartSeconds\+firstFlight-MUSIC_BEAT_ANCHOR_SECONDS\)\/MUSIC_BEAT_SECONDS-1e-7\)/);
  assert.match(script, /firstImpactBeatSeconds=MUSIC_BEAT_ANCHOR_SECONDS\+firstBeatIndex\*MUSIC_BEAT_SECONDS-trackStartSeconds/);
  assert.match(script, /launchAtSeconds:Math\.max\(0,impactAt-trackStartSeconds-estimateRocketFlightSeconds\(event\.power\)\)/);
  assert.match(script, /let nextSynchronizedSalvo=0/);
});


test('the soundtrack starts with the match and is never restarted at the 3D-to-Cosmos handoff', () => {
  assert.match(script, /function startContinuousSound\(\)/);
  assert.match(script, /music\.play\(\)\.catch/);
  assert.match(script, /music\.currentTime=MUSIC_CUE_START_SECONDS/);
  assert.match(script, /window\.waterfrontAmbienceController\?\.setEnabled\(true\)/);
  assert.match(script, /window\.startContinuousSound=startContinuousSound/);
  assert.match(script, /cosmosMusicStartSeconds=soundEnabled&&musicStarted&&!music\.paused/);
  assert.doesNotMatch(script, /music\.pause\(\)|alignMusicToShowClock|music\.currentTime=Number\.isFinite/);
});

test('the audio element is the master timeline only while playback is actually running', () => {
  assert.match(script, /function getShowElapsedSeconds\(now=performance\.now\(\)\)/);
  assert.match(script, /if\(soundEnabled&&musicStarted&&!music\.paused&&cosmosMusicStartSeconds!==null&&Number\.isFinite\(music\.currentTime\)\)/);
  assert.match(script, /getMusicTimelineSeconds\(\)-cosmosMusicStartSeconds/);
  assert.match(script, /music\.addEventListener\('timeupdate',getMusicTimelineSeconds\)/);
  assert.match(script, /musicLoopOffset\+=duration;\s*musicBeatUsesTrackAnchor=false/);
  assert.match(script, /return finaleStartedAt\?Math\.max\(0,\(now-finaleStartedAt\)\/1000\):0/);
});


test('rocket launches trigger the existing whistle effect before the burst sound', () => {
  assert.match(script, /playFireworkSound\('whistle',performance\.now\(\)\)/);
  assert.match(script, /function playFireworkSound\(kind,now\)/);
  assert.match(script, /kind==='whistle'\?soundFiles\[1\]/);
  assert.match(script, /if\(now-lastWhistleSound<720\)return/);
  assert.match(script, /playFireworkSound\('burst',performance\.now\(\)\)/);
});


test('the soundtrack-locked 15-second sequence deliberately includes the requested flower and heart shells', () => {
  for (const style of ['bouquet', 'heart', 'rose', 'rosace']) {
    assert.ok(script.includes("style:'" + style + "'"), 'the timed finale should schedule ' + style);
  }
  assert.ok(script.includes("{beatIndex:10,shots:2,power:1.10,style:'bouquet'"));
  assert.ok(script.includes("{beatIndex:14,shots:1,power:1.12,style:'heart'"));
  assert.ok(script.includes("{beatIndex:16.5,shots:3,power:1.16,style:'rose'"));
  assert.ok(script.includes("{beatIndex:19,shots:3,power:1.20,style:'rosace'"));
});

test('the countdown fireworks launch from a beat-locked schedule with flight-time compensation', () => {
  assert.match(script, /function launchSynchronizedSalvo\(event\)/);
  assert.match(script, /function updateSynchronizedSalvos\(now\)/);
  assert.match(script, /while\(nextSynchronizedSalvo<synchronizedSalvos\.length&&elapsed>=synchronizedSalvos\[nextSynchronizedSalvo\]\.launchAtSeconds\)/);
  assert.match(script, /launch\(launchX,h\*\.29,event\.power,\{shellStyle:event\.style\}\)/);
  assert.match(script, /updateSynchronizedSalvos\(now\);/);
  assert.match(script, /if\(finalePhase==='complete'&&autoShow&&now>nextAuto\)/);
  assert.match(script, /autoShow=false;nextSynchronizedSalvo=0/);
  assert.doesNotMatch(script, /setTimeout\(\(\)=>launch\(w\*\.22/);
  assert.doesNotMatch(script, /setTimeout\(\(\)=>burst\(w\*\.39/);
});

test('the fifteen-second countdown follows the soundtrack clock while it plays', () => {
  assert.match(script, /const elapsed=Math\.min\(finaleDuration,Math\.max\(0,getShowElapsedSeconds\(now\)\*1000\)\)/);
  assert.match(script, /getShowElapsedSeconds\(now\)>=finaleDuration\/1000/);
});


test('the finale lettering reveal begins on the next measured music beat after both bursts', () => {
  assert.match(script, /function nextMusicBeatElapsed\(now=performance\.now\(\)\)/);
  assert.match(script, /const trackTime=getMusicTimelineSeconds\(\)/);
  assert.match(script, /const beatIndex=Math\.ceil\(\(trackTime-MUSIC_BEAT_ANCHOR_SECONDS\)\/MUSIC_BEAT_SECONDS-1e-7\)/);
  assert.match(script, /finalePhase='reveal';finalePhaseAt=now;finalePhaseBeatAt=nextMusicBeatElapsed\(now\)/);
  assert.match(script, /finalePhase==='reveal'&&getShowElapsedSeconds\(now\)>=finalePhaseBeatAt/);
  assert.match(script, /hold:Math\.round\(MUSIC_BEAT_SECONDS\*10_000\),maxSparks:w<600\?1700:2900,softTransition:true/);
  assert.match(script, /finalePhaseBeatAt=nextMusicBeatElapsed\(now\)\+MUSIC_BEAT_SECONDS\*2/);
  assert.match(script, /finalePhase==='closing'&&getShowElapsedSeconds\(now\)>=finalePhaseBeatAt/);
});


test('the soundtrack is prepared for seamless playback and starts only from the ignition gesture', () => {
  assert.match(script, /const musicSeekableReady=\(async\(\)=>\{/);
  assert.match(script, /const response=await fetch\(music\.src,\{cache:'force-cache'\}\)/);
  assert.match(script, /const musicBlob=await response\.blob\(\)/);
  assert.match(script, /if\(musicStarted\)return false/);
  assert.match(script, /const seekableUrl=URL\.createObjectURL\(musicBlob\)/);
  assert.match(script, /music\.src=seekableUrl;music\.preload='auto';music\.load\(\)/);
  assert.match(script, /music\.dataset\.seekable='true'/);
  assert.match(html, /id="backgroundMusic"[^>]*preload="auto"[^>]*loop/);
  assert.match(script, /const MUSIC_OUTPUT_VOLUME=\.62/);
  assert.match(script, /music\.volume=0;music\.preload='auto';music\.loop=true/);
});

test('the continuous ambience has a single automatic start and no user-operated sound switch', () => {
  assert.match(script, /window\.registerWaterfrontAmbience=controller=>\{/);
  assert.match(script, /function startContinuousSound\(\)/);
  assert.match(script, /function revealContinuousSound\(\)/);
  assert.match(script, /if\(musicFadeInStarted\)controller\.setEnabled\(true\)/);
  assert.match(script, /music\.volume=0;\s*musicStarted=true/);
  assert.match(script, /musicFadeTimer=setInterval\(\(\)=>/);
  assert.match(script, /window\.waterfrontAmbienceController\?\.setEnabled\(true\)/);
  assert.doesNotMatch(script, /waterfrontAmbienceController\?\.setEnabled\(false\)|music\.pause\(\)|setSoundEnabled|soundButton/);
  assert.doesNotMatch(html, /sound-control|soundToggle|soundLabel|Activer le son|Couper le son/);
  assert.match(html, /registerWaterfrontAmbience\?\.\(createWaterfrontAmbience\(\)\)/);
});
