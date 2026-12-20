const {test}=require('node:test');
const assert=require('node:assert/strict');
const Chart=require('../web/trend');
const Score=require('../web/score');
test('engine-relative WDL converts to fixed red, draw, black probabilities',()=>{
  const ex={depth:25,wdl:[314,630,56]};
  assert.deepEqual(Chart.point(ex,'b'),[56,630,314,25]);
  assert.deepEqual(Chart.point(ex,'w'),[314,630,56,25]);
  assert.equal(Chart.point({...ex,wdl:[400,630,0]},'w'),null);
  assert.deepEqual(Chart.final({winner:null}),[0,1000,0,0]);
  assert.deepEqual(Chart.final({winner:'b'}),[0,0,1000,0]);
});
test('cached analyses round trip and malformed graph imports are rejected',()=>{
  for(let i=0;i<4;i++){
    const r=Score.samples[i],wdl=Chart.samples[i];
    assert.equal(wdl.length,r.moves.length+1);
    assert.deepEqual(Score.parse({...r,wdl}).wdl,wdl);
    assert(!Chart.plot(wdl,1).match(/NaN|Infinity/));
  }
  assert.throws(()=>Score.parse({...Score.samples[0],wdl:[[400,999,0,15]]}));
  assert.throws(()=>Score.parse({...Score.samples[0],wdl:[[400,600,0,'22']]}));
  assert.equal(Chart.plot([[10,970,20,19],null,[32,920,48,13]],0).includes('polyline'),false);
});
