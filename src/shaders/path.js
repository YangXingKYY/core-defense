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

  // 慢速主能量波
  float flow = 0.72 + 0.28 * sin(vUv.y * 1.2 - uTime * 2.0);
  // 快速细流：沿路径奔跑的光点
  float spark = pow(0.5 + 0.5 * sin(vUv.y * 4.6 - uTime * 5.5), 10.0);
  float core = smoothstep(0.18, 0.0, abs(vUv.x - 0.5));
  // 两侧导轨
  float rail = smoothstep(0.42, 0.49, abs(vUv.x - 0.5)) *
               (1.0 - smoothstep(0.49, 0.5, abs(vUv.x - 0.5)));

  float alpha = edge * (0.18 + 0.10 * flow) * (0.6 + 0.4 * center);
  alpha += core * edge * 0.20 * flow;
  alpha += spark * core * edge * 0.32;
  alpha += rail * edge * 0.14;

  vec3 tint = uColor * (1.0 + flow * 0.55);
  tint += vec3(0.34, 0.24, 0.09) * spark * 0.55;

  gl_FragColor = vec4(tint * alpha, alpha);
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
