import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const previewHtml = readFileSync(resolve(root, 'winter-garden-preview.html'), 'utf8');
const previewModuleSource = readFileSync(resolve(root, 'src/js/city-garden-preview.js'), 'utf8');
const moduleSource = readFileSync(resolve(root, 'src/js/winter-intro.js'), 'utf8');
const blenderSource = readFileSync(resolve(root, 'scripts/blender/create_city_winter_garden.py'), 'utf8');
const inlineScript = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? '';

const asset = (relative) => resolve(root, relative);

test('the winter intro uses a locally vendored Three.js runtime and GLTFLoader', () => {
  assert.match(html, /"three":"\.\/assets\/vendor\/three\/build\/three\.module\.js"/);
  assert.match(moduleSource, /from '\.\.\/\.\.\/assets\/vendor\/three\/build\/three\.module\.js'/);
  assert.match(moduleSource, /from '\.\.\/\.\.\/assets\/vendor\/three\/examples\/jsm\/loaders\/GLTFLoader\.js'/);
  assert.match(moduleSource, /from '\.\.\/\.\.\/assets\/vendor\/three\/examples\/jsm\/loaders\/DRACOLoader\.js'/);
  assert.match(moduleSource, /setDRACOLoader\(dracoLoader\)/);
  assert.match(moduleSource, /setDecoderPath/);
  for (const file of [
    'assets/vendor/three/build/three.module.js',
    'assets/vendor/three/build/three.core.js',
    'assets/vendor/three/examples/jsm/loaders/GLTFLoader.js',
    'assets/vendor/three/LICENSE.txt',
  ]) assert.ok(existsSync(asset(file)), `missing local Three.js dependency ${file}`);
});

test('lighting the match produces only its own ignition sound', () => {
  const lightMatch = moduleSource.match(/function lightMatch\(\) \{([\s\S]*?)\n  \}/)?.[1] ?? '';
  assert.match(lightMatch, /introAudio\.matchLit\(\)/);
  assert.doesNotMatch(lightMatch, /startContinuousSound|revealContinuousSound|introAudio\.(launch|burst)/);
});

test('touching the main fuse starts the continuous soundtrack alongside the fuse hiss', () => {
  const igniteFuse = moduleSource.match(/function igniteAtMainFuse\(\) \{([\s\S]*?)\n  \}/)?.[1] ?? '';
  assert.match(igniteFuse, /introAudio\.igniteFuse\(\)/);
  assert.match(igniteFuse, /window\.startContinuousSound\?\.\(\)/);
  assert.ok(igniteFuse.indexOf('introAudio.igniteFuse()') < igniteFuse.indexOf('window.startContinuousSound'));
  assert.doesNotMatch(igniteFuse, /introAudio\.(launch|burst)/);
});

test('rocket launch audio and music reveal happen only when the first rocket begins to move', () => {
  const launch = moduleSource.match(/function beginBranchLaunch\(index, seconds\) \{([\s\S]*?)\n  \}/)?.[1] ?? '';
  assert.match(launch, /introAudio\.launch\(index\)/);
  assert.match(launch, /if \(index === 0\) window\.revealContinuousSound\?\.\(\)/);
  assert.ok(launch.indexOf('introAudio.launch(index)') < launch.indexOf('window.revealContinuousSound'));
});

test('explosion samples are triggered by the actual 3D rocket burst event', () => {
  const burstStart = moduleSource.indexOf('function launchFireworkBurst(');
  const burstEnd = moduleSource.indexOf('const previousStyles', burstStart);
  const burst = moduleSource.slice(burstStart, burstEnd);
  assert.match(burst, /introAudio\.burst\(index\)/);
});

test('the Blender source and exported GLB are committed assets', () => {
  for (const [file, minimumBytes] of [
    ['assets/3d/city-winter-garden.blend', 250_000],
    ['assets/3d/city-winter-garden.glb', 500_000],
    ['assets/3d/models/snowy-winter-oak-tree.glb', 100_000],
    ['assets/3d/textures/snow-albedo.jpg', 10_000],
    ['assets/3d/textures/snow-normal.png', 100_000],
  ]) {
    assert.ok(existsSync(asset(file)), 'missing 3D asset ' + file);
    assert.ok(statSync(asset(file)).size > minimumBytes, '3D asset is unexpectedly small: ' + file);
  }
  assert.match(blenderSource, /Park_Snowy_Oak_/);
  assert.match(blenderSource, /grounded_stick_firework_rocket/);
  assert.ok(blenderSource.includes('RocketWoodenStick_{index:02d}'));
  assert.ok(blenderSource.includes('RocketProjectile_{index:02d}'));
  assert.doesNotMatch(blenderSource, /MortarTube_|MortarRack_|firework_mortar_tube/);
  assert.ok(moduleSource.includes('city-winter-garden.glb'));
  assert.match(blenderSource, /export_draco_mesh_compression_enable=True/);
});

