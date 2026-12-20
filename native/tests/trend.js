const q=x=>document.querySelector(x), click=x=>q('[data-act="'+x+'"]').click();
const state=()=>JSON.parse(Native.readState()||'{}');
async function until(f){
  for(let i=0;i<140;i++){if(f())return;await sleep(90);}
  throw Error('No WDL: '+q('#wdlStatus').textContent+' '+q('#toast').textContent+' '+__smokeErrors.join(' '));
}
assert(q('#odds').hidden,'Unexpected initial analysis');
click('trend');
await until(()=>state().game?.rec.wdl?.[0]?.[3]>0);
const first=state().game.rec.wdl[0];
assert(first[0]+first[1]+first[2]===1000,'Bad odds');
click('study');click('import');
q('#source').value='1. 炮二平五 马8进7 2. 马二进三 车9平8';click('read');
await until(()=>state().study?.rec.wdl?.filter(Boolean).length===5);
const points=state().study.rec.wdl;
assert(q('#curve svg')&&points[1][1]>0,'Missing chart');
const g=q('#curve'),b=g.getBoundingClientRect();
g.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:b.left+b.width/4}));
await until(()=>state().study.at===1);
assert(q('#pct0').textContent===(points[1][0]/10).toFixed(1)+'%','Reversed red WDL');
click('export');assert(JSON.parse(q('#out').value).rec.wdl.length===5,'WDL lost on export');click('close');
click('game');click('list');click('study');click('library');click('sample:1');click('goto:6');click('trend');
await sleep(300);
assert(q('#odds').getBoundingClientRect().height>=100 && q('#curve').getBoundingClientRect().width>140,'Chart offscreen');
return {first,points};
