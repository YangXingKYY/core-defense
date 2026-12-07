import * as THREE from 'three';

const vertex = /* glsl */ `
uniform float uTime;
uniform float uHealth;
uniform float uHit;

varying vec3 vN;
varying vec3 vW;
varying vec3 vLocal;

void main() {
  vec3 n = normalize(normal);

  // 顶点位移：低频呼吸 + 受击时的抖动
  float breathe = sin(position.y * 3.0 + uTime * 2.0) * 0.5 + 0.5;
  float ripple  = sin(uTime * 5.0 + position.x * 2.4 + position.z * 2.4);
  float amp = 0.035 + (1.0 - uHealth) * 0.05 + uHit * 0.16;
  vec3 p = position + n * (ripple * amp + breathe * 0.025);

  vLocal = p;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragment = /* glsl */ `
uniform float uTime;
uniform float uHealth;
uniform float uHit;
uniform float uIntensity;

varying vec3 vN;
varying vec3 vW;
varying vec3 vLocal;

float hexDist(vec2 p) {
  p = abs(p);
  float c = dot(p, normalize(vec2(1.0, 1.7320508)));
  return max(c, p.x);
}

vec2 hexCoord(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec2 a = mod(p, s) - s * 0.5;
  vec2 b = mod(p - s * 0.5, s) - s * 0.5;
  return dot(a, a) < dot(b, b) ? a : b;
}

void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);

  // 菲涅尔：视线越掠射，边缘越亮
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.1);

  // 六边形能量网格，边缘更锐利
  vec2 hp = vLocal.xz * 3.2;
  hp.y += uTime * 0.35;
  float hd = hexDist(hexCoord(hp));
  float edges = smoothstep(0.50, 0.43, hd);
  float hexGlow = pow(edges, 2.5);

  // 纬度能量带：沿球面缓慢上行
  float latitude = sin(vLocal.y * 5.2 - uTime * 1.3);
  float band = pow(0.5 + 0.5 * latitude, 14.0) * 0.55;

  // 血量越低，护盾从青绿转向赤红并闪烁
  vec3 healthy = vec3(0.24, 0.96, 0.86);
  vec3 danger  = vec3(1.00, 0.26, 0.14);
  vec3 color = mix(danger, healthy, uHealth);
  float flicker = 0.86 + 0.14 * sin(uTime * 22.0);

  float alpha = (fresnel * 0.46 + hexGlow * 0.18 + band * 0.12 + 0.012) * flicker;
  alpha *= 0.35 + 0.65 * uHealth;
  alpha += uHit * 0.38;
  alpha *= uIntensity;

  vec3 outColor = mix(color, vec3(1.0), uHit * 0.65);
  outColor += vec3(0.18, 0.78, 1.0) * fresnel * fresnel * 0.34;
  outColor += vec3(0.42, 0.30, 0.10) * band * 0.5;

  gl_FragColor = vec4(outColor * alpha * 0.85, alpha);
}
`;

export function createShieldMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uTime: { value: 0 },
      uHealth: { value: 1 },
      uHit: { value: 0 },
      uIntensity: { value: 1 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}
