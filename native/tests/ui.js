// Real WebKit layout, storage and engine. Board taps target intersections in
// window coordinates so orientation and grid hit testing are covered as well.
const q=sel=>document.querySelector(sel),get=a=>q('[data-act="'+a+'"]');
const text=el=>el?.textContent||'';
const until=async (fn,desc,t=4000)=>{
  const start=Date.now();
  while(!fn()){
    if(Date.now()-start>t)throw Error(desc+' | '+text(q('#status'))+' | '+text(q('#error'))+' '+text(q('#toast'))+' '+__smokeErrors.join(','));
    await sleep(40);
  }
};
const click=act=>{
  const el=get(act);assert(el&&!el.disabled,'Unavailable: '+act+' | '+text(q('#error')));el.click();
};
const snapshot=()=>JSON.parse(Native.readState()||'{}');
const moves=()=>Array.from(document.querySelectorAll('#turns button'),text);
function tap(c,flip=false) {
  const board=q('#board'),b=board.getBoundingClientRect();
  const n=flip?89-XQ.idx(c):XQ.idx(c);
  for(const type of ['pointerdown','pointerup'])
    board.dispatchEvent(new PointerEvent(type,{pointerId:1,isPrimary:true,bubbles:true,
      clientX:b.left+(70+n%9*100)*b.width/940,clientY:b.top+(82+Math.floor(n/9)*100)*b.height/1064}));
}
const turn=(m,flip=false)=>{tap(m.slice(0,2),flip);tap(m.slice(2),flip);};
assert(document.querySelectorAll('.stone').length===32,'Starting pieces');
turn('h2e2');await until(()=>moves().length===2,'No reply',6000);
assert(moves()[0]==='炮二平五','Move notation');
click('prev');assert(get('last')&&!get('last').disabled,'Review active');
click('last');click('undo');assert(!moves().length,'Undo pair');
click('new');q('[name=color][value=b]').checked=true;q('[name=level][value="5"]').checked=true;
q('#seconds').value='2';click('start');
await until(()=>text(q('#status')).includes('深度'),'No analysis at top level');
const liveDepth=text(q('#status'));
await until(()=>moves().length===1,'No opening as red',6500);
await sleep(120);
assert(snapshot().game.human==='b'&&snapshot().game.level===5,'Side and level');
const aiOpening=moves()[0],p=XQ.play(XQ.parse(),snapshot().game.rec.moves[0]);
turn(XQ.legal(p)[0],true);assert(moves().length===2,'Black move after flip');
click('undo');assert(moves().length===1,'Undo stops pending AI');
click('study');turn('h2e2');turn('h9g7');
assert(moves().join(' ')==='炮二平五 马8进7','Study both sides');
click('note');q('#comment').value='屏风马 <b>测</b>';click('comment');
click('save');q('#title').value='联调棋谱';click('store');
await until(()=>!q('#dialog').open,'Save game');
click('library');click('open:'+snapshot().shelf[0].id);
assert(!q('#turns button.on'),'Study loads at start');
click('next');turn('h7e7');
assert(moves()[1]==='炮8平5','Variation not played');
click('branches');click('branch:1');
assert(moves()[1]==='马8进7'&&text(q('#note')).includes('<b>测</b>')&&!q('#note b'),'Restore annotated original');
click('export');
assert(JSON.parse(q('#out').value).branches.length===1,'All variations export');
q('#format').value='pgn';q('#format').dispatchEvent(new Event('change'));
const pgn=q('#out').value;assert(Score.parse(pgn).moves.length===2,'PGN');
click('close');click('import');q('#source').value='1. 炮二平五 马8进9 2. 车一进九';click('read');
await until(()=>text(q('#error')).includes('第 3 手'),'Invalid import must fail atomically',600);
assert(moves().join(' ')==='炮二平五 马8进7'&&text(q('#note')).includes('测'),'Original score after error');
q('#source').value=pgn;click('read');
assert(moves().length===2,'reimport PGN');click('play');
await until(()=>get('goto:2').classList.contains('on'),'Playback');
click('library');click('sample:3');click('hint');
await until(()=>!q('#analysis').hidden,'Hint timed out');
assert(text(q('#analysis')).includes('车八进二'),'Mate hint');
click('cancelHint');click('practice');q('[name=color][value=w]').checked=true;click('start');
turn('b7b9');assert(text(q('#status')).includes('红胜'),'Finish practice');
click('review');click('first');click('last');click('library');click('sample:0');
click('goto:6');await sleep(300);
assert(moves().length===18&&snapshot().study.at===6,'Sample');
assert(q('#actions').getBoundingClientRect().bottom<=innerHeight,'Controls offscreen');
return {aiOpening,liveDepth,stored:snapshot().shelf.length,study:text(q('.study-top h2')),result:'OK'};
