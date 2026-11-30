import * as THREE from 'three';

export function createStage({
  fov = 45,
  position = [0, 3, 8],
  lookAt = [0, 1, 0],
  background = 0x05080f,
  toneMapping = THREE.ACESFilmicToneMapping,
  exposure = 1,
} = {}) {
  const canvas = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = toneMapping;
  renderer.toneMappingExposure = exposure;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);

  const camera = new THREE.PerspectiveCamera(
    fov,
    window.innerWidth / window.innerHeight,
    0.1,
    300
  );
  camera.position.fromArray(position);
  camera.lookAt(new THREE.Vector3().fromArray(lookAt));

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  return { renderer, scene, camera, canvas };
}

export function setInfo({ eyebrow = '', title = '', subtitle = '', legend = [] }) {
  document.getElementById('eyebrow').textContent = eyebrow;
  document.getElementById('title').textContent = title;
  document.getElementById('subtitle').textContent = subtitle;

  const legendEl = document.getElementById('legend');
  legendEl.innerHTML = '';
  for (const item of legend) {
    if (typeof item === 'string') {
      const div = document.createElement('div');
      div.className = 'legend-item';
      div.textContent = item;
      legendEl.appendChild(div);
      continue;
    }
    const div = document.createElement('div');
    div.className = 'legend-item';
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = item.color;
    dot.style.color = item.color;
    const text = document.createElement('span');
    text.textContent = item.text;
    div.appendChild(dot);
    div.appendChild(text);
    legendEl.appendChild(div);
  }
}

export function setColumns(labels = []) {
  const el = document.getElementById('columns');
  el.innerHTML = '';
  labels.forEach((label, i) => {
    const div = document.createElement('div');
    div.className = 'col';
    div.style.left = `${((i + 0.5) / labels.length) * 100}%`;
    div.textContent = label;
    el.appendChild(div);
  });
}

export function addLights(scene, { ambient = 0x8fa8c8, intensity = 1 } = {}) {
  scene.add(new THREE.AmbientLight(ambient, intensity));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(5, 9, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x4ee6ff, 1.1);
  rim.position.set(-7, 5, -6);
  scene.add(rim);
}

export function addGrid(scene, { size = 30, divisions = 30, color = 0x1b3a5c, y = 0 } = {}) {
  const grid = new THREE.GridHelper(size, divisions, color, color);
  grid.position.y = y;
  grid.material.transparent = true;
  grid.material.opacity = 0.55;
  scene.add(grid);
}

export function line(points, color, opacity = 1) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
  });
  return new THREE.Line(geometry, material);
}

export function tube(points, color, radius = 0.05, tubularSegments = 160) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, tubularSegments, radius, 8, false);
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.8,
    roughness: 0.35,
    metalness: 0.3,
  });
  return new THREE.Mesh(geometry, material);
}

export function sphere(pos, color, radius = 0.14) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 18, 14),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.2,
    })
  );
  mesh.position.copy(pos);
  return mesh;
}

export function rafLoop(fn) {
  const timer = new THREE.Timer();
  timer.connect(document);
  function frame(timestamp) {
    requestAnimationFrame(frame);
    timer.update(timestamp);
    const dt = Math.min(timer.getDelta(), 0.05);
    fn(timer.getElapsed(), dt);
  }
  requestAnimationFrame(frame);
}

export function makeCanvasTexture(draw, size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  draw(ctx, size);
  return canvas;
}

export function canvasTexture(canvas, {
  wrap = THREE.RepeatWrapping,
  magFilter = THREE.LinearFilter,
  minFilter = THREE.LinearMipmapLinearFilter,
  repeat = [1, 1],
  anisotropy = 1,
  colorSpace = THREE.SRGBColorSpace,
} = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = wrap;
  texture.wrapT = wrap;
  texture.magFilter = magFilter;
  texture.minFilter = minFilter;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = anisotropy;
  texture.colorSpace = colorSpace;
  texture.needsUpdate = true;
  return texture;
}
