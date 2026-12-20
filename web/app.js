(() => {
'use strict';
const $=id=>document.getElementById(id), doc=document, $$=query=>Array.from(doc.querySelectorAll(query));
const paths={
  chart:'M3 3v18h18M5 15l5-6 4 4 7-8',
  fight:'M3 3l4 1 12 12-3 3L4 7zM14 21l7-7m-3 4 3 3M21 3l-4 1-3 3 3 3 3-3zM8 13l-3 3 3 3 3-3m-8-2 7 7m-4-3-3 3',
  study:'M4 4h16v16H4zM4 9.3h16M4 14.7h9M9.3 4v16M14.7 4v6m.2 4.5a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0',
  books:'M3 4h4v16H3zM8 4h4v16H8zM3 8h9m-9 9h9m2-12 4-1 4 15-4 1zM17.3 17l3.8-1',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6M22 9l-6 6',
  settings:'M9.4 3.6l.7-1.5h3.8l.7 2 2.2 1.3 2.1-.4 2 3.4-1.4 1.7v3.3l1.4 1.8-2 3.5-2.3-.4-2 1.2-.7 2.3h-3.8l-.7-2.3-2-1.2-2.3.4-2-3.5 1.4-1.8v-3.3L3.1 8.4 5.1 5l2.1.4 2.2-1.3zM8.5 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0',
  scroll:'M6 3h13a2 2 0 0 1 2 2v2h-4M4 17V5a2 2 0 0 1 2-2m13 0a2 2 0 0 0-2 2v14a2 2 0 0 0 4 0v-2H7v2a2 2 0 0 1-4 0v-2h4m-2 4h14M8 8h5m-5 4h5',
  export:'M12 15V3M7 8l5-5 5 5M4 13v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6',
  import:'M12 3v12m-5-5 5 5 5-5M4 13v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6',
  first:'M5 5v14M18 5l-8 7 8 7',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',last:'M19 5v14M6 5l8 7-8 7',
  play:'M7 5l11 7-11 7z',pause:'M7 5h3v14H7zM15 5h3v14h-3z',
  undo:'M8 4 3 9l5 5M3 9h11a6 6 0 1 1 0 12H9',
  hint:'M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zM10 21h4m-2-4v-5m-2-2 2 2 2-2',
  flip:'M3 9a9 9 0 0 1 15-4l2 3m-5 0h5V3m1 12a9 9 0 0 1-15 4l-2-3m5 0H4v5',
  resign:'M5 21V4c5-5 10 4 15 0v10c-5 4-10-5-15 0',
  save:'M4 3h12l4 4v14H4zM8 3v6h8V3M8 21v-7h8v7',
  plus:'M4 12h16M12 4v16',down:'M6 9l6 6 6-6',close:'M5 5l14 14M19 5 5 19',
  note:'M17 3l4 4-13 13-5 1 1-5zM14 6l4 4',
  branch:'M6 20V6M3 6l3-3 3 3M6 17c0-9 12-1 12-11M15 6l3-3 3 3',
  copy:'M9 9h12v12H9zM15 6V3H3v12h3',
  trash:'M3 6h18m-5 0V3H8v3M6 7l1 14h10l1-14m-8 3v7m4-7v7',
  check:'M4 13l5 5L20 6', search:'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0M15 15l6 6',
};
const icon=k=>`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}" ${['play','pause'].includes(k)?'fill="currentColor" stroke-width="1"':''}/></svg>`;
$$('[data-icon]').forEach(el=>{el.outerHTML=icon(el.dataset.icon);});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(act,label,img='',cls='',disabled=false)=>`<button data-act="${act}" class="${cls}"${disabled?' disabled':''}>${img?icon(img):''}${label}</button>`;
const btn=(act,label,img='',primary=false)=>button(act,label,img,'btn'+(primary?' primary':''));
const attr=(a,b)=>a===b?' selected':'';
const options=(values,current,tail='')=>values.map(v=>`<option value="${v}"${attr(v,current)}>${v}${tail}</option>`).join('');
const byAct=act=>doc.querySelector('[data-act="'+act+'"]');
const popup=$('dialog'), native=window.Native, engine=native?.available?native:window.WebFish, pro=!!engine;
const shortcut=/Mac|iPhone|iPad/i.test(navigator.platform)?'⌘':'Ctrl+';
const names=pro?['','入门','初级','进阶','高手','专业']:['','入门','初级','进阶','挑战','精英'];
const strength=pro?['练习基本走法','浅层搜索，适合熟悉攻防','皮卡鱼 · 搜索至 5 层','皮卡鱼 · 每步 1 秒','皮卡鱼 · 完整搜索']:['练习基本走法','熟悉攻防','练习战术','本地搜索 · 0.6 秒','本地搜索 · 1.2 秒'];
const sideName=s=>s==='w'?'红方':'黑方';
const labelResult=r=>({'1-0':'红胜','0-1':'黑胜','1/2-1/2':'和棋','*':'未完'})[r]||'未完';
const resultCode=r=>!r?'*':r.winner==='w'?'1-0':r.winner==='b'?'0-1':'1/2-1/2';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const clone=x=>JSON.parse(JSON.stringify(x));
const newRecord=(title='未命名棋谱',fen=XQ.START)=>({title,fen,red:'',black:'',moves:[],notes:{},result:'*'});
const session=(rec,extra={})=>({rec,at:0,flip:false,branches:[],...extra});
function newGame(side,level,fen=XQ.START) {
  const rec=newRecord('我与电脑 · '+names[level],fen);
  rec.red=side==='w'?'我':'电脑';rec.black=side==='b'?'我':'电脑';
  return session(rec,{human:side,level,flip:side==='b'});
}
const storeKey='yichuan_1';
const defaults={trend:false,trendTime:420,sound:true,numbers:true,guides:true,classic:true,motion:true,speed:1.5,threads:4,time:5};
let store={mode:'game',settings:{...defaults},game:newGame('w',3),study:session(newRecord()),shelf:[]};
let startupError;
try{
  const stored=native?native.readState():localStorage.getItem(storeKey);
  if(stored) {const saved=JSON.parse(stored);store={...store,...saved,settings:{...defaults,...saved.settings}};}
}catch(e){startupError='无法读取本地进度，请检查存储空间';}
const cfg=store.settings;
if(pro)cfg.threads=Math.max(1,Math.min(cfg.threads,engine.maxThreads));
let s, hist, notation, pos, legal, end, selected=null, hint='', running=false, task=0, busy='', detail='',paused=false;
let toastTimer, playTimer, ctx;
const isGame=()=>store.mode==='game', atEnd=()=>s.at===s.rec.moves.length;
const computerTurn=()=>isGame()&&!end&&atEnd()&&pos.side!==s.human;
const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
function toast(text) {
  const el=$('toast');
  el.textContent=text;el.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600);
}
function error(e) {
  const box=$('error');
  if (popup.open&&box) {box.textContent=e.message||String(e);box.hidden=false;}
  else toast(e.message||String(e));
}
async function persist() {
  try {
    const data=JSON.stringify(store);
    if(native) await native.saveState(data);
    else localStorage.setItem(storeKey,data);
    return true;
  } catch(e){error(Error('本地保存失败，请先导出棋谱。'+e.message));return false;}
}
function sound(which) {
  if(!cfg.sound||!ctx) return;
  try{
    const notes=which==='win'?[440,554,659,880]:which==='check'?[392,523]:which==='select'?[780]:which==='take'?[260,165]:[370];
    notes.forEach((freq,i)=>{
      const t=ctx.currentTime+i*(which==='take'?.054:.119);
      for(const [ratio,level] of [[1,.14],[2.4,.04],[4.2,.016]]){
        const osc=ctx.createOscillator(),gain=ctx.createGain();
        osc.frequency.setValueAtTime(freq*ratio,t);
        osc.frequency.exponentialRampToValueAtTime(freq*ratio*.83,t+.045);
        gain.gain.setValueAtTime(level*(which==='select'?.35:1),t);
        gain.gain.exponentialRampToValueAtTime(.0001,t+(which==='win'?.35:.093));
        osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.37);
      }
    });
  }catch{}
}
doc.addEventListener('pointerdown',()=>{
  if(!cfg.sound) return;
  try {ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume();}catch{}
},{capture:true});
function flash(text) {
  const el=$('flash');el.classList.remove('show');void el.offsetWidth;
  el.textContent=text;el.classList.add('show');
}
function compute() {
  pos=hist[s.at];legal=XQ.legal(pos);
  end=XQ.result(hist.slice(0,s.at+1));
  if(atEnd()&&end&&s.rec.result==='*'){s.rec.result=resultCode(end);s.rec.reason=end.reason;}
  if(atEnd()&&s.rec.result!=='*'&&!end){
    end={winner:s.rec.result==='1-0'?'w':s.rec.result==='0-1'?'b':null,reason:s.rec.reason||'棋谱结果'};
  }
}
function load() {
  s=store[store.mode];hist=[XQ.parse(s.rec.fen)];notation=[];
  for(const m of s.rec.moves) {
    const p=hist.at(-1);notation.push(XQ.name(p,m));hist.push(XQ.play(p,m));
  }
  s.at=Math.max(0,Math.min(s.at,hist.length-1));compute();
}
function stop() {
  trend.cancel();
  task++; if(busy)engine?.stop(); busy='';detail='';hint='';selected=null;paused=false;
  clearTimeout(playTimer);running=false;
}
function switchTo(mode) {
  stop();store.mode=mode;load();render();persist();respond();
}
function board(anim) {
  Board.paint({...cfg,pos,selected,legal,flip:s.flip,last:s.rec.moves[s.at-1],hint},anim);
}
function printStatus() {
  let main=sideName(pos.side)+'走棋',right='第 '+pos.fullmove+' 回合';
  if(end&&atEnd()) {
    main=labelResult(resultCode(end))+' · '+end.reason;
    if(isGame())right=button('review','复盘分析','study');
  } else if(isGame()&&!atEnd()) {
    main='回看第 '+s.at+' 手';right=button('last','返回对局','last');
  } else if(busy==='move'||computerTurn()) {
    main=paused?'引擎已暂停':'电脑思考中…';right=paused?button('retry','重新计算'):detail||names[s.level];
  } else if(busy==='hint') {
    main='分析局面中…';right=detail||'';
  } else if(hint) {
    main='建议 '+XQ.name(pos,hint);right=button('cancelHint','收起提示','close');
  } else if(isGame()) main=XQ.check(pos)?'被将军，请应将':'轮到你走';
  else if(running)main='自动打谱中';
  else if(XQ.check(pos))main=sideName(pos.side)+'被将军';
  $('status').innerHTML=`<b><i class="turn-dot ${pos.side}"></i>${esc(main)}</b><span>${right}</span>`;
}
function match() {
  if(isGame()){
    const portrait=(side,ai)=>`<div class="person"><div class="portrait ${ai?'elder':''}"><b class="badge ${side}">${sideName(side)[0]}</b></div>${ai?button('difficulty','电脑 · '+names[s.level]+icon('down')):'<span>我方</span>'}</div>`;
    $('match').innerHTML=`<div class="match-cover versus">${portrait(s.human,false)}<div class="vs">VS</div>${portrait(XQ.other(s.human),true)}</div><div id="status" class="status"></div>`;
  } else {
    const rec=s.rec;
    $('match').innerHTML=`<div class="match-cover study-top"><div><h2>${esc(rec.title)}</h2>${button('import','导入','import')}</div>
      <div class="authors"><span>${esc(rec.red||'红方')}　对　${esc(rec.black||'黑方')}</span>${button('branches',s.branches.length?'变化 '+s.branches.length:'主线','branch')}</div></div><div id="status" class="status"></div>`;
  }
  printStatus();
}
const landscape=`<svg viewBox="0 0 180 77" fill="none" stroke="#b79b71" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
<circle cx="115" cy="20" r="11" fill="#e5a482" stroke="none" opacity=".69"/>
<path d="M8 51l25-16 6 2 22-16 13 9 5-2 31 22M72 47l24-14 9 3 14-5 20 13 3-3 25 12M20 54l36-12 10-9 17 10M120 37l14 3 8 5M37 47l14-10m4-4 5-7 3 3m2 3 12 7m19-3 5 3M30 58h121m-96 5h70m-53 5h24M80 12q5 0 6 3 2-5 6-5m-27 3 4 2 3-4"/>
<path d="M90 60l5-2 24-7-3-1-17 1-9 3-8-1z" fill="#be9e70" stroke="none"/><path d="M98 50q0-7 6-7t6 7m-19 4 3-11 4 9m-13-9 15 9"/></svg>`;
function rows(scroll=true) {
  const el=$('turns');
  const start=hist[0].side==='b'?1:0,n=notation.length,top=el.scrollTop;
  let html='';
  for(let i=0;i<n+start&&n;i+=2) {
    html+='<div class="turn"><span>'+(hist[0].fullmove+i/2)+'</span>';
    for(const k of [i+1-start,i+2-start]){
      html+=k<=0||k>n?'<span>—</span>':button('goto:'+k,esc(notation[k-1]),'',
        [k===s.at?'on':'',hist[k-1].side==='w'?'red':'',s.rec.notes[k]?'annotated':''].join(' '));
    }
    html+='</div>';
  }
  el.innerHTML=html||`<div class="empty">${landscape}<div>${isGame()?'落子后，着法将记录在这里':'在棋盘上走棋，或导入棋谱'}</div></div>`;
  const current=el.querySelector('button.on');el.scrollTop=top;
  if(scroll&&current){
    const a=current.getBoundingClientRect(),b=el.getBoundingClientRect();
    if(a.bottom>b.bottom-3)el.scrollTop+=a.bottom-b.bottom+4;
    else if(a.top<b.top+3)el.scrollTop+=a.top-b.top-4;
  }else if(scroll&&!s.at)el.scrollTop=0;
}
function controls() {
  for(const k of ['first','prev'])byAct(k).disabled=!s.at;
  for(const k of ['next','last'])byAct(k).disabled=atEnd();
  byAct('play').innerHTML=icon(running?'pause':'play');
  byAct('play').title=running?'暂停  空格':'自动打谱  空格';
  byAct('play').disabled=hist.length===1;
  $('tools').innerHTML=(isGame()?button('undo','悔棋','undo','',!canUndo()):button('note','评注','note'))+
    button('hint',isGame()?'提示':'分析','hint','',!!end||computerTurn()||busy==='hint')+
    button('flip','翻转','flip')+
    (isGame()?(end&&atEnd()?button('review','复盘','study'):button('resign','认输','resign','',!atEnd()||!s.at)):button('practice','实战','fight','',!!end));
  $('actions').innerHTML=btn('save','保存棋谱','save')+btn('new',isGame()?'新对局':'新建棋谱','plus',true);
}
function soundButton() {
  const el=byAct('sound');el.innerHTML=icon(cfg.sound?'sound':'mute');
  el.title=cfg.sound?'关闭音效':'开启音效';
}
function render(anim) {
  $$('nav button').forEach(el=>el.classList.toggle('current',el.dataset.act===store.mode));
  soundButton();board(anim);match();controls();
  $('analysis').hidden=true;
  const note=s.rec.notes[s.at];
  $('note').innerHTML=note?button('note',esc(note),'note'):'';
  $('note').hidden=!note;
  $('recordHeading').textContent=isGame()?'着法记录':'棋谱着法';
  trend.render();rows();
}

