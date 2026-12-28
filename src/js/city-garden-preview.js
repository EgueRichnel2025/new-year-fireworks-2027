import * as THREE from '../../assets/vendor/three/build/three.module.js';
import { GLTFLoader } from '../../assets/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from '../../assets/vendor/three/examples/jsm/loaders/DRACOLoader.js';

const MODEL_URL = new URL('../../assets/3d/city-winter-garden.glb?v=20261227-fuse-centered-10', import.meta.url).href;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

async function startCityGarden() {
  const canvas = document.getElementById('cityGardenScene');
  const poster = document.getElementById('cityGardenPoster');
  const status = document.getElementById('gardenStatus');
  const setStatus = (message) => { if (status) status.textContent = message; };
  if (!canvas) throw new Error('Missing city garden canvas');

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
    depth: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x071522, 0);

  const scene = new THREE.Scene();
  scene.background = null;
  scene.fog = new THREE.Fog(0x15243d, 24, 54);

  const camera = new THREE.PerspectiveCamera(47, window.innerWidth / window.innerHeight, 0.08, 90);
  camera.position.set(0, 5.25, 25.8);
  const lookTarget = new THREE.Vector3(0, 1.95, -4.9);
  camera.lookAt(lookTarget);

  scene.add(new THREE.HemisphereLight(0xc9dfff, 0x26352e, 1.12));
  const moon = new THREE.DirectionalLight(0xc9ddff, 2.65);
  moon.position.set(-7, 12, 7);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = -17;
  moon.shadow.camera.right = 17;
  moon.shadow.camera.top = 17;
  moon.shadow.camera.bottom = -17;
  moon.shadow.bias = -0.00018;
  moon.shadow.normalBias = 0.025;
  scene.add(moon);
  const cityBounce = new THREE.DirectionalLight(0x7199c4, 0.82);
  cityBounce.position.set(7, 4, -12);
  scene.add(cityBounce);

  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath(new URL('../../assets/vendor/three/examples/jsm/libs/draco/gltf/', import.meta.url).href);
  draco.setWorkerLimit(Math.min(2, navigator.hardwareConcurrency || 2));
  loader.setDRACOLoader(draco);
  setStatus('Chargement du parc…');

  let gltf;
  try {
    gltf = await loader.loadAsync(MODEL_URL);
  } catch (error) {
    renderer.dispose();
    draco.dispose();
    setStatus('Impossible de charger le jardin 3D.');
    throw error;
  }

  // Put the exact city-night photograph behind the park so the lawn reads as an urban square,
  // not an isolated snowy clearing. The snow field remains the foreground layer.
  const cityTextureUrl = new URL('../../assets/images/city-night-background.webp', import.meta.url).href;
  const cityTexture = await new THREE.TextureLoader().loadAsync(cityTextureUrl);
  cityTexture.colorSpace = THREE.SRGBColorSpace;
  const cityBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 50.625),
    new THREE.MeshBasicMaterial({ map: cityTexture, toneMapped: false, fog: false })
  );
  cityBackdrop.name = 'Cosmos existing waterfront city backdrop';
  cityBackdrop.position.set(0, 6.8, -13.55);
  scene.add(cityBackdrop);

  const garden = gltf.scene;
  garden.name = 'City winter public garden';
  scene.add(garden);
  const lampLights = [];
  const terrain = garden.getObjectByName('SnowField_RollingSnow');

  garden.traverse((object) => {
    if (!object.isMesh) return;
    object.frustumCulled = true;
    object.castShadow = !object.name.includes('Grass') && !object.name.includes('SnowCrystals');
    object.receiveShadow = true;
    if (object.name.startsWith('ParkLampGlow_')) {
      const light = new THREE.PointLight(0xffbd78, 18, 8.5, 1.65);
      light.position.set(0, 0, 0);
      object.add(light);
      lampLights.push(light);
      if (object.material) {
        object.material.emissive = new THREE.Color(0xffa64a);
        object.material.emissiveIntensity = 2.1;
      }
    }
    if (object.name.includes('Park_Bench_Weathered_Oak')) {
      object.material.roughness = 0.9;
    }
    if (object.name.includes('Promenade')) {
      object.material.roughness = 0.88;
    }
  });

  // A small, soft amber pool around the path makes the lamps feel embedded in the park.
  for (const [x, z] of [[-5.8, 8.1], [5.8, 4.6], [-5.8, 1.0], [5.8, -2.7], [-5.8, -6.3], [5.8, -9.7]]) {
    const groundLight = new THREE.PointLight(0xffaf63, 2.7, 7, 2.1);
    groundLight.position.set(x, 3.35, z);
    scene.add(groundLight);
  }

  // One restrained, drifting snowfall cloud — no cartoon flakes or oversized particles.
  const flakeCount = window.innerWidth < 650 ? 150 : 245;
  const positions = new Float32Array(flakeCount * 3);
  const flakeMotion = [];
  for (let i = 0; i < flakeCount; i++) {
    positions[i * 3] = THREE.MathUtils.randFloatSpread(28);
    positions[i * 3 + 1] = THREE.MathUtils.randFloat(0.4, 11.5);
    positions[i * 3 + 2] = THREE.MathUtils.randFloat(-14, 13);
    flakeMotion.push({
      fall: THREE.MathUtils.randFloat(0.22, 0.62),
      drift: THREE.MathUtils.randFloat(-0.12, 0.12),
      phase: Math.random() * Math.PI * 2,
    });
  }
  const flakeCanvas = document.createElement('canvas');
  flakeCanvas.width = flakeCanvas.height = 32;
  const flakeCtx = flakeCanvas.getContext('2d');
  const flakeGradient = flakeCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  flakeGradient.addColorStop(0, 'rgba(255,255,255,.95)');
  flakeGradient.addColorStop(.45, 'rgba(239,247,255,.70)');
  flakeGradient.addColorStop(1, 'rgba(226,239,255,0)');
  flakeCtx.fillStyle = flakeGradient;
  flakeCtx.fillRect(0, 0, 32, 32);
  const flakeTexture = new THREE.CanvasTexture(flakeCanvas);
  flakeTexture.colorSpace = THREE.SRGBColorSpace;
  const snowGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const snow = new THREE.Points(
    snowGeometry,
    new THREE.PointsMaterial({
      map: flakeTexture,
      color: 0xe8f4ff,
      size: 0.085,
      transparent: true,
      opacity: 0.66,
      alphaTest: 0.035,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  snow.frustumCulled = false;
  scene.add(snow);

  const clock = new THREE.Clock();
  let elapsed = 0;
  let frameCount = 0;
  let ready = false;
  let disposed = false;
  const resize = () => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < 620 ? 57 : 49;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize, { passive: true });
  resize();

  function render() {
    if (disposed) return;
    const delta = Math.min(clock.getDelta(), 0.04);
    elapsed += delta;
    frameCount += 1;

    const points = snowGeometry.attributes.position.array;
    for (let i = 0; i < flakeCount; i++) {
      const offset = i * 3;
      const wind = Math.sin(elapsed * 0.28 + flakeMotion[i].phase);
      points[offset] += (flakeMotion[i].drift + wind * 0.035) * delta;
      points[offset + 1] -= flakeMotion[i].fall * delta;
      points[offset + 2] += Math.cos(elapsed * 0.22 + flakeMotion[i].phase) * delta * 0.018;
      if (points[offset + 1] < -0.25) {
        points[offset] = THREE.MathUtils.randFloatSpread(28);
        points[offset + 1] = THREE.MathUtils.randFloat(8.5, 12.5);
        points[offset + 2] = THREE.MathUtils.randFloat(-14, 13);
      }
    }
    snowGeometry.attributes.position.needsUpdate = true;

    // Barely perceptible lamp warmth variation; it should read as real light, not an effect.
    for (let i = 0; i < lampLights.length; i++) {
      lampLights[i].intensity = 16.5 + Math.sin(elapsed * 1.25 + i * 1.7) * 0.6;
    }
    // Subtle camera breathing to keep the preview alive without turning it into a fly-through.
    camera.position.x = Math.sin(elapsed * 0.12) * 0.06;
    camera.position.y = 5.25 + Math.sin(elapsed * 0.17) * 0.025;
    camera.lookAt(lookTarget);
    renderer.render(scene, camera);

    if (!ready) {
      ready = true;
      canvas.dataset.ready = 'true';
      if (poster) poster.classList.add('is-ready');
      setStatus('Parc urbain · vue 3D');
    }
    canvas.dataset.frames = String(frameCount);
  }
  renderer.setAnimationLoop(render);

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    window.removeEventListener('resize', resize);
    renderer.setAnimationLoop(null);
    renderer.dispose();
    draco.dispose();
    flakeTexture.dispose();
    cityTexture.dispose();
  };
  window.addEventListener('pagehide', cleanup, { once: true });
  return { scene, camera, renderer, dispose: cleanup };
}

startCityGarden().catch((error) => {
  console.error('City garden preview failed:', error);
  const status = document.getElementById('gardenStatus');
  if (status) status.textContent = 'Erreur de chargement — voir la console.';
});
