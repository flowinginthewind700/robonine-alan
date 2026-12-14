// Robonine Alan R06 interactive 3D configurator.
//
// Reconstructed from the shipped single-file bundle at
// https://robonine-alan.vercel.app/ (see reference/ for the original artifact).
// The scene is an orthographic CAD-style viewer: the CAD assembly arrives as a
// gzipped GLB (assets/cad-*.bin), the rear rack as a second GLB, and swappable
// arm kits as quantized Int16 mesh tables (assets/kit-data-*.bin).
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STRINGS } from './strings.js';

const pageLang = document.documentElement.lang;
const T = STRINGS[pageLang === 'ru' ? 'ru' : pageLang === 'zh' ? 'zh' : 'en'];
const byId = (id) => document.getElementById(id);
const vec3 = (...args) => new Vector3(...args);

// Loading progress: byte-weighted across the three payloads, painted on rAF.
const loadLabel = byId('loadLabel');
const loadPct = byId('loadPct');
const loadFill = byId('loadFill');
if (window.alanProgress && loadFill) {
  window.alanProgress.on((s) => {
    let got = 0;
    let len = 0;
    for (const id in s.assets) {
      got += s.assets[id].got;
      len += s.assets[id].len;
    }
    const p = len ? Math.min(1, got / len) : 0;
    loadFill.style.width = (p * 100).toFixed(1) + '%';
    loadPct.textContent = Math.round(p * 100) + '%';
  });
}

// ---------------------------------------------------------------------------
// Stage, cameras, lights

const stage = byId('stage');
const scene = new Scene();
const orthoCamera = new OrthographicCamera(-1, 1, 1, -1, 0.005, 50);
const renderer = new WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
stage.prepend(renderer.domElement);

const controls = new OrbitControls(orthoCamera, renderer.domElement);
controls.enableDamping = false;
controls.minZoom = 0.15;
controls.maxZoom = 40;
controls.zoomToCursor = true;

// First-person view from the carriage camera (72 deg vertical FOV assumed).
const carriageCamera = new PerspectiveCamera(72, 1, 0.008, 10);
let cameraView = false;

function render() {
  if (cameraView) {
    carriageCamera.aspect = stage.clientWidth / stage.clientHeight;
    carriageCamera.updateProjectionMatrix();
    const y = Number(byId('lift').value) / 1000 + 0.36;
    carriageCamera.position.set(0, y, 0.136);
    carriageCamera.lookAt(0, y - 0.36, 0.496);
  }
  renderer.render(scene, cameraView ? carriageCamera : orthoCamera);
}

function setCameraView(on) {
  cameraView = on;
  controls.enabled = !on;
  if (byId('eye')) {
    byId('eye').classList.toggle('active', on);
    byId('eye').textContent = on ? T.exitCamera : T.cameraView;
    byId('guide').hidden = on;
    byId('aim').hidden = !on;
  }
}

controls.addEventListener('change', render);
controls.addEventListener('start', () =>
  document.querySelectorAll('nav button').forEach((b) => b.classList.remove('active')),
);

scene.add(new HemisphereLight(0xffffff, 0xc6c6c6, 1.7));
for (const [x, y, z, intensity] of [
  [3, 5, 4, 2.06],
  [-3, 2, -4, 2.25],
  [-3, 0.1, 1, 0.8],
]) {
  const light = new DirectionalLight(0xffffff, intensity);
  light.position.set(x, y, z);
  scene.add(light);
}

// ---------------------------------------------------------------------------
// Assembly state

const PART_LABELS = { ...T.partLabels };
// Exploded-view direction per component (metres at 100%).
const EXPLODE_DIRECTIONS = {
  ArmLeft: [0.28, 0.18, 0.06],
  ArmRight: [-0.28, 0.18, 0.06],
  Lift: [0, 0, 0.24],
  Column: [0, 0, 0],
  ColumnCovers: [0, 0, -0.25],
  Sensors: [0, 0.109, 0.2],
  Bodywork: [0, 0.15, 0.45],
  FramePower: [0, 0, 0],
  Chassis: [0, -0.19, 0],
};
const VIEW_DIRECTIONS = {
  iso: [-1.3, 0.61, 2.25],
  front: [0, 0, 1],
  side: [-1, 0, 0],
  top: [0, 1, 1e-5],
  back: [0, 0, -1],
};
const parts = {}; // top-level assembly name -> Object3D
const checkboxes = {}; // assembly name -> visibility checkbox
if (byId('eye')) {
  PART_LABELS.HeadCamera = T.headCamera;
  EXPLODE_DIRECTIONS.HeadCamera = [0, 0.05, 0.24];
}

