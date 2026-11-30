const W = 1280;
const H = 720;

const canvas = document.getElementById('c');
canvas.width = W;
canvas.height = H;
const gl = canvas.getContext('webgl2', {
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
});

const out = {};

function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

function program(vs, fs, defines = '') {
  const p = gl.createProgram();
  const v = compile(gl.VERTEX_SHADER, vs);
  const f = compile(
    gl.FRAGMENT_SHADER,
    `#version 300 es\nprecision highp float;\n${defines}\nin vec2 vUv;\n${fs}`
  );
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) + '\n' + gl.getShaderInfoLog(f));
  }
  return p;
}

const VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const NOISE = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < OCTAVES; i++) {
    v += a * noise(p);
    p = p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}`;

const FS_FBM = `${NOISE}
uniform vec2 uRes;
out vec4 outColor;
void main() {
  vec2 p = vUv * uRes / 220.0;
  float n = fbm(p + fbm(p * 1.7 + 3.1));
  vec3 col = mix(vec3(0.05, 0.12, 0.25), vec3(1.0, 0.45, 0.1), n);
  outColor = vec4(col, 1.0);
}`;

const FS_TEX = `
uniform sampler2D uTex;
uniform vec2 uRes;
out vec4 outColor;
void main() {
  vec2 uv = vUv * 8.0;
  outColor = texture(uTex, uv);
}`;

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

function bindQuad(prog) {
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
}

const pixel = new Uint8Array(4);

function measure(prog, setup, frames = 30, reps = 8) {
  gl.useProgram(prog);
  bindQuad(prog);
  setup(prog);
  for (let i = 0; i < 4 * reps; i++) {
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  }
  const samples = [];
  for (let i = 0; i < frames; i++) {
    const t0 = performance.now();
    for (let r = 0; r < reps; r++) gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    samples.push((performance.now() - t0) / reps);
  }
  samples.sort((a, b) => a - b);
  const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
  const p95 = samples[Math.floor(samples.length * 0.95)];
  return {
    avg: +avg.toFixed(3),
    p95: +p95.toFixed(3),
    min: +samples[0].toFixed(3),
    reps,
  };
}

function checkerTexture(size) {
  const data = new Uint8Array(size * size * 4);
  const cell = size / 8;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const bright = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0;
      const i = (y * size + x) * 4;
      const c = bright ? 210 : 40;
      data[i] = c * 0.4;
      data[i + 1] = c * 0.85;
      data[i + 2] = c;
      data[i + 3] = 255;
    }
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, Math.log2(size) - 1);
  return tex;
}

function run() {
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  out.renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  out.vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
  out.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  out.maxAnisotropy = aniso ? gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
  out.viewport = [W, H];
  document.title = 'BENCH:INFO';

  gl.viewport(0, 0, W, H);
  gl.disable(gl.DEPTH_TEST);

  out.octaves = {};
  for (const oct of [2, 4, 6, 8]) {
    const prog = program(VS, FS_FBM, `#define OCTAVES ${oct}`);
    const uRes = gl.getUniformLocation(prog, 'uRes');
    out.octaves[oct] = measure(prog, () => gl.uniform2f(uRes, W, H));
  }

  document.title = 'BENCH:OCT';
  const prog6 = program(VS, FS_FBM, '#define OCTAVES 6');
  const uRes6 = gl.getUniformLocation(prog6, 'uRes');
  const full = measure(prog6, () => {
    gl.viewport(0, 0, W, H);
    gl.uniform2f(uRes6, W, H);
  });
  const half = measure(prog6, () => {
    gl.viewport(0, 0, W / 2, H / 2);
    gl.uniform2f(uRes6, W, H);
  });
  out.resolution = { '1600x900': full, '800x450': half };

  document.title = 'BENCH:RES';
  out.texture = {};
  const texProg = program(VS, FS_TEX);
  const uTex = gl.getUniformLocation(texProg, 'uTex');
  const uResT = gl.getUniformLocation(texProg, 'uRes');
  for (const size of [256, 512, 1024, 2048]) {
    const tex = checkerTexture(size);
    const res = measure(texProg, () => {
      gl.viewport(0, 0, W, H);
      gl.uniform2f(uResT, W, H);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(uTex, 0);
    }, 20, 16);
    const mipBytes = (size * size * 4 * 4) / 3;
    out.texture[size] = {
      ...res,
      vramMiB: +(mipBytes / 1048576).toFixed(2),
      vramMiBNoMip: +((size * size * 4) / 1048576).toFixed(2),
    };
    gl.deleteTexture(tex);
  }

  out.errors = [];
  const bads = [
    {
      label: '类型不匹配（vec2 = float）',
      src: `#version 300 es
precision highp float;
out vec4 o;
void main() { float a = 1.0; vec2 b = a; o = vec4(b, 0.0, 1.0); }`,
    },
    {
      label: '未声明变量 uTime',
      src: `#version 300 es
precision highp float;
out vec4 o;
void main() { float t = uTime; o = vec4(t); }`,
    },
    {
      label: '除以零常量',
      src: `#version 300 es
precision highp float;
out vec4 o;
void main() { float a = 1.0 / 0.0; o = vec4(a); }`,
    },
  ];
  for (const b of bads) {
    const s = compile(gl.FRAGMENT_SHADER, b.src);
    out.errors.push({
      label: b.label,
      ok: gl.getShaderParameter(s, gl.COMPILE_STATUS),
      log: (gl.getShaderInfoLog(s) || '').trim().replace(/\s+/g, ' '),
    });
    gl.deleteShader(s);
  }

  document.getElementById('out').textContent = JSON.stringify(out, null, 2);
  document.title = 'BENCH_DONE';
}

requestAnimationFrame(() => setTimeout(() => {
  try {
    document.title = 'BENCH_START';
    run();
  } catch (e) {
    document.title = 'BENCH_ERROR';
    document.getElementById('out').textContent = 'ERROR: ' + (e && e.stack ? e.stack : e);
  }
}, 60));
