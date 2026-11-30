import * as THREE from 'three';

const vertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;

varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;

void main() {
  // 沿光束方向滚动的能量条纹
  float stripes = 0.55 + 0.45 * sin(vUv.y * 70.0 - uTime * 22.0);

  // 两端收尾，避免硬切
  float ends = smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.95, vUv.y);

  // 柱面边缘略亮
  vec3 V = normalize(cameraPosition - vW);
  float facing = 1.0 - abs(dot(normalize(vN), V));

  float a = uOpacity * ends * (0.55 + facing * 0.45) * (0.75 + 0.25 * stripes);
  vec3 col = uColor * (1.6 + stripes * 1.8);

  gl_FragColor = vec4(col * a, a);
}
`;

export function createBeamMaterial(color) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 1 },
      uTime: { value: 0 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
