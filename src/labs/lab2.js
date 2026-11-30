import { setInfo, setColumns } from './common.js';

const VERT = `#version 300 es
in vec3 aPos;
in vec3 aColor;
uniform float uAspect;
uniform float uScale;
out vec3 vColor;
void main() {
  vColor = aColor;
  gl_Position = vec4(aPos.x * uAspect * uScale, aPos.y * uScale, aPos.z, 1.0);
  gl_PointSize = 18.0;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 vColor;
uniform float uAlpha;
out vec4 outColor;
void main() { outColor = vec4(vColor, uAlpha); }`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

function makeProgram(gl) {
  const p = gl.createProgram();
  const v = compile(gl, gl.VERTEX_SHADER, VERT);
  const f = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  return p;
}

function makeBuffer(gl, data) {
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  return buf;
}

function bindAttribs(gl, prog, stride = 24) {
  const aPos = gl.getAttribLocation(prog, 'aPos');
  const aColor = gl.getAttribLocation(prog, 'aColor');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(aColor);
  gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, stride, 12);
}

const A = [-0.72, -0.62, 0.2, 0.95, 0.3, 0.2, 0.72, -0.62, 0.2, 0.3, 0.5, 0.95, 0.0, 0.75, 0.2, 0.95, 0.85, 0.3];
const B = [-0.72, 0.62, -0.2, 0.25, 0.9, 0.85, 0.72, 0.62, -0.2, 0.25, 0.55, 0.95, 0.0, -0.75, -0.2, 0.9, 0.85, 0.3];

function setup(gl, canvas) {
  canvas.width = 1600;
  canvas.height = 900;
  gl.viewport(0, 0, 1600, 900);
  gl.clearColor(0.02, 0.035, 0.06, 1);
}

function statePanel(lines) {
  const div = document.createElement('div');
  div.style.cssText = `
    position:fixed; right:220px; bottom:64px; padding:11px 15px;
    background:rgba(4,10,20,0.92); border:1px solid rgba(90,200,255,0.28);
    border-radius:10px; color:#d8f1ff; font:10.5px/1.5 Consolas, monospace;
    white-space:pre;
  `;
  div.textContent = lines;
  document.body.appendChild(div);
  return div;
}

function panelText(gl) {
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  return [
    `MAX_VERTEX_ATTRIBS  ${gl.getParameter(gl.MAX_VERTEX_ATTRIBS)}`,
    `MAX_TEXTURE_SIZE    ${gl.getParameter(gl.MAX_TEXTURE_SIZE)}`,
    `顶点属性 stride     24 B (3f + 3f)`,
    `offset              pos 0 / color 12`,
    `渲染器              ${dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL).slice(0, 38) : 'ANGLE'}`,
  ].join('\n');
}

