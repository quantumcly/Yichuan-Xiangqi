// Compare individual legal moves, not only perft totals, on the native build.
// Run on macOS arm64 via node --test tests/rules-engine.test.js
'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {join} = require('node:path');
const X = require('../web/rules');
test('legal move sets agree with Pikafish in opening, middlegame and endgame', {
  skip:process.platform !== 'darwin' || process.arch !== 'arm64'
}, t => {
  const samples = new Map();
  let state = 0x853c49e6;
  const random = n => {
    state = (Math.imul(state,1664525)+1013904223)>>>0;
    return Math.floor(state/4294967296*n);
  };
  for (let game=0;game<20;game++) {
    let p = X.parse();
    for (let ply=0;ply<128;ply++) {
      const moves = X.legal(p);
      samples.set(X.fen(p),moves.sort());
      if (!moves.length) break;
      const takes = moves.filter(m => p.board[X.idx(m.slice(2))]);
      const pool = takes.length && random(10)<(game%2 ? 2 : 8) ? takes : moves;
      p = X.play(p,pool[random(pool.length)]);
      if (p.halfmove>=120) break;
    }
  }
  const fenList = Array.from(samples.keys());
  const input = fenList.map(fen=>'position fen '+fen+'\ngo perft 1\n').join('')+'quit\n';
  const result = spawnSync('./pikafish',[],{
    cwd:join(__dirname,'../engine'), input, encoding:'utf8', maxBuffer:32*1024*1024, timeout:30000
  });
  assert.equal(result.status,0,result.error?.message || result.stderr);
  const sections = result.stdout.split(/Nodes searched: \d+/);
  assert.equal(sections.length,fenList.length+1);
  let n=0;
  for (const [i,fen] of fenList.entries()) {
    const native = Array.from(sections[i].matchAll(/^([a-i]\d[a-i]\d): 1$/gm),m=>m[1]).sort();
    assert.deepEqual(samples.get(fen),native,fen);
    n += native.length;
  }
  t.diagnostic(fenList.length+' distinct positions and '+n+' legal moves matched');
});
