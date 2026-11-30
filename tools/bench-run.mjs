import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import nodePath from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9223;
const URL = 'http://127.0.0.1:5173/labs/bench.html';
const ROOT = nodePath.resolve(nodePath.dirname(fileURLToPath(import.meta.url)), '..');
const PROFILE = nodePath.join(os.tmpdir(), 'lab-bench-profile');

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--window-size=1600,900',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(path) {
  const r = await fetch(`http://127.0.0.1:${PORT}${path}`);
  return r.json();
}

async function main() {
  let version;
  for (let i = 0; i < 60; i++) {
    try {
      version = await getJson('/json/version');
      break;
    } catch {
      await sleep(300);
    }
  }
  if (!version) throw new Error('Chrome CDP not reachable');

  const target = await fetch(
    `http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL)}`,
    { method: 'PUT' }
  ).then((r) => r.json());

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  });

  await new Promise((res, rej) => {
    ws.addEventListener('open', res);
    ws.addEventListener('error', rej);
  });

  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const n = ++id;
      pending.set(n, resolve);
      ws.send(JSON.stringify({ id: n, method, params }));
    });

  await send('Runtime.enable');

  const evaluate = async (expr) => {
    const res = await send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true,
    });
    return res.result?.result?.value;
  };

  let text = null;
  let last = null;
  for (let i = 0; i < 240; i++) {
    await sleep(500);
    const state = await evaluate(
      `JSON.stringify({t:document.title, txt:(document.getElementById('out')||{}).textContent||''})`
    );
    if (!state) continue;
    last = JSON.parse(state);
    if (last.t === 'BENCH_DONE') {
      text = last.txt;
      break;
    }
    if (last.t === 'BENCH_ERROR') {
      throw new Error('page error: ' + last.txt.slice(0, 500));
    }
    if (i % 20 === 0) console.error('state:', last.t);
  }

  if (!text) throw new Error('benchmark did not finish; last=' + JSON.stringify(last).slice(0, 400));
  const parsed = JSON.parse(text);
  writeFileSync(nodePath.join(ROOT, 'lab-shots', 'lab6-bench.json'), JSON.stringify(parsed, null, 2));
  console.log(JSON.stringify(parsed, null, 2));
  ws.close();
}

main()
  .catch((e) => {
    console.error('FAILED:', e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    chrome.kill();
    await sleep(500);
  });
