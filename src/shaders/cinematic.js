import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// 电影级调色：暗角 + 边缘色差 + 暖冷分色 + 细微颗粒
// 运行在线性 HDR 空间（OutputPass 之前），不改变几何与玩法。
const CinematicShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.62 },
    uAberration: { value: 0.0018 },
    uGrain: { value: 0.035 },
    uWarm: { value: new THREE.Color(0xffc887) },
    uCool: { value: new THREE.Color(0x24306b) },
  },

  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,

  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uAberration;
    uniform float uGrain;
    uniform vec3 uWarm;
    uniform vec3 uCool;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      // 边缘色差：中心干净，越靠边 RGB 分离越明显
      vec2 shift = centered * uAberration * (0.25 + r2 * 2.4);
      vec3 col = vec3(
        texture2D(tDiffuse, vUv + shift).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - shift).b
      );

      // 暖冷分色：高光染暖金，暗部压向深蓝紫
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float hi = smoothstep(0.28, 1.2, lum);
      float lo = 1.0 - smoothstep(0.02, 0.36, lum);
      col = mix(col, col * uWarm * 1.18, hi * 0.38);
      col = mix(col, col * uCool * 1.25 + uCool * 0.018, lo * 0.34);

      // 优雅暗角
      float vig = 1.0 - uVignette * smoothstep(0.16, 0.72, r2);
      col *= vig;

      // 胶片颗粒：亮度越高越弱，避免糊掉发光体
      float g = hash(vUv * 1024.0 + fract(uTime) * 97.0) - 0.5;
      col += g * uGrain * (1.0 - hi * 0.7);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export function createCinematicPass() {
  const pass = new ShaderPass(CinematicShader);
  pass.uniforms.uWarm.value = new THREE.Color(0xffc887);
  pass.uniforms.uCool.value = new THREE.Color(0x24306b);
  return pass;
}
