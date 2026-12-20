const state=JSON.parse(Native.readState());
assert(state.study.at===6,'Wrong step on resume');
assert(document.querySelector('.turn .on').textContent==='马2进3','Active step missing');
assert(document.querySelector('#note').textContent.includes('同护中卒'),'Comment not restored');
const saved=state.shelf.find(x=>x.rec.title==='联调棋谱');
assert(saved?.rec.notes[2]==='屏风马 <b>测</b>','Library did not persist');
return {restored:state.study.rec.title,notes:saved.rec.notes};
