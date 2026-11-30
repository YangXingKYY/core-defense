import * as THREE from 'three';
import {
  createStage, setInfo, addLights, addGrid, line, sphere, rafLoop,
  makeCanvasTexture, canvasTexture,
} from './common.js';

export function buildLab6(view) {
  if (view === 'procedural') {
    buildProcedural();
    return;
  }

  const stage = createStage({
    fov: 48,
    position: [0, 3, 10],
    lookAt: [0, 0, 0],
  });
  const { renderer, scene, camera } = stage;
  addLights(scene);

  if (view === 'filter') buildFilter(scene, camera);
  else if (view === 'mipmap') buildMipmap(scene, camera, renderer);
  else if (view === 'normal') buildNormal(scene, camera);
  else buildFilter(scene, camera);

  rafLoop(() => renderer.render(scene, camera));
}

function checkerCanvas(size = 256, cells = 8) {
  return makeCanvasTexture((ctx, s) => {
    const cell = s / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const bright = (x + y) % 2 === 0;
        ctx.fillStyle = bright ? '#4ee6ff' : '#123a52';
        ctx.fillRect(x * cell, y * cell, cell, cell);
        if (bright && (x + y) % 4 === 0) {
          ctx.fillStyle = '#062230';
          ctx.font = `bold ${Math.round(cell * 0.6)}px Arial`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('UV', x * cell + cell / 2, y * cell + cell / 2);
        }
      }
    }
  }, size);
}

function buildFilter(scene, camera) {
  camera.position.set(0, 0, 12);
  camera.lookAt(0, 0, 0);

  const base = checkerCanvas(256, 8);
  const configs = [
    { x: -3.7, y: 2.1, label: 'Repeat + Linear', wrap: THREE.RepeatWrapping, filter: THREE.LinearFilter },
    { x: 3.7, y: 2.1, label: 'Clamp + Linear', wrap: THREE.ClampToEdgeWrapping, filter: THREE.LinearFilter },
    { x: -3.7, y: -2.1, label: 'MirroredRepeat', wrap: THREE.MirroredRepeatWrapping, filter: THREE.LinearFilter },
    { x: 3.7, y: -2.1, label: 'Repeat + Nearest', wrap: THREE.RepeatWrapping, filter: THREE.NearestFilter },
  ];

  for (const cfg of configs) {
    const tex = canvasTexture(base, {
      wrap: cfg.wrap,
      magFilter: cfg.filter,
      repeat: [2.5, 2.5],
      anisotropy: 1,
    });
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    mesh.position.set(cfg.x, cfg.y, 0);
    scene.add(mesh);

    const border = line(
      [
        new THREE.Vector3(-1.7, -1.7, 0.01),
        new THREE.Vector3(1.7, -1.7, 0.01),
        new THREE.Vector3(1.7, 1.7, 0.01),
        new THREE.Vector3(-1.7, 1.7, 0.01),
        new THREE.Vector3(-1.7, -1.7, 0.01),
      ],
      0x3a6a86,
      0.8
    );
    border.position.set(cfg.x, cfg.y, 0);
    scene.add(border);
  }

  setInfo({
    eyebrow: '计算机图形学 · 实验六',
    title: '纹理寻址与放大过滤对照',
    subtitle: '同一棋盘纹理，UV 缩放 2.5 倍；比较 Repeat / Clamp / MirroredRepeat 与 Nearest / Linear',
    legend: [
      { color: '#4ee6ff', text: '左上：Repeat + Linear（正常平铺）' },
      { color: '#ffd76a', text: '右上：Clamp（边缘拉伸）' },
      { color: '#b46bff', text: '左下：MirroredRepeat（镜像拼接）' },
      { color: '#ff5ac8', text: '右下：Nearest（块状、无插值）' },
    ],
  });
}

function buildMipmap(scene, camera, renderer) {
  camera.position.set(0, 3.4, 10);
  camera.lookAt(0, 0, -7);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const canvas = checkerCanvas(256, 8);

  const makePlane = (x, anisotropy, useMipmap) => {
    const tex = canvasTexture(canvas, {
      wrap: THREE.RepeatWrapping,
      repeat: [4, 18],
      anisotropy,
      minFilter: useMipmap ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    });
    tex.generateMipmaps = useMipmap;
    tex.needsUpdate = true;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 26),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0, -7.5);
    scene.add(mesh);
  };

  makePlane(-6.2, 1, false);
  makePlane(6.2, maxAniso, true);

  addGrid(scene, { size: 34, divisions: 34, y: 0.02 });

  setInfo({
    eyebrow: '计算机图形学 · 实验六',
    title: 'MipMap 与各向异性过滤',
    subtitle: `同一远景地面纹理 · 左：无 MipMap（Linear，anisotropy 1）；右：MipMap + anisotropy ${maxAniso}`,
    legend: [
      { color: '#ff5ac8', text: '左：远处出现摩尔纹与高频闪烁' },
      { color: '#4ee6ff', text: '右：LinearMipmapLinear + 各向异性，远处更稳定' },
      '重复 4×18；同一相机与光照',
    ],
  });
}