let model; // GLB scene root
let selected = null;
let selectedOriginalMaterial = null;
let currentView = 'iso';
let viewSize = 1.7; // orthographic frustum height in metres
let workspacePoints = null;

function clearWorkspace() {
  if (!workspacePoints) return;
  scene.remove(workspacePoints);
  workspacePoints.geometry.dispose();
  workspacePoints.material.dispose();
  workspacePoints = null;
  byId('info').textContent = T.defaultInfo;
}

// ---------------------------------------------------------------------------
// Measurement and selection

// World-space bounds of the visible meshes under `root`. SO_ARM102 meshes that
// carry a rotation are measured from a pre-aligned local box (their geometry is
// shared, so the aligned box is cached in userData).
function visibleBounds(root) {
  const box = new Box3();
  scene.updateMatrixWorld(true);
  root.traverseVisible((node) => {
    if (!node.isMesh) return;
    if (node.name.startsWith('SO_ARM102') && Math.abs(node.quaternion.y) > 1e-6) {
      if (!node.userData.aligned) {
        const aligned = new Box3();
        const point = new Vector3();
        const positions = node.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          aligned.expandByPoint(
            point.fromBufferAttribute(positions, i).applyQuaternion(node.quaternion),
          );
        }
        node.userData.aligned = aligned;
      }
      box.union(node.userData.aligned.clone().translate(node.getWorldPosition(vec3())));
      return;
    }
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
    box.union(node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld));
  });
  return box;
}

function formatSize(box) {
  const size = box.getSize(vec3());
  // Reported as length x width x height in mm, to 0.1 mm.
  return [size.z, size.x, size.y]
    .map((v) => String(Math.round(v * 1000 * 10) / 10).replace('.', T.decimalSeparator))
    .join(' × ');
}

function updateReadout() {
  byId('name').textContent = selected
    ? selected.name.replace(/^DT_/, '')
    : Object.entries(parts).every(([name, part]) => name.startsWith('Tray') || part.visible)
      ? T.fullAssembly
      : T.visibleComponents;
  const box = visibleBounds(selected || model);
  byId('size').textContent = box.isEmpty() ? '—' : formatSize(box);
}

function select(mesh) {
  if (selected) {
    selected.material.dispose();
    selected.material = selectedOriginalMaterial;
  }
  selected = mesh;
  if (mesh) {
    selectedOriginalMaterial = mesh.material;
    mesh.material = selectedOriginalMaterial.clone();
    mesh.material.emissive.setHex(0x545454);
    mesh.material.color.setHex(0x999999);
  }
  updateReadout();
  render();
}

// ---------------------------------------------------------------------------
// Framing and layout

function resize() {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const aspect = width / height;
  renderer.setSize(width, height, false);
  orthoCamera.left = (-aspect * viewSize) / 2;
  orthoCamera.right = (aspect * viewSize) / 2;
  orthoCamera.top = viewSize / 2;
  orthoCamera.bottom = -viewSize / 2;
  orthoCamera.updateProjectionMatrix();
  render();
}

// Place the camera 4 m from the object's centre along `viewName` (or the
// current orbit direction), then fit the frustum around it with margin.
function frameObject(object, viewName) {
  const box = visibleBounds(object);
  if (box.isEmpty()) return;
  const center = box.getCenter(vec3());
  const direction = viewName
    ? vec3(...VIEW_DIRECTIONS[viewName]).normalize()
    : orthoCamera.position.clone().sub(controls.target).normalize();
  orthoCamera.position.copy(center).addScaledVector(direction, 4);
  controls.target.copy(center);
  orthoCamera.lookAt(center);
  orthoCamera.updateMatrixWorld(true);
  const viewBounds = box.clone().applyMatrix4(orthoCamera.matrixWorldInverse).getSize(vec3());
  viewSize = Math.max(
    0.06,
    viewBounds.y * 1.22,
    (viewBounds.x * 1.2 * stage.clientHeight) / stage.clientWidth,
  );
  orthoCamera.zoom = 1;
  controls.update();
  resize();
}

