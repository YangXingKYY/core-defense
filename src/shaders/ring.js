import * as THREE from 'three';

const vertex = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uRing;
uniform float uTime;
uniform float uNoise;

varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  float d = length(vUv - 0.5) * 2.0;

  // 主环 + 内圈余辉
  float ring = smoothstep(0.11, 0.0, abs(d - uRing));
  float inner = smoothstep(uRing - 0.02, uRing - 0.45, d) * 0.07;

  // 环上的能量抖动
  float n = hash(floor(vUv * 80.0) + floor(uTime * 12.0));
  float grain = mix(1.0, 0.55 + n * 0.9, uNoise);

  float alpha = (ring + inner) * uOpacity * grain;
  alpha *= 1.0 - smoothstep(0.92, 1.0, d);
  gl_FragColor = vec4(uColor * (1.3 + ring * 1.2) * alpha, alpha);
}
`;

export function createRingMaterial(color) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 1 },
      uRing: { value: 0.2 },
      uTime: { value: 0 },
      uNoise: { value: 1 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
