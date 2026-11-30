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
  float t = uTime * 0.02;

  // 域扭曲：让噪声沿自身梯度流动，形成云团感
  vec2 q = vec2(fbm(p + t), fbm(p * 1.3 + 5.2 - t * 0.8));
  vec2 warp = p + 2.2 * q;

  float n1 = fbm(warp + vec2(0.0, t * 0.5));
  float n2 = fbm(warp * 2.1 - q * 1.5);
  float cloud = smoothstep(0.28, 0.95, n1 * 0.72 + n2 * 0.48);

  vec3 deep = vec3(0.010, 0.016, 0.042);
  vec3 mid  = vec3(0.055, 0.095, 0.27);
  vec3 hi   = vec3(0.52, 0.16, 0.72);
  vec3 col = mix(deep, mid, cloud);
  col = mix(col, hi, smoothstep(0.62, 1.0, n1) * 0.55);

  // 星点：格子哈希阈值 + 亚像素衰减
  vec2 sp = vUv * vec2(560.0, 320.0);
  float s = hash(floor(sp));
  float star = smoothstep(0.9965, 1.0, s);
  star *= smoothstep(0.9, 0.0, length(fract(sp) - 0.5));
  col += vec3(0.75, 0.88, 1.0) * star * 1.6;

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
