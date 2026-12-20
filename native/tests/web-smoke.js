// The optional second script runs in this async function and can use assert() and sleep().
const assert = (ok, message) => { if (!ok) throw Error(message); };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
assert(document.readyState === 'complete', 'Page not loaded');
assert(!__smokeErrors.length, __smokeErrors.join(' | '));
assert(window.Native?.available, 'Missing native bridge, engine or NNUE');
const fen = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';
let info = null;
const job = Native.search({fen, time: 2000}, () => Native.stop());
const canceled = await job.then(() => false, e => e.name === 'AbortError');
assert(canceled, 'Search did not cancel at the first live report');
const reply = await Native.search({fen, moves: ['h2e2'], time: 550}, x => { info = x; });
assert(info?.depth > 0 && info.pv.length && Number.isFinite(info.score), 'Missing depth, PV or score');
assert(Array.isArray(info.wdl) && info.wdl.length === 3 &&
       info.wdl.every(v => Number.isInteger(v) && v >= 0 && v <= 1000) &&
       info.wdl.reduce((a, b) => a + b, 0) === 1000, 'Missing or invalid Pikafish WDL');
assert(XQ.legal(XQ.play(XQ.parse(fen), 'h2e2')).includes(reply), 'Illegal Pikafish reply ' + reply);
const previous = Native.readState();
const sample = JSON.stringify({ test: '弈川行棋 “验证” </script>\u2028', reply });
assert(await Native.saveState(sample), 'Failed to save');
assert(Native.readState() === sample, 'State readback mismatch');
await Native.saveState(previous ?? '{}');
