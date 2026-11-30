import * as THREE from 'three';

const vertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vW;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragment = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;

varying vec2 vUv;
varying vec3 vW;

void main() {
  // vUv.x：横向 0..1，vUv.y：沿路径累计距离
  float edge = smoothstep(0.0, 0.10, vUv.x) * smoothstep(1.0, 0.90, vUv.x);
  float center = 1.0 - abs(vUv.x - 0.5) * 2.0;

  // 缓慢流动的能量波纹，但保持整条路径连续可见
  float flow = 0.72 + 0.28 * sin(vUv.y * 1.2 - uTime * 2.0);
  float core = smoothstep(0.18, 0.0, abs(vUv.x - 0.5));

  float alpha = edge * (0.20 + 0.10 * flow) * (0.6 + 0.4 * center);
  alpha += core * edge * 0.18 * flow;

  gl_FragColor = vec4(uColor * (1.0 + flow * 0.6) * alpha, alpha);
}
`;

export function createPathMaterial(color) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
