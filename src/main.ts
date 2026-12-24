import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { createControllerMaterials } from './controllerMaterials';
import { ControllerRig } from './controllerBuilder';
import './styles.css';

const LAYER_INFO: { badge: string; copy: string }[] = [
  {
    badge: 'PEARL-WHITE FACEPLATE & TRIM',
    copy: 'Ergonomically sculpted dual-tone micro-textured pearl-white ABS shell paired with a satin-black central chin inlay and brushed titanium anti-friction stick rings.',
  },
  {
    badge: 'TOUCHPAD & RGB LIGHTBAR',
    copy: 'Sloped capacitive multi-touch glass-matte trackpad wired via Kapton flex ribbon and flanked by dual cyan optical lightbar diffuser pipes.',
  },
  {
    badge: 'CRYSTAL FACE BUTTONS & D-PAD',
    copy: 'Four clear-resin optical face caps over precision symbols, sculpted 4-way directional cross, and translucent silicone conductive carbon-pill dome membranes.',
  },
  {
    badge: 'DUAL HALL-EFFECT GIMBALS',
    copy: 'Zero-drift magnetic Hall-effect joystick cages with concave micro-stippled rubber thumbsticks, titanium stems, copper return springs, and gold PCB pins.',
  },
  {
    badge: 'ADAPTIVE TRIGGERS & GEARBOXES',
    copy: 'Hairline-brushed titanium L1/R1 bumpers and curved L2/R2 triggers coupled to motorized worm-gear resistance gearboxes simulating live dynamic trigger tension.',
  },
  {
    badge: 'GOLD-TRACE MULTILAYER PCB',
    copy: 'Matte-black multilayer mainboard with brushed gold copper traces, dual-core Bluetooth ARM SoC, 6-axis IMU gyro, RF EMI shield can, USB-C port, and 12mm speaker.',
  },
  {
    badge: 'HAPTIC ACTUATORS & LI-PO CELL',
    copy: 'Dual grip linear voice-coil copper haptic motors driving asymmetric brass eccentric masses alongside a 3.65V 1560mAh rechargeable Li-Po battery pack.',
  },
  {
    badge: 'CHASSIS, REAR SHELL & PADDLES',
    copy: 'Internal structural mid-chassis battery cradle, contoured pearl-white rear shell with micro-stippled palm grips, and magnetic brushed titanium pro back paddles.',
  },
];

const canvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const gl = renderer.getContext();
const dbg = gl.getExtension('WEBGL_debug_renderer_info');
const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
const isSoftwareGL = /swiftshader|llvmpipe|software|mesa/i.test(gpuStr);

renderer.setPixelRatio(isSoftwareGL ? 1 : Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = !isSoftwareGL;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090c12);

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(-2.6, 2.75, 7.6);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, -0.34, 0.05);
controls.minDistance = 2.4;
controls.maxDistance = 18;

let dirty = true;
const markDirty = () => {
  dirty = true;
};
controls.addEventListener('change', markDirty);

const hemiLight = new THREE.HemisphereLight(0xdce8f8, 0x1a1e28, 0.72);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff8f0, 2.05);
keyLight.position.set(-4.5, 6.5, 6.2);
keyLight.castShadow = !isSoftwareGL;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x7cc8ff, 1.35);
rimLight.position.set(5.5, 3.6, -5.2);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight(0xd8e2f0, 0.65);
fillLight.position.set(2.8, -3.2, 4.5);
scene.add(fillLight);

const materials = createControllerMaterials(renderer, isSoftwareGL ? 4 : undefined, markDirty);
const rig = new ControllerRig(materials);
// Tilt slightly backward in studio display angle matching controller_reference_1798096722786.jpg!
rig.root.rotation.x = -0.32;
scene.add(rig.root);

const pmrem = new THREE.PMREMGenerator(renderer);
new RGBELoader().load(
  './assets/photo_studio_01_1k.hdr',
  (hdr) => {
    const env = pmrem.fromEquirectangular(hdr).texture;
    scene.environment = env;
    hdr.dispose();
    pmrem.dispose();
    markDirty();
    document.getElementById('loader-overlay')?.classList.add('hidden');
  },
  undefined,
  () => {
    document.getElementById('loader-overlay')?.classList.add('hidden');
  }
);
setTimeout(() => document.getElementById('loader-overlay')?.classList.add('hidden'), 2600);

let explodeCur = 0;
let explodeTarget = 0;
let triggerNorm = 0.18;
let rumbleNorm = 0.35;
let autoOrbit = true;
let isBlueprint = false;
let focusedLayer = -1;

let camLerp = 0;
const camFrom = new THREE.Vector3();
const camTo = new THREE.Vector3();
const tgtFrom = new THREE.Vector3();
const tgtTo = new THREE.Vector3();