function setView(name) {
  setCameraView(false);
  currentView = name;
  frameObject(model, name);
  document
    .querySelectorAll('nav button')
    .forEach((b) => b.classList.toggle('active', b.dataset.v === name));
}

// Apply the mount-height and exploded-view sliders to every component.
function applyLayout() {
  clearWorkspace();
  const liftOffset = (Number(byId('lift').value) - 790) / 1000;
  const split = Number(byId('split').value) / 100;
  byId('height').textContent = byId('lift').value + T.mm;
  byId('pct').textContent = byId('split').value + '%';
  for (const name in parts) {
    const part = parts[name];
    part.position.set(...EXPLODE_DIRECTIONS[name]).multiplyScalar(split);
    if (name.startsWith('Tray')) applyTray(name, part);
    if (name === 'Lift' || name === 'HeadCamera' || name.startsWith('Arm')) {
      part.position.y += liftOffset;
    }
    if (name === 'ColumnCovers') {
      // Telescoping mast strips: the lower strip grows, the upper shrinks.
      for (const child of part.children) {
        if (!child.name.includes('M06-strip')) continue;
        const lower = child.name.endsWith('lower');
        const anchor = lower ? 0.24 : 1.254;
        const scale = lower ? 1 + liftOffset / 0.428 : 1 - liftOffset / 0.422;
        child.scale.y = scale;
        child.position.y = anchor * (1 - scale);
      }
    }
    if (name === 'Chassis') {
      // Wheel modules slide outward with the explode factor.
      for (const child of part.children) {
        if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
        child.position.x =
          Math.sign(child.geometry.boundingBox.getCenter(vec3()).x) * 0.16 * split;
      }
    }
  }
  if (parts.RearRails) {
    byId('bothTrays').textContent =
      byId('TrayL').checked && byId('TrayR').checked
        ? T.removeBothShelves
        : T.showBothShelves;
  }
  updateReadout();
  render();
}

// Show exactly the components matching `predicate` (tray checkboxes still
// gate the shelves), leaving camera view and clearing any selection.
function setVisibility(predicate) {
  setCameraView(false);
  clearWorkspace();
  for (const child of parts.Sensors.children) child.visible = true;
  for (const name in checkboxes) checkboxes[name].checked = parts[name].visible = predicate(name);
  if (parts.RearRails) {
    for (const tray in TRAY_DEFAULTS) {
      parts[tray].visible = parts.RearRails.visible && byId(tray).checked;
    }
  }
  select(null);
}

// ---------------------------------------------------------------------------
// Workspace reach samples

function initWorkspaceButtons() {
  if (!byId('samples')) return;
  const samples = JSON.parse(byId('samples').textContent);
  function preset(predicate, view) {
    setVisibility(predicate);
    byId('split').value = 0;
    byId('lift').value = 790;
    applyLayout();
    setView(view);
  }
  byId('frame').onclick = () => preset((name) => name === 'Lift', 'top');
  byId('mobile').onclick = () => {
    preset((name) => ['FramePower', 'Bodywork', 'Chassis', 'Sensors'].includes(name), 'iso');
    for (const child of parts.Sensors.children) child.visible = !/V0[345]/.test(child.name);
    updateReadout();
    setView('iso');
  };
  for (const mode of ['single', 'paired']) {
    byId(mode).onclick = () => {
      preset((name) => name === 'Lift', 'top');
      const paired = mode === 'paired';
      const key = paired ? 'paired' : 'individual';
      const revision = samples.r05 || samples.r04 || samples.r03;
      const points = revision[key];
      const geometry = new BufferGeometry().setFromPoints(
        points.map(([a, b]) => vec3(0.001 * b, 0.79, 0.001 * a)),
      );
      workspacePoints = new Points(
        geometry,
        new PointsMaterial({ size: 3, sizeAttenuation: false, color: 0x353535 }),
      );
      scene.add(workspacePoints);
      controls.target.set(0, 0.79, 0.36);
      orthoCamera.position.set(0, 4.79, 0.36001);
      viewSize = Math.max(0.85, (0.88 * stage.clientHeight) / stage.clientWidth);
      controls.update();
      resize();
      byId('info').textContent =
        (paired ? T.pairedInfo : T.individualInfo) +
        (samples.r05 ? 'R05' : samples.r04 ? 'R04' : 'R03') +
        ' — ' +
        points.length +
        ', R02 — ' +
        samples.r02[key].length +
        T.gridInfo;
    };
  }
}

