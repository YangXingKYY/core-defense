import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9224;
const URL = process.argv[2];
const PROFILE = path.join(os.tmpdir(), 'lab-cdp-profile');

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--no-first-run',
  '--window-size=1600,900',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  let ok = false;
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`http://127.0.0.1:${PORT}/json/version`);
      ok = true;
      break;
    } catch { await sleep(300); }
  }
  if (!ok) throw new Error('CDP not reachable');

  const target = await fetch(
    `http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL)}`,
    { method: 'PUT' }
  ).then((r) => r.json());

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res);
    ws.addEventListener('error', rej);
  });

  let id = 0;
  const pending = new Map();
  const send = (method, params = {}) => new Promise((resolve) => {
    const n = ++id;
    pending.set(n, resolve);
    ws.send(JSON.stringify({ id: n, method, params }));
  });

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      console.log('EXCEPTION:', d.exception?.description || d.text);
    }
    if (msg.method === 'Runtime.consoleAPICalled') {
      console.log('CONSOLE:', msg.params.args.map((a) => a.value ?? a.description).join(' '));
    }
    if (msg.method === 'Log.entryAdded') {
      console.log('LOG:', msg.params.entry.level, msg.params.entry.text);
    }
  });

  await send('Runtime.enable');
  await send('Log.enable');
  await sleep(6000);

  const res = await send('Runtime.evaluate', {
    expression: `JSON.stringify({
      title: document.title,
      heading: document.getElementById('title')?.textContent,
      data: document.getElementById('labdata')?.textContent,
      pick: window.__pick,
      body: document.body.innerText.slice(0, 600)
    })`,
    returnByValue: true,
  });
  console.log('STATE:', res.result?.result?.value);
  ws.close();
}

main().catch((e) => { console.error('FAILED:', e.message); process.exitCode = 1; })
  .finally(async () => { chrome.kill(); await sleep(500); });