test('the exported GLB uses Draco mesh compression and remains phone-friendly', () => {
  const file = readFileSync(asset('assets/3d/city-winter-garden.glb'));
  assert.equal(file.toString('ascii', 0, 4), 'glTF');
  const version = file.readUInt32LE(4);
  assert.equal(version, 2);
  const jsonLength = file.readUInt32LE(12);
  const jsonType = file.toString('ascii', 16, 20);
  assert.equal(jsonType, 'JSON');
  const document = JSON.parse(file.toString('utf8', 20, 20 + jsonLength).trim());
  assert.ok(document.extensionsUsed.includes('KHR_draco_mesh_compression'));
  assert.ok(document.meshes.some(mesh => mesh.primitives.some(primitive => primitive.extensions?.KHR_draco_mesh_compression)));
  assert.ok(file.length < 8_000_000, 'the compressed garden should stay below 8 MB');
});

test('the park contains mature snowy oaks, a snow field and four grounded stick rockets', () => {
  assert.match(moduleSource, /SnowField_RollingSnow/);
  assert.match(moduleSource, /getObjectByName/);
  assert.match(moduleSource, /RocketProjectile_/);
  assert.match(blenderSource, /Park_Snowy_Oak_/);
  assert.ok(blenderSource.includes('snowy-winter-oak-tree.glb'));
  assert.ok(blenderSource.includes('rocket_xs = [-5.8, -3.7, 3.7, 5.8]'));
  assert.ok(blenderSource.includes('RocketProjectile_{index:02d}'));
  assert.ok(blenderSource.includes('RocketWoodenStick_{index:02d}'));
  assert.doesNotMatch(blenderSource, /MortarTube_|MortarRack_/);
  assert.ok(moduleSource.includes('const rocketDepth = 10.8'));
  assert.match(moduleSource, /Park_Furniture_and_Rocket_Details/);
  assert.match(blenderSource, /ParkLampGlow_/);
});