function makeNormalCanvas(size = 256) {
  return makeCanvasTexture((ctx, s) => {
    const img = ctx.createImageData(s, s);
    const height = (x, y) =>
      Math.sin(x * 0.09) * Math.cos(y * 0.075) * 0.5 +
      Math.sin((x + y) * 0.045) * 0.35 +
      Math.cos((x - y) * 0.06) * 0.25;

    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const dx = height(x + 1, y) - height(x - 1, y);
        const dy = height(x, y + 1) - height(x, y - 1);
        const n = new THREE.Vector3(-dx * 2.2, -dy * 2.2, 1).normalize();
        const i = (y * s + x) * 4;
        img.data[i] = (n.x * 0.5 + 0.5) * 255;
        img.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
        img.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, size);
}

function buildNormal(scene, camera) {
  camera.position.set(4.2, 3.2, 8.8);
  camera.lookAt(0, 1.6, 0);

  const normalTex = new THREE.CanvasTexture(makeNormalCanvas(256));
  normalTex.wrapS = normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.repeat.set(5, 5);
  normalTex.colorSpace = THREE.NoColorSpace;

  const geo = new THREE.SphereGeometry(1.45, 56, 36);
  const left = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: 0x9fb6c8,
      normalMap: normalTex,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.42,
      metalness: 0.25,
    })
  );
  left.position.set(-2.35, 1.7, 0);
  scene.add(left);

  const right = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: 0x9fb6c8,
      roughness: 0.42,
      metalness: 0.25,
    })
  );
  right.position.set(2.35, 1.7, 0);
  scene.add(right);

  // TBN 轴
  const origin = new THREE.Vector3(-1.65, 2.55, 0.75);
  const axes = [
    { dir: new THREE.Vector3(1, 0, 0), color: 0xff5a5a },
    { dir: new THREE.Vector3(0, 0, 1), color: 0x6bff9e },
    { dir: new THREE.Vector3(0, 1, 0), color: 0x4ee6ff },
  ];
  for (const a of axes) {
    scene.add(new THREE.ArrowHelper(a.dir, origin, 0.85, a.color, 0.16, 0.08));
  }

  setInfo({
    eyebrow: '计算机图形学 · 实验六',
    title: '法线贴图与 TBN 切线空间',
    subtitle: '程序化生成凹凸法线图；左球启用 normalMap，右球仅原始法线；箭头为 T（红）/ B（绿）/ N（青）',
    legend: [
      { color: '#ff5a5a', text: 'T 切线方向' },
      { color: '#6bff9e', text: 'B 副切线方向' },
      { color: '#4ee6ff', text: 'N 法线方向' },
      '法线贴图 colorSpace = NoColorSpace，法线强度 normalScale = 1.0',
    ],
  });
}

function buildProcedural() {
  const stage = createStage({});
  const { renderer, scene } = stage;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec2 uRes;
      uniform float uTime;
      varying vec2 vUv;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i), b = hash(i + vec2(1,0));
        float c = hash(i + vec2(0,1)), d = hash(i + vec2(1,1));
        return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 6; i++) {
          v += a * noise(p);
          p = p * 2.03 + 11.7;
          a *= 0.5;
        }
        return v;
      }
      float sdCircle(vec2 p, float r) { return length(p) - r; }
      float sdBox(vec2 p, vec2 b) {
        vec2 q = abs(p) - b;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      }
      float sdSegment(vec2 p, vec2 a, vec2 b, float r) {
        vec2 pa = p - a, ba = b - a;
        float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
        return length(pa - ba * h) - r;
      }

      void main() {
        float divider = smoothstep(0.495, 0.505, vUv.x);
        if (vUv.x < 0.5) {
          vec2 p = vUv * vec2(3.6, 2.2);
          p.y += uTime * 0.18;
          float warp = fbm(p * 1.5 + uTime * 0.03);
          float n = fbm(p * 2.2 + vec2(warp * 1.4, -uTime * 0.12));
          float flame = smoothstep(0.28, 0.78, n);
          vec3 col = mix(vec3(0.04, 0.01, 0.0), vec3(1.0, 0.32, 0.06), flame);
          col = mix(col, vec3(1.0, 0.86, 0.35), smoothstep(0.68, 0.95, n));
          col *= 0.65 + 0.35 * smoothstep(0.0, 0.25, vUv.y);
          gl_FragColor = vec4(col, 1.0);
        } else {
          vec2 p = (vUv - vec2(0.75, 0.5)) * vec2(uRes.x / uRes.y, 1.0) * 2.0;
          float d = sdCircle(p, 0.62);
          d = min(d, sdBox(p - vec2(-0.62, 0.38), vec2(0.42)));
          d = min(d, sdSegment(p, vec2(0.35, -0.55), vec2(0.95, -0.15), 0.06));
          float aa = fwidth(d) * 1.5;
          float fill = 1.0 - smoothstep(0.0, aa + 0.005, d);
          float edge = smoothstep(0.055, 0.0, abs(d));
          vec3 col = vec3(0.03, 0.055, 0.09);
          col += vec3(0.08, 0.55, 0.7) * fill * (0.35 + 0.12 * sin(uTime * 2.0));
          col += vec3(0.65, 0.95, 1.0) * edge;
          vec2 g = abs(fract(p * 2.0) - 0.5);
          col += vec3(0.02, 0.08, 0.11) * smoothstep(0.48, 0.5, max(g.x, g.y));
          gl_FragColor = vec4(col + divider * vec3(0.1, 0.3, 0.4), 1.0);
        }
      }
    `,
  });

  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  window.addEventListener('resize', () => {
    material.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  });

  setInfo({
    eyebrow: '计算机图形学 · 实验六',
    title: '程序化着色器：fBm 噪声与 SDF 图案',
    subtitle: '左：6 层 fBm + 域扭曲火焰；右：圆 / 方框 / 线段 SDF，fwidth 抗锯齿',
    legend: [
      { color: '#ff9f5a', text: 'fBm 噪声驱动颜色与火焰形态（uTime 动画）' },
      { color: '#4ee6ff', text: 'SDF 距离场与 smoothstep 平滑边缘' },
      '全部由片元着色器计算，无外部贴图',
    ],
  });

  rafLoop((t) => {
    material.uniforms.uTime.value = t;
    renderer.render(scene, camera);
  });
}