// ---------------------------------------------------------------------------
// Panel wiring

function initUI() {
  if (byId('eye')) {
    byId('eye').onclick = () => {
      if (cameraView) {
        setView('iso');
        return;
      }
      byId('split').value = 0;
      setVisibility(() => true);
      applyLayout();
      setCameraView(true);
      document.querySelectorAll('nav button').forEach((b) => b.classList.remove('active'));
      render();
    };
    byId('bracket').onclick = () => {
      byId('split').value = 0;
      setVisibility((name) => name === 'Lift' || name === 'HeadCamera');
      applyLayout();
      setView('side');
    };
  }
  for (const [name, label] of Object.entries(PART_LABELS)) {
    const row = document.createElement('div');
    const labelEl = document.createElement('label');
    const checkbox = document.createElement('input');
    const isolate = document.createElement('button');
    checkboxes[name] = checkbox;
    checkbox.type = 'checkbox';
    checkbox.checked = true;
    checkbox.onchange = () => {
      clearWorkspace();
      parts[name].visible = checkbox.checked;
      if (name === 'RearRails') applyLayout();
      select(null);
    };
    labelEl.append(checkbox, document.createTextNode(label));
    isolate.textContent = T.isolate;
    isolate.setAttribute('aria-label', T.isolate + ' · ' + label);
    isolate.onclick = () => {
      setVisibility((other) => other === name);
      frameObject(parts[name], 'iso');
    };
    row.append(labelEl, isolate);
    byId('parts').append(row);
  }
  byId('open').onclick = () => {
    setVisibility((name) => !['ColumnCovers', 'Bodywork'].includes(name));
    setView('iso');
  };
  byId('all').onclick = () => {
    setVisibility(() => true);
    setView('iso');
  };
  byId('lift').oninput = applyLayout;
  document.querySelectorAll('[data-z]').forEach(
    (b) =>
      (b.onclick = () => {
        byId('lift').value = b.dataset.z;
        applyLayout();
        frameObject(model);
      }),
  );
  byId('split').oninput = () => {
    setCameraView(false);
    applyLayout();
    frameObject(model);
  };
  byId('expand').onclick = () => {
    byId('split').value = 100;
    byId('split').oninput();
  };
  byId('collapse').onclick = () => {
    byId('split').value = 0;
    byId('split').oninput();
  };
  byId('reset').onclick = () => {
    byId('lift').value = 790;
    byId('split').value = 0;
    setVisibility(() => true);
    applyLayout();
    setView('iso');
  };
  document.querySelectorAll('nav button').forEach((b) => (b.onclick = () => setView(b.dataset.v)));

  // Click selects a part (ignoring drags > 4 px); double-click frames it.
  const raycaster = new Raycaster();
  const canvas = renderer.domElement;
  let downAt;
  canvas.addEventListener('pointerdown', (e) => {
    downAt = [e.clientX, e.clientY];
  });
  canvas.addEventListener('click', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) return;
    const rect = canvas.getBoundingClientRect();
    raycaster.setFromCamera(
      new Vector2(
        ((e.clientX - rect.left) * 2) / rect.width - 1,
        1 - ((e.clientY - rect.top) * 2) / rect.height,
      ),
      cameraView ? carriageCamera : orthoCamera,
    );
    const meshes = [];
    model.traverseVisible((node) => {
      if (node.isMesh) meshes.push(node);
    });
    const hit = raycaster.intersectObjects(meshes, false)[0];
    select(hit?.object || null);
    if (hit && e.detail === 2) {
      setCameraView(false);
      frameObject(hit.object);
    }
  });
  window.addEventListener('resize', () => {
    !selected && orthoCamera.zoom === 1 ? frameObject(model) : resize();
  });
}

// ---------------------------------------------------------------------------
// Swappable arm kits

