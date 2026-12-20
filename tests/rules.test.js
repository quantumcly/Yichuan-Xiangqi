'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const X = require('../web/rules');
const AI = require('../web/ai');

// Build sparse positions with the regular FEN validator enabled.
function setup(side,pieces) {
  const board = Array(90).fill(null);
  for (const [square,piece] of Object.entries(pieces)) board[X.idx(square)] = piece;
  return X.parse(X.fen({side,board}));
}
function line(start,seq) {
  const positions = [start];
  for (const m of seq) positions.push(X.play(positions.at(-1),m));
  return positions;
}
function count(board,side,depth) {
  const moves = X._search.generate(board,side);
  if (depth === 1) return moves.length;
  let n = 0;
  for (const m of moves) {
    const i = Math.floor(m/90), j = m%90, captured = board[j];
    board[j] = board[i];
    board[i] = null;
    n += count(board,X.other(side),depth-1);
    board[i] = board[j];
    board[j] = captured;
  }
  return n;
}

test('opening perft and full board restoration',() => {
  const initial = X.parse(X.START), leaves = [44,1920,79666,3290240,133312995];
  for (let d = 1; d <= (process.env.DEEP ? 5 : 4); d++) {
    assert.equal(count(initial.board,initial.side,d),leaves[d-1]);
    assert.equal(X.fen(initial),X.START);
  }
});
test('ICCS coordinates, FEN aliases and validation',() => {
  assert.equal(X.idx('a9'),0);
  assert.equal(X.idx('I0'),89);
  for (let i=0;i<90;i++) assert.equal(X.idx(X.coord(i)),i);
  assert.throws(() => X.idx('j0'));
  assert.throws(() => X.coord(90));
  const alt = 'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR r - - 0 0';
  assert.equal(X.fen(X.parse(alt)),X.START);
  for (const bad of [
    '9/9/9/9/9/9/9/9/9/9 w', '4k4/9/9/9/9/9/9/9/9/4K4 b',
    X.START.replace('rnb','rxb'),X.START.replace('w','x'),X.START.replace('9','8'),
    X.START.replace('9','10'),X.START.replace('9','R8'),X.START.replace('9','4a4'),
    X.START.replace('9','4p4'),X.START.replace('9','3B5'),X.START.replace('0 1','-13 4')
  ]) assert.throws(() => X.parse(bad),bad);
  const p = X.parse();
  Object.freeze(p.board);
  Object.freeze(p);
  const after = X.play(p,'h2e2');
  assert.equal(X.fen(p),X.START);
  assert.equal(after.board[X.idx('e2')],'C');
  assert.equal(after.side,'b');
  assert.equal(after.halfmove,1);
  assert.equal(X.play(after,'h9g7').fullmove,2);
  assert.throws(()=>X.play(p,'h2h7'));
  assert.throws(()=>X.play(p,'a9a8'));
  assert.throws(()=>X.play(p,'h2e2x'));
});

test('rook, cannon screens, pawn direction and river',() => {
  const p = X.parse(), moves = X.legal(p);
  assert.ok(moves.includes('b2b9'));
  assert.ok(!moves.includes('b2b7') && !moves.includes('b2b8'));
  assert.ok(moves.includes('a0a2') && !moves.includes('a0a3') && !moves.includes('a0a4'));
  assert.ok(!moves.includes('a3b3') && moves.includes('a3a4'));
  const take = X.play({...p,halfmove:47},'b2b9');
  assert.equal(take.halfmove,0);
  assert.equal(take.board[X.idx('b9')],'C');
  const q = setup('w',{d9:'k',e9:'c',e4:'R',e0:'K'});
  assert.ok(X.check(q));
  assert.ok(X.legal(q).includes('e4d4'));
  assert.ok(!X.legal(q).includes('e4e5'));
  const v = setup('w',{d9:'k',e9:'c',e0:'K',c5:'P',f0:'p'});
  assert.ok(X.check(v));
  const u = setup('w',{d9:'k',e9:'c',e0:'K',c5:'P'});
  assert.ok(!X.check(u));
  const pawnMoves = X.legal(u).filter(m => m.startsWith('c5'));
  assert.deepEqual(pawnMoves.sort(),['c5b5','c5c6','c5d5']);
});
test('elephant eye and river, horse leg, advisor palace',() => {
  const p = setup('w',{f9:'k',e0:'K',c0:'B',d1:'R',c4:'B',f0:'A'});
  const m = X.legal(p);
  assert.ok(m.includes('c0a2') && !m.includes('c0e2'));
  assert.ok(m.includes('c4e2') && !m.includes('c4e6'));
  assert.deepEqual(m.filter(s => s.startsWith('f0')),['f0e1']);
  const h = setup('w',{f9:'k',e0:'K',d1:'R',d2:'n'});
  assert.ok(!X.check(h));
  assert.ok(!X.legal(h).includes('d1a1'));
  assert.ok(X.legal(h).includes('d1d2'));
  assert.ok(X.check(setup('w',{f9:'k',e0:'K',d2:'n'})));
  const k = setup('w',{f9:'k',e0:'K',b0:'N',b1:'C'});
  assert.ok(!X.legal(k).includes('b0c2'));
  assert.ok(X.legal(k).includes('b0d1'));
});
test('facing generals prohibit exposing the file, general stays in palace',() => {
  const p = setup('w',{e9:'k',e0:'K',e4:'C'});
  assert.ok(!X.legal(p).includes('e4b4'));
  assert.ok(X.legal(p).includes('e4e5'));
  const q = setup('w',{f9:'k',d2:'K'});
  assert.deepEqual(X.legal(q).sort(),['d2d1','d2e2']);
  const face = X.parse('4k4/9/9/9/9/9/9/9/9/4K4 w',false);
  assert.ok(X.check(face,'w') && X.check(face,'b'));
});