test('the garden GLB contains one visible braided fuse network with four rocket branches', () => {
  assert.ok(blenderSource.includes('Park_Firework_Fuses'));
  assert.ok(blenderSource.includes('Shared_Main_Ignition_Fuse'));
  assert.ok(blenderSource.includes('Rocket_{index:02d}_Individual_Fuse'));
  assert.ok(blenderSource.includes('Shared_Fuse_Four_Way_Knot'));
  assert.ok(blenderSource.includes('dry flax fibres'));
  assert.match(blenderSource, /path, 0\.022, fuse_jacket, 9/);
  assert.match(moduleSource, /TubeGeometry\(curve, 96, 0\.031, 7/);
  assert.ok(moduleSource.includes('color: 0x66704f'));
  assert.ok(blenderSource.includes('surface = terrain_height(x, depth)'));
  assert.ok(blenderSource.includes('surface += 0.047'));
  assert.ok(blenderSource.includes('return surface + 0.085'));
  assert.ok(moduleSource.includes('(paverTop ? 0.047 : 0) + 0.085'));
  assert.ok(moduleSource.includes('const fuseSurfaceY = (x, z) =>'));
  assert.ok(moduleSource.includes('const drapeFuseCurve = (curve) =>'));
  assert.ok(moduleSource.includes('point.y = Math.max(point.y, fuseSurfaceY(point.x, point.z))'));
  assert.ok(blenderSource.includes('def fuse_ground_point(x, depth):'));
  assert.ok(blenderSource.includes('point.z = fuse_surface_height(point.x, -point.y)'));
  assert.match(moduleSource, /fuseSurfaceY\(0, 16\.2\)/);
  assert.match(moduleSource, /fuseSurfaceY\(0, 14\.2\)/);
  assert.match(moduleSource, /fuseSurfaceY\(tailX, tailDepth\)/);
  assert.ok(moduleSource.includes("garden.getObjectByName('Park_Firework_Fuses')"));
  assert.ok(moduleSource.includes('staticFusePreview.visible = false'));
});

test('the shared fuse and all four branches are on the camera side of the rocket row', () => {
  assert.match(moduleSource, /const fuseStart = new THREE\.Vector3\(0, fuseSurfaceY\(0, 16\.2\), 16\.2\)/);
  assert.match(moduleSource, /const junction = new THREE\.Vector3\(0, fuseSurfaceY\(0, 14\.2\)/);
  assert.match(moduleSource, /new THREE\.Vector3\(0, fuseSurfaceY\(0, 15\.45\), 15\.45\)/);
  assert.match(moduleSource, /new THREE\.Vector3\(0, fuseSurfaceY\(0, 14\.7\), 14\.7\)/);
  assert.match(moduleSource, /fuseSurfaceY\(x \* 0\.18, 13\.25\)/);
  assert.match(moduleSource, /fuseSurfaceY\(approachX, 12\.25\)/);
  assert.match(moduleSource, /fuseSurfaceY\(x \* 0\.88, 11\.35\)/);
  assert.match(blenderSource, /fuse_start = fuse_ground_point\(0\.0, 16\.2\)/);
  assert.match(blenderSource, /fuse_junction = fuse_ground_point\(0\.0, 14\.2\)/);
  assert.match(blenderSource, /fuse_ground_point\(0\.0, 15\.45\)/);
  assert.match(blenderSource, /fuse_ground_point\(0\.0, 14\.7\)/);
  assert.match(blenderSource, /fuse_ground_point\(x \* 0\.18, 13\.25\)/);
  assert.match(blenderSource, /fuse_ground_point\(x \* 0\.64, 12\.25\)/);
  assert.match(blenderSource, /fuse_ground_point\(x \* 0\.88, 11\.35\)/);
  assert.ok(moduleSource.includes('const rocketDepth = 10.8'));
});

test('the production intro loads the winter park GLB and the existing city-night backdrop', () => {
  assert.ok(moduleSource.includes('city-winter-garden.glb'));
  assert.match(moduleSource, /city-night-background\.webp/);
  assert.match(moduleSource, /cityBackdrop\.position\.set\(0, 6\.8, -13\.55\)/);
  assert.match(moduleSource, /portraitLayout \? 6\.3 : 5\.25/);
  assert.match(moduleSource, /portraitLayout \? 35\.5 : 25\.8/);
  assert.match(moduleSource, /new THREE\.Vector3\(0, 1\.95, -4\.9\)/);
});

test('winter garden asset URLs preserve the GitHub Pages project subpath', () => {
  const pagesModuleUrl = 'https://eguerichnel2025.github.io/new-year-fireworks-2027/src/js/winter-intro.js';
  const previewModuleUrl = 'https://eguerichnel2025.github.io/new-year-fireworks-2027/src/js/city-garden-preview.js';
  const mainModelPath = moduleSource.match(/const MODEL_URL = new URL\('([^']+)', import\.meta\.url\)\.href;/)?.[1];
  const previewModelPath = previewModuleSource.match(/const MODEL_URL = new URL\('([^']+)', import\.meta\.url\)\.href;/)?.[1];
  assert.ok(mainModelPath, 'the production model URL must be resolved from its module URL');
  assert.ok(previewModelPath, 'the preview model URL must be resolved from its module URL');
  assert.equal(new URL(mainModelPath, pagesModuleUrl).pathname, '/new-year-fireworks-2027/assets/3d/city-winter-garden.glb');
  assert.equal(new URL(previewModelPath, previewModuleUrl).pathname, '/new-year-fireworks-2027/assets/3d/city-winter-garden.glb');
  assert.match(previewModuleSource, /new URL\('\.\.\/\.\.\/assets\/images\/city-night-background\.webp', import\.meta\.url\)/);
  assert.match(moduleSource, /new URL\('\.\.\/\.\.\/assets\/images\/city-night-background\.webp', import\.meta\.url\)/);
});

test('portrait framing keeps the full winter garden and outer rockets visible on narrow screens', () => {
  assert.match(moduleSource, /let portraitLayout = window\.innerWidth \/ Math\.max\(1, window\.innerHeight\) < 0\.85/);
  assert.match(moduleSource, /portraitLayout \? 6\.3 : 5\.25/);
  assert.match(moduleSource, /portraitLayout \? 35\.5 : 25\.8/);
  assert.match(moduleSource, /portraitLayout \? 62 : \(width < 620 \? 57 : 49\)/);
  assert.match(moduleSource, /camera\.position\.z = initialCameraPosition\.z/);
  assert.match(moduleSource, /camera\.position\.copy\(initialCameraPosition\)/);
  assert.match(moduleSource, /matchHitArea\.scale\.setScalar\(portraitLayout \? 2 : 1\)/);
});

test('the visible fuse revision bypasses stale cached garden assets and scripts', () => {
  const revision = '20261227-fuse-centered-10';
  assert.ok(moduleSource.includes(`city-winter-garden.glb?v=${revision}`));
  assert.ok(previewModuleSource.includes(`city-winter-garden.glb?v=${revision}`));
  assert.ok(html.includes('winter-intro.js?v=20261228-github-pages-path-fix-1'));
  assert.ok(previewHtml.includes('city-garden-preview.js?v=20261228-github-pages-path-fix-1'));
});

test('the match is a physical 3D object with no hand or character asset', () => {
  assert.match(moduleSource, /const match = new THREE\.Group\(\)/);
  assert.match(moduleSource, /CylinderGeometry\(0\.022, 0\.029, 0\.77/);
  assert.match(moduleSource, /SphereGeometry\(0\.051/);
  assert.match(moduleSource, /const matchFlame = createFlame/);
  assert.doesNotMatch(html, /hand-lit-match|handMatchImage|drawMatchHand|hand\.svg/i);
  assert.doesNotMatch(moduleSource, /handMatchImage|drawMatchHand|hand-lit-match|hand\.svg/i);
});

test('the match requires a user touch to light and a drag to the centered fuse to ignite', () => {
  assert.match(moduleSource, /const matchHeadStart = new THREE\.Vector3\(1\.28, fuseSurfaceY\(1\.28, 16\.2\)/);
  assert.match(moduleSource, /matchFlame\.visible = false/);
  assert.match(moduleSource, /function lightMatch\(\)/);
  assert.match(moduleSource, /function igniteAtMainFuse\(\)/);
  assert.match(moduleSource, /function handleMatchKeyDown\(event\)/);
  assert.doesNotMatch(moduleSource, /matchHeadStart\.clone\(\)\.lerp/);
  assert.match(html, /id="winterScene" tabindex="0" aria-label=/);
  assert.match(moduleSource, /canvas\.addEventListener\('pointerdown', handleMatchPointerDown\)/);
  assert.match(moduleSource, /canvas\.addEventListener\('pointermove', handleMatchPointerMove\)/);
  assert.match(moduleSource, /pointerRaycaster\.intersectObject\(matchHitArea, false\)/);
  assert.match(moduleSource, /Math\.hypot\(target\.x - fuseStart\.x, target\.z - fuseStart\.z\) < 0\.46/);
  assert.match(moduleSource, /if \(ignitionStartedAt === null\) \{/);
  assert.match(html, /pointer-events:auto;touch-action:none/);
  assert.match(html, /id="winterInteractionHint" role="status"/);
});

test('each stage of the tactile winter ignition plays its synchronized sound effect', () => {
  assert.ok(moduleSource.includes("import { createWinterIntroAudio } from './winter-intro-audio.mjs?v="));
  assert.ok(moduleSource.includes('introAudio.matchLit()'));
  assert.ok(moduleSource.includes('introAudio.igniteFuse()'));
  assert.ok(moduleSource.includes('introAudio.launch(index)'));
  assert.ok(moduleSource.includes('introAudio.burst(index)'));
  assert.ok(moduleSource.includes('function disposeIntroAudio()'));
  assert.ok(moduleSource.includes('introAudio.dispose()'));
  assert.ok(moduleSource.includes("introSampleIds = { whistle: 'fireworkWhistle', burst: 'fireworkBurst', echo: 'fireworkEcho' }"));
});

test('one shared ground fuse feeds four rocket branches and launches the rockets', () => {
  assert.match(moduleSource, /Main braided ignition fuse/);
  assert.match(moduleSource, /Rocket branch fuse/);
  assert.match(moduleSource, /The common knot and all branches stay on the camera-facing side/);
  assert.ok(moduleSource.includes('MAIN_DELAY = 0.18'));
  assert.ok(moduleSource.includes('MAIN_DURATION = 3.35'));
  assert.ok(moduleSource.includes('BRANCH_DURATION = 0.92'));
  assert.ok(moduleSource.includes('ROCKET_LAUNCH_INTERVAL = 0'));
  assert.match(moduleSource, /const branchStart = mainStart \+ MAIN_DURATION;/);
  assert.match(moduleSource, /const progress = clamp01\(\(seconds - branchStart\) \/ BRANCH_DURATION\)/);
  assert.ok(moduleSource.includes('branchCords[index].setProgress(progress)'));
  assert.ok(moduleSource.includes('canvas.dataset.branchFusesLit = String(litBranchCount)'));
  assert.ok(moduleSource.includes('canvas.dataset.branchFusesBurning = String(burningBranchCount)'));
  assert.ok(moduleSource.includes('const branchEmberLights = branchCurves.map'));
  assert.ok(moduleSource.includes('const lastBranchSparkTimes = branchCurves.map(() => 0)'));
  assert.ok(moduleSource.includes('branchLight.intensity = 3.2'));
  assert.ok(moduleSource.includes('emitSparks(point, 2, 0.92)'));
  assert.ok(moduleSource.includes('canvas.dataset.branchEmberLights = String(branchEmberLights.filter((light) => light.intensity > 0.5).length)'));
  assert.match(moduleSource, /const launchAt = branchStart \+ BRANCH_DURATION \+ index \* ROCKET_LAUNCH_INTERVAL/);
  assert.match(moduleSource, /rocketLaunchCount === rockets.filter\(Boolean\).length\) firstLaunchAt = seconds/);
  assert.ok(moduleSource.includes('beginBranchLaunch(index, seconds)'));
  assert.match(moduleSource, /RocketProjectile_/);
});

test('snowfall, braided fuses, sparks and smoke are animated in WebGL', () => {
  for (const token of [
    'function addBraidedFuse',
    'new THREE.TubeGeometry(curve, 96, 0.04, 6, false)',
    'TubeGeometry',
    'function updateFuse',
    'function updateParticles',
    'new THREE.Points',
    'function addSmoke',
    'uWinterWindTime',
  ]) assert.ok(moduleSource.includes(token), `missing 3D animation feature: ${token}`);
});

test('the four rockets launch together before the camera reveals the waterfront panorama', () => {
  assert.match(moduleSource, /function updateCamera/);
  assert.ok(moduleSource.includes('ROCKET_LAUNCH_INTERVAL = 0'));
  assert.ok(moduleSource.includes("canvas.dataset.rocketLaunchTimes = rockets.map((candidate) => candidate?.userData.launch?.start ?? '').join(',')"));
  assert.match(moduleSource, /rocketFormationBounds\.expandByPoint\(scratchVector\)/);
  assert.match(moduleSource, /rocketFormationBounds\.getCenter\(rocketFormationCenter\)/);
  assert.match(moduleSource, /rocketFormationBounds\.getSize\(rocketFormationSize\)/);
  assert.match(moduleSource, /canvas\.dataset\.rocketCameraCount = String\(framedRocketCount\)/);
  assert.match(moduleSource, /for \(const rocket of rockets\)/);
  assert.doesNotMatch(moduleSource, /firstRocketPos/);
  assert.match(moduleSource, /camera.position.lerp\(desiredCamera, 1 - Math.exp\(-deltaForCamera \* 1\.35\)\)/);
  assert.doesNotMatch(moduleSource, /const leader = rockets\[0\]/);
  assert.match(moduleSource, /FOLLOW_DURATION = 3\.15/);
  assert.ok(moduleSource.includes('const visibleEffectsDrained = fireworkParticles.length === 0'));
  assert.ok(moduleSource.includes('if (!preview && aerialShowFinished && visibleEffectsDrained)'));
  assert.ok(moduleSource.includes('window.requestAnimationFrame(() => canvas.remove())'));
  assert.doesNotMatch(moduleSource, /FADE_DURATION|PANORAMA_HOLD|canvas\.style\.opacity/);
  assert.match(moduleSource, /onComplete\(\)/);
  assert.match(inlineScript, /window\.startCosmosShow=\(\)=>/);
});

test('all four rockets create coloured 3D bursts with particles, flashes and ocean reflections', () => {
  assert.ok(moduleSource.includes('const fireworkPalette = [0xff3d5b, 0x58aaff, 0x49e6a3, 0xc47bff]'));
  assert.ok(moduleSource.includes('const fireworkCapacity = 4 * 160 + 12 * 80'));
  assert.ok(moduleSource.includes('const mobileScale = window.innerWidth < 620 ? 0.62 : 1'));
  assert.ok(moduleSource.includes('size: 0.29'));
  assert.ok(moduleSource.includes('const fireworkStreaks = new THREE.LineSegments(fireworkStreakGeometry, fireworkStreakMaterial)'));
  assert.ok(moduleSource.includes('fireworkStreakGeometry.setDrawRange(0, fireworkParticles.length * 2)'));
  assert.ok(moduleSource.includes('particleLife = [2.65, 3.35]'));
  assert.ok(moduleSource.includes('vertexColors: true'));
  assert.ok(moduleSource.includes('function launchFireworkBurst('));
  assert.ok(moduleSource.includes('projectile.userData.exploded = true'));
  assert.ok(moduleSource.includes('canvas.dataset.fireworkExplosions = String(explosionCount)'));
  assert.doesNotMatch(moduleSource, /new THREE\.PointLight\(colorHex/);
  assert.ok(moduleSource.includes('function addOceanReflection(index, origin, colorHex)'));
  assert.ok(moduleSource.includes('Ocean_Firework_Reflection_'));
  assert.ok(moduleSource.includes('cityBackdrop.position.z + 0.065'));
  assert.ok(moduleSource.includes('entry.material.opacity = 0.24 * fade * shimmer'));
  assert.ok(moduleSource.includes('geometry.setIndex(indices)'));
  assert.ok(moduleSource.includes('Ocean_Reflection_Strips_'));
  assert.ok(moduleSource.includes('launchFireworkBurst(index, explosionPosition, seconds)'));
});

test('the four 3D opening rockets explode into distinct heart, bouquet, rose and rosace profiles', () => {
  assert.ok(moduleSource.includes("const introBurstStyles = ['heart', 'bouquet', 'rose', 'rosace']"));
  assert.ok(moduleSource.includes('style = introBurstStyles[index % introBurstStyles.length]'));
  assert.ok(moduleSource.includes('heartX = 16 * Math.sin(angle) ** 3'));
  assert.ok(moduleSource.includes('heartY = 13 * Math.cos(angle)'));
  assert.ok(moduleSource.includes("} else if (style === 'bouquet') {"));
  assert.ok(moduleSource.includes("const petals = style === 'rose' ? 5 : 8"));
  assert.ok(moduleSource.includes('const petalWave = 0.5 + 0.5 * Math.cos(petals * angle)'));
  assert.ok(moduleSource.includes('canvas.dataset.fireworkStyles ='));
});

test('the continuous 3D aerial salvos cycle through all four floral profiles', () => {
  assert.ok(moduleSource.includes('style: introBurstStyles[aerial.sequence % introBurstStyles.length]'));
  assert.ok(moduleSource.includes('particleCount: 80'));
  assert.ok(moduleSource.includes('function updateAerialSalvos(seconds)'));
});

test('the explosion camera frames the city and water photograph before a delayed handoff', () => {
  assert.ok(moduleSource.includes('const panoramaTarget = new THREE.Vector3(0, cityBackdrop.position.y, cityBackdrop.position.z)'));
  assert.ok(moduleSource.includes('const panoramaFov = camera.aspect < 0.85 ? 82 : 62'));
  assert.ok(moduleSource.includes('const panoramaDistance = camera.aspect < 0.85 ? 54 : Math.max(42.1, imageFitDistance)'));
  assert.ok(moduleSource.includes('cityBackdrop.scale.setScalar(THREE.MathUtils.lerp(1, targetBackdropScale, transition))'));
  assert.ok(moduleSource.includes('entry.group.scale.set(cityBackdrop.scale.x, cityBackdrop.scale.y, 1)'));
  assert.ok(moduleSource.includes('camera.position.lerpVectors(panoramaStartPosition, panoramaPosition, transition)'));
  assert.ok(moduleSource.includes('cameraTarget.lerpVectors(panoramaStartTarget, panoramaTarget, transition)'));
  assert.ok(moduleSource.includes("'ocean-city-panorama'"));
  assert.ok(moduleSource.includes('firstExplosionAt = seconds'));
  assert.ok(moduleSource.includes('gardenFadeMaterials'));
  assert.ok(moduleSource.includes('gardenFadeProgress'));
  assert.ok(moduleSource.includes('garden.visible = gardenFadeProgress < 0.995'));
  assert.ok(moduleSource.includes('const fuseFadeMaterials = [fuseBaseMaterial, ...fuseFiberMaterials, ignitionMaterial, emberMaterial]'));
  assert.ok(moduleSource.includes('material.opacity = fuseFadeBaseOpacities[index] * fuseOpacity'));
  assert.ok(moduleSource.includes('cityBackdrop.rotation.x = -Math.asin(cameraElevationRatio) * transition'));
  assert.ok(moduleSource.includes('(seconds - panoramaStartAt) / 1.35'));
});

test('the waterfront finale keeps launching new 3D salvos while earlier bursts are still fading', () => {
  assert.ok(moduleSource.includes('const AERIAL_SALVO_INTERVAL = 0.68'));
  assert.ok(moduleSource.includes('const AERIAL_SALVO_DURATION = 8.0'));
  assert.ok(moduleSource.includes('const AERIAL_SALVO_START_DELAY = 0.36'));
  assert.ok(moduleSource.includes('duration: 0.94 + (sequence % 3) * 0.08'));
  assert.ok(moduleSource.includes('function launchAerialSalvo(seconds)'));
  assert.ok(moduleSource.includes('function updateAerialSalvos(seconds)'));
  assert.ok(moduleSource.includes('screenPointOnWaterfrontPlane(x, 0.91)'));
  assert.ok(moduleSource.includes('particleCount: 80'));
  assert.ok(moduleSource.includes('particleLife: [2.4, 2.95]'));
  assert.ok(moduleSource.includes('updateAerialSalvos(seconds)'));
  assert.ok(moduleSource.includes('canvas.dataset.aerialSalvosLaunched = String(aerialSalvoCount)'));
  assert.ok(moduleSource.includes('canvas.dataset.aerialSalvosActive = String(aerialShells.length)'));
  assert.ok(moduleSource.includes('const aerialShowFinished = panoramaStartAt !== null'));
  assert.ok(moduleSource.includes('seconds - panoramaStartAt >= AERIAL_SALVO_DURATION'));
  assert.ok(moduleSource.includes('aerialShells.length === 0'));
  assert.ok(moduleSource.includes('if (!preview && aerialShowFinished && visibleEffectsDrained)'));
  assert.ok(inlineScript.includes("burst(w*.69,h*.29,activePalette,1.05,'chrysanthemum')"));
  assert.doesNotMatch(inlineScript, /setTimeout\(\(\)=>burst\(w\*\.69,h\*\.29/);
});

test('the firework particle renderer uses dynamic GPU buffers and constant-time particle removal', () => {
  assert.ok(moduleSource.includes('fireworkGeometry.attributes.position.setUsage(THREE.DynamicDrawUsage)'));
  assert.ok(moduleSource.includes('fireworkStreakGeometry.attributes.position.setUsage(THREE.DynamicDrawUsage)'));
  assert.ok(moduleSource.includes('const damping = Math.max(0, 1 - particle.drag * delta)'));
  assert.ok(moduleSource.includes('fireworkParticles[i] = fireworkParticles[fireworkParticles.length - 1]'));
  assert.ok(moduleSource.includes('sparkData[i] = sparkData[sparkData.length - 1]'));
  assert.ok(moduleSource.includes('const pixelRatioForViewport = () =>'));
  assert.ok(moduleSource.includes('(lowPowerDevice ? 1.0 : 1.5)'));
  assert.ok(moduleSource.includes('(lowPowerDevice ? 1.25 : 1.75)'));
  assert.ok(moduleSource.includes('const fireworkCapacity = 4 * 160 + 12 * 80'));
  assert.ok(moduleSource.includes('function pushFireworkParticle(particle)'));
  assert.ok(moduleSource.includes('fireworkParticles[fireworkCapacity - 1] = particle'));
  assert.ok(moduleSource.includes('canvas.dataset.fireworkParticleCapacity = String(fireworkCapacity)'));
});

test('WebGL and Cosmos preserve sharper output on high-DPI screens with device-aware limits', () => {
  assert.match(moduleSource, /window\.innerWidth < 620\s+\? \(lowPowerDevice \? 1\.0 : 1\.5\)\s+: \(lowPowerDevice \? 1\.25 : 1\.75\)/);
  assert.match(inlineScript, /dpr=Math\.min\(devicePixelRatio\|\|1,innerWidth<620\?1\.5:1\.75\)/);
});

test('smoke uses one pooled GPU point cloud instead of per-puff sprite draw calls', () => {
  assert.ok(moduleSource.includes('const smokePuffCapacity = reducedMotion ? 18 : (window.innerWidth < 620 ? 24 : 36)'));
  assert.ok(moduleSource.includes('const smokePoints = new THREE.Points(smokeGeometry, smokeMaterial)'));
  assert.ok(moduleSource.includes('new THREE.ShaderMaterial('));
  assert.ok(moduleSource.includes('smokeGeometry.setDrawRange(0, smokePuffs.length)'));
  assert.ok(moduleSource.includes('smokeGeometry.attributes.aOpacity.needsUpdate = true'));
  assert.doesNotMatch(moduleSource, /smokeMaterial\.clone\(\)|new THREE\.Sprite\(spriteMaterial\)/);
});

test('the 3D finale hands off on the same waterfront frame with no fade-to-another-scene', () => {
  assert.ok(moduleSource.includes('const visibleEffectsDrained = fireworkParticles.length === 0'));
  assert.ok(moduleSource.includes('&& fireworkFlashes.length === 0'));
  assert.ok(moduleSource.includes('&& smokePuffs.length === 0'));
  assert.ok(moduleSource.includes('&& sparkData.length === 0'));
  assert.ok(moduleSource.includes('renderer.render(scene, camera);'));
  assert.ok(moduleSource.includes('finishHandoff();'));
  assert.ok(moduleSource.includes("document.body.classList.remove('winter-intro-active')"));
  assert.ok(moduleSource.includes('onComplete();'));
  assert.ok(moduleSource.includes('window.requestAnimationFrame(() => canvas.remove())'));
  assert.doesNotMatch(moduleSource, /FADE_DURATION|PANORAMA_HOLD|canvas\.style\.opacity|canvas\.style\.visibility/);
});

test('the Cosmos 2D particle engine reuses cached sprites instead of rebuilding gradients per spark', () => {
  assert.ok(inlineScript.includes('function getParticleStamp(color)'));
  assert.ok(inlineScript.includes('function getSmokeStamp(tint)'));
  assert.ok(inlineScript.includes('this.stamp=getParticleStamp(color)'));
  assert.ok(inlineScript.includes('ctx.drawImage(this.stamp'));
  assert.ok(inlineScript.includes('ctx.drawImage(this.stamp,this.x-radius,this.y-radius,radius*2,radius*2)'));
  assert.ok(inlineScript.includes('const sparkParticleLimit=reduced?360:(w<600?560:900)'));
  assert.ok(inlineScript.includes('const limit=reduced?18:(w<600?28:42)'));
  assert.ok(inlineScript.includes('const maxSparks=options.maxSparks||(w<600?1700:2900)'));
  assert.ok(inlineScript.includes('previousX:x,previousY:y'));
  assert.ok(inlineScript.includes('this.previousX=this.x;this.previousY=this.y'));
  const sparkClass = inlineScript.split('class Spark{')[1].split('class CrossetteSpark')[0];
  assert.doesNotMatch(sparkClass, /this\.trail/);
});

test('the live loading percentage and progress bar reach 100 only after the garden renders', () => {
  assert.match(html, /<div id="winterLoading" role="status" aria-live="polite"/);
  assert.match(html, /Préparation du jardin d’hiver/);
  assert.match(html, /Chargement du jardin 3D/);
  assert.match(html, /id="winterLoadingPercent">0%/);
  assert.match(html, /id="winterLoadingProgress" role="progressbar"/);
  assert.match(html, /id="winterLoadingBar"/);
  assert.match(html, /winter-loading-spinner/);
  assert.match(html, /winter-loading-track/);
  assert.match(html, /winter-loading-bar/);
  assert.match(html, /@keyframes winterLoaderSpin/);
  assert.doesNotMatch(html, /winterLoaderSweep/);
  assert.match(moduleSource, /function updateLoadingProgress\(value, caption\)/);
  assert.match(moduleSource, /event\.loaded \/ event\.total/);
  assert.match(moduleSource, /loader\.load\(/);
  assert.match(moduleSource, /updateLoadingProgress\(100, 'Jardin prêt !'\)/);
  assert.match(moduleSource, /loadingScreen\.classList\.add\('is-ready'\)/);
  assert.match(moduleSource, /if \(loadingScreen\) loadingScreen\.remove\(\)/);
});

test('the approved Cosmos interface remains in place but is hidden during the 3D intro', () => {
  assert.match(html, /<body class="winter-intro-active">/);
  assert.match(html, /<canvas id="winterScene" tabindex="0"/);
  assert.doesNotMatch(html, /winterPoster|city-winter-garden-loading\.webp/);
  assert.doesNotMatch(moduleSource, /winterPoster|city-winter-garden-loading\.webp/);
  assert.match(html, /body\.winter-intro-active #sky/);
  assert.match(html, /<div class="control-dock" role="toolbar"/);
  assert.match(html, /id="wishButton"/);
  assert.match(html, /id="fullscreenButton"/);
  assert.match(html, /id="shareButton"/);
  assert.match(html, /id="finaleTimer">00:15</);
  assert.doesNotMatch(html, /soundToggle|sound-control/);
  assert.doesNotMatch(html, /class="topbar"|class="app-bar"|class="navbar"/);
});

test('the fifteen-second finale timer starts only after the camera handoff', () => {
  assert.match(inlineScript, /const finaleDuration=15_000/);
  assert.match(inlineScript, /let finaleStartedAt=0/);
  assert.match(inlineScript, /finaleStartedAt=now;countdownPaintAt=0/);
  assert.match(inlineScript, /finalePhase==='idle'&&getShowElapsedSeconds\(now\)>=finaleDuration\/1000/);
  assert.match(html, /onComplete:\(\)=>window\.startCosmosShow\(\)/);
  assert.match(inlineScript, /document\.body\.classList\.add\('is-live'\)/);
});


test('the park uses full-size flagstones, has no artificial green shrub clumps and keeps trees off the central path', () => {
  assert.ok(blenderSource.includes('for row in range(30):'));
  assert.ok(blenderSource.includes('for col in range(6):'));
  assert.ok(blenderSource.includes('broad, irregular rectangular granite slabs'));
  assert.doesNotMatch(blenderSource, /WinterShrub_Foliage_|Park_Winter_Shrubs_Evergreen/);
  assert.ok(blenderSource.includes('(-12.0, 7.6, 3.45)'));
  assert.ok(blenderSource.includes('(12.3, -0.2, 3.55)'));
});


test('park benches use cast-iron end frames, structural braces and armrest supports', () => {
  for (const token of [
    'bench_frame_vertices',
    'Two substantial cast-iron end frames',
    'front leg',
    'inclined back upright',
    'decorative return brace',
    'Proper armrest posts',
    'Park_Benches_Cast_Iron_Frames',
  ]) assert.ok(blenderSource.includes(token), 'missing realistic bench structure: ' + token);
});


test('park benches have five timber seat slats, five reclined back slats, oak armrests and visible bolts', () => {
  for (const token of [
    'seat_depths=[-.172,-.086,0.0,.086,.172]',
    'Bench_{index:02d}_Seat_Slat_{slat:02d}',
    'for slat in range(5):',
    'Bench_{index:02d}_Back_Slat_{slat+1:02d}',
    'back_angle=math.radians(12)',
    'Bench_{index:02d}_Oak_Armrest_{side:+d}',
    'Bench_{index:02d}_Seat_Bolt_',
    'Bench_{index:02d}_Back_Bolt_',
    'wood_noise',
    'Bench_{index:02d}_Seat_Snow_Patch_',
  ]) assert.ok(blenderSource.includes(token), 'missing bench timber detail: ' + token);
  assert.doesNotMatch(blenderSource, /Bench_\{index:02d\}_seat_|Bench_\{index:02d\}_back_/);
});


test('the exported bench timber has a non-white oak fallback color for glTF', () => {
  assert.ok(blenderSource.includes("wood_bsdf.inputs['Base Color'].default_value=(.19,.105,.055,1)"));
  assert.ok(blenderSource.includes('glTF has no exportable Noise node fallback'));
  assert.ok(blenderSource.includes('wood_bsdf.inputs[\'Roughness\'].default_value=.76'));
});


test('bench oak base color stays unlinked from unsupported procedural nodes for glTF export', () => {
  assert.ok(blenderSource.includes("wood_bsdf.inputs['Base Color'].default_value=(.19,.105,.055,1)"));
  assert.ok(blenderSource.includes('Keep the Principled base color unlinked'));
  assert.doesNotMatch(blenderSource, /wood_links\.new\(wood_ramp\.outputs\['Color'\],wood_bsdf\.inputs\['Base Color'\]\)/);
});
