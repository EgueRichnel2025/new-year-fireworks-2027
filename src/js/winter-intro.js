import * as THREE from '../../assets/vendor/three/build/three.module.js';
import { GLTFLoader } from '../../assets/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from '../../assets/vendor/three/examples/jsm/loaders/DRACOLoader.js';
import { createWinterIntroAudio } from './winter-intro-audio.mjs?v=20261228-match-fuse-audio-1';

const MODEL_URL = new URL('../../assets/3d/city-winter-garden.glb?v=20261227-fuse-centered-10', import.meta.url).href;
const TAU = Math.PI * 2;
const clamp01 = (value) => Math.max(0, Math.min(1, value));
const smooth = (value) => { const t = clamp01(value); return t * t * (3 - 2 * t); };
const rand = (min, max) => min + Math.random() * (max - min);

/**
 * Start the 3D winter opening. The model and renderer are deliberately isolated
 * from the already-approved Cosmos canvas and controls. onComplete is called only
 * after the continuous waterfront fireworks have naturally completed and Cosmos has taken over the same panorama.
 */
export async function startWinterIntro({ onComplete = () => {}, preview = false } = {}) {
  const canvas = document.getElementById('winterScene');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!canvas) throw new Error('Missing #winterScene canvas');

  const introAudioSamples = new Map();
  const introSampleIds = { whistle: 'fireworkWhistle', burst: 'fireworkBurst', echo: 'fireworkEcho' };
  const introAudio = createWinterIntroAudio({
    playSample(kind, { volume = 0.5, delayMs = 0 } = {}) {
      const template = document.getElementById(introSampleIds[kind]);
      if (!template) return;
      const sample = template.cloneNode(true);
      sample.preload = 'auto';
      sample.volume = Math.max(0, Math.min(1, volume));
      let timer = 0;
      const cleanup = () => {
        if (timer) window.clearTimeout(timer);
        sample.pause();
        sample.removeAttribute('src');
        sample.load();
        introAudioSamples.delete(sample);
      };
      introAudioSamples.set(sample, cleanup);
      sample.addEventListener('ended', cleanup, { once: true });
      const play = () => {
        timer = 0;
        try { sample.currentTime = 0; } catch { /* metadata may still be loading */ }
        sample.play().catch((error) => {
          console.warn('Winter intro firework sample could not play:', error);
          cleanup();
        });
      };
      if (delayMs > 0) timer = window.setTimeout(play, delayMs);
      else play();
    },
  });
  function disposeIntroAudio() {
    for (const cleanup of [...introAudioSamples.values()]) cleanup();
    void introAudio.dispose();
  }

  canvas.dataset.stage = 'loading';
  const interactionHint = document.getElementById('winterInteractionHint');
  const loadingScreen = document.getElementById('winterLoading');
  const loadingBar = document.getElementById('winterLoadingBar');
  const loadingPercent = document.getElementById('winterLoadingPercent');
  const loadingCaption = document.getElementById('winterLoadingCaption');
  const loadingProgress = document.getElementById('winterLoadingProgress');
  let displayedLoadingProgress = 0;

  function updateLoadingProgress(value, caption) {
    const next = Math.max(displayedLoadingProgress, Math.min(100, Math.round(value)));
    displayedLoadingProgress = next;
    if (loadingBar) loadingBar.style.width = `${next}%`;
    if (loadingPercent) loadingPercent.textContent = `${next}%`;
    if (loadingProgress) loadingProgress.setAttribute('aria-valuenow', String(next));
    if (loadingCaption && caption) loadingCaption.textContent = caption;
  }

  updateLoadingProgress(1, 'Initialisation du chargement…');

  const lowPowerDevice = (navigator.hardwareConcurrency || 4) <= 4
    || (navigator.deviceMemory || 8) <= 4;
  // Preserve detail on high-density mobile screens while keeping a bounded GPU cost.
  // Lower-power devices retain a 1.5x floor instead of falling back to a visibly soft 1x render.
  const pixelRatioForViewport = () => Math.min(
    window.devicePixelRatio || 1,
    lowPowerDevice ? 1.5 : 2.0
  );
  let renderPixelRatio = pixelRatioForViewport();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    });
  } catch (error) {
    console.error('WebGL is not available for the winter intro:', error);
    finishFallback();
    return null;
  }

  renderer.setPixelRatio(renderPixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = false;
  const scene = new THREE.Scene();
  scene.background = null;
  renderer.setClearColor(0x071522, 0);
  scene.fog = new THREE.FogExp2(0x15243d, 0.014);

  let portraitLayout = window.innerWidth / Math.max(1, window.innerHeight) < 0.85;
  const camera = new THREE.PerspectiveCamera(
    portraitLayout ? 62 : (window.innerWidth < 620 ? 57 : 49),
    window.innerWidth / window.innerHeight,
    0.08,
    90
  );
  // Portrait screens are much narrower than the original desktop composition.
  // Move back and widen the vertical field of view so the outer rockets and fuse branches stay visible.
  const initialCameraPosition = new THREE.Vector3(
    0,
    portraitLayout ? 6.3 : 5.25,
    portraitLayout ? 35.5 : 25.8
  );
  const initialLookAt = new THREE.Vector3(0, 1.95, -4.9);
  camera.position.copy(initialCameraPosition);
  camera.lookAt(initialLookAt);

  scene.add(new THREE.HemisphereLight(0xc9e1ff, 0x172521, 1.12));
  const moon = new THREE.DirectionalLight(0xc6dcff, 2.65);
  moon.position.set(-5.8, 10.5, 5.4);
  moon.castShadow = false;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = -15;
  moon.shadow.camera.right = 15;
  moon.shadow.camera.top = 14;
  moon.shadow.camera.bottom = -14;
  moon.shadow.bias = -0.00016;
  moon.shadow.normalBias = 0.025;
  scene.add(moon);
  const blueFill = new THREE.DirectionalLight(0x80b4ee, 0.82);
  blueFill.position.set(8, 5, -8);
  scene.add(blueFill);
  const warmGardenBounce = new THREE.PointLight(0xffb56f, 8.5, 12, 2);
  warmGardenBounce.position.set(-1.1, 1.2, 5.1);
  scene.add(warmGardenBounce);

  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath(new URL('../../assets/vendor/three/examples/jsm/libs/draco/gltf/', import.meta.url).href);
  dracoLoader.setWorkerLimit(Math.min(2, navigator.hardwareConcurrency || 2));
  loader.setDRACOLoader(dracoLoader);
  let gltf;
  try {
    updateLoadingProgress(3, 'Téléchargement du jardin 3D…');
    gltf = await new Promise((resolve, reject) => {
      loader.load(
        MODEL_URL,
        resolve,
        (event) => {
          // Prefer actual transferred bytes. If the server omits Content-Length,
          // use a bounded asymptotic estimate and never claim completion early.
          const fraction = event.total > 0
            ? event.loaded / event.total
            : 1 - Math.exp(-event.loaded / (5.5 * 1024 * 1024));
          updateLoadingProgress(3 + Math.min(1, fraction) * 74, 'Téléchargement du jardin 3D…');
        },
        reject
      );
    });
  } catch (error) {
    console.error('The Blender winter-garden model could not be loaded:', error);
    renderer.dispose();
    dracoLoader.dispose();
    finishFallback();
    return null;
  }
  updateLoadingProgress(80, 'Préparation du modèle 3D…');

  let cityTexture;
  try {
    const textureUrl = new URL('../../assets/images/city-night-background.webp', import.meta.url).href;
    cityTexture = await new THREE.TextureLoader().loadAsync(textureUrl, (event) => {
      const fraction = event.total > 0
        ? event.loaded / event.total
        : 1 - Math.exp(-event.loaded / (180 * 1024));
      updateLoadingProgress(80 + Math.min(1, fraction) * 11, 'Chargement du décor…');
    });
  } catch (error) {
    console.warn('The city backdrop texture could not be loaded; continuing without it.', error);
    cityTexture = new THREE.Texture();
    updateLoadingProgress(91, 'Préparation du jardin 3D…');
  }
  cityTexture.colorSpace = THREE.SRGBColorSpace;
  updateLoadingProgress(92, 'Assemblage de la scène 3D…');
  const cityBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 50.625),
    new THREE.MeshBasicMaterial({ map: cityTexture, toneMapped: false, fog: false })
  );
  cityBackdrop.name = 'Cosmos existing city-night backdrop';
  cityBackdrop.position.set(0, 6.8, -13.55);
  scene.add(cityBackdrop);

  updateLoadingProgress(95, 'Assemblage du jardin et des éclairages…');
  const garden = gltf.scene;
  // Materials are cloned once so the garden can gently dissolve into the
  // waterfront photograph without changing the source GLB or other previews.
  const gardenMaterialCopies = new Map();
  const gardenFadeMaterials = [];
  let gardenFadePrepared = false;
  const getGardenFadeMaterial = (source) => {
    let material = gardenMaterialCopies.get(source);
    if (!material) {
      material = source.clone();
      material.userData.winterBaseOpacity = material.opacity ?? 1;
      gardenMaterialCopies.set(source, material);
      gardenFadeMaterials.push(material);
    }
    return material;
  };
  // The GLB copy is visible in the static garden preview; the intro draws animated equivalents.
  const staticFusePreview = garden.getObjectByName('Park_Firework_Fuses');
  if (staticFusePreview) staticFusePreview.visible = false;
  scene.add(garden);
  const grassUniforms = [];
  const lanternLights = [];
  let ground = null;
  garden.traverse((object) => {
    if (!object.isMesh) return;
    const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
    const clonedMaterials = sourceMaterials.map(getGardenFadeMaterial);
    object.material = Array.isArray(object.material) ? clonedMaterials : clonedMaterials[0];
    object.frustumCulled = true;
    object.castShadow = false;
    object.receiveShadow = false;
    if (object.name === 'SnowField_RollingSnow') ground = object;
    if (object.name.startsWith('Grass_')) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        material.side = THREE.DoubleSide;
        material.roughness = 0.96;
        const uniform = { value: 0 };
        const previousCompile = material.onBeforeCompile;
        material.onBeforeCompile = (shader, rendererInstance) => {
          if (previousCompile) previousCompile(shader, rendererInstance);
          shader.uniforms.uWinterWindTime = uniform;
          shader.vertexShader = shader.vertexShader.replace(
            '#include <common>',
            '#include <common>\nuniform float uWinterWindTime;'
          );
          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
              float winterBladeMask = clamp(position.y * 2.1, 0.0, 1.0);
              float winterGust = sin(uWinterWindTime * 1.15 + position.x * 0.71 + position.z * 0.36);
              transformed.x += winterGust * 0.045 * winterBladeMask;
              transformed.z += cos(uWinterWindTime * 0.72 + position.x * 0.24) * 0.025 * winterBladeMask;`
          );
        };
        material.customProgramCacheKey = () => 'cosmos-winter-grass-wind-v1';
        grassUniforms.push(uniform);
      }
      object.castShadow = false;
    }
    if (object.name === 'Park_Furniture_and_Rocket_Details') {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.roughness = Math.max(material.roughness ?? 0.8, 0.78);
    }
    if (object.name.startsWith('ParkLampGlow_')) {
      const lanternLight = new THREE.PointLight(0xffbd78, 15.5, 8.5, 1.75);
      lanternLight.position.set(0, 0, 0);
      object.add(lanternLight);
      lanternLights.push(lanternLight);
      object.material.emissive = new THREE.Color(0xffa64a);
      object.material.emissiveIntensity = 1.25;
    }
  });
  if (!ground) console.warn('The exported garden has no SnowField_RollingSnow mesh; fuse height uses a fallback.');

  const surfaceRay = new THREE.Raycaster();
  const rayOrigin = new THREE.Vector3();
  const rayDown = new THREE.Vector3(0, -1, 0);
  const surfaceY = (x, z) => {
    if (!ground) return 0.08;
    rayOrigin.set(x, 5, z);
    surfaceRay.set(rayOrigin, rayDown);
    surfaceRay.far = 8;
    const hit = surfaceRay.intersectObject(ground, false)[0];
    return hit ? hit.point.y : 0.08;
  };

  // Follow the actual support surface: snow outside the promenade and the
  // raised granite tops where the fuses cross its paving stones.
  const pathCenter = (z) => {
    const t = (10.5 - z) / 20;
    return -0.48 + 1.05 * Math.sin(t * Math.PI * 1.15) - 0.28 * t;
  };
  const fuseSurfaceY = (x, z) => {
    const paverTop = Math.abs(x - pathCenter(z)) < 2.52 && z >= 10.0 && z <= 15.6;
    return surfaceY(x, z) + (paverTop ? 0.047 : 0) + 0.085;
  };
  const drapeFuseCurve = (curve) => {
    const points = curve.getPoints(180);
    for (const point of points) {
      point.y = Math.max(point.y, fuseSurfaceY(point.x, point.z));
    }
    return new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.25);
  };

  // The common knot and all branches stay on the camera-facing side of the rocket row.
  const fuseStart = new THREE.Vector3(0, fuseSurfaceY(0, 16.2), 16.2);
  const junction = new THREE.Vector3(0, fuseSurfaceY(0, 14.2), 14.2);
  const mainFuse = drapeFuseCurve(new THREE.CatmullRomCurve3([
    fuseStart,
    new THREE.Vector3(0, fuseSurfaceY(0, 15.45), 15.45),
    new THREE.Vector3(0, fuseSurfaceY(0, 14.7), 14.7),
    junction,
  ], false, 'centripetal', 0.32));

  const rocketXs = [-5.8, -3.7, 3.7, 5.8];
  const rocketDepth = 10.8;
  const branchCurves = rocketXs.map((x, index) => {
    const side = x < 0 ? -1 : 1;
    const approachX = x * 0.64;
    const tailX = x + side * 0.11;
    const tailDepth = rocketDepth - 0.24;
    const tailGround = new THREE.Vector3(
      tailX,
      fuseSurfaceY(tailX, tailDepth),
      tailDepth
    );
    // The final raised section visibly meets the lower edge of the rocket casing.
    const rocketContact = new THREE.Vector3(
      x + side * 0.095,
      surfaceY(x + side * 0.095, rocketDepth) + 0.82,
      rocketDepth
    );
    return drapeFuseCurve(new THREE.CatmullRomCurve3([
      junction,
      new THREE.Vector3(x * 0.18, fuseSurfaceY(x * 0.18, 13.25), 13.25),
      new THREE.Vector3(approachX, fuseSurfaceY(approachX, 12.25), 12.25),
      new THREE.Vector3(x * 0.88, fuseSurfaceY(x * 0.88, 11.35), 11.35),
      tailGround,
      rocketContact,
    ], false, 'centripetal', 0.28));
  });

  const fuseBaseMaterial = new THREE.MeshStandardMaterial({
    color: 0x354438,
    roughness: 1,
    metalness: 0,
  });
  const fuseFiberMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x66704f, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x242e28, roughness: 1 }),
  ];
  const ignitionMaterial = new THREE.MeshBasicMaterial({
    color: 0xff8c32,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emberMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd47c,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  function addBraidedFuse(curve, name) {
    const group = new THREE.Group();
    group.name = name;
    const core = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.031, 7, false), fuseBaseMaterial);
    group.add(core);
    // Three thin helices make the cord read as braided fibre in close-up.
    const sampleCount = 190;
    const tangent = new THREE.Vector3();
    const axis = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3();
    const up = new THREE.Vector3();
    for (let strand = 0; strand < 2; strand++) {
      const points = [];
      for (let i = 0; i <= sampleCount; i++) {
        const t = i / sampleCount;
        const point = curve.getPoint(t);
        curve.getTangent(t, tangent).normalize();
        side.crossVectors(tangent, axis);
        if (side.lengthSq() < 0.0001) side.set(1, 0, 0);
        side.normalize();
        up.crossVectors(tangent, side).normalize();
        const angle = t * Math.PI * 2 * 21 + strand * Math.PI;
        point.addScaledVector(side, Math.cos(angle) * 0.019);
        point.addScaledVector(up, Math.sin(angle) * 0.019);
        points.push(point);
      }
      const fiberCurve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.25);
      group.add(new THREE.Mesh(
        new THREE.TubeGeometry(fiberCurve, 220, 0.0062, 4, false),
        fuseFiberMaterials[strand]
      ));
    }
    scene.add(group);
    const ignitionGeometry = new THREE.TubeGeometry(curve, 96, 0.04, 6, false);
    ignitionGeometry.setDrawRange(0, 0);
    const ignition = new THREE.Mesh(ignitionGeometry, ignitionMaterial);
    ignition.renderOrder = 3;
    scene.add(ignition);
    const ember = createFlame(0xff8c32, 0xffe0a0, 0.34);
    ember.visible = false;
    scene.add(ember);
    return {
      curve,
      group,
      ignition,
      ember,
      indexCount: 96 * 6 * 6,
      setProgress(progress) {
        const value = clamp01(progress);
        ignition.geometry.setDrawRange(0, Math.floor(value * this.indexCount));
        if (value > 0.001) {
          ember.visible = true;
          const point = curve.getPoint(value);
          const tangentAtPoint = curve.getTangent(value).normalize();
          ember.position.copy(point);
          ember.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangentAtPoint);
          const flicker = 0.88 + Math.sin(performance.now() * 0.026 + value * 15) * 0.12;
          ember.scale.setScalar(flicker);
        } else {
          ember.visible = false;
        }
      },
    };
  }

  function createFlame(outerColor = 0xff8a2f, innerColor = 0xffe1a0, scale = 1) {
    const group = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.ConeGeometry(0.105 * scale, 0.36 * scale, 9, 1),
      new THREE.MeshBasicMaterial({ color: outerColor, transparent: true, opacity: 0.92, depthWrite: false })
    );
    outer.position.y = 0.15 * scale;
    const inner = new THREE.Mesh(
      new THREE.ConeGeometry(0.052 * scale, 0.23 * scale, 8, 1),
      new THREE.MeshBasicMaterial({ color: innerColor, transparent: true, opacity: 0.96, depthWrite: false })
    );
    inner.position.y = 0.11 * scale;
    group.add(outer, inner);
    group.userData.outer = outer;
    group.userData.inner = inner;
    return group;
  }

  const mainCord = addBraidedFuse(mainFuse, 'Main braided ignition fuse');
  const branchCords = branchCurves.map((curve, index) => addBraidedFuse(curve, `Rocket branch fuse ${index + 1}`));
  // Each branch owns its own moving ember, point light and spark cadence.
  // A single shared light would otherwise illuminate only the last branch in the loop.
  const branchEmberLights = branchCurves.map((curve) => {
    const light = new THREE.PointLight(0xff8c32, 0, 3.4, 2);
    scene.add(light);
    return light;
  });
  const lastBranchSparkTimes = branchCurves.map(() => 0);

  // The matchstick is a complete 3D prop. There is deliberately no hand or character.
  const match = new THREE.Group();
  match.name = 'Single wooden matchstick';
  const woodMaterial = new THREE.MeshStandardMaterial({ color: 0xb9824a, roughness: 0.9 });
  const matchShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.029, 0.77, 10), woodMaterial);
  match.add(matchShaft);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.051, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x9b3021, roughness: 0.72, emissive: 0x230600 })
  );
  head.position.y = 0.402;
  match.add(head);
  const matchFlame = createFlame(0xff6d22, 0xffe9ae, 0.75);
  matchFlame.visible = false;
  scene.add(matchFlame);
  const matchGlow = new THREE.PointLight(0xff8c38, 0, 3.4, 2);
  scene.add(matchGlow);

  // Invisible enlarged hit target makes the small physical match usable on touch screens.
  const matchHitArea = new THREE.Mesh(
    new THREE.SphereGeometry(0.39, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, colorWrite: false, depthWrite: false })
  );
  matchHitArea.position.set(0, 0.035, 0);
  // Enlarge only the invisible target on touch layouts; the match itself stays unchanged.
  matchHitArea.scale.setScalar(portraitLayout ? 2 : 1);
  match.add(matchHitArea);
  scene.add(match);

  // The match begins beside the centered lead, on the camera-facing side of the path.
  const matchHeadStart = new THREE.Vector3(1.28, fuseSurfaceY(1.28, 16.2) + 0.055, 16.2);
  const matchHeadPosition = matchHeadStart.clone();
  const matchDirection = fuseStart.clone().sub(matchHeadStart).normalize();
  const matchQuaternion = new THREE.Quaternion();
  let matchLit = false;
  let matchDragging = false;
  let activeMatchPointerId = null;
  let ignitionStartedAt = null;
  let lastMatchSparkTime = 0;
  const matchDragOffset = new THREE.Vector3();

  function setMatchHeadPosition(headPosition, faceFuse = false) {
    matchHeadPosition.copy(headPosition);
    if (faceFuse) {
      const towardFuse = fuseStart.clone().sub(matchHeadPosition);
      if (towardFuse.lengthSq() > 0.0001) matchDirection.copy(towardFuse.normalize());
      matchQuaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), matchDirection);
    }
    match.position.copy(matchHeadPosition).addScaledVector(matchDirection, -0.402);
    match.quaternion.copy(matchQuaternion);
  }
  setMatchHeadPosition(matchHeadStart, true);

  function setInteractionHint(message, hidden = false) {
    if (!interactionHint) return;
    interactionHint.textContent = message;
    interactionHint.hidden = hidden;
  }

  const pointerRaycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  function setPointerRay(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    pointerNdc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    pointerRaycaster.setFromCamera(pointerNdc, camera);
    return true;
  }

  function pointerHitsMatch(event) {
    return setPointerRay(event) && pointerRaycaster.intersectObject(matchHitArea, false).length > 0;
  }

  function pointerGroundPoint(event) {
    if (!ground || !setPointerRay(event)) return null;
    const hit = pointerRaycaster.intersectObject(ground, false)[0];
    return hit ? hit.point.clone() : null;
  }

  function lightMatch() {
    if (matchLit || ignitionStartedAt !== null) return;
    matchLit = true;
    introAudio.matchLit();
    matchFlame.position.copy(matchHeadPosition).add(new THREE.Vector3(0, 0.035, 0));
    matchFlame.quaternion.identity();
    matchFlame.visible = true;
    matchGlow.position.copy(matchHeadPosition).add(new THREE.Vector3(0, 0.12, 0));
    matchGlow.intensity = 2.8;
    canvas.dataset.matchState = 'lit';
    canvas.dataset.phase = 'match-lit-awaiting-drag';
    setInteractionHint('Faites glisser l’allumette jusqu’à la mèche centrale.');
  }

  function igniteAtMainFuse() {
    if (ignitionStartedAt !== null) return;
    setMatchHeadPosition(fuseStart.clone().add(new THREE.Vector3(0, 0.055, 0)), true);
    introAudio.igniteFuse();
    window.startContinuousSound?.();
    ignitionStartedAt = timelineSeconds;
    matchDragging = false;
    if (activeMatchPointerId !== null) {
      try {
        if (canvas.hasPointerCapture(activeMatchPointerId)) canvas.releasePointerCapture(activeMatchPointerId);
      } catch {}
      activeMatchPointerId = null;
    }
    match.visible = false;
    matchFlame.visible = false;
    matchGlow.intensity = 0;
    canvas.dataset.matchState = 'contact';
    canvas.dataset.phase = 'match-contact';
    canvas.dataset.ignitionStartedAt = ignitionStartedAt.toFixed(3);
    canvas.style.cursor = 'default';
    setInteractionHint('La mèche s’allume…');
    window.setTimeout(() => setInteractionHint('', true), 1450);
  }

  function handleMatchPointerDown(event) {
    if (ignitionStartedAt !== null || !pointerHitsMatch(event)) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    if (!matchLit) {
      lightMatch();
      return;
    }
    matchDragging = true;
    activeMatchPointerId = event.pointerId;
    const groundPoint = pointerGroundPoint(event);
    if (groundPoint) matchDragOffset.set(
      matchHeadPosition.x - groundPoint.x,
      0,
      matchHeadPosition.z - groundPoint.z
    );
    try { canvas.setPointerCapture(event.pointerId); } catch {}
    canvas.dataset.matchState = 'dragging';
    canvas.dataset.phase = 'match-dragging';
    setInteractionHint('Approchez la tête de l’allumette de l’extrémité de la mèche.');
  }

  function handleMatchPointerMove(event) {
    if (matchDragging && event.pointerId === activeMatchPointerId) {
      event.preventDefault();
      const groundPoint = pointerGroundPoint(event);
      if (!groundPoint) return;
      const target = new THREE.Vector3(
        groundPoint.x + matchDragOffset.x,
        0,
        groundPoint.z + matchDragOffset.z
      );
      target.y = fuseSurfaceY(target.x, target.z) + 0.055;
      setMatchHeadPosition(target, true);
      if (Math.hypot(target.x - fuseStart.x, target.z - fuseStart.z) < 0.46) {
        igniteAtMainFuse();
      }
      return;
    }
    if (pointerHitsMatch(event)) canvas.style.cursor = matchLit ? 'grab' : 'pointer';
    else canvas.style.cursor = 'default';
  }

  function endMatchDrag(event) {
    if (!matchDragging || event.pointerId !== activeMatchPointerId) return;
    matchDragging = false;
    activeMatchPointerId = null;
    try {
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    } catch {}
    if (ignitionStartedAt === null) {
      canvas.dataset.matchState = 'lit';
      canvas.dataset.phase = 'match-lit-awaiting-drag';
      setInteractionHint('Faites glisser l’allumette jusqu’à la mèche centrale.');
    }
  }

  function handleMatchKeyDown(event) {
    if (event.code !== 'Enter' && event.code !== 'Space') return;
    event.preventDefault();
    if (!matchLit) lightMatch();
    else igniteAtMainFuse();
  }

  canvas.addEventListener('pointerdown', handleMatchPointerDown);
  canvas.addEventListener('pointermove', handleMatchPointerMove);
  canvas.addEventListener('pointerup', endMatchDrag);
  canvas.addEventListener('pointercancel', endMatchDrag);
  function handleMatchPointerLeave() {
    if (!matchDragging) canvas.style.cursor = 'default';
  }
  canvas.addEventListener('pointerleave', handleMatchPointerLeave);
  canvas.addEventListener('keydown', handleMatchKeyDown);
  canvas.dataset.matchState = 'unlit';
  canvas.dataset.phase = 'match-awaiting-light';

  // Four separate launch projectiles exported by Blender retain their individual pivots.
  const rockets = rocketXs.map((x, index) => {
    const projectile = garden.getObjectByName(`RocketProjectile_${String(index + 1).padStart(2, '0')}`);
    if (!projectile) console.warn(`Missing RocketProjectile_${String(index + 1).padStart(2, '0')} in winter-garden.glb`);
    const exhaust = createFlame(0xff6a22, 0xffe7a3, 1.55);
    exhaust.rotation.x = Math.PI;
    exhaust.position.y = -0.58;
    exhaust.visible = false;
    const light = new THREE.PointLight(0xff8c37, 0, 8, 2);
    light.position.y = -0.48;
    if (projectile) {
      projectile.add(exhaust, light);
      projectile.userData.exhaust = exhaust;
      projectile.userData.exhaustLight = light;
      projectile.userData.launch = null;
      projectile.userData.exploded = false;
    }
    return projectile;
  });

  // Snowfall is a single dynamic point cloud, not hundreds of separate objects.
  const snowCount = reducedMotion ? (window.innerWidth < 650 ? 72 : 110) : (window.innerWidth < 650 ? 210 : 360);
  const snowPositions = new Float32Array(snowCount * 3);
  const snowData = [];
  for (let i = 0; i < snowCount; i++) {
    const x = rand(-12, 12), y = rand(0.25, 7.4), z = rand(-11, 9);
    snowPositions.set([x, y, z], i * 3);
    snowData.push({ speed: rand(0.42, 1.35), drift: rand(-0.24, 0.2), phase: rand(0, TAU), size: rand(0.55, 1.45) });
  }
  const snowFlakeCanvas = document.createElement('canvas');
  snowFlakeCanvas.width = snowFlakeCanvas.height = 32;
  const snowFlakeContext = snowFlakeCanvas.getContext('2d');
  const snowFlakeGradient = snowFlakeContext.createRadialGradient(16, 16, 0.8, 16, 16, 15.5);
  snowFlakeGradient.addColorStop(0, 'rgba(255,255,255,1)');
  snowFlakeGradient.addColorStop(0.42, 'rgba(244,250,255,.92)');
  snowFlakeGradient.addColorStop(0.78, 'rgba(224,240,255,.36)');
  snowFlakeGradient.addColorStop(1, 'rgba(220,238,255,0)');
  snowFlakeContext.fillStyle = snowFlakeGradient;
  snowFlakeContext.fillRect(0, 0, 32, 32);
  const snowFlakeTexture = new THREE.CanvasTexture(snowFlakeCanvas);
  snowFlakeTexture.colorSpace = THREE.SRGBColorSpace;
  const snowGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowfall = new THREE.Points(
    snowGeometry,
    new THREE.PointsMaterial({ map: snowFlakeTexture, color: 0xeaf5ff, size: 0.12, transparent: true, opacity: 0.82, alphaTest: 0.025, depthWrite: false, sizeAttenuation: true })
  );
  snowfall.frustumCulled = false;
  scene.add(snowfall);

  // A soft radial sprite is reused for all moving smoke puffs.
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = smokeCanvas.height = 64;
  const smokeContext = smokeCanvas.getContext('2d');
  const smokeGradient = smokeContext.createRadialGradient(32, 32, 2, 32, 32, 32);
  smokeGradient.addColorStop(0, 'rgba(210,224,238,.52)');
  smokeGradient.addColorStop(0.3, 'rgba(153,174,196,.30)');
  smokeGradient.addColorStop(0.72, 'rgba(97,119,146,.09)');
  smokeGradient.addColorStop(1, 'rgba(70,89,112,0)');
  smokeContext.fillStyle = smokeGradient;
  smokeContext.fillRect(0, 0, 64, 64);
  const smokeTexture = new THREE.CanvasTexture(smokeCanvas);
  smokeTexture.colorSpace = THREE.SRGBColorSpace;
  const smokePuffCapacity = reducedMotion ? 18 : (window.innerWidth < 620 ? 24 : 36);
  const smokePositions = new Float32Array(smokePuffCapacity * 3);
  const smokeSizes = new Float32Array(smokePuffCapacity);
  const smokeOpacities = new Float32Array(smokePuffCapacity);
  const smokeGeometry = new THREE.BufferGeometry();
  smokeGeometry.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3).setUsage(THREE.DynamicDrawUsage));
  smokeGeometry.setAttribute('aSize', new THREE.BufferAttribute(smokeSizes, 1).setUsage(THREE.DynamicDrawUsage));
  smokeGeometry.setAttribute('aOpacity', new THREE.BufferAttribute(smokeOpacities, 1).setUsage(THREE.DynamicDrawUsage));
  smokeGeometry.setDrawRange(0, 0);
  const smokeMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uSmokeMap: { value: smokeTexture },
      uSmokeTint: { value: new THREE.Color(0xb9c8d7) },
      uViewportHeight: { value: window.innerHeight * renderPixelRatio },
      uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aOpacity;
      uniform float uViewportHeight;
      uniform float uTanHalfFov;
      varying float vSmokeOpacity;
      void main() {
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewPosition;
        float viewDepth = max(0.1, -viewPosition.z);
        gl_PointSize = clamp(aSize * uViewportHeight / (2.0 * viewDepth * uTanHalfFov), 2.0, 76.0);
        vSmokeOpacity = aOpacity;
      }
    `,
    fragmentShader: `
      uniform sampler2D uSmokeMap;
      uniform vec3 uSmokeTint;
      varying float vSmokeOpacity;
      void main() {
        float alpha = texture2D(uSmokeMap, gl_PointCoord).a * vSmokeOpacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(uSmokeTint, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const smokePoints = new THREE.Points(smokeGeometry, smokeMaterial);
  smokePoints.frustumCulled = false;
  smokePoints.renderOrder = 8;
  scene.add(smokePoints);
  const smokePuffs = [];
  function addSmoke(position, scale = 0.24) {
    if (smokePuffs.length >= smokePuffCapacity) {
      smokePuffs[0] = smokePuffs[smokePuffs.length - 1];
      smokePuffs.pop();
    }
    smokePuffs.push({
      position: position.clone(),
      age: 0,
      life: rand(1.0, 2.0),
      drift: new THREE.Vector3(rand(-0.16, 0.16), rand(0.18, 0.45), rand(-0.09, 0.09)),
      scale,
    });
  }

  // Glowing sparks are also a single point cloud and are recycled in a small pool.
  const sparkCapacity = 220;
  const sparkPositions = new Float32Array(sparkCapacity * 3);
  const sparkGeometry = new THREE.BufferGeometry();
  sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  sparkGeometry.setDrawRange(0, 0);
  const sparks = new THREE.Points(
    sparkGeometry,
    new THREE.PointsMaterial({ color: 0xffbd6d, size: 0.067, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  sparks.frustumCulled = false;
  scene.add(sparks);
  const sparkData = [];
  function emitSparks(position, amount = 4, force = 1) {
    for (let i = 0; i < amount; i++) {
      const sparkRecord = {
        x: position.x, y: position.y, z: position.z,
        vx: rand(-0.55, 0.55) * force, vy: rand(-0.16, 0.68) * force, vz: rand(-0.5, 0.5) * force,
        age: 0, life: rand(0.24, 0.62),
      };
      if (sparkData.length >= sparkCapacity) sparkData[sparkCapacity - 1] = sparkRecord;
      else sparkData.push(sparkRecord);
    }
  }

  // Four volumetric 3D firework bursts. Each point has its own velocity,
  // gravity, lifetime and colour; the shared GPU point cloud keeps the effect light.
  const fireworkPalette = [0xff3d5b, 0x58aaff, 0x49e6a3, 0xc47bff];
  const introBurstStyles = ['heart', 'bouquet', 'rose', 'rosace'];
  const fireworkCapacity = 4 * 160 + 12 * 80;
  const fireworkPositions = new Float32Array(fireworkCapacity * 3);
  const fireworkColorValues = new Float32Array(fireworkCapacity * 3);
  const fireworkGeometry = new THREE.BufferGeometry();
  fireworkGeometry.setAttribute('position', new THREE.BufferAttribute(fireworkPositions, 3));
  fireworkGeometry.setAttribute('color', new THREE.BufferAttribute(fireworkColorValues, 3));
  fireworkGeometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  fireworkGeometry.attributes.color.setUsage(THREE.DynamicDrawUsage);
  fireworkGeometry.setDrawRange(0, 0);

  const fireworkTextureCanvas = document.createElement('canvas');
  fireworkTextureCanvas.width = fireworkTextureCanvas.height = 64;
  const fireworkTextureContext = fireworkTextureCanvas.getContext('2d');
  const fireworkGradient = fireworkTextureContext.createRadialGradient(32, 32, 0, 32, 32, 32);
  fireworkGradient.addColorStop(0, 'rgba(255,255,255,1)');
  fireworkGradient.addColorStop(0.16, 'rgba(255,255,255,.96)');
  fireworkGradient.addColorStop(0.42, 'rgba(255,255,255,.62)');
  fireworkGradient.addColorStop(0.78, 'rgba(255,255,255,.13)');
  fireworkGradient.addColorStop(1, 'rgba(255,255,255,0)');
  fireworkTextureContext.fillStyle = fireworkGradient;
  fireworkTextureContext.fillRect(0, 0, 64, 64);
  const fireworkTexture = new THREE.CanvasTexture(fireworkTextureCanvas);
  fireworkTexture.colorSpace = THREE.SRGBColorSpace;
  const fireworkMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    map: fireworkTexture,
    vertexColors: true,
    size: 0.29,
    sizeAttenuation: true,
    transparent: true,
    opacity: 1,
    alphaTest: 0.012,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const fireworkPoints = new THREE.Points(fireworkGeometry, fireworkMaterial);
  fireworkPoints.frustumCulled = false;
  fireworkPoints.renderOrder = 12;
  scene.add(fireworkPoints);
  const fireworkStreakPositions = new Float32Array(fireworkCapacity * 6);
  const fireworkStreakColors = new Float32Array(fireworkCapacity * 6);
  const fireworkStreakGeometry = new THREE.BufferGeometry();
  fireworkStreakGeometry.setAttribute('position', new THREE.BufferAttribute(fireworkStreakPositions, 3));
  fireworkStreakGeometry.setAttribute('color', new THREE.BufferAttribute(fireworkStreakColors, 3));
  fireworkStreakGeometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  fireworkStreakGeometry.attributes.color.setUsage(THREE.DynamicDrawUsage);
  fireworkStreakGeometry.setDrawRange(0, 0);
  const fireworkStreakMaterial = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const fireworkStreaks = new THREE.LineSegments(fireworkStreakGeometry, fireworkStreakMaterial);
  fireworkStreaks.frustumCulled = false;
  fireworkStreaks.renderOrder = 11;
  scene.add(fireworkStreaks);

  const fireworkParticles = [];
  function pushFireworkParticle(particle) {
    if (fireworkParticles.length >= fireworkCapacity) {
      fireworkParticles[fireworkCapacity - 1] = particle;
      return;
    }
    fireworkParticles.push(particle);
  }
  canvas.dataset.fireworkParticleCapacity = String(fireworkCapacity);
  const fireworkFlashes = [];
  const oceanReflectionGroups = [];

  function addOceanReflection(index, origin, colorHex) {
    // The city-night backdrop is a 16:9 waterfront photograph; these fine,
    // animated ribbons sit just in front of its waterline and catch each colour.
    const group = new THREE.Group();
    group.name = `Ocean_Firework_Reflection_${index + 1}`;
    group.position.z = cityBackdrop.position.z + 0.065;
    const material = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const reflectionX = origin.x * 0.38;
    const vertices = [];
    const indices = [];
    for (let strip = 0; strip < 24; strip++) {
      const width = rand(0.035, 0.145);
      const height = rand(0.55, 2.75);
      const centreX = reflectionX + rand(-1.05, 1.05);
      const centreY = -7.65 - rand(0.15, 10.0);
      const angle = rand(-0.09, 0.09);
      const cosine = Math.cos(angle), sine = Math.sin(angle);
      const halfWidth = width * 0.5, halfHeight = height * 0.5;
      const corners = [
        [-halfWidth, -halfHeight],
        [halfWidth, -halfHeight],
        [halfWidth, halfHeight],
        [-halfWidth, halfHeight],
      ];
      const base = vertices.length / 3;
      for (const [x, y] of corners) {
        vertices.push(
          centreX + x * cosine - y * sine,
          centreY + x * sine + y * cosine,
          rand(-0.012, 0.012)
        );
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    const reflectionMesh = new THREE.Mesh(geometry, material);
    reflectionMesh.name = `Ocean_Reflection_Strips_${index + 1}`;
    group.add(reflectionMesh);
    scene.add(group);
    oceanReflectionGroups.push({ group, material, age: 0, life: 3.1, phase: rand(0, TAU) });
  }

  let firstExplosionAt = null;
  let panoramaStartAt = null;
  let panoramaStartPosition = null;
  let panoramaStartTarget = null;
  let panoramaStartFov = camera.fov;

  function launchFireworkBurst(
    index,
    position,
    seconds,
    {
      projectile = rockets[index],
      particleCount = 160,
      particleLife = [2.65, 3.35],
      sparkCount = 34,
      style = introBurstStyles[index % introBurstStyles.length],
    } = {}
  ) {
    if (projectile?.userData.exploded) return;
    introAudio.burst(index);
    if (projectile) {
      projectile.userData.exploded = true;
      projectile.visible = false;
      projectile.userData.exhaust.visible = false;
      projectile.userData.exhaustLight.intensity = 0;
    }

    const previousStyles = canvas.dataset.fireworkStyles ? `${canvas.dataset.fireworkStyles},` : '';
    canvas.dataset.fireworkStyles = `${previousStyles}${style}`;
    const colorHex = fireworkPalette[index % fireworkPalette.length];
    const burstColor = new THREE.Color(colorHex);
    const goldColor = new THREE.Color(0xffd58c);
    const whiteColor = new THREE.Color(0xfff4df);
    const mobileScale = window.innerWidth < 620 ? 0.62 : 1;

    for (let particleIndex = 0; particleIndex < particleCount; particleIndex++) {
      const progress = particleIndex / particleCount;
      const angle = progress * TAU;
      let direction;
      let profileScale = 1;

      if (style === 'heart') {
        const heartX = 16 * Math.sin(angle) ** 3;
        const heartY = 13 * Math.cos(angle)
          - 5 * Math.cos(2 * angle)
          - 2 * Math.cos(3 * angle)
          - Math.cos(4 * angle);
        direction = new THREE.Vector3(
          heartX / 17 + rand(-0.009, 0.009),
          heartY / 17 + rand(-0.009, 0.009),
          rand(-0.12, 0.12)
        );
      } else if (style === 'bouquet') {
        const branch = particleIndex % 13;
        const spread = branch / 12 - 0.5;
        const fanAngle = spread * 1.24;
        direction = new THREE.Vector3(
          Math.sin(fanAngle) + rand(-0.012, 0.012),
          Math.cos(fanAngle),
          rand(-0.15, 0.15)
        );
      } else {
        const petals = style === 'rose' ? 5 : 8;
        const petalWave = 0.5 + 0.5 * Math.cos(petals * angle);
        profileScale = 0.32 + 0.68 * Math.pow(petalWave, 0.72);
        direction = new THREE.Vector3(
          Math.cos(angle) * profileScale,
          Math.sin(angle) * profileScale,
          rand(-0.14, 0.14)
        );
      }

      if (style !== 'heart') direction.normalize();
      const speed = (particleIndex < 144 ? rand(4.8, 7.7) : rand(2.7, 4.7))
        * mobileScale * profileScale;
      const selectedColor = particleIndex % 13 === 0
        ? whiteColor
        : particleIndex % 6 === 0
          ? goldColor
          : burstColor;
      const particleColor = selectedColor.clone().multiplyScalar(rand(0.82, 1.24));
      const velocity = direction.multiplyScalar(speed);
      pushFireworkParticle({
        position: position.clone(),
        velocity,
        age: 0,
        life: rand(particleLife[0], particleLife[1]),
        gravity: rand(1.75, 2.35),
        drag: rand(0.16, 0.32),
        twinkle: rand(8, 17),
        phase: rand(0, TAU),
        red: particleColor.r,
        green: particleColor.g,
        blue: particleColor.b,
      });
    }

    const flashMaterial = new THREE.SpriteMaterial({
      map: fireworkTexture,
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const flash = new THREE.Sprite(flashMaterial);
    flash.position.copy(position);
    flash.scale.setScalar(0.8);
    flash.renderOrder = 13;
    scene.add(flash);
    fireworkFlashes.push({ sprite: flash, age: 0, life: 0.48, maxScale: 8.4 });

    emitSparks(position, sparkCount, 1.95);
    addSmoke(position.clone().add(new THREE.Vector3(0, 0.16, 0)), 0.62);
    addSmoke(position.clone().add(new THREE.Vector3(-0.32, 0.05, 0.18)), 0.42);
    addSmoke(position.clone().add(new THREE.Vector3(0.28, -0.08, -0.16)), 0.38);
    addOceanReflection(index, position, colorHex);

    if (firstExplosionAt === null) {
      firstExplosionAt = seconds;
      panoramaStartAt = seconds;
      panoramaStartPosition = camera.position.clone();
      panoramaStartTarget = cameraTarget.clone();
      panoramaStartFov = camera.fov;
    }
    const explosionCount = Number(canvas.dataset.fireworkExplosions || 0) + 1;
    canvas.dataset.fireworkExplosions = String(explosionCount);
    canvas.dataset.explosionTimes = (canvas.dataset.explosionTimes ? canvas.dataset.explosionTimes + ',' : '') + seconds.toFixed(4);
    canvas.dataset.phase = 'firework-explosion';
    canvas.dataset.stage = 'firework-panorama-transition';
  }

  const aerialShells = [];
  let aerialSalvoCount = 0;
  let nextAerialSalvoAt = null;
  const AERIAL_SALVO_INTERVAL = 0.68;
  const AERIAL_SALVO_DURATION = 8.0;
  const AERIAL_SALVO_START_DELAY = 0.36;

  function screenPointOnWaterfrontPlane(screenX, screenY) {
    camera.updateMatrixWorld(true);
    const ndc = new THREE.Vector3(screenX * 2 - 1, 1 - screenY * 2, 0.5).unproject(camera);
    const direction = ndc.sub(camera.position).normalize();
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(cityBackdrop.quaternion).normalize();
    const planePoint = cityBackdrop.position.clone().addScaledVector(normal, 1.15);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, planePoint);
    const ray = new THREE.Ray(camera.position.clone(), direction);
    return ray.intersectPlane(plane, new THREE.Vector3()) || planePoint.clone();
  }

  function launchAerialSalvo(seconds) {
    const sequence = aerialSalvoCount++;
    const paletteIndex = sequence % fireworkPalette.length;
    const launchSlots = [0.13, 0.34, 0.55, 0.76, 0.89, 0.24, 0.66];
    const targetSlots = [0.22, 0.42, 0.29, 0.38, 0.2, 0.34, 0.25];
    const x = launchSlots[sequence % launchSlots.length];
    const targetX = Math.max(0.09, Math.min(0.91, x + [0.075, -0.065, 0.09, -0.08, 0.04][sequence % 5]));
    const start = screenPointOnWaterfrontPlane(x, 0.91);
    const target = screenPointOnWaterfrontPlane(targetX, targetSlots[sequence % targetSlots.length]);
    const colorHex = fireworkPalette[paletteIndex];
    const material = new THREE.SpriteMaterial({
      map: fireworkTexture,
      color: colorHex,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const shell = new THREE.Sprite(material);
    shell.position.copy(start);
    shell.scale.setScalar(0.52);
    shell.renderOrder = 14;
    scene.add(shell);
    aerialShells.push({
      sequence,
      paletteIndex,
      position: start.clone(),
      start,
      target,
      shell,
      material,
      startAt: seconds,
      duration: 0.94 + (sequence % 3) * 0.08,
      lastTrailAt: seconds,
    });
    canvas.dataset.aerialSalvosLaunched = String(aerialSalvoCount);
  }

  function updateAerialSalvos(seconds) {
    if (panoramaStartAt === null || seconds - panoramaStartAt < AERIAL_SALVO_START_DELAY) return;
    const panoramaElapsed = seconds - panoramaStartAt;
    if (panoramaElapsed <= AERIAL_SALVO_DURATION) {
      if (nextAerialSalvoAt === null) nextAerialSalvoAt = seconds;
      if (seconds >= nextAerialSalvoAt) {
        launchAerialSalvo(seconds);
        nextAerialSalvoAt = seconds + AERIAL_SALVO_INTERVAL;
      }
    }

    for (let i = aerialShells.length - 1; i >= 0; i--) {
      const aerial = aerialShells[i];
      const progress = clamp01((seconds - aerial.startAt) / aerial.duration);
      const eased = 1 - (1 - progress) * (1 - progress);
      aerial.position.lerpVectors(aerial.start, aerial.target, eased);
      aerial.position.y += Math.sin(progress * Math.PI) * 0.34;
      aerial.shell.position.copy(aerial.position);
      const pulse = 0.86 + Math.sin(seconds * 34 + aerial.sequence) * 0.14;
      aerial.shell.scale.setScalar(0.52 * pulse);

      if (seconds - aerial.lastTrailAt >= 0.055) {
        const trailColor = new THREE.Color(fireworkPalette[aerial.paletteIndex]);
        for (let trail = 0; trail < 2; trail++) {
          const trailParticle = {
            position: aerial.position.clone(),
            velocity: new THREE.Vector3(rand(-0.2, 0.2), rand(-0.52, -0.18), rand(-0.16, 0.16)),
            age: 0,
            life: rand(0.22, 0.38),
            gravity: 1.6,
            drag: 1.9,
            twinkle: rand(9, 15),
            phase: rand(0, TAU),
            red: trailColor.r,
            green: trailColor.g,
            blue: trailColor.b,
          };
          pushFireworkParticle(trailParticle);
        }
        aerial.lastTrailAt = seconds;
      }

      if (progress >= 1) {
        scene.remove(aerial.shell);
        aerial.material.dispose();
        launchFireworkBurst(aerial.paletteIndex, aerial.position, seconds, {
          projectile: null,
          particleCount: 80,
          particleLife: [2.4, 2.95],
          sparkCount: 16,
          style: introBurstStyles[aerial.sequence % introBurstStyles.length],
        });
        aerialShells[i] = aerialShells[aerialShells.length - 1];
        aerialShells.pop();
      }
    }
    canvas.dataset.aerialSalvosActive = String(aerialShells.length);
  }

  function disposeAerialSalvos() {
    for (const aerial of aerialShells) {
      scene.remove(aerial.shell);
      aerial.material.dispose();
    }
    aerialShells.length = 0;
  }

  function disposeGardenFadeMaterials() {
    for (const material of gardenFadeMaterials) material.dispose();
    gardenFadeMaterials.length = 0;
    gardenMaterialCopies.clear();
  }

  function disposeFireworkEffects() {
    scene.remove(fireworkPoints);
    scene.remove(fireworkStreaks);
    fireworkGeometry.dispose();
    fireworkStreakGeometry.dispose();
    fireworkStreakMaterial.dispose();
    fireworkMaterial.dispose();
    fireworkTexture.dispose();
    for (const entry of fireworkFlashes) {
      scene.remove(entry.sprite);
      entry.sprite.material.dispose();
    }
    for (const entry of oceanReflectionGroups) {
      scene.remove(entry.group);
      entry.group.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
      });
      entry.material.dispose();
    }
    fireworkFlashes.length = 0;
    oceanReflectionGroups.length = 0;
    fireworkParticles.length = 0;
  }

  const emberLight = new THREE.PointLight(0xff842f, 0, 5, 2);
  scene.add(emberLight);
  const clock = new THREE.Clock();
  const scratchVector = new THREE.Vector3();
  const cameraTarget = new THREE.Vector3();
  const rocketFormationBounds = new THREE.Box3();
  const rocketFormationCenter = new THREE.Vector3();
  const rocketFormationSize = new THREE.Vector3();
  let lastSparkTime = 0;
  let lastSmokeTime = 0;
  let timelineSeconds = 0;
  let rocketLaunchCount = 0;
  let firstLaunchAt = null;
  let finished = false;
  let disposed = false;
  const MAIN_DELAY = 0.18;
  const MAIN_DURATION = 3.35;
  const BRANCH_DURATION = 0.92;
  const ROCKET_LAUNCH_INTERVAL = 0;
  const FOLLOW_DURATION = 3.15;

  function beginBranchLaunch(index, seconds) {
    const rocket = rockets[index];
    if (!rocket || rocket.userData.launch) return;
    rocket.userData.launch = { start: seconds, duration: 2.55 + index * 0.12, startPosition: rocket.position.clone() };
    introAudio.launch(index);
    if (index === 0) window.revealContinuousSound?.();
    rocket.userData.exploded = false;
    canvas.dataset.rocketLaunchTimes = rockets.map((candidate) => candidate?.userData.launch?.start ?? '').join(',');
    rocket.userData.lastTrailTime = seconds;
    rocketLaunchCount += 1;
    canvas.dataset.rocketsLaunched = String(rocketLaunchCount);
    canvas.dataset.phase = `rocket-${index + 1}-launch`;
    canvas.dataset.stage = 'rocket-launch';
    rocket.userData.exhaust.visible = true;
    rocket.userData.exhaustLight.intensity = 5;
    branchEmberLights[index].intensity = 0;
    // Keep the initial garden view until every branch has launched; only then
    // begin the camera follow so the whole four-rocket ignition is visible.
    if (rocketLaunchCount === rockets.filter(Boolean).length) firstLaunchAt = seconds;
    const launchPoint = rocket.getWorldPosition(new THREE.Vector3());
    addSmoke(launchPoint.clone().add(new THREE.Vector3(0, -0.48, 0)), 0.65);
    emitSparks(launchPoint, 20, 1.2);
  }

  function updateFuse(seconds) {
    if (ignitionStartedAt === null) {
      mainCord.setProgress(0);
      for (const branch of branchCords) branch.setProgress(0);
      emberLight.intensity = 0;
      return;
    }

    const mainStart = ignitionStartedAt + MAIN_DELAY;
    const mainProgress = clamp01((seconds - mainStart) / MAIN_DURATION);
    mainCord.setProgress(mainProgress);
    if (mainProgress > 0 && mainProgress < 1) {
      canvas.dataset.phase = 'main-fuse';
      const point = mainFuse.getPoint(mainProgress);
      emberLight.position.copy(point);
      emberLight.intensity = 2.8 + Math.sin(seconds * 29) * 0.8;
      if (seconds - lastSparkTime > 0.055) {
        emitSparks(point, 3, 0.78);
        lastSparkTime = seconds;
      }
      if (seconds - lastSmokeTime > 0.11) {
        addSmoke(point.clone().add(new THREE.Vector3(0, 0.08, 0)), 0.13);
        lastSmokeTime = seconds;
      }
    }
    // All four branch fuses catch at the shared junction together and burn
    // in parallel. Keep each completed branch visibly glowing while the
    // rockets lift off one after another with a short, deliberate spacing.
    const branchStart = mainStart + MAIN_DURATION;
    let litBranchCount = 0;
    let burningBranchCount = 0;
    for (let index = 0; index < branchCords.length; index++) {
      const progress = clamp01((seconds - branchStart) / BRANCH_DURATION);
      branchCords[index].setProgress(progress);
      if (progress > 0) litBranchCount += 1;
      if (progress > 0 && progress < 1) {
        burningBranchCount += 1;
        canvas.dataset.phase = 'branch-network-burning';
        const point = branchCurves[index].getPoint(progress);
        const branchLight = branchEmberLights[index];
        branchLight.position.copy(point).add(new THREE.Vector3(0, 0.11, 0));
        branchLight.intensity = 3.2 + Math.sin(seconds * 31 + index) * 0.75;
        if (seconds - lastBranchSparkTimes[index] > 0.075) {
          emitSparks(point, 2, 0.92);
          if (Math.random() < 0.48) addSmoke(point.clone().add(new THREE.Vector3(0, 0.06, 0)), 0.11);
          lastBranchSparkTimes[index] = seconds;
        }
      } else if (progress >= 1 && !rockets[index]?.userData.launch) {
        const branchLight = branchEmberLights[index];
        branchLight.position.copy(branchCurves[index].getPoint(1)).add(new THREE.Vector3(0, 0.11, 0));
        branchLight.intensity = 2.7 + Math.sin(seconds * 31 + index) * 0.55;
      } else {
        branchEmberLights[index].intensity = 0;
      }
      const launchAt = branchStart + BRANCH_DURATION + index * ROCKET_LAUNCH_INTERVAL;
      if (progress >= 1 && seconds >= launchAt) beginBranchLaunch(index, seconds);
    }
    canvas.dataset.branchFusesLit = String(litBranchCount);
    canvas.dataset.branchFusesBurning = String(burningBranchCount);
    canvas.dataset.branchEmberLights = String(branchEmberLights.filter((light) => light.intensity > 0.5).length);
    if (mainProgress >= 1 && seconds < mainStart + MAIN_DURATION + 0.25) emberLight.intensity *= 0.65;
    if (mainProgress >= 1 && seconds >= mainStart + MAIN_DURATION && seconds < mainStart + MAIN_DURATION + 0.25) {
      const point = junction;
      emitSparks(point, 8, 1.05);
      addSmoke(point, 0.2);
    }
  }

  function updateMatch(seconds) {
    if (!matchLit || ignitionStartedAt !== null) return;
    const flicker = 0.9 + Math.sin(seconds * 21) * 0.08 + Math.sin(seconds * 37) * 0.035;
    matchFlame.position.copy(matchHeadPosition).add(new THREE.Vector3(0, 0.035, 0));
    matchFlame.quaternion.identity();
    matchFlame.scale.set(flicker, flicker * (0.997 + Math.sin(seconds * 11) * 0.003), flicker);
    matchGlow.position.copy(matchHeadPosition).add(new THREE.Vector3(0, 0.12, 0));
    matchGlow.intensity = 2.6 + flicker * 0.7;
    if (seconds - lastMatchSparkTime > 0.22) {
      emitSparks(matchHeadPosition, 1, 0.28);
      lastMatchSparkTime = seconds;
    }
  }

  function updateRockets(seconds, delta) {
    for (const [index, rocket] of rockets.entries()) {
      if (!rocket?.userData.launch || rocket.userData.exploded) continue;
      const launch = rocket.userData.launch;
      const t = clamp01((seconds - launch.start) / launch.duration);
      const eased = t * t * (3 - 2 * t);
      rocket.position.copy(launch.startPosition);
      rocket.position.y += eased * (14.5 + index * 0.8);
      rocket.position.x += Math.sin(t * Math.PI * 0.72 + index * 0.24) * t * 0.42;
      rocket.position.z -= t * (0.9 + index * 0.08);
      const flame = rocket.userData.exhaust;
      const pulse = 0.86 + Math.sin(seconds * 38 + index) * 0.14;
      flame.scale.set(pulse, pulse * (1.05 + t * 0.38), pulse);
      rocket.userData.exhaustLight.intensity = (5.5 + Math.sin(seconds * 43 + index) * 1.1) * (1 - t * 0.18);
      const nozzlePoint = rocket.getWorldPosition(scratchVector).add(new THREE.Vector3(0, -0.62, 0));
      if (seconds - rocket.userData.lastTrailTime > 0.065) {
        emitSparks(nozzlePoint, 4, 0.9);
        if (Math.random() < 0.78) addSmoke(nozzlePoint, rand(0.3, 0.58));
        rocket.userData.lastTrailTime = seconds;
      }
      rocket.userData.lastProgress = t;
      if (t >= 1) {
        const explosionPosition = rocket.getWorldPosition(new THREE.Vector3());
        launchFireworkBurst(index, explosionPosition, seconds);
      }
    }
  }

  function updateParticles(delta, seconds) {
    const positions = snowGeometry.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
      const offset = i * 3;
      positions[offset] += Math.sin(seconds * 0.65 + snowData[i].phase) * 0.0018 + snowData[i].drift * delta * 0.09;
      positions[offset + 1] -= snowData[i].speed * delta * 0.3;
      positions[offset + 2] += Math.cos(seconds * 0.48 + snowData[i].phase) * 0.001;
      if (positions[offset + 1] < -0.15) {
        positions[offset] = rand(-12, 12);
        positions[offset + 1] = rand(5.0, 8.0);
        positions[offset + 2] = rand(-11, 9);
      }
    }
    snowGeometry.attributes.position.needsUpdate = true;

    for (let i = smokePuffs.length - 1; i >= 0; i--) {
      const puff = smokePuffs[i];
      puff.age += delta;
      puff.position.addScaledVector(puff.drift, delta);
      if (puff.age >= puff.life) {
        smokePuffs[i] = smokePuffs[smokePuffs.length - 1];
        smokePuffs.pop();
      }
    }
    for (let i = 0; i < smokePuffs.length; i++) {
      const puff = smokePuffs[i];
      const offset = i * 3;
      const fade = clamp01(1 - puff.age / puff.life);
      smokePositions[offset] = puff.position.x;
      smokePositions[offset + 1] = puff.position.y;
      smokePositions[offset + 2] = puff.position.z;
      smokeSizes[i] = puff.scale * 0.85 * (1 + puff.age * 0.88);
      smokeOpacities[i] = 0.32 * fade;
    }
    smokeGeometry.setDrawRange(0, smokePuffs.length);
    smokeGeometry.attributes.position.needsUpdate = true;
    smokeGeometry.attributes.aSize.needsUpdate = true;
    smokeGeometry.attributes.aOpacity.needsUpdate = true;
    canvas.dataset.smokePuffs = String(smokePuffs.length);

    for (let i = sparkData.length - 1; i >= 0; i--) {
      const spark = sparkData[i];
      spark.age += delta;
      spark.vy -= 0.55 * delta;
      spark.x += spark.vx * delta;
      spark.y += spark.vy * delta;
      spark.z += spark.vz * delta;
      if (spark.age >= spark.life) {
        sparkData[i] = sparkData[sparkData.length - 1];
        sparkData.pop();
      }
    }
    for (let i = 0; i < sparkData.length; i++) {
      const spark = sparkData[i];
      sparkPositions[i * 3] = spark.x;
      sparkPositions[i * 3 + 1] = spark.y;
      sparkPositions[i * 3 + 2] = spark.z;
    }
    sparkGeometry.setDrawRange(0, sparkData.length);
    sparkGeometry.attributes.position.needsUpdate = true;

    for (let i = fireworkParticles.length - 1; i >= 0; i--) {
      const particle = fireworkParticles[i];
      particle.age += delta;
      if (particle.age >= particle.life) {
        fireworkParticles[i] = fireworkParticles[fireworkParticles.length - 1];
        fireworkParticles.pop();
        continue;
      }
      const damping = Math.max(0, 1 - particle.drag * delta);
      particle.velocity.multiplyScalar(damping);
      particle.velocity.y -= particle.gravity * delta;
      particle.position.addScaledVector(particle.velocity, delta);
    }
    for (let i = 0; i < fireworkParticles.length; i++) {
      const particle = fireworkParticles[i];
      const offset = i * 3;
      const fade = clamp01(1 - particle.age / particle.life);
      const twinkle = 0.76 + 0.24 * Math.sin(seconds * particle.twinkle + particle.phase);
      const brightness = fade * twinkle;
      fireworkPositions[offset] = particle.position.x;
      fireworkPositions[offset + 1] = particle.position.y;
      fireworkPositions[offset + 2] = particle.position.z;
      fireworkColorValues[offset] = particle.red * brightness;
      fireworkColorValues[offset + 1] = particle.green * brightness;
      fireworkColorValues[offset + 2] = particle.blue * brightness;
      const streakOffset = i * 6;
      const tailX = particle.position.x - particle.velocity.x * 0.19;
      const tailY = particle.position.y - particle.velocity.y * 0.19;
      const tailZ = particle.position.z - particle.velocity.z * 0.19;
      fireworkStreakPositions[streakOffset] = tailX;
      fireworkStreakPositions[streakOffset + 1] = tailY;
      fireworkStreakPositions[streakOffset + 2] = tailZ;
      fireworkStreakPositions[streakOffset + 3] = particle.position.x;
      fireworkStreakPositions[streakOffset + 4] = particle.position.y;
      fireworkStreakPositions[streakOffset + 5] = particle.position.z;
      const tailBrightness = brightness * 0.1;
      fireworkStreakColors[streakOffset] = particle.red * tailBrightness;
      fireworkStreakColors[streakOffset + 1] = particle.green * tailBrightness;
      fireworkStreakColors[streakOffset + 2] = particle.blue * tailBrightness;
      fireworkStreakColors[streakOffset + 3] = particle.red * brightness * 0.92;
      fireworkStreakColors[streakOffset + 4] = particle.green * brightness * 0.92;
      fireworkStreakColors[streakOffset + 5] = particle.blue * brightness * 0.92;
    }
    fireworkGeometry.setDrawRange(0, fireworkParticles.length);
    fireworkGeometry.attributes.position.needsUpdate = true;
    fireworkGeometry.attributes.color.needsUpdate = true;
    fireworkStreakGeometry.setDrawRange(0, fireworkParticles.length * 2);
    fireworkStreakGeometry.attributes.position.needsUpdate = true;
    fireworkStreakGeometry.attributes.color.needsUpdate = true;
    canvas.dataset.fireworkParticles = String(fireworkParticles.length);

    for (let i = fireworkFlashes.length - 1; i >= 0; i--) {
      const entry = fireworkFlashes[i];
      entry.age += delta;
      const progress = clamp01(entry.age / entry.life);
      entry.sprite.scale.setScalar(0.8 + smooth(progress) * entry.maxScale);
      entry.sprite.material.opacity = 0.92 * (1 - smooth(progress));
      if (progress >= 1) {
        scene.remove(entry.sprite);
        entry.sprite.material.dispose();
        fireworkFlashes.splice(i, 1);
      }
    }
    for (let i = oceanReflectionGroups.length - 1; i >= 0; i--) {
      const entry = oceanReflectionGroups[i];
      entry.age += delta;
      const fade = clamp01(1 - entry.age / entry.life);
      const shimmer = 0.78 + 0.22 * Math.sin(seconds * 4.6 + entry.phase);
      entry.material.opacity = 0.24 * fade * shimmer;
      entry.group.scale.set(cityBackdrop.scale.x, cityBackdrop.scale.y, 1);
      entry.group.position.y = cityBackdrop.position.y * (1 - cityBackdrop.scale.y);
      entry.group.rotation.x = cityBackdrop.rotation.x;
      entry.group.position.x += Math.sin(seconds * 1.9 + entry.phase) * delta * 0.012;
      if (fade <= 0) {
        scene.remove(entry.group);
        entry.group.traverse((object) => {
          if (object.geometry) object.geometry.dispose();
        });
        entry.material.dispose();
        oceanReflectionGroups.splice(i, 1);
      }
    }
  }

  const fuseFadeMaterials = [fuseBaseMaterial, ...fuseFiberMaterials, ignitionMaterial, emberMaterial];
  const fuseFadeBaseOpacities = fuseFadeMaterials.map((material) => material.opacity ?? 1);
  let fuseFadePrepared = false;
  let cameraBlend = 0;
  function updateCamera(seconds) {
    if (panoramaStartAt !== null) {
      const transition = smooth((seconds - panoramaStartAt) / 1.35);
      const gardenFadeProgress = smooth(clamp01((transition - 0.12) / 0.88));
      if (transition > 0.12 && !gardenFadePrepared) {
        gardenFadePrepared = true;
        for (const material of gardenFadeMaterials) {
          material.transparent = true;
          material.depthWrite = false;
          material.needsUpdate = true;
        }
      }
      if (gardenFadePrepared) {
        for (const material of gardenFadeMaterials) {
          material.opacity = material.userData.winterBaseOpacity * (1 - gardenFadeProgress);
        }
        garden.visible = gardenFadeProgress < 0.995;
      }
      if (transition > 0.04 && !fuseFadePrepared) {
        fuseFadePrepared = true;
        for (const material of fuseFadeMaterials) {
          material.transparent = true;
          material.depthWrite = false;
          material.needsUpdate = true;
        }
      }
      if (fuseFadePrepared) {
        const fuseOpacity = 1 - smooth(clamp01((transition - 0.04) / 0.38));
        fuseFadeMaterials.forEach((material, index) => {
          material.opacity = fuseFadeBaseOpacities[index] * fuseOpacity;
        });
      }
      canvas.dataset.gardenPanoramaFade = gardenFadeProgress.toFixed(3);
      canvas.dataset.fusePanoramaFade = fuseFadePrepared
        ? String(1 - smooth(clamp01((transition - 0.04) / 0.38)))
        : '0';
      const panoramaTarget = new THREE.Vector3(0, cityBackdrop.position.y, cityBackdrop.position.z);
      const panoramaFov = camera.aspect < 0.85 ? 82 : 62;
      const halfFov = THREE.MathUtils.degToRad(panoramaFov * 0.5);
      const imageFitDistance = 25.3125 / Math.tan(halfFov);
      const panoramaDistance = camera.aspect < 0.85 ? 54 : Math.max(42.1, imageFitDistance);
      const targetBackdropScale = panoramaDistance / imageFitDistance;
      const cameraElevationRatio = camera.aspect < 0.85 ? 0.31 : 0.191;
      const forwardRatio = Math.sqrt(1 - cameraElevationRatio * cameraElevationRatio);
      const panoramaPosition = panoramaTarget.clone().add(new THREE.Vector3(
        0,
        panoramaDistance * cameraElevationRatio,
        panoramaDistance * forwardRatio
      ));
      cityBackdrop.scale.setScalar(THREE.MathUtils.lerp(1, targetBackdropScale, transition));
      camera.position.lerpVectors(panoramaStartPosition, panoramaPosition, transition);
      cameraTarget.lerpVectors(panoramaStartTarget, panoramaTarget, transition);
      // Align the photographic waterfront plane with the final camera vector:
      // this removes the dark side wedges and lets the ocean fill the full frame.
      cityBackdrop.rotation.x = -Math.asin(cameraElevationRatio) * transition;
      camera.fov = THREE.MathUtils.lerp(panoramaStartFov, panoramaFov, transition);
      camera.updateProjectionMatrix();
      camera.lookAt(cameraTarget);
      canvas.dataset.stage = transition < 1 ? 'waterfront-panorama-transition' : 'ocean-city-panorama';
      canvas.dataset.panoramaProgress = transition.toFixed(3);
      canvas.dataset.phase = transition < 1 ? 'camera-reveals-ocean-city' : 'fireworks-over-waterfront';
      cameraBlend = transition;
      return;
    }

    if (firstLaunchAt === null) {
      const gentle = Math.min(1, seconds / 2.5);
      camera.position.x = Math.sin(seconds * 0.17) * 0.05;
      camera.position.y = initialCameraPosition.y + Math.sin(seconds * 0.17) * 0.025;
      camera.position.z = initialCameraPosition.z;
      camera.lookAt(initialLookAt);
      cameraBlend = gentle;
      return;
    }

    // Frame the complete four-rocket formation, never just the red leader.
    // Keep enough distance for the outer rockets and preserve the city skyline
    // behind them while the camera rises with their shared trajectory.
    rocketFormationBounds.makeEmpty();
    let framedRocketCount = 0;
    for (const rocket of rockets) {
      if (!rocket?.userData.launch) continue;
      rocket.getWorldPosition(scratchVector);
      rocketFormationBounds.expandByPoint(scratchVector);
      framedRocketCount += 1;
    }
    if (!framedRocketCount) return;

    const followSeconds = Math.max(0, seconds - firstLaunchAt);
    const followProgress = clamp01(followSeconds / FOLLOW_DURATION);
    rocketFormationBounds.getCenter(rocketFormationCenter);
    rocketFormationBounds.getSize(rocketFormationSize);
    const verticalHalfFov = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * camera.aspect);
    const distanceForWidth = (rocketFormationSize.x + 5.5) / (2 * Math.tan(horizontalHalfFov)) * 1.08;
    const distanceForHeight = (rocketFormationSize.y + 7.5) / (2 * Math.tan(verticalHalfFov)) * 1.08;
    const cameraDistance = Math.max(21.5, distanceForWidth, distanceForHeight);

    canvas.dataset.stage = 'camera-follow';
    canvas.dataset.rocketCameraCount = String(framedRocketCount);
    const desiredCamera = new THREE.Vector3(
      rocketFormationCenter.x,
      rocketFormationCenter.y + 4.7,
      rocketFormationCenter.z + cameraDistance
    );
    camera.position.lerp(desiredCamera, 1 - Math.exp(-deltaForCamera * 1.35));
    cameraTarget.copy(rocketFormationCenter).add(new THREE.Vector3(0, -1.1, -2.2));
    camera.lookAt(cameraTarget);
    // Do not zoom in: all four projectiles must stay inside the frame.
    cameraBlend = followProgress;
  }

  let deltaForCamera = 1 / 60;
  let hasRenderedGarden = false;
  let renderedFrames = 0;
  canvas.dataset.frames = '0';
  canvas.dataset.time = '0';
  canvas.dataset.rocketsLaunched = '0';
  canvas.dataset.phase = 'match-awaiting-light';
  const resize = () => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    renderPixelRatio = pixelRatioForViewport();
    renderer.setPixelRatio(renderPixelRatio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    portraitLayout = width / height < 0.85;
    matchHitArea.scale.setScalar(portraitLayout ? 2 : 1);
    if (ignitionStartedAt === null && firstLaunchAt === null) {
      initialCameraPosition.set(0, portraitLayout ? 6.3 : 5.25, portraitLayout ? 35.5 : 25.8);
      camera.position.copy(initialCameraPosition);
      camera.lookAt(initialLookAt);
    }
    camera.fov = portraitLayout ? 62 : (width < 620 ? 57 : 49);
    camera.updateProjectionMatrix();
    smokeMaterial.uniforms.uViewportHeight.value = height * renderPixelRatio;
    smokeMaterial.uniforms.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  };
  window.addEventListener('resize', resize, { passive: true });
  resize();

  function finishHandoff() {
    if (finished || disposed) return;
    finished = true;
    disposeIntroAudio();
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('pointerdown', handleMatchPointerDown);
    canvas.removeEventListener('pointermove', handleMatchPointerMove);
    canvas.removeEventListener('pointerup', endMatchDrag);
    canvas.removeEventListener('pointercancel', endMatchDrag);
    canvas.removeEventListener('pointerleave', handleMatchPointerLeave);
    canvas.removeEventListener('keydown', handleMatchKeyDown);
    setInteractionHint('', true);
    if (loadingScreen) loadingScreen.remove();
    renderer.setAnimationLoop(null);
    renderer.dispose();
    dracoLoader.dispose();
    disposeAerialSalvos();
    disposeFireworkEffects();
    disposeGardenFadeMaterials();
    scene.remove(smokePoints);
    smokeGeometry.dispose();
    smokeMaterial.dispose();
    smokeTexture.dispose();
    snowFlakeTexture.dispose();
    cityTexture.dispose();
    smokePuffs.length = 0;
    // Keep the final waterfront frame fully visible while Cosmos draws its
    // first frame underneath. Both layers use the same waterfront photograph.
    window.requestAnimationFrame(() => {
      canvas.dataset.stage = 'complete';
      document.body.classList.remove('winter-intro-active');
      onComplete();
      window.requestAnimationFrame(() => canvas.remove());
    });
  }

  function animate() {
    if (disposed || finished) return;
    const delta = Math.max(0, Math.min(clock.getDelta(), 0.045));
    const motionScale = reducedMotion ? 1.28 : 1;
    // Accumulate a bounded animation clock so slow frames never skip the match, fuse or launch phases.
    timelineSeconds += delta * motionScale;
    const seconds = timelineSeconds;
    renderedFrames += 1;
    canvas.dataset.frames = String(renderedFrames);
    canvas.dataset.time = seconds.toFixed(2);
    deltaForCamera = delta;
    for (const uniform of grassUniforms) uniform.value = seconds;
    for (let index = 0; index < lanternLights.length; index++) {
      lanternLights[index].intensity = 14.5 + Math.sin(seconds * 1.1 + index * 1.3) * 0.35;
    }
    updateParticles(delta, seconds);
    updateMatch(seconds);
    updateFuse(seconds);
    updateRockets(seconds, delta);
    updateCamera(seconds);
    updateAerialSalvos(seconds);

    // Move directly into Cosmos only after the final aerial shell, sparks,
    // smoke and burst particles have naturally completed. No scene fade-out.
    const aerialShowFinished = panoramaStartAt !== null
      && seconds - panoramaStartAt >= AERIAL_SALVO_DURATION
      && aerialShells.length === 0;
    const visibleEffectsDrained = fireworkParticles.length === 0
      && fireworkFlashes.length === 0
      && smokePuffs.length === 0
      && sparkData.length === 0;
    canvas.dataset.aerialShowFinished = String(aerialShowFinished);
    canvas.dataset.visibleEffectsDrained = String(visibleEffectsDrained);
    if (!preview && aerialShowFinished && visibleEffectsDrained) {
      renderer.render(scene, camera);
      finishHandoff();
      return;
    }
    if (!hasRenderedGarden) {
      scene.background = new THREE.Color(0x071522);
      renderer.setClearColor(0x071522, 1);
    }
    renderer.render(scene, camera);
    if (!hasRenderedGarden) {
      hasRenderedGarden = true;
      canvas.dataset.stage = 'garden';
      updateLoadingProgress(100, 'Jardin prêt !');
      if (loadingScreen) {
        loadingScreen.classList.add('is-ready');
        window.setTimeout(() => loadingScreen.remove(), 800);
      }
      if (!preview) setInteractionHint('Touchez l’allumette pour l’allumer.');
      if (preview) {
        window.__winterGardenReady = true;
        renderer.setAnimationLoop(null);
      }
    }
  }
  canvas.dataset.stage = 'garden';
  renderer.setAnimationLoop(animate);

  const api = {
    scene,
    camera,
    renderer,
    ignite() { timelineSeconds = 0; },
    dispose() {
      disposed = true;
      disposeIntroAudio();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', handleMatchPointerDown);
      canvas.removeEventListener('pointermove', handleMatchPointerMove);
      canvas.removeEventListener('pointerup', endMatchDrag);
      canvas.removeEventListener('pointercancel', endMatchDrag);
      canvas.removeEventListener('pointerleave', handleMatchPointerLeave);
      canvas.removeEventListener('keydown', handleMatchKeyDown);
      setInteractionHint('', true);
      renderer.setAnimationLoop(null);
      renderer.dispose();
      disposeAerialSalvos();
      disposeFireworkEffects();
      disposeGardenFadeMaterials();
      scene.remove(smokePoints);
      smokeGeometry.dispose();
      smokeMaterial.dispose();
      smokeTexture.dispose();
      smokePuffs.length = 0;
      snowFlakeTexture.dispose();
      cityTexture.dispose();
      dracoLoader.dispose();
      canvas.remove();
    },
  };

  // Reduced-motion users receive a lower snow density and a shorter camera timeline.
  return api;
}

function finishFallback() {
  const canvas = document.getElementById('winterScene');
  if (canvas) canvas.remove();
  const interactionHint = document.getElementById('winterInteractionHint');
  if (interactionHint) interactionHint.remove();
  const loadingScreen = document.getElementById('winterLoading');
  if (loadingScreen) loadingScreen.remove();
  document.body.classList.remove('winter-intro-active');
  if (typeof window.startCosmosShow === 'function') window.startCosmosShow();
}
