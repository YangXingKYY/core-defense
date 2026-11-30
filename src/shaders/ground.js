import * as THREE from 'three';

const vertex = /* glsl */ `
varying vec3 vPosW;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragment = /* glsl */ `
uniform float uTime;
uniform float uCell;
uniform float uGridIntensity;
uniform vec2 uHover;
uniform float uHoverValid;
uniform vec4 uPulses[8];

varying vec3 vPosW;

void main() {
  vec2 p = vPosW.xz;
  vec3 col = vec3(0.010, 0.022, 0.048);

  // 中心能量带来的冷光
  float radial = length(p);
  col += vec3(0.018, 0.055, 0.085) * smoothstep(13.0, 1.0, radial);

  // SDF 网格线 + fwidth 抗锯齿
  vec2 g = abs(fract(p / uCell + 0.5) - 0.5) * uCell;
  float d = min(g.x, g.y);
  float aa = fwidth(d);
  float line = 1.0 - smoothstep(0.012, 0.012 + aa * 2.0, d);
  col += vec3(0.06, 0.20, 0.36) * line * 0.55 * uGridIntensity;

  // 外边界淡出
  float edge = smoothstep(12.4, 11.7, max(abs(p.x), abs(p.y)));
  col *= edge;

  // 当前悬停格高亮（合法绿 / 非法红）
  vec2 hc = floor(p / uCell + 0.5);
  if (distance(hc, uHover) < 0.001) {
    vec2 q = abs(p / uCell - hc);
    float inCell = 1.0 - smoothstep(0.44, 0.5, max(q.x, q.y));
    vec3 hcCol = mix(vec3(1.0, 0.24, 0.18), vec3(0.25, 1.0, 0.55), uHoverValid);
    col += hcCol * (0.10 + 0.06 * sin(uTime * 4.0)) * inCell;
    float border = smoothstep(0.40, 0.47, max(q.x, q.y)) *
                   (1.0 - smoothstep(0.47, 0.50, max(q.x, q.y)));
    col += hcCol * border * 0.85;
  }

  // 爆炸/建造脉冲：8 个环从中心扩散
  for (int i = 0; i < 8; i++) {
    vec4 pu = uPulses[i];
    if (pu.w > 0.001) {
      float radius = 0.6 + pu.z * 8.0;
      float dist = distance(p, pu.xy);
      float ring = smoothstep(0.55, 0.0, abs(dist - radius));
      col += vec3(0.35, 0.82, 1.0) * ring * pu.w * (1.0 - pu.z) * 1.7;
    }
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export function createGroundMaterial(cellSize) {
  const pulses = [];
  for (let i = 0; i < 8; i++) {
    pulses.push(new THREE.Vector4(0, 0, 1, 0));
  }
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uTime: { value: 0 },
      uCell: { value: cellSize },
      uGridIntensity: { value: 1 },
      uHover: { value: new THREE.Vector2(-999, -999) },
      uHoverValid: { value: 0 },
      uPulses: { value: pulses },
    },
  });
}