function initKits() {
  const kitDataEl = byId('kit-data');
  if (!kitDataEl) return;
  const kitNames = T.kitNames;
  const kits = {};
  const index = JSON.parse(byId('kit-index').textContent);
  const bytes =
    kitDataEl.bytes || Uint8Array.from(atob(kitDataEl.textContent), (c) => c.charCodeAt(0));
  kitDataEl.remove();
  const materials = [0x343638, 0xe1e3e5, 0x969ba0, 0x303134].map(
    (color, i) =>
      new MeshStandardMaterial({
        color,
        roughness: 0.46,
        metalness: i === 2 ? 0.61 : 0.13,
        side: DoubleSide,
      }),
  );
  const sides = ['L', 'R'];
  for (const side of sides) {
    const partKey = side === 'L' ? 'ArmLeft' : 'ArmRight';
    const selectEl = byId('kit' + side);
    for (const [key, label] of Object.entries(kitNames)) selectEl.add(new Option(label, key));
    const mount = parts.Lift.children.filter(
      (c) => c.name.includes('A01-' + side) || c.name.includes('A02-' + side),
    );
    const label = checkboxes[partKey].parentElement.lastChild;
    kits[side] = {
      key: partKey,
      arm: parts[partKey],
      select: selectEl,
      mount,
      original: parts[partKey].children.slice(),
      label,
    };
  }
  // kit-index rows: [kit, partName, "arm"|"lift", materialIndex,
  //                  positionByteOffset, positionCount, indexByteOffset, indexCount].
  // Positions are Int16 quantized at 1/50000 m (0.02 mm); indices are Uint32.
  function entryGeometry(entry) {
    if (!entry.geo) {
      const [, , , , posOffset, posCount, indexOffset, indexCount] = entry;
      const positions = new Int16Array(bytes.buffer, posOffset, posCount * 3);
      const geometry = new BufferGeometry();
      geometry.setAttribute(
        'position',
        new BufferAttribute(Float32Array.from(positions, (v) => v / 50000), 3),
      );
      geometry.setIndex(new BufferAttribute(new Uint32Array(bytes.buffer, indexOffset, indexCount), 1));
      geometry.computeVertexNormals();
      entry.geo = geometry;
    }
    return entry.geo;
  }
  function applyKit(side) {
    const kit = kits[side];
    const value = kit.select.value;
    const isMain = value === 'main';
    kit.label.textContent =
      (side === 'L' ? T.leftPrefix : T.rightPrefix) +
      (value === 'empty' ? T.none : kitNames[value]);
    for (const node of [...kit.mount, ...kit.original]) node.visible = isMain;
    for (const parent of [parts.Lift, kit.arm]) {
      for (const child of parent.children.slice()) {
        if (child.userData.swapSide === side) parent.remove(child);
      }
    }
    for (const entry of index) {
      if (entry[0] !== value) continue;
      const mesh = new Mesh(entryGeometry(entry), materials[entry[3]]);
      mesh.name = kitNames[value] + ' · ' + entry[1] + ' · ' + side;
      mesh.position.set(side === 'L' ? 0.23 : -0.23, 0.79, 0.206);
      mesh.userData.swapSide = side;
      (entry[2] === 'arm' ? kit.arm : parts.Lift).add(mesh);
    }
  }
  function refreshKits() {
    select(null);
    clearWorkspace();
    for (const side of sides) applyKit(side);
    const values = sides.map((side) => kits[side].select.value);
    const allMain = values.every((v) => v === 'main');
    byId('single').disabled = byId('paired').disabled = !allMain;
    byId('info').textContent = allMain ? T.defaultInfo : T.kitsInfo;
    byId('kitStatus').textContent = values.some((v) => ['px', 'yam'].includes(v))
      ? T.heavyArms
      : values.includes('so')
        ? T.so101
        : allMain
          ? T.standard
          : T.adapter;
    document.querySelector('header small').textContent =
      values[0] === values[1]
        ? values[0] === 'empty'
          ? T.noArms
          : '2 × ' + kitNames[values[0]]
        : values.map((v) => (v === 'empty' ? '—' : kitNames[v])).join(' / ');
    byId('split').value = 0;
    setVisibility(() => true);
    applyLayout();
    setView('iso');
  }
  for (const side of sides) kits[side].select.onchange = refreshKits;
  byId('pairKit').onclick = () => {
    kits.R.select.value = kits.L.select.value;
    refreshKits();
  };
  byId('nextKit').onclick = () => {
    const keys = Object.keys(kitNames);
    const next = keys[(keys.indexOf(kits.L.select.value) + 1) % keys.length];
    for (const side of sides) kits[side].select.value = next;
    refreshKits();
  };
  byId('reset').addEventListener('click', () => {
    for (const side of sides) kits[side].select.value = 'main';
    refreshKits();
  });
  refreshKits();
}