function trim(line,n){
  if(line.wdl)line.wdl.length=Math.min(line.wdl.length,n+1);
  line.moves.length=n;line.result='*';delete line.reason;
  for(const k in line.notes)if(+k>n)delete line.notes[k];
}
function canUndo() {
  return isGame()&&s.rec.moves.length>(hist[0].side===s.human?0:1);
}
function undo() {
  if(!canUndo())return;
  stop();let n=s.rec.moves.length-1;
  if(hist[n].side!==s.human)n--;
  trim(s.rec,n);s.discarded=false;s.at=n;load();render();persist();sound('select');
}
function canMove(i) {
  if(draft)return false;
  return !running && (!isGame() || (atEnd()&&s.human===pos.side)) &&
    (!end || (!isGame()&&legal.length)) && XQ.color(pos.board[i])===pos.side;
}
function tap(i,dragged) {
  if(draft)return place(i);
  if(running){stop();render();return;}
  if(isGame()&&!atEnd()){toast('正在回看。返回对局后可继续走棋');return;}
  if(computerTurn())return;
  if(isGame()&&end){toast('本局已结束，可复盘或新开一局');return;}
  if(hint||busy==='hint'){stop();render();}
  if(selected===i)selected=null;
  else if(canMove(i)){selected=i;sound('select');}
  else if(selected!=null){
    const m=XQ.coord(selected)+XQ.coord(i);
    if(legal.includes(m)){move(m,!dragged);return;}
    if(pos.board[i] || XQ.check(pos))toast(XQ.check(pos)?'请先解除将军':'此处不能落子');
    selected=null;
  } else if(pos.board[i])toast('现在轮到'+sideName(pos.side));
  board();
}
function move(m,animated=true) {
  if(!legal.includes(m))throw Error('无法在此局面走 '+m);
  if(!isGame()&&!atEnd()&&m===s.rec.moves[s.at])return seek(s.at+1);
  const next=XQ.play(pos,m),capture=pos.board[XQ.idx(m.slice(2))];
  stop();
  if(!atEnd()){
    s.branches.push(clone(s.rec));
    toast('原谱已保留，可在「变化」中切换');
    s.id=null;
    s.rec.title=s.rec.title.replace(/ · 变化\d+$/,'')+' · 变化'+s.branches.length;
  }
  trim(s.rec,s.at);hist.length=s.at+1;notation.length=s.at;
  s.discarded=false;s.rec.moves.push(m);notation.push(XQ.name(pos,m));hist.push(next);s.at++;
  compute();
  if(end){s.rec.result=resultCode(end);s.rec.reason=end.reason;}
  render(animated?m:null);persist();
  if(end){flash(labelResult(s.rec.result));sound('win');}
  else if(XQ.check(pos)){flash('将军');sound('check');}
  else sound(capture?'take':'move');
  respond();
}
function seek(n,auto=false){
  n=Math.min(Math.max(0,n),hist.length-1);
  const prev=s.at;
  stop();running=auto&&n<hist.length-1;
  s.at=n;compute();
  const m=s.rec.moves[Math.min(n,prev)];
  render(Math.abs(n-prev)===1?(n>prev?m:m.slice(2)+m.slice(0,2)):null);
  persist();
  if(n!==prev)sound('move');
  if(running) playTimer=setTimeout(()=>seek(n+1,true),cfg.speed*1000);
  else respond();
}
function autoplay(){
  if(hist.length===1)return;
  if(running){stop();render();respond();return;}
  seek(atEnd()?0:s.at+1,true);
}