function flyCamera(pos: [number, number, number], target: [number, number, number]) {
  camFrom.copy(camera.position);
  camTo.set(pos[0], pos[1], pos[2]);
  tgtFrom.copy(controls.target);
  tgtTo.set(target[0], target[1], target[2]);
  camLerp = 1.0;
  markDirty();
}

const slExplode = document.getElementById('sl-explode') as HTMLInputElement;
const valExplode = document.getElementById('val-explode')!;
const slTrigger = document.getElementById('sl-trigger') as HTMLInputElement;
const valTrigger = document.getElementById('val-trigger')!;
const slRumble = document.getElementById('sl-rumble') as HTMLInputElement;
const valRumble = document.getElementById('val-rumble')!;
const stateReadout = document.getElementById('state-readout')!;
const btnSpin = document.getElementById('btn-spin')!;
const btnInspector = document.getElementById('btn-inspector-toggle')!;
const inspector = document.getElementById('inspector')!;
const btnClearFocus = document.getElementById('btn-clear-focus')!;
const detailBadge = document.getElementById('detail-badge')!;
const detailCopy = document.getElementById('detail-copy')!;

const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
function setActivePreset(id: string) {
  for (const b of presetBtns) b.classList.toggle('active', b.id === id);
}

slExplode.addEventListener('input', () => {
  explodeTarget = Number(slExplode.value) / 100;
  valExplode.textContent = `${slExplode.value}%`;
  markDirty();
});

slTrigger.addEventListener('input', () => {
  triggerNorm = Number(slTrigger.value) / 100;
  valTrigger.textContent = `${slTrigger.value}%`;
  markDirty();
});

slRumble.addEventListener('input', () => {
  rumbleNorm = Number(slRumble.value) / 100;
  valRumble.textContent = `${slRumble.value}%`;
  markDirty();
});

btnSpin.addEventListener('click', () => {
  autoOrbit = !autoOrbit;
  btnSpin.classList.toggle('active', autoOrbit);
  markDirty();
});

btnInspector.addEventListener('click', () => {
  const collapsed = inspector.classList.toggle('collapsed');
  btnInspector.classList.toggle('active', !collapsed);
  markDirty();
});

function setLightingMode(mode: 'dark' | 'light' | 'blueprint') {
  isBlueprint = mode === 'blueprint';
  rig.setBlueprintMode(isBlueprint);
  document.body.classList.toggle('studio-light', mode === 'light');
  document.body.classList.toggle('studio-dark', mode !== 'light');
  document.getElementById('btn-dark')?.classList.toggle('active', mode === 'dark');
  document.getElementById('btn-light')?.classList.toggle('active', mode === 'light');
  document.getElementById('btn-blueprint')?.classList.toggle('active', mode === 'blueprint');
  if (mode === 'light') {
    scene.background = new THREE.Color(0xeef1f6);
    renderer.toneMappingExposure = 1.08;
  } else if (mode === 'blueprint') {
    scene.background = new THREE.Color(0x06162b);
    renderer.toneMappingExposure = 1.05;
  } else {
    scene.background = new THREE.Color(0x090c12);
    renderer.toneMappingExposure = 1.06;
  }
  markDirty();
}

document.getElementById('btn-dark')?.addEventListener('click', () => setLightingMode('dark'));
document.getElementById('btn-light')?.addEventListener('click', () => setLightingMode('light'));
document.getElementById('btn-blueprint')?.addEventListener('click', () => setLightingMode('blueprint'));

document.getElementById('btn-assembled')?.addEventListener('click', () => {
  setActivePreset('btn-assembled');
  explodeTarget = 0;
  slExplode.value = '0';
  valExplode.textContent = '0%';
  stateReadout.textContent = 'Assembled Pro Controller · Matte Pearl ABS · Crystal Caps · Titanium Triggers';
  flyCamera([-2.6, 2.75, 7.6], [0, -0.34, 0.05]);
});

document.getElementById('btn-pcb')?.addEventListener('click', () => {
  setActivePreset('btn-pcb');
  explodeTarget = 0.62;
  slExplode.value = '62';
  valExplode.textContent = '62%';
  stateReadout.textContent = 'Gold-Trace Multilayer PCB · ARM SoC · 6-Axis IMU & RF EMI Shield';
  flyCamera([4.2, 2.3, -5.0], [0, -0.05, -0.25]);
});

document.getElementById('btn-triggers')?.addEventListener('click', () => {
  setActivePreset('btn-triggers');
  explodeTarget = 0.45;
  slExplode.value = '45';
  valExplode.textContent = '45%';
  triggerNorm = 0.72;
  slTrigger.value = '72';
  valTrigger.textContent = '72%';
  stateReadout.textContent = 'Motorized Adaptive Trigger Gearboxes · Brushed Titanium L1/R1/L2/R2';
  flyCamera([0.8, 4.6, -4.6], [0, 0.72, -0.15]);
});