// ---------------------------------------------------------------------------
// Rear rails and shelves

const TRAY_DEFAULTS = { TrayL: 920, TrayR: 685 };

async function loadRack() {
  if (!byId('rack-data')) return;
  const el = byId('rack-data');
  const bytes = window.alanAsset
    ? await window.alanAsset['rack-data']
    : el.bytes || Uint8Array.from(atob(el.textContent), (c) => c.charCodeAt(0));
  el.remove();
  const rack = (await new GLTFLoader().parseAsync(bytes.buffer, '')).scene;
  for (const child of [...rack.children]) model.add(child);
  PART_LABELS.RearRails = T.rearRails;
  EXPLODE_DIRECTIONS.RearRails = [0, 0, -0.39];
  EXPLODE_DIRECTIONS.TrayL = [0.1, 0.04, -0.49];
  EXPLODE_DIRECTIONS.TrayR = [-0.1, 0.04, -0.49];
  VIEW_DIRECTIONS.rack = [1.42, 0.67, -2.3];
}

function applyTray(id, object) {
  object.position.y += (Number(byId(id + 'Z').value) - TRAY_DEFAULTS[id]) / 1000;
  byId(id + 'Height').textContent = byId(id + 'Z').value + T.mm;
  object.visible = parts.RearRails.visible && byId(id).checked;
}

function initRackUI() {
  if (!parts.RearRails) return;
  function rackView(railsOnly = false) {
    byId('split').value = 0;
    setVisibility((name) => !railsOnly || name === 'RearRails');
    applyLayout();
    setView('rack');
  }
  for (const tray in TRAY_DEFAULTS) {
    const onChange = () => {
      select(null);
      clearWorkspace();
      if (!parts.RearRails.visible || cameraView) {
        rackView();
        return;
      }
      applyLayout();
    };
    const checkbox = byId(tray);
    const slider = byId(tray + 'Z');
    checkbox.onchange = onChange;
    slider.oninput = () => {
      checkbox.checked = true;
      onChange();
    };
  }
  byId('angleRear').onclick = () => rackView();
  byId('railsOnly').onclick = () => rackView(true);
  byId('bothTrays').onclick = () => {
    const show = !(byId('TrayL').checked && byId('TrayR').checked);
    for (const tray in TRAY_DEFAULTS) byId(tray).checked = show;
    rackView();
  };
  function resetTrays() {
    for (const tray in TRAY_DEFAULTS) {
      byId(tray).checked = false;
      byId(tray + 'Z').value = TRAY_DEFAULTS[tray];
    }
    rackView();
  }
  byId('reset').addEventListener('click', resetTrays);
  resetTrays();
  if (window.alanAssets) setView('iso');
}

// ---------------------------------------------------------------------------
// Boot

async function load() {
  const cadEl = byId('cad');
  // Parse the CAD as soon as its bytes land, while the kit payload is still
  // downloading, instead of waiting for every asset first.
  const bytes = window.alanAsset
    ? await window.alanAsset.cad
    : ((await window.alanAssets),
      cadEl.bytes || Uint8Array.from(atob(cadEl.textContent.trim()), (c) => c.charCodeAt(0)));
  if (loadLabel) loadLabel.textContent = T.loadParsing;
  cadEl.remove();
  model = (await new GLTFLoader().parseAsync(bytes.buffer, '')).scene;
  scene.add(model);
  await loadRack();
  for (const child of model.children) parts[child.name] = child;
  initUI();
  initWorkspaceButtons();
  applyLayout();
  setView('iso');
  if (window.alanAsset) await window.alanAsset['kit-data'];
  if (byId('kit-data')) initKits();
  initRackUI();
  byId('load').remove();
  document.title = 'Alan R06 · ' + Object.keys(parts).length + T.titleComponents + ' · Robonine';
}
load().catch((err) => {
  byId('load').textContent = T.loadingError + err.message;
});
