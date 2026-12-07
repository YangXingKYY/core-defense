import * as THREE from 'three';

const vertex = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragment = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 6; i++) {
    v += a * noise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = vUv * vec2(7.0, 3.5);
  float t = uTime * 0.018;

  // 域扭曲：星云沿自身梯度缓慢流动
  vec2 q = vec2(fbm(p + t), fbm(p * 1.3 + 5.2 - t * 0.8));
  vec2 warp = p + 2.35 * q;

  float n1 = fbm(warp + vec2(0.0, t * 0.5));
  float n2 = fbm(warp * 2.1 - q * 1.5);
  float n3 = fbm(warp * 0.62 + 9.4 + t * 0.3);
  float cloud = smoothstep(0.26, 0.94, n1 * 0.68 + n2 * 0.44);

  // 深空底色：紫蓝 → 靛青
  vec3 deep = vec3(0.010, 0.009, 0.032);
  vec3 mid  = vec3(0.048, 0.070, 0.215);
  vec3 col = mix(deep, mid, cloud);

  // 暖金星云带：低频斑块，与冷色交错
  float warmBand = smoothstep(0.52, 0.86, n3) * smoothstep(0.35, 0.75, n1);
  vec3 warm = vec3(0.52, 0.24, 0.085);
  col = mix(col, warm, warmBand * 0.5);

  // 品红能量核：只在最浓密的云团出现
  float core = smoothstep(0.66, 1.0, n1) * smoothstep(0.45, 0.9, n2);
  vec3 magenta = vec3(0.42, 0.10, 0.52);
  col += magenta * core * 0.42;

  // 斜向银河薄雾
  float band = exp(-pow((vUv.y - 0.52 - vUv.x * 0.18) * 8.0, 2.0));
  col += vec3(0.10, 0.13, 0.26) * band * (0.35 + 0.65 * n2) * 0.55;

  // 星点：格子哈希 + 亚像素衰减 + 呼吸闪烁
  vec2 sp = vUv * vec2(560.0, 320.0);
  float s = hash(floor(sp));
  float star = smoothstep(0.9962, 1.0, s);
  float starDist = length(fract(sp) - 0.5) * 2.0;
  star *= 1.0 - smoothstep(0.18, 0.44, starDist);
  float twinkle = 0.72 + 0.28 * sin(uTime * (1.2 + s * 4.0) + s * 40.0);
  vec3 starTint = mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.86, 0.62), step(0.86, s));
  col += starTint * star * twinkle * 1.75;

  gl_FragColor = vec4(col * uIntensity, 1.0);
}
`;

export function createNebulaMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
  });
}
