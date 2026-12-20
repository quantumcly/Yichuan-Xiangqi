// UCI bridge between the offline page and its dedicated Pikafish worker.
(() => {
  'use strict';
  const binary=window.YichuanEngine;
  delete window.YichuanEngine;
  let worker, ready=false, job=null, pending=null, timer;
  function bytes(s) {
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);
    const raw=atob(s), out=new Uint8Array(raw.length);
    for(let i=0;i<out.length;i++)out[i]=raw.charCodeAt(i);
    return out;
  }
  function reset(){
    clearTimeout(timer);
    worker?.terminate();
    worker=null; ready=false; job=null;
  }
  function fail(error){
    job?.reject(error); pending?.reject(error);
    pending=null;
    reset();
  }
  function timeout(ms){
    clearTimeout(timer);
    timer=setTimeout(()=>fail(Error('皮卡鱼响应超时，请重试')),ms);
  }
  function receive(line){
    if(line?.type==='error')return fail(Error('皮卡鱼初始化或搜索失败。'+line.message));
    if(line?.type==='ready'){
      clearTimeout(timer);ready=true;run();return;
    }
    if(!job||typeof line!=='string')return;
    if(line.startsWith('bestmove ')){
      clearTimeout(timer);
      job.resolve(line.split(/\s+/)[1]);
      job=null; run(); return;
    }
    if(!line.startsWith('info depth ')||/\b(?:lowerbound|upperbound)\b/.test(line))return;
    const score=line.match(/\bscore (cp|mate) (-?\d+)/);
    const wdl=line.match(/\bwdl (\d+) (\d+) (\d+)/);
    const pv=line.split(' pv ')[1]?.split(/\s+/);
    if(!score||!pv)return;
    const number=key=>Number(line.split(' '+key+' ')[1]?.split(' ')[0]||0);
    job.onInfo?.({depth:number('depth'),time:number('time'),nodes:number('nodes'),
      nps:number('nps'),score:+score[2],unit:score[1],wdl:wdl?.slice(1).map(Number),pv});
  }
  function run(){
    if(job||!pending)return;
    try{
      if(!worker){
        const url=URL.createObjectURL(new Blob([bytes(binary.worker)],{type:'text/javascript'}));
        try{worker=new Worker(url);}finally{URL.revokeObjectURL(url);}
        const current=worker;
        worker.onmessage=e=>{if(current===worker)receive(e.data);};
        worker.onerror=e=>{if(current===worker)fail(Error('引擎加载失败，请使用支持 WebAssembly SIMD 的新版浏览器。'));};
        timeout(30000);
        const nnue=bytes(binary.nnue).buffer;
        worker.postMessage({type:'init',nnue},[nnue]);
        return;
      }
      if(!ready)return;
      job=pending; pending=null;
      const {fen,moves=[],time,depth}=job.params;
      const limit=Math.max(1,Math.min(60000,Math.round(time)||420));
      timeout(limit+12000);
      worker.postMessage('position fen '+fen+(moves.length?' moves '+moves.join(' '):''));
      worker.postMessage(depth?'go depth '+Math.min(20,Math.max(1,Math.round(depth))):'go movetime '+limit);
    }catch(e){fail(e);}
  }
  function stop(){
    const error=new DOMException('已停止思考','AbortError');
    if(pending){pending.reject(error);pending=null;}
    if(!job)return;
    job.reject(error);job.onInfo=null;
    // The synchronous worker cannot read stop until the current search ends.
    // Drain short requests and discard their result. Interrupt longer ones.
    if(job.params.time>500)reset();
  }
  window.WebFish=Object.freeze({
    maxThreads:1,available:true,stop,
    search(params,onInfo){
      stop();
      return new Promise((resolve,reject)=>{
        pending={params,onInfo,resolve,reject};run();
      });
    }
  });
})();
