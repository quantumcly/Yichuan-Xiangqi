const q=sel=>document.querySelector(sel),act=a=>q('[data-act="'+a+'"]').click();
const tap=c=>{
  const board=q('#board'),b=board.getBoundingClientRect(),n=XQ.idx(c);
  for(const type of ['pointerdown','pointerup'])board.dispatchEvent(new PointerEvent(type,{isPrimary:true,bubbles:true,pointerId:1,
    clientX:b.left+(70+n%9*100)*b.width/940,clientY:b.top+(82+Math.floor(n/9)*100)*b.height/1064}));
};
act('study');act('new');act('setup');await sleep(120);
act('accept');await sleep(120);
assert(!q('#editor').hidden&&q('#toast').textContent.includes('照面'),'Reject facing kings');
tap('b7');tap('a8');act('brush:P');tap('e5');act('takeback');tap('e5');act('accept');await sleep(200);
const state=JSON.parse(Native.readState());
assert(state.study.rec.fen===Score.samples[3].fen,'Setup FEN mismatch '+state.study.rec.fen);
act('hint');await sleep(2400);
assert(q('#analysis').textContent.includes('车八进二'),'Engine failed');
act('new');act('setup');act('use');act('brush:c');await sleep(200);
assert(q('#editor').scrollHeight<=q('#editor').clientHeight+1,'Editor buttons off screen');
return {diagram:state.study.rec.fen,analysed:'mate'};