document.getElementById('btn-haptics')?.addEventListener('click', () => {
  setActivePreset('btn-haptics');
  explodeTarget = 0.72;
  slExplode.value = '72';
  valExplode.textContent = '72%';
  rumbleNorm = 0.88;
  slRumble.value = '88';
  valRumble.textContent = '88%';
  stateReadout.textContent = 'Dual Voice-Coil Haptic Motors · Hall-Effect Gimbals · 1560mAh Li-Po Pack';
  flyCamera([-4.6, -1.0, 5.8], [0, -0.35, 0.1]);
});

document.getElementById('btn-explode')?.addEventListener('click', () => {
  setActivePreset('btn-explode');
  explodeTarget = 1.0;
  slExplode.value = '100';
  valExplode.textContent = '100%';
  stateReadout.textContent = 'Full Axial & Radial Hardware Dissection · 34 Separated Electronics & Mechatronics';
  flyCamera([-9.2, 4.5, 9.6], [0.05, -0.26, 0.10]);
});

document.getElementById('btn-reset')?.addEventListener('click', () => {
  setLightingMode('dark');
  focusedLayer = -1;
  materials.setFocusLayer(-1, rig.meshesByLayer);
  document.querySelectorAll('.layer-item').forEach((el) => el.classList.remove('focused'));
  btnClearFocus.hidden = true;
  document.getElementById('btn-assembled')?.click();
});

document.querySelectorAll('.layer-item').forEach((item) => {
  const idx = Number((item as HTMLElement).dataset.part);
  item.querySelector('.layer-main')?.addEventListener('click', () => {
    focusedLayer = focusedLayer === idx ? -1 : idx;
    if (!isBlueprint) materials.setFocusLayer(focusedLayer, rig.meshesByLayer);
    document.querySelectorAll('.layer-item').forEach((el) => {
      el.classList.toggle('focused', Number((el as HTMLElement).dataset.part) === focusedLayer);
    });
    btnClearFocus.hidden = focusedLayer < 0;
    if (focusedLayer >= 0 && LAYER_INFO[focusedLayer]) {
      detailBadge.textContent = LAYER_INFO[focusedLayer].badge;
      detailCopy.textContent = LAYER_INFO[focusedLayer].copy;
    } else {
      detailBadge.textContent = 'PRO CONTROLLER X1 SPEC';
      detailCopy.textContent =
        'Next-gen dual-tone wireless pro controller separating into 34 precision parts: matte pearl-white ABS shells, capacitive touchpad with cyan lightbar, magnetic Hall-effect joysticks, geared adaptive triggers, matte-black gold PCB, and dual voice-coil haptics.';
    }
    markDirty();
  });

  const visBtn = item.querySelector('.vis-btn') as HTMLButtonElement | null;
  visBtn?.addEventListener('click', () => {
    const off = visBtn.classList.toggle('off');
    visBtn.textContent = off ? 'Off' : 'On';
    rig.setLayerVisibility(idx, !off);
    markDirty();
  });
});

btnClearFocus.addEventListener('click', () => {
  focusedLayer = -1;
  if (!isBlueprint) materials.setFocusLayer(-1, rig.meshesByLayer);
  document.querySelectorAll('.layer-item').forEach((el) => el.classList.remove('focused'));
  btnClearFocus.hidden = true;
  markDirty();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') {
    e.preventDefault();
    autoOrbit = !autoOrbit;
    btnSpin.classList.toggle('active', autoOrbit);
    markDirty();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  markDirty();
});

let lastTime = performance.now();
let swRenderCount = 0;

function animate(now: number) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  const explodeDiff = Math.abs(explodeTarget - explodeCur);
  if (explodeDiff > 0.001) {
    explodeCur += (explodeTarget - explodeCur) * Math.min(1, dt * 6.5);
    rig.setExplode(explodeCur);
    slExplode.value = String(Math.round(explodeCur * 100));
    valExplode.textContent = `${Math.round(explodeCur * 100)}%`;
    dirty = true;
  }

  if (camLerp > 0.001) {
    camLerp = Math.max(0, camLerp - dt * 2.2);
    const k = 1 - Math.pow(camLerp, 3);
    camera.position.lerpVectors(camFrom, camTo, k);
    controls.target.lerpVectors(tgtFrom, tgtTo, k);
    dirty = true;
  }

  if (autoOrbit && camLerp <= 0.001) {
    const angle = dt * 0.22;
    const offset = camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
    camera.position.copy(controls.target).add(offset);
    if (!isSoftwareGL) dirty = true;
  }

  rig.update(dt, triggerNorm, rumbleNorm);
  controls.update();

  if (!isSoftwareGL || dirty || swRenderCount < 6) {
    renderer.render(scene, camera);
    dirty = false;
    swRenderCount++;
  }
}

rig.setExplode(0);
requestAnimationFrame(animate);
