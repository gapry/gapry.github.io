import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const root        = fileURLToPath(new URL('..', import.meta.url));
const previewPort = 4180;
const debugPort   = 9230;
const base        = `http://localhost:${previewPort}`;
const chromeBin   = process.env.CHROME ?? 'google-chrome';

const profiles = {
  fast  : null,
  mobile: { cpu: 4, latency: 100, downloadMbps: 10, uploadMbps: 5 },
};

const steps = [
  { name: 'load home'       , load : '/'                          , ready: '.post-item' },
  { name: 'click first post', click: '.post-item a[href$=".html"]', ready: '.markdown-body' },
  { name: 'reload post'     , reload: true                        , ready: '.markdown-body' },
  { name: 'click logo'      , click: 'a.logo'                     , ready: '.post-item' },
  { name: 'click tags'      , click: 'a[href="/tags"]'            , ready: '.tag-cloud-item' },
  { name: 'click first tag' , click: '.tag-cloud-item'            , ready: '.post-item' },
  { name: 'history back'    , back : true                         , ready: '.tag-cloud-item' },
  { name: 'click about'     , click: 'a[href="/about"]'           , ready: '.markdown-body' },
];

const selectors = [...new Set(steps.map(step => step.ready))];

const probe = `
  window.__marks = {};
  new MutationObserver(() => {
    for (const selector of ${JSON.stringify(selectors)}) {
      if (!window.__marks[selector] && document.querySelector(selector)) {
        window.__marks[selector] = performance.timeOrigin + performance.now();
      }
    }
  }).observe(document, { childList: true, subtree: true });
`;

const waitUntil = async (check, label, timeout = 30000) => {
  const deadline = Date.now() + timeout;

  while (Date.now() < deadline) {
    const value = await check().catch(() => null);
    if (value) {
      return value;
    }
    await sleep(10);
  }
  throw new Error(`timeout: ${label}`);
};

const connect = async url => {
  const ws      = new WebSocket(url);
  const pending = new Map();
  let id        = 0;

  await new Promise((resolve, reject) => {
    ws.onopen  = resolve;
    ws.onerror = reject;
  });

  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    id += 1;
    pending.set(id, message => (message.error ? reject(new Error(message.error.message)) : resolve(message.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });

  const evaluate = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;

  return { send, evaluate, close: () => ws.close() };
};

const runProfile = async (name, throttle) => {
  const userDir = mkdtempSync(path.join(tmpdir(), 'bench-chrome-'));
  const chrome  = spawn(chromeBin, [
    '--headless=new',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ], { stdio: 'ignore' });

  try {
    const target = await waitUntil(async () => {
      const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      return targets.find(item => item.type === 'page');
    }, 'chrome');

    const page = await connect(target.webSocketDebuggerUrl);

    await page.send('Page.enable');
    await page.send('Network.enable');
    await page.send('Network.setBlockedURLs', { urls: ['*googletagmanager.com*', '*google-analytics.com*'] });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: probe });

    if (throttle) {
      await page.send('Emulation.setCPUThrottlingRate', { rate: throttle.cpu });
      await page.send('Network.emulateNetworkConditions', {
        offline           : false,
        latency           : throttle.latency,
        downloadThroughput: (throttle.downloadMbps * 1024 * 1024) / 8,
        uploadThroughput  : (throttle.uploadMbps * 1024 * 1024) / 8,
      });
    }

    for (const step of steps) {
      const inPage = step.click || step.back;
      await page.evaluate(inPage ? 'window.__marks = {}' : 'window.__stale = true').catch(() => null);
      const start = Date.now();

      if (step.load) {
        await page.send('Page.navigate', { url: `${base}${step.load}` });
      } else if (step.reload) {
        await page.send('Page.reload');
      } else if (step.back) {
        await page.evaluate('history.back()');
      } else {
        await page.evaluate(`document.querySelector(${JSON.stringify(step.click)}).click()`);
      }

      const ready = `!window.__stale && window.__marks[${JSON.stringify(step.ready)}]`;
      const end   = await waitUntil(() => page.evaluate(ready), step.name);
      console.log(`${name.padEnd(7)}  ${step.name.padEnd(16)}  ${String(Math.round(end - start)).padStart(5)}`);
      await sleep(300);
    }

    page.close();
  } finally {
    chrome.kill();
    await sleep(300);
    rmSync(userDir, { recursive: true, force: true });
  }
};

const preview = spawn(path.join(root, 'node_modules/.bin/vite'), ['preview', '--port', String(previewPort), '--strictPort'], {
  cwd  : root,
  stdio: 'ignore',
});

try {
  await waitUntil(async () => (await fetch(base)).ok, 'vite preview');

  console.log('navigation: action -> content visible, vite preview + headless chrome');
  console.log(`${'profile'.padEnd(7)}  ${'step'.padEnd(16)}  ${'ms'.padStart(5)}`);

  for (const [name, throttle] of Object.entries(profiles)) {
    await runProfile(name, throttle);
  }
} finally {
  preview.kill();
}
