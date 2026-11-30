import * as THREE from 'three';

const vertex = /* glsl */ `
varying vec3 vN;
varying vec3 vW;
varying vec2 vUv;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragment = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uHit;
uniform float uFlashSpeed;

varying vec3 vN;
varying vec3 vW;
varying vec2 vUv;

void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 L = normalize(vec3(0.45, 1.0, 0.35));

  // 卡通光照：把 N·L 量化为 3 档
  float diff = max(dot(N, L), 0.0);
  float band = floor(diff * 3.0 + 0.5) / 3.0;

  // 边缘光
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.0);

  // 竖向扫描条纹
  float scan = smoothstep(0.46, 0.5, fract(vW.y * 4.0 - uTime * uFlashSpeed));
  scan *= 0.30;

  vec3 col = uColor * (0.22 + band * 0.78);
  col += vec3(0.45, 0.85, 1.0) * rim * 0.55;
  col += uColor * scan;

  // 受击闪白
  col = mix(col, vec3(1.0), clamp(uHit, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
}
`;

// 所有敌人实例共享同一份扫描速度，便于统一调参
export const enemyGlobals = {
  scanSpeed: { value: 2.2 },
};

export function createEnemyMaterial(color) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
      uHit: { value: 0 },
      uFlashSpeed: enemyGlobals.scanSpeed,
    },
  });
}
