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

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
}

void main() {
  vec2 p = vPosW.xz;
  float radial = length(p);

  // 深蓝紫基地，中心泛起青金辉光
  vec3 col = vec3(0.009, 0.014, 0.036);
  col += vec3(0.020, 0.050, 0.082) * smoothstep(13.0, 1.0, radial);
  col += vec3(0.045, 0.030, 0.012) * smoothstep(6.0, 0.0, radial) * 0.6;

  // 中心能量涟漪：缓慢向外扩散的同心环
  float ripplePhase = radial * 0.62 - uTime * 0.55;
  float ripple = pow(0.5 + 0.5 * sin(ripplePhase), 9.0);
  col += vec3(0.05, 0.15, 0.22) * ripple * smoothstep(13.5, 3.5, radial) * 0.55;

  // SDF 网格线 + fwidth 抗锯齿
  vec2 g = abs(fract(p / uCell + 0.5) - 0.5) * uCell;
  float d = min(g.x, g.y);
  float aa = fwidth(d);
  float line = 1.0 - smoothstep(0.012, 0.012 + aa * 2.0, d);
  col += vec3(0.055, 0.20, 0.34) * line * 0.62 * uGridIntensity;

  // 格点：金色菱形节点，让地面更有“圣殿回路”感
  vec2 cellId = floor(p / uCell + 0.5);
  vec2 local = (p / uCell - cellId) * uCell;
  float node = 1.0 - smoothstep(0.055, 0.055 + aa * 3.0, abs(local.x) + abs(local.y));
  float nodePulse = 0.68 + 0.32 * sin(uTime * 1.6 + hash21(cellId) * 6.2831);
  col += vec3(0.34, 0.24, 0.09) * node * nodePulse * uGridIntensity;

  // 细密电路噪点，避免大面积纯色
  float dust = hash21(floor(p * 5.0));
  col += vec3(0.012, 0.018, 0.030) * step(0.94, dust);

  // 外边界淡出
  float edge = smoothstep(12.4, 11.7, max(abs(p.x), abs(p.y)));
  col *= edge;

  // 当前悬停格高亮（合法绿 / 非法红）
  if (distance(cellId, uHover) < 0.001) {
    vec2 q = abs(p / uCell - cellId);
    float inCell = 1.0 - smoothstep(0.44, 0.5, max(q.x, q.y));
    vec3 hcCol = mix(vec3(1.0, 0.28, 0.18), vec3(0.30, 1.0, 0.62), uHoverValid);
    col += hcCol * (0.10 + 0.06 * sin(uTime * 4.0)) * inCell;
    float border = smoothstep(0.40, 0.47, max(q.x, q.y)) *
                   (1.0 - smoothstep(0.47, 0.50, max(q.x, q.y)));
    col += hcCol * border * 0.95;
  }

  // 爆炸/建造脉冲：8 个环从中心扩散
  for (int i = 0; i < 8; i++) {
    vec4 pu = uPulses[i];
    if (pu.w > 0.001) {
      float radius = 0.6 + pu.z * 8.0;
      float dist = distance(p, pu.xy);
      float ring = smoothstep(0.55, 0.0, abs(dist - radius));
      col += vec3(0.42, 0.84, 1.0) * ring * pu.w * (1.0 - pu.z) * 1.9;
      col += vec3(0.30, 0.20, 0.06) * ring * pu.w * (1.0 - pu.z) * 0.7;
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
