// SPDX-License-Identifier: GPL-3.0-or-later
// Requires Node.js and Playwright Chromium. No server or network access.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function check() {
  if (self.crossOriginIsolated || typeof SharedArrayBuffer !== 'undefined')
    throw Error('Expected an ordinary non-isolated page');
  const bytes = id => Uint8Array.from(atob(document.getElementById(id).textContent), c => c.charCodeAt(0));
  const src = URL.createObjectURL(new Blob([bytes('engine')], {type: 'text/javascript'}));
  const worker = new Worker(src);
  const lines = [];
  async function send(commands, match) {
    lines.length = 0;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Timeout: ' + JSON.stringify(lines.slice(-3)))), 20000);
      worker.onerror = e => reject(Error(e.message));
      worker.onmessage = ({data}) => {
        if (data?.type === 'error') return reject(Error(data.message));
        if (typeof data === 'string') {
          if (data.includes('CRITICAL ERROR')) return reject(Error(data));
          lines.push(data);
        }
        if (match(data)) {
          clearTimeout(timer);
          resolve(data);
        }
      };
      for (const cmd of commands) worker.postMessage(cmd, cmd.nnue ? [cmd.nnue] : []);
    });
  }
  const start = performance.now();
  await send([{type: 'init', nnue: bytes('nnue').buffer}], x => x?.type === 'ready');
  URL.revokeObjectURL(src);
  console.log('NNUE initialized in ' + Math.round(performance.now() - start) + ' ms');
  await send(['uci', 'ucinewgame', 'isready'], x => x === 'readyok');
  if (!lines.includes('uciok')) throw Error('No UCI handshake');
  for (const [position, go, move, score] of [
    ['startpos', 'movetime 400'],
    ['startpos moves h2e2 h9g7 h0g2', 'movetime 400'],
    ['fen 4k4/R8/1R7/9/4P4/9/9/9/9/4K4 w - - 0 1', 'depth 9', 'b7b9', 'mate 1 wdl 1000 0 0'],
    ['fen 4k4/9/9/9/9/4p4/9/1r7/r8/4K4 b - - 0 1', 'depth 9', 'b2b0', 'mate 1 wdl 1000 0 0'],
    ['fen 4k4/R8/1R7/9/4P4/9/9/9/9/4K4 b - - 0 1', 'depth 9', null, 'mate -1 wdl 0 0 1000']
  ]) {
    const best = await send(['position ' + position, 'go ' + go], x => /^bestmove /.test(x));
    const info = lines.filter(x => /^info depth /.test(x) && !/\bbound\b|upperbound|lowerbound/.test(x));
    if (!info.length || !/^bestmove [a-i]\d[a-i]\d/.test(best)) throw Error('Missing score or move');
    for (const line of info) {
      const wdl = line.match(/ wdl (\d+) (\d+) (\d+) /);
      if (!wdl || +wdl[1] + +wdl[2] + +wdl[3] !== 1000 || !/ pv [a-i]\d[a-i]\d/.test(line))
        throw Error(line);
    }
    console.log(info.at(-1), best);
    if (move && best.split(' ')[1] !== move) throw Error(best);
    if (score && !info.at(-1).includes(score)) throw Error(info.at(-1));
  }
  const result = await send(['position startpos', 'go perft 4'], x => /^Nodes searched: /.test(x));
  console.log(result);
  if (result !== 'Nodes searched: 3290240') throw Error(result);
  worker.terminate();
}
(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROMIUM});
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'yichuan-smoke-'));
  const html = path.join(folder, 'test.html');
  try {
    const encode = file => fs.readFileSync(path.join(__dirname, file)).toString('base64');
    fs.writeFileSync(html, `<!doctype html><meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'wasm-unsafe-eval'; worker-src blob:">
      <script type="application/octet-stream" id="engine">${encode('pikafish-worker.js')}</script>
      <script type="application/octet-stream" id="nnue">${encode('../engine/pikafish.nnue')}</script>`);
    const page = await browser.newPage({offline: true});
    page.on('console', message => console.log(message.text()));
    await page.goto(pathToFileURL(html).href);
    await page.evaluate(check);
    console.log('OK', browser.version());
  } finally {
    await browser.close();
    if (fs.existsSync(html)) fs.unlinkSync(html);
    fs.rmdirSync(folder);
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