test('read Chinese in both scripts, WXF and ICCS',() => {
  const p = X.parse(), first = X.play(p,'h2e2');
  for (const token of ['炮二平五','砲２平５','C2.5','h2e2','H2-E2','1.炮二平五！']) {
    assert.equal(X.read(p,token),'h2e2');
  }
  for (const token of ['馬８進７','馬八進七','H8+7','N8+7','h9g7']) {
    assert.equal(X.read(first,token),'h9g7');
  }
  assert.equal(X.name(first,'h9g7'),'马8进7');
  assert.equal(X.read(p,'E3+5'),'g0e2');
  assert.equal(X.name(p,'e0e1'),'帅五进一');
  for (const bad of ['车八平九','a9a3','a0z3','马八进五','',null]) assert.throws(()=>X.read(p,bad));
});
test('front and back disambiguation in each direction, stacked pawns',() => {
  const r = setup('w',{e0:'K',f9:'k',b3:'R',b4:'R'});
  assert.equal(X.name(r,'b4b5'),'前车进一');
  assert.equal(X.name(r,'b3c3'),'后车平七');
  assert.equal(X.read(r,'前車進一'),'b4b5');
  assert.equal(X.read(r,'R+.7'),'b4c4');
  assert.equal(X.read(r,'-R.7'),'b3c3');
  const b = setup('b',{e0:'K',f9:'k',a3:'n',a7:'n'});
  assert.equal(X.name(b,'a3b1'),'前马进2');
  assert.equal(X.name(b,'a7b5'),'后马进2');
  const p = setup('w',{e0:'K',f9:'k',a5:'P',a6:'P',a7:'P',c5:'P',c6:'P'});
  assert.equal(X.name(p,'a6b6'),'中九平八');
  assert.equal(X.name(p,'c6b6'),'前七平八');
  for (const m of X.legal(p)) assert.equal(X.read(p,X.name(p,m)),m);
  const four = X.parse('P4k3/9/P8/P8/P6P1/9/9/9/9/4K4 w - - 0 1');
  assert.equal(X.read(four,'二兵进一'),'a7a8');
  assert.equal(X.read(four,'兵二进一'),'h5h6');
});

test('deterministic games round-trip all legal notations and FENs',() => {
  let seed = 0x3a2f8d;
  for (let game=0;game<4;game++) {
    let p = X.parse();
    for (let ply=0;ply<90;ply++) {
      assert.deepEqual(X.parse(X.fen(p)),p);
      const moves = X.legal(p);
      if (!moves.length) break;
      for (const m of moves) assert.equal(X.read(p,X.name(p,m)),m);
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      p = X.play(p,moves[seed % moves.length]);
    }
  }
});

test('mate, stalemate, no offensive pieces and sixty capture-free moves',() => {
  const trapped = {e9:'k',e0:'K',d8:'R',f8:'R'};
  const mate = setup('b',{...trapped,e8:'P'});
  const stale = setup('b',{...trapped,e5:'P'});
  assert.deepEqual(X.result([mate]),{winner:'w',reason:'将死'});
  assert.deepEqual(X.result([stale]),{winner:'w',reason:'困毙'});
  const dead = setup('w',{d9:'k',e0:'K',f0:'A'});
  assert.deepEqual(X.result([dead]),{winner:null,reason:'双方无攻子'});
  assert.equal(X.result([X.parse()]),null);
  assert.deepEqual(X.result([{...X.parse(),halfmove:120}]),{winner:null,reason:'自然限着'});
  assert.equal(AI.choose(mate,5,10),null);
  assert.equal(AI.choose(stale,1,10),null);
});
test('threefold repetition, unilateral perpetual check',() => {
  const repeat = ['b0c2','b9c7','c2b0','c7b9'];
  assert.equal(X.result(line(X.parse(),repeat)),null);
  assert.deepEqual(X.result(line(X.parse(),[...repeat,...repeat])),{winner:null,reason:'三次重复'});
  const first = setup('w',{e9:'k',f0:'K',d8:'R'});
  const cycle = ['d8e8','e9d9','e8d8','d9e9'];
  const history = line(first,[...cycle,...cycle]);
  assert.deepEqual(X.result(history),{winner:'b',reason:'长将判负'});
});
test('offline AI finds a forced win, never mutates input and honors timeout',() => {
  const finish = setup('w',{e9:'k',e0:'K',d8:'R',f8:'R',e7:'P'});
  for (let level=1;level<=5;level++) {
    const win = AI.choose(finish,level,180);
    assert.equal(X.result([X.play(finish,win)]).winner,'w');
  }
  const pos = X.parse();
  const legal = X.legal(pos);
  for (let level = 1; level <= 5; level++) {
    const info = AI.search(pos,level,45,[pos]);
    assert.ok(legal.includes(info.move));
    assert.equal(X.fen(pos),X.START);
    assert.ok(info.ms < 800);
  }
  let p = pos;
  for (let i = 0; i < 24 && !X.result([p]); i++) {
    p = X.play(p,AI.choose(p,4,10));
    assert.equal(X.fen(X.parse(X.fen(p))),X.fen(p));
  }
});
