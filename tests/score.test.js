'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const Score = require('../web/score.js');
const XQ = require('../web/rules.js');

function roundtrip(record) {
  for (const render of [Score.pgn, Score.text, JSON.stringify]) {
    const copy = Score.parse(render(record));
    assert.deepEqual(copy, record);
  }
}
test('4 annotated studies play through, round-trip, and end as stated', () => {
  assert.equal(Score.samples.length, 4);
  for (const r of Score.samples) {
    roundtrip(r);
    const history = [XQ.parse(r.fen)];
    for (const m of r.moves) history.push(XQ.play(history.at(-1), m));
    assert.ok(Object.keys(r.notes).length >= 2);
    if (r.result === '*') assert.equal(XQ.result(history), null);
    else assert.deepEqual(XQ.result(history), {winner: 'w', reason: '将死'});
  }
});

test('ICCS, WXF, spaces, full width, and move numbers', () => {
  const want = ['h2e2', 'h9g7', 'h0g2', 'i9h9'];
  for (const s of [
    '1. 炮二平五 马８进７ 2. 马二进三 车9平8',
    '1 炮二平五 马８进７\n2 马二进三 车9平8',
    '1.砲二平五馬八進七2.馬二進三車九平八',
    '第一回合：炮 二 平 五、马８进７\n第2回合 马二进三，车9平8。',
    '（1）炮二平五！ 马8进7 （2）马二进三 车9平8',
    '1.C2.5 H8+7 2.H2+3 R9.8',
    'C2=5N8+7N2+3R9=8',
    'C２．５ H８＋７ H２＋３ R９．８',
    'H2-E2 H9-G7 H0-G2 I9-H9',
    'h2e2h9g7h0g2i9h9',
    'position startpos moves h2e2 h9g7 h0g2 i9h9',
    '1.H2 → E2 1...H9-G7! 2.马二进三，R9.8 *',
    JSON.stringify(want), JSON.stringify({moves:want}), JSON.stringify({moves:'炮二平五马8进7 马二进三车9平8'})
  ]) assert.deepEqual(Score.parse(s).moves, want, s);
});

test('common PGN tags and comments preserve protected characters', () => {
  const r = Score.parse('\uFEFF[Game "Chinese Chess"]\r\n[Event "练习 ２"] [White "红方"] [Black "黑方"]\n' +
    '[Result "1/2-1/2"]\n{开局} 1. H2-E2 $1 {中炮！} H9-G7 ; 跳马\n2. H0-G2+ {第一行\n第二行} 1/2-1/2');
  assert.equal(r.title, '练习 ２');
  assert.equal(r.red, '红方');
  assert.equal(r.black, '黑方');
  assert.equal(r.result, '1/2-1/2');
  assert.deepEqual(r.notes, {0:'开局', 1:'中炮！', 2:'跳马', 3:'第一行\n第二行'});
  roundtrip(r);
  r.title = '"方"\\[红方] \n次行';
  r.notes[1] = '\\\\{开头} \n ; 换行 \\n } { ＋ ２';
  r.notes[0] = '';
  roundtrip(r);
});

test('position strings, black to move and front/back notation', () => {
  const alt = XQ.START.replaceAll('n','h').replaceAll('B','E').replace(' w ', ' r ');
  assert.equal(Score.parse(alt).fen, XQ.START);
  roundtrip(Score.parse(alt));
  const black = XQ.fen(XQ.play(XQ.parse(), 'h2e2')).replace('1 1','1 17');
  const r = Score.parse('position fen ' + black + ' moves h9g7 h0g2');
  assert.match(Score.text(r), /17\.\.\. 马8进7\n18\. 马二进三/);
  roundtrip(r);
  const two = '[FEN "5k3/9/9/9/9/1R7/1R7/9/9/4K4 w - - 0 1"]';
  for (const m of ['前車平七','R+.7','+R.7']) assert.deepEqual(Score.parse(two + m).moves, ['b4c4']);
  const four = 'P4k3/9/P8/P8/P6P1/9/9/9/9/4K4 w - - 0 1';
  assert.deepEqual(Score.parse(four + '\n二兵进一').moves, ['a7a8']);
  assert.deepEqual(Score.parse(four + '\n兵二进一').moves, ['h5h6']);
});

test('invalid or partial records never import as a legal prefix', () => {
  for (const s of [
    '炮二平五 马8进7 车一平二', 'h2e2 h9g7 @ h0g2', '1.C2.5 H8+7 2. J0-J2',
    '炮二平五马8进7错误', '1.H2-E2 H9-G7 2.', '1.H2-E2 H9-G7 {未完',
    JSON.stringify({moves:['h2e2','h9g7','a0a9']}), JSON.stringify(['h2e2','h9g7', {}])
  ]) assert.throws(() => Score.parse(s), /第 3 手/,s);
  for (const s of [
    '', '{}', '1.炮二平五 (1.兵七进一)', '1.炮二平五 * 1.马8进7',
    '[Result "1-0"] 1.炮二平五 0-1', '9/9/9/9/9/9/9/9/9/9 w - - 0 1',
    '[Event "标题"]', '1.炮二平五 1-0 \n [Event "下局"]',
    JSON.stringify({moves:['h2e2'],notes:{2:'不在局内'}})
  ]) assert.throws(() => Score.parse(s), undefined, s);
});