function analysis(info,m) {
  let p=pos;
  const pv=[];
  for(const a of (info?.pv?.[0]===m?info.pv:[m]).slice(0,6)){
    try{const label=XQ.name(p,a);p=XQ.play(p,a);pv.push(label);}catch{break;}
  }
  let summary=info?.depth?'深度 '+info.depth:'参考着法';
  if(info&&pro&&Number.isFinite(info.score)){
    const v=info.score*(pos.side==='w'?1:-1);
    summary+='　'+(info.unit==='mate'?(v>0?'红':'黑')+'方有杀棋':'红方评分 '+(v>=0?'+':'')+(v/100).toFixed(2));
  }
  $('analysis').innerHTML='<strong>'+summary+'</strong><div>'+esc(pv.join('　'))+'</div>';
  $('analysis').hidden=false;
}
async function search(isHint){
  if(end||busy||(isHint&&computerTurn()))return;
  stop();busy=isHint?'hint':'move';
  const key=task, level=isHint?5:s.level, started=performance.now();
  let info,answer;
  if(isHint)render();else printStatus();
  try{
    await wait(90);
    if(key!==task)return;
    if(pro&&level>=3){
      // Older quiet positions cannot affect a repetition after a capture.
      const startAt=Math.max(0,s.at-pos.halfmove);
      const params={fen:XQ.fen(hist[startAt]),moves:s.rec.moves.slice(startAt,s.at),
        threads:level>=5?cfg.threads:2,time:isHint?1500:level===5?cfg.time*1000:1000};
      if(level===3)params.depth=5;
      answer=await engine.search(params,data=>{
        if(key!==task)return;
        info=data;detail='深度 '+data.depth+' · '+(data.time/1000).toFixed(1)+' 秒';printStatus();
      });
    }else{
      const result=XQAI.search(pos,level,[0,80,150,250,600,1200][level],hist.slice(0,s.at+1));
      answer=result.move;info={...result,pv:[answer]};
    }
    if(key!==task)return;
    if(info?.wdl)trend.choose(s.at,info);
    if(!legal.includes(answer))throw Error('引擎未返回合法着法');
    if(!isHint)await wait(Math.max(0,520-(performance.now()-started)));
    if(key!==task)return;
    busy='';detail='';
    if(isHint){
      hint=answer;render();analysis(info,answer);rows();persist();
    }else move(answer);
  } catch(e){
    if(key!==task||e.name==='AbortError')return;
    busy='';paused=!isHint;render();error(e);
  }
}
function respond(){
  if(computerTurn()&&!running&&!busy&&!popup.open&&!paused)search(false);
  else trend.schedule();
}
function modal(title,content,footer='',wide=false){
  if(!popup.open){stop();render();}
  popup.className=wide?'wide':'';
  popup.innerHTML=`<div class="modal-head"><h2 id="dialogTitle">${esc(title)}</h2><button data-act="close" title="关闭">${icon('close')}</button></div>
    <div class="modal-body">${content}<div id="error" hidden></div></div>${footer?'<div class="modal-foot">'+footer+'</div>':''}`;
  if(!popup.open)popup.showModal();
}
function close(){
  if(popup.open)popup.close();
}
popup.addEventListener('close',()=>{if(!popup.open){popup.innerHTML='';respond();}});
popup.addEventListener('click',e=>{
  if(e.target!==popup)return;
  const b=popup.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close();
});
function confirmBox(title,detail,id,action){
  modal(title,'<p>'+esc(detail)+'</p>',btn('close','取消')+btn(id,action,'',true));
}
function settings(){
  const toggle=(key,title)=>`<label class="line">${title}<input type="checkbox" role="switch" id="opt${key}" ${cfg[key]?'checked':''}></label>`;
  modal('设置',toggle('sound','落子音效')+toggle('numbers','棋盘路数')+toggle('guides','显示合法落点')+
    toggle('classic','使用繁体棋子')+toggle('motion','走棋动画')+
    `<label class="line">自动打谱间隔<select id="speed">${options([.5,1,1.5,2,3,5],cfg.speed,' 秒')}</select></label>
    ${pro?`<label class="line">胜率图每个局面用时<select id="trendTime">${options([200,420,1000,2500],cfg.trendTime,' 毫秒')}</select></label>`:''}
    ${pro?`<label class="line">专业档每步思考时间<select id="seconds">${options([2,5,10,15,30,60],cfg.time,' 秒')}</select></label>
    <label class="line">专业档与分析线程数<select id="threads">${options([1,2,4,6,8].filter(v=>v<=engine.maxThreads),cfg.threads)}</select></label>`:''}
    <p class="sub">${pro?'Pikafish 2026-09-06 · NNUE':'此版使用轻量引擎。专业档可选离线网页专业版或桌面版。'}</p>
    <p class="sub">胜率图按红胜、和棋、黑胜分别显示引擎估计。横轴每一步为一手，点图回看，当局胜率随深度变化。调整分析用时后可点「重算」。</p>
    <p class="sub">按 ← → 逐步看谱，空格自动播放。按 ${shortcut}S 存谱，${shortcut}O 导入。</p>`,btn('apply','完成','',true));
}
let startMode='';
function levels(kind) {
  startMode=kind;
  const g=store.game;
  const level=g.level;
  const choices=names.map((name,i)=>i?`<label class="level"><input type="radio" name="level" value="${i}" ${level===i?'checked':''}><strong>${name}</strong><span>${strength[i]}</span></label>`:'').join('');
  const sides=`<h3>我方执子</h3><div class="side-choices">${['w','b','random'].map((v,i)=>`<label><input type="radio" name="color" value="${v}" ${g.human===v?'checked':''}><span>${['执红','执黑','随机'][i]}</span></label>`).join('')}</div>`;
  const practice=kind==='practice';
  modal(kind==='difficulty'?'调整棋力':practice?'从当前局面实战':'新对局',
    (kind==='difficulty'?'':sides)+`<h3>电脑棋力</h3><div class="levels">${choices}</div>`+
    (pro?`<label class="line">专业档每步用时<select id="seconds">${options([2,5,10,15,30,60],cfg.time,' 秒')}</select></label>`:'')+
    `<p class="sub">${kind==='difficulty'?'下一次电脑走棋时生效。':(practice?sideName(pos.side)+'先走。':'红方先走。')+(g.rec.moves.length?'当前对局将自动存入棋谱库。':'')}${pro?'':' 当前为轻量版。'}</p>`,
    btn('close','取消')+btn('start',kind==='difficulty'?'确定':'开始对弈','',true));
}
function launch(){
  const level=+doc.querySelector('input[name=level]:checked').value;
  if($('seconds'))cfg.time=+$('seconds').value;
  if(startMode==='difficulty'){
    if(/^我与电脑 · /.test(s.rec.title))s.rec.title='我与电脑 · '+names[level];
    s.level=level;close();render();persist();return;
  }
  let side=doc.querySelector('input[name=color]:checked').value;
  if(side==='random')side=Math.random()<.5?'w':'b';
  archive(store.game);
  store.game=newGame(side,level,startMode==='practice'?XQ.fen(pos):XQ.START);
  close();switchTo('game');
}
function signature(line){
  return JSON.stringify(line,(key,value)=>key==='wdl'?undefined:value);
}
function archive(old){
  if(old.discarded || (old===store.study&&Score.samples.some(r=>signature(old.rec)===signature(r))&&!old.branches.length))return;
  if(!old.rec.moves.length&&!old.branches.length&&!Object.keys(old.rec.notes).length&&old.rec.fen===XQ.START)return;
  const same=store.shelf.some(x=>signature(x.rec)===signature(old.rec)&&signature(x.branches)===signature(old.branches));
  if(!same)store.shelf.unshift({id:uid(),date:Date.now(),rec:clone(old.rec),branches:clone(old.branches),auto:true});
}
function openStudy(rec,id=null,branches=[],at=0){
  archive(store.study);
  store.study=session(clone(rec),{id,branches:clone(branches),at});
  close();switchTo('study');
}
function saveForm(){
  const r=s.rec;
  modal('保存棋谱',`<label>棋谱名称<input id="title" type="text" maxlength="128" value="${esc(r.title)}" placeholder="输入名称"></label>
    <div class="two"><label>红方<input type="text" id="redName" maxlength="64" value="${esc(r.red)}"></label><label>黑方<input type="text" id="blackName" maxlength="64" value="${esc(r.black)}"></label></div>
    <p class="sub">保存全部 ${r.moves.length} 手、${Object.keys(r.notes).length} 条评注${s.branches.length?'及 '+s.branches.length+' 条变化':''}。棋谱存储在本机。</p>`,
    (s.id?btn('saveCopy','另存为新谱'):btn('close','取消'))+btn('store',s.id?'更新棋谱':'保存','save',true));
  $('title').focus();$('title').select();
}
async function saveRecord(copy){
  const title=$('title').value.trim();if(!title)throw Error('请填写棋谱名称');
  s.rec.title=title;s.rec.red=$('redName').value.trim();s.rec.black=$('blackName').value.trim();
  const id=(!copy&&s.id)||uid();
  const item={id,date:Date.now(),rec:clone(s.rec),branches:clone(s.branches)};
  s.id=id;s.discarded=false;
  store.shelf=[item,...store.shelf.filter(x=>x.id!==id)];
  if(await persist()){close();render();toast('已保存到棋谱库');}
}
function noteForm(){
  modal(s.at?'第 '+s.at+' 手 · '+notation[s.at-1]:'起始局面评注',
    `<textarea id="comment" rows="5" maxlength="4096" placeholder="记录你的想法…">${esc(s.rec.notes[s.at]||'')}</textarea>`,
    btn('close','取消')+btn('comment','写入评注','check',true));
  $('comment').focus();
}
function branchForm(){
  modal('棋谱变化',`<p class="sub">回到任意一步，另走一着即可保留两条变化。选择棋谱可切换到分歧处。</p>
    <div class="entries">${[s.rec,...s.branches].map((r,i)=>{
      const n=forkIndex(r);const next=r.moves[n];
      const note=i===0?'当前棋谱':next?'第 '+(n+1)+' 手 · '+XQ.name(hist[n],next):'在第 '+n+' 手结束';
      return button('branch:'+i,`<div><strong>${esc(r.title)}</strong><small>${note}　共 ${r.moves.length} 手</small></div>`+icon(i?'next':'check'),'','entry',!i);
    }).join('')}</div>`);
}
function forkIndex(r){
  let n=0;while(n<r.moves.length&&r.moves[n]===s.rec.moves[n])n++;
  return n;
}
function chooseBranch(index){
  const alt=s.branches[index],n=forkIndex(alt);
  s.branches[index]=s.rec;s.rec=alt;s.at=Math.min(n+1,alt.moves.length);
  close();switchTo('study');
}
function library(){
  modal('棋谱库',`<div class="find">${icon('search')}<input type="search" id="filter" placeholder="搜索棋谱或棋手">${btn('import','导入棋谱','import',true)}</div>
    <h3>我的棋谱<span id="count"></span></h3><div class="entries" id="saved"></div>
    <h3>精选练习</h3><div class="entries" id="samples"></div>`,'',true);
  $('filter').oninput=fillLibrary;fillLibrary();
}
function fillLibrary(){
  const term=$('filter').value.toLowerCase().trim();
  const fits=r=>[r.title,r.red,r.black].join(' ').toLowerCase().includes(term);
  const list=store.shelf.filter(x=>fits(x.rec));
  $('count').textContent='  '+list.length;
  $('saved').innerHTML=list.map(x=>{
    const r=x.rec, d=new Date(x.date);
    const date=[d.getFullYear(),d.getMonth()+1,d.getDate()].join('.');
    return `<div class="shelf-row">${button('open:'+x.id,`<div><strong>${esc(r.title)}</strong><small>${date}　${r.moves.length} 手 · ${labelResult(r.result)}${x.branches.length?' · '+x.branches.length+' 条变化':''}${x.auto?' · 自动':''}</small></div>`,'scroll','entry')}
      <button data-act="delete:${x.id}" title="删除棋谱">${icon('trash')}</button></div>`;
  }).join('')||`<p class="sub">${term?'没有匹配的棋谱':'保存对局或打谱后，可以在这里打开。'}</p>`;
  $('samples').innerHTML=Score.samples.map((r,i)=>fits(r)?button('sample:'+i,
    `<div><strong>${esc(r.title)}</strong><small>${i===3?'残局':'开局'} · ${r.moves.length} 手 · 含评注</small></div>`+icon('next'),'study','entry'):'').join('')||'<p class="sub">没有匹配的练习</p>';
}
function importForm(){
  modal('导入棋谱',`<div class="file-pick">${btn('pick','从文件导入','import')}<span id="fileName"></span></div>
    <h3>或粘贴棋谱、局面 FEN</h3>
    <textarea id="source" rows="7" spellcheck="false" placeholder="1. 炮二平五 马8进7&#10;2. 马二进三 车9平8"></textarea>
    <p class="sub">支持中文着法、ICCS、WXF、单线 PGN、FEN 和弈川 JSON。含括号的 PGN 变招请分线导入。</p>`,btn('close','取消')+btn('read','打开打谱','study',true));
}
async function pick(){
  if(!native){$('file').value='';$('file').click();return;}
  const f=await native.importFile();
  if(f&&$('source')){$('source').value=f.text;$('fileName').textContent=f.name;$('error').hidden=true;}
}
$('file').onchange=async()=>{
  try{
    const f=$('file').files[0];if(!f)return;
    if(f.size>8*1024*1024)throw Error('文件过大，请选择 8 MB 以内的文本棋谱');
    $('source').value=await f.text();$('fileName').textContent=f.name;
  }catch(e){error(e);}
};
function read(){
  const text=$('source').value.trim();
  let rec,branches=[];
  if(text.startsWith('{')&&text.includes('"yichuan"')){
    const data=JSON.parse(text);
    if(data.yichuan!==1||!Array.isArray(data.branches))throw Error('无法读取此版本的弈川棋谱');
    rec=Score.parse(data.rec);branches=data.branches.map(r=>Score.parse(r));
    if(branches.some(r=>r.fen!==rec.fen))throw Error('变化起始局面与主谱不一致');
  } else rec=Score.parse(text);
  if(rec.title==='未命名棋谱'&&$('fileName').textContent)rec.title=$('fileName').textContent.replace(/\.[^.]+$/,'');
  openStudy(rec,null,branches);toast('已导入 '+rec.moves.length+' 手');
}
function exportContent(){
  const kind=$('format').value,r=s.rec;
  $('out').value=kind==='fen'?XQ.fen(pos):kind==='pgn'?Score.pgn(r):kind==='txt'?Score.text(r):
    JSON.stringify({yichuan:1,rec:r,branches:s.branches},null,2);
  $('exportNote').textContent=kind==='json'?'包含全部变化、评注和已计算的胜率图。':kind==='fen'?'仅导出当前棋盘局面。':'仅导出当前主线和评注。保留全部变化请选择弈川 JSON。';
}
function exportForm(){
  modal('导出棋谱',`<label class="line">文件格式<select id="format"><option value="txt">中文棋谱 · TXT</option><option value="pgn">ICCS · PGN</option>
    <option value="json">弈川棋谱 · JSON</option><option value="fen">当前局面 · FEN</option></select></label>
    <textarea id="out" readonly rows="8" spellcheck="false"></textarea><p class="sub" id="exportNote"></p>`,
    btn('copy','复制文本','copy')+btn('write','保存文件','export',true));
  $('format').onchange=exportContent;if(s.branches.length||s.rec.wdl?.some(Boolean))$('format').value='json';exportContent();
}
async function copyText(){
  const box=$('out');box.focus();box.select();
  if(!doc.execCommand('copy')){
    try{await navigator.clipboard.writeText(box.value);}
    catch{throw Error('已选中文字，请按 '+shortcut+'C 复制');}
  }
  close();toast('已复制到剪贴板');
}
async function write(){
  const title=s.rec.title.replace(/[\\/:?"*<>|\x00-\x1f]/g,'_').replace(/^\.+/,'').slice(0,56)||'弈川棋谱';
  const name=title+'.'+$('format').value,text=$('out').value;
  if(native){if(!await native.exportFile(name,text))return;}
  else{
    const blob=new Blob([text],{type:'text/plain;charset=utf-8'});
    const a=doc.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  close();toast('已导出棋谱');
}
function newStudy(){
  modal('新建棋谱',`<h3>起始局面</h3><div class="entries">
    ${button('empty','<div><strong>标准开局</strong><small>红方先行，依次走双方的棋</small></div>'+icon('next'),'study','entry')}
    ${button('setup','<div><strong>摆设局面</strong><small>手动摆棋，指定先走方</small></div>'+icon('next'),'plus','entry')}
    ${button('fromNow','<div><strong>当前局面</strong><small>从棋盘上的位置开始新谱</small></div>'+icon('next'),'branch','entry')}
    ${button('import','<div><strong>导入棋谱或 FEN</strong><small>从文本或本地文件打开</small></div>'+icon('next'),'import','entry')}
    </div><p class="sub">已有着法和评注会自动保留在棋谱库。</p>`);
}
// The diagram editor never mutates a live game or record. Validate the final
// position before passing a new starting FEN to either the game or the engine.
let draft=null,brush='R',before=[];
const maximum={R:2,N:2,B:2,A:2,K:1,C:2,P:5};
const stock=a=>maximum[a.toUpperCase()]-draft.board.filter(x=>x===a).length;
function setup(){
  stop();close();
  draft=XQ.parse('4k4/9/9/9/9/9/9/9/9/4K4 w - - 0 1',false);
  brush='R';before=[];
  $('controls').hidden=true;$('editor').hidden=false;
  for(const button of $$('header button:not([data-act=sound])'))button.disabled=true;
  setupView();
}
function setupView(){
  Board.paint({...cfg,pos:draft,legal:[],flip:false,editing:true});
  const tray=pieces=>'<div class="tray">'+Array.from(pieces,a=>{
    const n=stock(a);
    const active=a===brush?' active':'';
    return button('brush:'+a,'<span>'+XQ.glyph[a]+'</span><small>'+n+'</small>','',XQ.color(a)+active,n<=0);
  }).join('')+'</div>';
  $('editor').innerHTML=`<section class="card palette">
    <div class="match-cover study-top"><h2>摆设局面</h2><p>选取棋子后点击棋盘摆放。点已有棋子可取下。</p></div>
    <div class="stock"><h3>黑方</h3>${tray('rnbakcp')}<h3>红方</h3>${tray('RNBAKCP')}
    <label class="line">先走方<select id="turnSide"><option value="w"${attr('w',draft.side)}>红方</option><option value="b"${attr('b',draft.side)}>黑方</option></select></label>
    <div class="edit-buttons">${button('takeback','撤销','undo','',!before.length)}${button('clear','清空','trash')}${button('reset','开局','study')}${button('use','当前','branch')}</div>
    <p id="editMessage" class="sub"></p></div></section>
    <div class="edit-save">${btn('discard','取消')}${btn('accept','开始打谱','check',true)}</div>`;
  $('turnSide').onchange=()=>{before.push(clone(draft));draft.side=$('turnSide').value;setupView();};
  let message='可开始打谱。进入打谱后，点「实战」挑战电脑。';
  try{XQ.validate(draft);}
  catch(e){message=e.message;}
  $('editMessage').textContent=message;
}
function place(i){
  const existing=draft.board[i];
  if(!existing&&(!brush||stock(brush)<=0)){toast('请先从右侧选取棋子');return;}
  before.push(clone(draft));
  if(existing){draft.board[i]=null;brush=existing;}
  else {draft.board[i]=brush;if(!stock(brush))brush=null;}
  sound('move');setupView();
}
function diagramAction(op,id){
  switch(op){
    case 'brush': brush=id;break;
    case 'takeback': if(before.length)draft=before.pop();break;
    case 'clear': before.push(clone(draft));draft.board.fill(null);brush='K';break;
    case 'reset': before.push(clone(draft));draft=XQ.parse();brush=null;break;
    case 'use': before.push(clone(draft));draft={board:pos.board.slice(),side:pos.side,halfmove:0,fullmove:1};brush=null;break;
    case 'accept': case 'discard': {
      const rec=op==='accept'?newRecord('自定义局面',XQ.fen(XQ.validate(draft))):null;
      draft=null;before=[];
      for(const b of $$('header button'))b.disabled=false;
      $('editor').hidden=true;$('editor').innerHTML='';$('controls').hidden=false;
      if(rec)openStudy(rec);else render();
      return;
    }
    default:return;
  }
  setupView();
}

async function action(name){
  const [op,id]=name.split(':');
  if(draft&&op!=='sound')return diagramAction(op,id);
  const item=()=>store.shelf.find(x=>x.id===id);
  switch(op){
    case 'trend': trend.toggle(true);return;
    case 'list': trend.toggle(false);rows();return;
    case 'first': return seek(0);
    case 'last': return seek(hist.length-1);
    case 'prev': return seek(s.at-1);
    case 'next': return seek(s.at+1);
    case 'goto': return seek(+id);
    case 'play': return autoplay();
    case 'sound': cfg.sound=!cfg.sound;soundButton();sound('select');persist();break;
    case 'game': case 'study': if(store.mode!==op)switchTo(op);break;
    case 'library': return library();
    case 'sample': return openStudy(Score.samples[id]);
    case 'open': return openStudy(item().rec,id,item().branches);
    case 'delete': return confirmBox('删除棋谱','确定从本机删除「'+item().rec.title+'」及其变化吗？','erase:'+id,'删除');
    case 'erase':
      store.shelf=store.shelf.filter(x=>x.id!==id);
      for(const a of [store.study,store.game])if(a.id===id){a.id=null;a.discarded=true;}
      if(await persist())library();break;
    case 'settings': return settings();
    case 'apply':
      for(const k of ['sound','numbers','guides','classic','motion']) cfg[k]=$('opt'+k).checked;
      cfg.speed=+$('speed').value;
      if($('trendTime'))cfg.trendTime=+$('trendTime').value;
      if(pro){cfg.threads=+$('threads').value;cfg.time=+$('seconds').value;}
      close();render();persist();break;
    case 'flip': s.flip=!s.flip;selected=null;board();persist();break;
    case 'hint': return search(true);
    case 'cancelHint': stop();render();break;
    case 'retry': paused=false;respond();break;
    case 'undo': return undo();
    case 'resign': return confirmBox('认输','认输后将判'+sideName(XQ.other(s.human))+'胜。本局仍可保存和复盘。','giveup','确认认输');
    case 'giveup':
      s.rec.result=resultCode({winner:XQ.other(s.human)});s.rec.reason='认输';s.discarded=false;
      close();compute();render();persist();break;
    case 'new': return isGame()?levels('new'):newStudy();
    case 'setup': return setup();
    case 'empty': return openStudy(newRecord());
    case 'fromNow': return openStudy(newRecord('局面研究',XQ.fen(pos)));
    case 'difficulty': case 'practice': return levels(op);
    case 'start': return launch();
    case 'review': return openStudy(s.rec,null,[],s.at);
    case 'branches': return branchForm();
    case 'branch': return chooseBranch(+id-1);
    case 'import': return importForm();
    case 'pick': return pick();
    case 'read': return read();
    case 'export': return exportForm();
    case 'write': return write();
    case 'copy': return copyText();
    case 'close': return close();
    case 'save': return saveForm();
    case 'saveCopy': case 'store': return saveRecord(op==='saveCopy');
    case 'note': return noteForm();
    case 'comment':{
      s.discarded=false;const t=$('comment').value.trim();
      if(t)s.rec.notes[s.at]=t;else delete s.rec.notes[s.at];
      close();render();persist();break;
    }
  }
}
doc.addEventListener('click',e=>{
  const target=e.target.closest('button[data-act]');
  if(!target||target.disabled)return;
  action(target.dataset.act).catch(error);
});
doc.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(draft){if(e.key==='Escape')diagramAction('discard');return;}
  if(popup.open){
    if(e.key==='Enter'&&$('title')){e.preventDefault();action('store').catch(error);}
    return;
  }
  const key=(e.metaKey||e.ctrlKey)?({s:'save',o:'import',n:'new',z:'undo'})[e.key.toLowerCase()]:
    ({ArrowLeft:'prev',ArrowRight:'next',Home:'first',End:'last',' ':'play',Escape:'cancelHint'})[e.key];
  if(key){
    e.preventDefault();
    if(key==='cancelHint'&&busy==='move')return;
    if(!byAct(key)?.disabled)action(key).catch(error);
  }
});
Score.samples.forEach((r,i)=>{if(Trend.samples[i].length===r.moves.length+1)r.wdl=Trend.samples[i];});
const trend=Trend.init({
  state:()=>({s,hist,cfg,notation,blocked:!!busy||computerTurn()||!!draft||popup.open}),
  seek,error,
  save:()=>{
    // A background search may complete after 'Save'. Only refresh the cache
    // for a saved line that still represents this exact position history.
    const item=s.id&&store.shelf.find(x=>x.id===s.id);
    if(item&&item.rec.fen===s.rec.fen&&item.rec.moves.join(' ')===s.rec.moves.join(' ')){
      if(s.rec.wdl)item.rec.wdl=clone(s.rec.wdl);
      else delete item.rec.wdl;
    }
    persist();
  }
});
Board.init(tap,canMove);
load();render();respond();
if(startupError)toast(startupError);
})();
