// The build inserts the shared Native protocol implementation at the marker.
// WebView2 messages are data only. State and imported text never become script.
(() => {
  'use strict';
  if (window.top !== window || location.href !== 'https://yichuan.invalid/index.html') return;
  const host = window.chrome.webview;
  const send = (action, payload) => host.postMessage({id:0, action, payload});
  const testResult = (ok, text) => send('test', {filename:ok?'OK':'FAIL', text:String(text)});

  function install(config) {
    const sharedBridge = /* BRIDGE */ null;
    sharedBridge(config);
  }

  function fail(message) {
    document.body.textContent = '无法初始化弈川。'+message;
    testResult(false, message);
  }

  host.addEventListener('message', ({data}) => {
    if (location.href !== 'https://yichuan.invalid/index.html') return;
    const {id, kind, value} = data;
    if (window.Native) { Native._receive(id, kind, value); return; }
    if (id !== 0 || kind !== 'init') { fail(value); return; }
    install(value);
    const script = document.createElement('script');
    script.src = 'app.js';
    script.onerror = () => fail('无法加载应用。');
    if (value.test) script.onload = () => runTest().then(s=>testResult(true,s)).catch(e=>testResult(false,e.stack||e));
    document.head.append(script);
  });
  send('boot', {});

  // Runs only in the --self-test profile. Exercises both the actual UCI
  // process and the app's normal move, storage and cancellation paths.
  async function runTest() {
    const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
    const assert = (ok,message) => { if (!ok) throw Error(message); };
    assert(Native.available, 'Engine or weights missing');
    assert(document.querySelectorAll('#board .stone').length===32, 'Initial board missing');
    let latest;
    const mate = await Native.search({fen:'4k4/R8/1R7/9/4P4/9/9/9/9/4K4 w - - 0 1',moves:[],
      threads:1, time:2500, depth:9}, info=>{latest=info;});
    assert(mate==='b7b9' && latest?.unit==='mate' && latest.score===1, 'Mate in one: '+mate);
    const cancelled = await Native.search({fen:XQ.START,time:3000,threads:2}, ()=>Native.stop())
      .then(()=>false,e=>e.name==='AbortError');
    assert(cancelled,'Engine cancellation');
    const board=document.querySelector('#board');
    function tap(coord) {
      const n=XQ.idx(coord),b=board.getBoundingClientRect();
      for (const type of ['pointerdown','pointerup']) {
        board.dispatchEvent(new PointerEvent(type,{isPrimary:true,bubbles:true,pointerId:1,button:0,
          clientX:b.left+(70+n%9*100)*b.width/940,clientY:b.top+(82+Math.floor(n/9)*100)*b.height/1064}));
      }
    }
    tap('h2');tap('e2');
    let state;
    for (let i=0;i<200;i++) {
      await wait(100);
      state=JSON.parse(Native.readState()||'{}');
      if (state.game?.rec?.moves?.length===2) break;
    }
    assert(state.game?.rec?.moves?.length===2,'No reply: '+document.querySelector('#status').innerText);
    const [m1,m2] = state.game.rec.moves;
    assert(m1==='h2e2' && XQ.legal(XQ.play(XQ.parse(),m1)).includes(m2),'Illegal reply');
    document.querySelector('[data-act="save"]').click();
    document.querySelector('#title').value='测试棋谱';
    document.querySelector('[data-act="store"]').click();
    for (let i=0;i<50;i++) {
      await wait(100);
      state=JSON.parse(Native.readState()||'{}');
      if (state.shelf?.[0]?.rec?.title==='测试棋谱') break;
    }
    assert(state.shelf?.[0]?.rec?.title==='测试棋谱','Library did not persist');
    return 'WebView2, mate '+mate+', depth '+latest.depth+', cancellation, opening '+m1+' '+m2+', UTF-8 storage';
  }
})();
