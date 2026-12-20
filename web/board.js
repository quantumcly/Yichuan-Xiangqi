// All geometry, including the hit grid, uses the same coordinate space.
const Board = (() => {
  const host = document.getElementById('board');
  const glyph = {R:'車',N:'馬',B:'相',A:'仕',K:'帥',C:'炮',P:'兵',r:'車',n:'馬',b:'象',a:'士',k:'將',c:'砲',p:'卒'};
  let flip = false, lastState, drag;
  const point = i => {
    const k = flip ? 89 - i : i;
    return [70 + k%9 * 100, 82 + Math.floor(k/9) * 100];
  };
  const tr = i => 'translate('+point(i).join(' ')+')';
  const corners = (x,y,r,l) => [-1,1].flatMap(a=>[-1,1].map(b=>
    'M'+(x+a*(r-l))+' '+(y+b*r)+'h'+a*l+'v'+(-b*l))).join('');
  const byId = id => document.getElementById(id);

  // Low-frequency warping over several layers of fine, longitudinal fibres.
  function maple() {
    let seed = 555;
    function random(){ seed = (seed*16807)%2147483647; return seed/2147483647; }
    const canvas=document.createElement('canvas');
    const w=canvas.width=1180, h=canvas.height=1536;
    const c=canvas.getContext('2d'), img=c.createImageData(w,h);
    const values=Float32Array.from({length:16384},()=>random()-.5);
    function noise(x,y) {
      const j=Math.floor(y),i=Math.floor(x),k=(i+j*79)&16383;
      const u=x-i,v=y-j;
      return (values[k]*(1-u)+values[(k+1)&16383]*u)*(1-v)+(values[(k+79)&16383]*(1-u)+values[(k+80)&16383]*u)*v;
    }
    for (let y=0, index=0; y<h; y++) for (let x=0;x<w;x++) {
      const u=x/w-.5, v=y/h-.5;
      const bend=y+noise(x/360,y/245)*28+noise(x/170,y/85)*5;
      const g=noise(x/410,bend/125)*15 +noise(x/230,bend/16)*9 +noise(x/115,bend/3.6)*13 +
        noise(x/43,bend/1.4)*11 + (random()-.5)*9 - 40*(u*u+v*v) - 7*v;
      img.data[index++]=238+g*.69;
      img.data[index++]=187+g;
      img.data[index++]=120+g*1.12;
      img.data[index++]=255;
    }
    c.putImageData(img,0,0);
    canvas.className='grain'; host.append(canvas);
  }

  function lines() {
    let d = '', marks = '';
    for (let y=0;y<10;y++) d+='M70 '+(82+100*y)+'h800';
    for (let x=0;x<9;x++) {
      const a=70+x*100;
      d+='M'+a+' 82v400m0 100v400';
      if(!x||x===8) d+='M'+a+' 482v100';
      for (const y of (x%2? x===1||x===7?[2,7]:[]:[3,6])) {
        for(const i of [-1,1]) for(const j of [-1,1]){
          if (x+i<0||x+i>8) continue;
          marks+='M'+(a+19*i)+' '+(82+100*y+6*j)+'h'+(-13*i)+'v'+13*j;
        }
      }
    }
    d+='M370 82l200 200m0 -200l-200 200 M370 782l200 200m0 -200l-200 200';
    const deco = [-1,1].flatMap(a=>[-1,1].map(b=>
      '<path transform="translate('+(470-400*a)+' '+(532-450*b)+') scale('+a+' '+b+')" d="M-8 50h-8V-16h66v8M-8 30h-17v-55h55v17"/>')).join('');
    return `<g stroke="#67370f" fill="none"><path stroke="#ffe3a6" stroke-width="3" transform="translate(0 1)" opacity=".6" d="${d+marks}"/>
      <path d="${d}" stroke-width="2.2"/><path d="${marks}" stroke-width="3.1"/>
      <rect x="61" y="73" width="818" height="918" stroke-width="4.5"/>
      <g stroke-width="2">${deco}</g></g>
      <g class="river" fill="#61300e" text-anchor="middle">
        <text x="262" y="554">楚　河</text><text x="678" y="554">漢　界</text>
      </g>`;
  }
  const defs = `<defs>
    <radialGradient id="face" cx=".39" cy=".32" r=".69">
      <stop stop-color="#fff3cd"/><stop offset=".76" stop-color="#f8d99d"/>
      <stop offset=".94" stop-color="#e5ae67"/><stop offset="1" stop-color="#ffe1a4"/>
    </radialGradient>
    <linearGradient id="bezel" x2=".22" y2="1"><stop stop-color="#fffae0"/><stop offset=".27" stop-color="#ffebb5"/><stop offset=".82" stop-color="#e6ad60"/><stop offset="1" stop-color="#ca843e"/></linearGradient>
    <linearGradient id="rim"><stop stop-color="#804016"/><stop offset=".14" stop-color="#cb873c"/><stop offset=".38" stop-color="#efa954"/><stop offset=".74" stop-color="#b46e2c"/><stop offset="1" stop-color="#85491c"/></linearGradient>
    <radialGradient id="shade"><stop offset=".75" stop-color="#341601" stop-opacity=".61"/><stop offset="1" stop-color="#3f1a03" stop-opacity="0"/></radialGradient>
    <g id="round">
      <ellipse cy="7" cx="2" rx="53" ry="51" fill="url(#shade)"/>
      <circle cy="4" r="43.7" fill="url(#rim)" stroke="#7a3c15" stroke-width="1.8"/>
      <circle r="43.6" fill="url(#bezel)" stroke="#925320" stroke-width="1.4"/>
      <circle r="40.9" stroke="#fff6cf" fill="none" stroke-width="1.5"/>
      <circle r="37.2" fill="url(#face)" stroke="#af773d" stroke-width="2.2"/>
      <circle r="36.8" fill="none" stroke="#ffedbe" stroke-width="1" cy="1.2"/>
    </g>
    <marker id="arrow" orient="auto" markerWidth="4" markerHeight="4" refX="3" refY="2"><path d="M0 0L3.6 2 0 4 .75 2Z" fill="#076655"/></marker>
    </defs>`;
  function piece(a,i,from) {
    const isRed=XQ.color(a)==='w', color=isRed?'#b12518':'#292019';
    const mark=(lastState.classic?glyph:XQ.glyph)[a];
    let animation='';
    if(from!=null && from!==i && lastState.motion) {
      const [x,y]=point(from), [u,v]=point(i);
      animation=`<animateTransform attributeName="transform" type="translate" from="${x-u} ${y-v}" to="0 0" dur=".17s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".19 .58 .35 1"/>`;
    }
    return `<g transform="${tr(i)}" data-at="${i}" class="stone" aria-label="${isRed?'红':'黑'}${XQ.glyph[a]} ${XQ.coord(i)}" >
      <g>${animation}<use href="#round"/>
      <circle r="34.4" stroke="${color}" stroke-width="2.4" fill="none"/>
      <circle r="39.9" stroke="${color}" stroke-width="1.4" opacity=".85" fill="none"/>
      <text text-anchor="middle" fill="${color}" stroke="${color}" y="17.4">${mark}</text></g></g>`;
  }
  function paint(s,anim) {
    lastState=s; flip=s.flip;
    const {pos,selected,legal,last,hint}=s;
    let under='',stones='',over='',animated='';
    let from,to;
    if (anim) { from=XQ.idx(anim.slice(0,2));to=XQ.idx(anim.slice(2)); }
    if(last){
      const a=XQ.idx(last.slice(0,2)), b=XQ.idx(last.slice(2));
      under+=`<g transform="${tr(a)}"><circle r="24" fill="#a52b16" opacity=".13"/><circle r="14" fill="none" stroke="#a52b16" stroke-width="3.5"/><circle r="5.5" fill="#a52b16"/></g>`;
      over+=`<path d="${corners(...point(b),44,16)}" stroke="#a52b16" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    }
    const checked=!s.editing&&XQ.check(pos)?pos.board.indexOf(pos.side==='w'?'K':'k'):-1;
    for (let i=0;i<90;i++) {
      const a=pos.board[i];
      if(a) {
        if(i===to) animated=piece(a,i,from);
        else stones+=piece(a,i);
      }
      if(i===selected || i===checked) {
        const tone=i===selected?'#097663':'#cd2211';
        under+=`<circle transform="${tr(i)}" r="49" fill="${tone}"/>`;
        over+=`<circle transform="${tr(i)}" r="46" fill="none" stroke="${tone}" stroke-width="5"/>`;
      }
      if (s.guides&&selected!=null&&legal.includes(XQ.coord(selected)+XQ.coord(i))) {
        over+=`<circle transform="${tr(i)}" r="${a?45:12}" stroke="${a?'#007461':'#f7e4aa'}" stroke-width="${a?6:2.5}" fill="${a?'none':'#0a6855'}"/>`;
      }
    }
    if(hint) {
      const [x,y]=point(XQ.idx(hint.slice(0,2))),[a,b]=point(XQ.idx(hint.slice(2)));
      const d=Math.hypot(a-x,b-y),u=(a-x)/d,v=(b-y)/d;
      over+=`<path d="M${x+u*36} ${y+v*36} L${a-u*18} ${b-v*18}" stroke="#076655" stroke-linecap="round" opacity=".92" stroke-width="12" marker-end="url(#arrow)"/>`;
    }
    byId('axis').innerHTML=s.numbers?Array.from({length:9},(_,i)=>{
      const x=70+i*100, r='九八七六五四三二一'[i];
      return `<text x="${x}" y="31">${flip?'一二三四五六七八九'[i]:i+1}</text><text x="${x}" y="1049">${flip?9-i:r}</text>`;
    }).join(''):'';
    byId('figures').innerHTML=under+stones+animated+over;
  }
  function position(e) {
    const r=host.getBoundingClientRect(), x=940*(e.clientX-r.left)/r.width, y=1064*(e.clientY-r.top)/r.height;
    const a=Math.round((x-70)/100),b=Math.round((y-82)/100);
    const i=a<0||b<0||a>8||b>9?null:flip?89-b*9-a:b*9+a;
    return {x,y,i};
  }
  function init(onTap,canDrag) {
    maple();
    host.insertAdjacentHTML('beforeend',`<svg viewBox="0 0 940 1064" id="surface" xmlns="http://www.w3.org/2000/svg">${defs}${lines()}<g id="axis" text-anchor="middle"></g><g id="figures"></g></svg>`);
    host.addEventListener('pointerdown',e=>{
      if (e.button!==0||!e.isPrimary) return;
      const {x,y,i}=position(e);
      drag={x,y,i,draggable:i!=null&&canDrag(i)};
      if(e.isTrusted)host.setPointerCapture(e.pointerId);
    });
    host.addEventListener('pointermove',e=>{
      const {x,y,i}=position(e);
      host.style.cursor=i!=null&&(lastState.editing||lastState.pos.board[i]||lastState.selected!=null)?'pointer':'default';
      if(!e.isPrimary||!drag?.draggable) return;
      if(!drag.el && Math.hypot(x-drag.x,y-drag.y)>12) {
        if(lastState.selected!==drag.i) onTap(drag.i);
        drag.el=host.querySelector('[data-at="'+drag.i+'"]');
        byId('figures').append(drag.el);
      }
      if(drag.el) drag.el.setAttribute('transform',`translate(${x} ${y})`);
    });
    host.addEventListener('pointerup',e=>{
      if (!drag||!e.isPrimary) return;
      const {i}=position(e), started=drag;
      drag=null;
      if(started.el) paint(lastState);
      if(i!=null && (started.i===i || started.el)) onTap(i,!!started.el);
    });
    host.addEventListener('pointercancel',()=>{drag=null;paint(lastState);});
  }
  return {init,paint};
})();