export function buildLab2(view) {
  const canvas = document.getElementById('stage');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) {
    document.body.innerHTML = '<p style="color:#fff;padding:40px">WebGL2 不可用</p>';
    return;
  }
  setup(gl, canvas);

  const prog = makeProgram(gl);
  gl.useProgram(prog);
  const uAspect = gl.getUniformLocation(prog, 'uAspect');
  const uAlpha = gl.getUniformLocation(prog, 'uAlpha');
  const uScale = gl.getUniformLocation(prog, 'uScale');
  gl.uniform1f(uScale, 0.75);
  const bufA = makeBuffer(gl, A);
  const bufB = makeBuffer(gl, B);

  gl.enable(gl.SCISSOR_TEST);
  gl.clear(gl.COLOR_BUFFER_BIT);

  if (view === 'faults') {
    buildFaults(gl, canvas, prog, bufA);
    return;
  }

  function frame() {
    requestAnimationFrame(frame);
    if (view === 'depth') drawDepth();
    else if (view === 'blend') drawBlend();
    else drawModes();
  }

  function drawModes() {
    const n = 3;
    const w = canvas.width / n;
    gl.uniform1f(uAspect, 1.0);
    gl.uniform1f(uAlpha, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufA);
    bindAttribs(gl, prog);
    const modes = [gl.POINTS, gl.LINES, gl.TRIANGLES];
    for (let i = 0; i < n; i++) {
      gl.viewport(i * w, 0, w, canvas.height);
      gl.scissor(i * w, 0, w, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(modes[i], 0, 3);
    }
  }

  let depthReady = false;
  function drawDepth() {
    const n = 4;
    const w = canvas.width / n;
    gl.uniform1f(uAspect, 1.0);
    gl.uniform1f(uAlpha, 1);
    const configs = [
      { depth: false, cull: null, order: 'BA' },
      { depth: true, cull: null, order: 'BA' },
      { depth: true, cull: gl.BACK, order: 'AB' },
      { depth: true, cull: gl.FRONT, order: 'AB' },
    ];
    for (let i = 0; i < n; i++) {
      gl.viewport(i * w, 0, w, canvas.height);
      gl.scissor(i * w, 0, w, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const c = configs[i];
      if (c.depth) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
      if (c.cull) { gl.enable(gl.CULL_FACE); gl.cullFace(c.cull); } else gl.disable(gl.CULL_FACE);
      const order = c.order === 'BA' ? [bufB, 6, bufA, 3] : [bufA, 3, bufB, 6];
      for (let k = 0; k < order.length; k += 2) {
        gl.bindBuffer(gl.ARRAY_BUFFER, order[k]);
        bindAttribs(gl, prog);
        gl.drawArrays(gl.TRIANGLES, 0, order[k + 1]);
      }
    }
  }

  let blendReady = false;
  function drawBlend() {
    const n = 3;
    const w = canvas.width / n;
    gl.uniform1f(uAspect, 1.0);
    for (let i = 0; i < n; i++) {
      gl.viewport(i * w, 0, w, canvas.height);
      gl.scissor(i * w, 0, w, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      if (i === 0) {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.uniform1f(uAlpha, 1);
        drawQuad(bufB);
        drawQuad(bufA);
      } else if (i === 1) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(true);
        gl.uniform1f(uAlpha, 0.55);
        drawQuad(bufB);
        drawQuad(bufA);
      } else {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.uniform1f(uAlpha, 0.55);
        drawQuad(bufA);
        drawQuad(bufB);
      }
    }
  }

  function drawQuad(buf) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    bindAttribs(gl, prog);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  if (view === 'depth') {
    setColumns(['深度关闭', '深度开启', '背面剔除', '正面剔除']);
    statePanel(panelText(gl) + `\nDRAW CALLS          8`);
    setInfo({
      eyebrow: '计算机图形学 · 实验二',
      title: '深度测试与面剔除对照',
      subtitle: '两个相交三角形，近处蓝色（z = −0.2）、远处橙色（z = +0.2）；四列只改变 DEPTH_TEST 与 CULL_FACE',
      legend: [
        '第 1 列：关闭深度测试，后画的橙色覆盖蓝色',
        '第 2 列：开启深度测试，蓝色正确遮挡橙色',
        '第 3/4 列：分别剔除背面/正面，绕序相反的三角形被剔除',
      ],
    });
  } else if (view === 'blend') {
    setColumns(['不混合', '混合 + 深度写入', '混合 + 关闭深度写入']);
    statePanel(panelText(gl) + `\nBLEND               SRC_ALPHA / ONE_MINUS_SRC_ALPHA`);
    setInfo({
      eyebrow: '计算机图形学 · 实验二',
      title: '透明混合与深度写入',
      subtitle: '两个重叠三角形，α = 0.55；比较不混合、混合但开深度写入、关闭深度写入并按远→近绘制',
      legend: [
        '不混合：α 被忽略，后绘制者完全覆盖',
        '混合 + 深度写入：远物体被近物体深度拒绝，交界处出现硬边',
        '关闭深度写入 + 远→近排序：透明叠加正确',
      ],
    });
  } else {
    setColumns(['POINTS', 'LINES', 'TRIANGLES']);
    statePanel(
      panelText(gl) +
      `\nVERTICES            3` +
      `\nTRIANGLES           1` +
      `\nDRAW CALLS          3`
    );
    setInfo({
      eyebrow: '计算机图形学 · 实验二',
      title: '同一组顶点数据的三种图元模式',
      subtitle: '交错缓冲：每个顶点 position.xyz + 颜色 RGB = 24 B；三列分别以 POINTS / LINES / TRIANGLES 绘制',
      legend: [
        'POINTS：3 个顶点，gl_PointSize = 18',
        'LINES：每 2 个顶点一条线段，第 3 个顶点被忽略',
        'TRIANGLES：每 3 个顶点一个三角形，顶点颜色由重心坐标插值',
      ],
    });
  }

  frame();
}

function buildFaults(gl, canvas, prog, bufA) {
  const w = canvas.width / 3;
  gl.uniform1f(gl.getUniformLocation(prog, 'uAspect'), 1.0);
  gl.uniform1f(gl.getUniformLocation(prog, 'uAlpha'), 1);

  // 1) stride 错误：按 12 B 解析，颜色被当作位置
  gl.viewport(0, 0, w, canvas.height);
  gl.scissor(0, 0, w, canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufA);
  bindAttribs(gl, prog, 12);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.viewport(w, 0, w, canvas.height);
  gl.scissor(w, 0, w, canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT);

  // 2) 类型不匹配的着色器
  const bad = compile(gl, gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
out vec4 o;
void main() { float a = 1.0; vec2 b = a; o = vec4(b, 0.0, 1.0); }`);
  const badLog = (gl.getShaderInfoLog(bad) || '').trim();

  // 3) 顶点数量越界（从缓冲外开始取顶点）
  gl.viewport(2 * w, 0, w, canvas.height);
  gl.scissor(2 * w, 0, w, canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufA);
  bindAttribs(gl, prog);
  while (gl.getError() !== gl.NO_ERROR) { /* 清空错误 */ }
  gl.drawArrays(gl.TRIANGLES, 12, 3);
  const err = gl.getError();
  const errName = err === gl.INVALID_OPERATION ? 'INVALID_OPERATION'
    : err === gl.NO_ERROR ? 'NO_ERROR' : String(err);

  setColumns(['stride 错误', '着色器类型错误', '顶点越界读取']);
  const sp = statePanel(
    'FAULT INJECTION\n\n' +
    `#1 stride = 12 B（应为 24）\n   位置/颜色错位，三角形被拉成斜片\n\n` +
    `#2 编译状态 ${gl.getShaderParameter(bad, gl.COMPILE_STATUS)}\n   日志：${badLog.replace(/\s+/g, ' ')}\n\n` +
    `#3 start = 12（缓冲仅 3 顶点）\n   gl.getError() = ${errName}\n   Chrome 的 robust access 把越界读取置为 0，\n   三角形退化，但不会抛出 GL 错误`
  );
  sp.style.left = '620px';
  sp.style.right = 'auto';
  sp.style.bottom = '26px';
  sp.style.top = 'auto';
  sp.style.maxWidth = 'none';
  sp.style.whiteSpace = 'pre-wrap';

  setInfo({
    eyebrow: '计算机图形学 · 实验二',
    title: '故障注入与着色器日志',
    subtitle: '左：stride 12 B；中：vec2 赋值 float 的编译错误；右：从缓冲外读取顶点；日志由 gl.getShaderInfoLog / gl.getError 实际返回',
    legend: [
      '故障 1 现象：几何被撕碎、颜色错位',
      '故障 2 现象：编译失败、程序链接失败、画面空白',
      '故障 3 现象：越界读取返回 0，三角形退化，且无 GL 错误（robust access）',
    ],
  });

  requestAnimationFrame(function loop() {
    requestAnimationFrame(loop);
  });
}
