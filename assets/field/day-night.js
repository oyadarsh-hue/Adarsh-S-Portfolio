/* Day / night. Keep the host, its tab order and its native preference storage. */
(() => {
'use strict';
const root = document.documentElement;
const lowMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = x => Math.min(1,Math.max(0,x));
const blend = (a,b,f) => a+(b-a)*f;
function smooth(a,b,x) {
  const t = clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}
// Optical centres in the 288 by 124 reference plane. Times exclude the idle holds.
const evening = [[0,74],[165,75],[405,81],[660,87],[860,95],[1070,105],[1280,114],[1480,124],[1630,131],[1720,134],[1910,140],[2090,143],[2190,144],[2380,149],[2560,157],[2675,162],[2850,172],[3100,189],[3370,202],[3640,212],[3880,215]];
const morning = [[0,215],[270,211],[680,202],[950,194],[1270,180],[1570,168],[1760,158],[1970,149],[2180,145],[2400,144],[2680,143],[2950,139],[3130,133],[3310,125],[3540,113],[3700,106],[4050,87],[4420,77],[4730,74]];
function sample(keys,t) {
  for(let i=1;i<keys.length;i++){
    const [u,x]=keys[i-1], [v,y]=keys[i];
    if(t<=v) return blend(x,y,clamp((t-u)/(v-u)));
  }
  return keys.at(-1)[1];
}
function render(c,x) {
  const w=c.canvas.width, h=c.canvas.height;
  const night=smooth(96,135,x), corona=smooth(120,135,x)*(1-smooth(151,170,x));
  const crescent=smooth(153,184,x);
  const TAU=2*Math.PI;
  const rgb=(a,b,k=night)=>'rgb('+a.map((n,i)=>Math.round(blend(n,b[i],k))).join(',')+')';
  const stops=(g,a)=>{for(const [p,color] of a)g.addColorStop(p,color);return g};
  const line=(x1,y1,x2,y2,a)=>stops(c.createLinearGradient(x1,y1,x2,y2),a);
  const stroke=(path,fill,width)=>{c.lineWidth=width;c.strokeStyle=fill;c.stroke(path)};
  const paint=(path,color)=>{c.fillStyle=color;c.fill(path)};
  function capsule(cx,r,half) {
    const path=new Path2D();
    path.moveTo(cx-half,-r);path.lineTo(cx+half,-r);
    path.arc(cx+half,0,r,-Math.PI/2,Math.PI/2);
    path.lineTo(cx-half,r);path.arc(cx-half,0,r,Math.PI/2,Math.PI*1.5);
    path.closePath(); return path;
  }
  function disc(a,b,r){const p=new Path2D();p.arc(a,b,r,0,TAU);return p}
  function glow(a,b,rx,ry,color,opacity,rotation=0){
    if(opacity<=0)return;
    c.save();c.translate(a,b);c.rotate(rotation);c.scale(rx,ry);
    c.globalAlpha*=opacity;
    const g=stops(c.createRadialGradient(0,0,0,0,0,1),[[0,color],[1,'transparent']]);
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  function rays(cx,inner,outer,weight,col){
    const p=new Path2D();
    for(let i=0;i<8;i++){
      const a=i*TAU/8, sx=Math.sin(a),sy=Math.cos(a);
      p.moveTo(cx+sx*inner,sy*inner);p.lineTo(cx+sx*outer,sy*outer);
    }
    stroke(p,col,weight);
  }
  function moon(cx,r,d,fill,outline=false){
    // Intersection of the illuminated disc with its translating occluder.
    const a=-Math.PI/4,cut=Math.acos(d/(2*r)),p=new Path2D();
    p.arc(cx,0,r,a+cut,a+TAU-cut);
    p.arc(cx+d*Math.SQRT1_2,-d*Math.SQRT1_2,r,a+Math.PI+cut,a+Math.PI-cut,true);
    p.closePath();
    if(outline)stroke(p,fill,1.85);else paint(p,fill);
  }
  c.setTransform(w/288,0,0,h/124,0,h/2);c.clearRect(0,-62,288,124);
  c.lineCap='round';c.lineJoin='round';
  const rim=capsule(144,61,82),lens=capsule(x,54+night,13.5+night*2);
  // The substrate shows the blurred page through two opposing satin reflections.
  c.save();c.clip(rim);
  c.globalAlpha=.88+night*.055;
  paint(rim,line(130,-62,151,62,[
    [0,rgb([233,223,215],[38,33,35])],[.36,rgb([247,238,230],[18,16,18])],
    [.67,rgb([218,211,206],[30,26,28])],[1,rgb([243,233,224],[43,37,37])]]));
  c.globalAlpha=1;
  glow(28,27,117,56,'#fff3ea',.42-night*.25,.49);
  glow(231,0,93,38,'#fff7e9',.93*(1-night),-.4);
  glow(124,-59,120,29,'#fff4df',.25-night*.18,.12);
  glow(268,44,114,16,'#ffdebb',.24-night*.11,-.47);
  stroke(rim,'#3c272124',6);
  stroke(rim,'#39262130',3);
  // Soft contact shadow, strongest under the moving trailing edge.
  for(let i=9;i>=1;i--)stroke(capsule(x,54+i,14),'rgba(24,12,5,'+(.008*(10-i))+')',3);
  c.restore();
  stroke(rim,line(90,-69,193,69,[[0,'#fffdf5'],[.17,'#f8ede0c4'],[.4,'#817b7980'],[.69,'#4a424450'],[.89,'#f6e9dec4'],[1,'#fffdf9']]),1.5);
  const ink=rgb([53,46,42],[17,15,17]);
  // The inactive symbol recedes completely before the central eclipse.
  c.globalAlpha=.83*(1-smooth(88,112,x));moon(214,13,10.7,'#3d3531',true);
  c.globalAlpha=.89*smooth(172,204,x);stroke(disc(74,0,5.2),'#fff9ef',1.7);
  rays(74,9.8,12.5,1.65,'#fff9ef');c.globalAlpha=1;
  c.save();c.clip(lens);
  const glass=line(x-18,-54,x+16,55,[
    [0,rgb([184,175,170],[61,55,53])],[.26,rgb([222,215,210],[42,38,38])],
    [.54,rgb([204,195,190],[20,19,22])],[.82,rgb([230,218,207],[31,28,28])],
    [1,rgb([251,237,223],[69,61,57])]]);
  c.globalAlpha=.88;paint(lens,glass);c.globalAlpha=1;
  // Compressed and inverted reflections at the curved edge of the glass.
  glow(x-33,-45,36,11,'#fffcf8',.55,-.62);
  glow(x-52,25,48,11,'#fff',.16,1.16);
  glow(x+12,-35,61,16,'#fff8ee',.26,.24);
  glow(x+34,42,61,15,'#ffedd3',.34,-.49);
  const sweep=blend(68,-28,(x-74)/141);
  glow(x+sweep,4,97,11,'#ffebd8',.12,-.54);
  // Refract a diagonal strip through the lower facet as the lens meets the right rim.
  c.save();c.translate(x+41,40+(215-x)*.52);c.rotate(-.47);
  for(const [i,opacity] of [[0,.13],[7,.14],[14,.22]]){
    c.globalAlpha=opacity*night;c.beginPath();c.ellipse(0,i,73,18,0,0,TAU);
    c.fillStyle='#ffe8d6';c.fill();
  }
  c.restore();
  for(let i=12;i>=1;i--){
    c.globalAlpha=(13-i)/120;
    stroke(capsule(x,54+night-i,13.5+night*2),line(x-30,-53,x+28,54,[[0,'#2a211e'],[.27,'#756b65'],[.58,'#fff0df4d'],[1,'#fff7ec']]),2.8);
  }
  c.globalAlpha=1;
  glow(x-37,-47,17,5,'#fffaf2',.96,-.46);
  glow(x+39,47,24,6,'#fff1de',.86,.46*-1);
  glow(x+42,45,6,3,'#fff',1,-.6);
  c.restore();
  stroke(lens,line(x-46,-46,x+45,48,[[0,'#fffefa'],[.16,'#ebd9c8b8'],[.39,'#78686170'],[.55,'#281e1c70'],[.82,'#f0decbb3'],[1,'#fffff9']]),2.15-night*.8);
  stroke(capsule(x,51.8+night,13.5+night*2),line(x-19,-52,x+18,51,[[0,'#7b706968'],[.47,'#ffeddc0c'],[1,'#ffead565']]),1.9);
  const grow=smooth(98,135,x);
  const r=9.25+8.45*grow;
  const gold=rgb([61,53,47],[255,232,193],smooth(119,131,x));
  if(x<135){
    c.globalAlpha=1-smooth(129,135,x);
    rays(x,blend(14,17.3,grow),18.6+3*grow,2.9-grow*.8,gold);
    c.globalAlpha=1;
  }
  if(corona>0){
    glow(x,0,46,45,'#ffba62',.31*corona);
    for(let i=8;i>=1;i--)stroke(disc(x,0,r+i*.8),'rgba(255,195,112,'+(.011*corona*(9-i))+')',1.9);
  }
  if(x<174){
    c.globalAlpha=1-smooth(157,174,x);
    paint(disc(x,0,r),line(x-r,-r,x+r,r,[[0,ink],[.58,rgb([46,38,35],[30,25,24])],[1,ink]]));
    c.globalAlpha=corona;
    stroke(disc(x,0,r),line(x-12,-12,x+12,12,[[0,'#ffeac1'],[.45,'#fffdf5'],[1,'#ffe7bd']]),1.68);
    const a=blend(-2.4,.05,smooth(132,151,x));
    glow(x+r*Math.cos(a),r*Math.sin(a),12,12,'#ffd683',.9);
    glow(x+r*Math.cos(a),r*Math.sin(a),4.6,4.6,'#fff',1);
    c.globalAlpha=1;
  }
  if(crescent>0)moon(x,17.7,14.0*crescent,'#fffaf4');
}
function mount(button,menu){
  if(button.querySelector('.ec-glass'))return;
  const canvas=document.createElement('canvas');
  canvas.className='ec-glass';canvas.setAttribute('aria-hidden','true');
  const c=canvas.getContext('2d');
  if(!c)return;
  const isNight=()=> (menu?root.dataset.appearance:root.dataset.theme)==='dark';
  let dark=isNight(),x=dark?215:74,frame=0,clean=null;
  button.classList.add('ec-control');
  button.append(canvas);
  function describe(){
    button.setAttribute('aria-label',dark?'Switch to day mode':'Switch to night mode');
    button.setAttribute(button.getAttribute('role')==='switch'?'aria-checked':'aria-pressed',String(dark));
    button.title=(dark?'Day mode':'Night mode')+(menu?' · Hold for appearance settings':'');
  }
  // Leave the original layout box in the flow and anchor the optical surface to its right edge.
  const bar=button.closest('header');
  const getDate=()=>menu && bar?.querySelector('.topdate');
  const date=getDate();
  function measure(){
    const date=getDate();
    if(date)date.style.translate='none';
    const r=button.getBoundingClientRect();
    if(!r.width||!r.height)return;
    const h=Math.min(52,Math.max(38,r.height+10));
    let left=5, near=0;
    const limits=menu?bar.children:(bar||button.parentElement).querySelectorAll('a,button,summary,input,[role="button"]');
    for(const node of limits){
      if(node===button||node.contains(button)||button.contains(node))continue;
      const b=node.getBoundingClientRect();
      if(!b.width||b.left>=r.right-1||b.bottom<=r.top||b.top>=r.bottom||getComputedStyle(node).visibility==='hidden')continue;
      if(node===date){near=b.width;continue}
      let end=b.right;
      if(node.matches('.folio-brand,.studio-brand,.brand')&&node.children.length){
        const range=document.createRange();range.selectNodeContents(node);
        end=Math.min(end,Math.max(...Array.from(range.getClientRects(),rect=>rect.right)));
      }
      left=Math.max(left,end+6);
    }
    let room=r.right-left;
    if(near)room-=near+8;
    const playlist=menu&&bar.querySelector('#date');
    const width=playlist?Math.floor(r.width):Math.floor(Math.min(Math.max(2.42*h,r.width),Math.max(Math.min(r.width,52),room)));
    if(near){
      const dx=Math.min(0,r.right-width-8-date.getBoundingClientRect().right);
      if(dx<0)date.style.translate=dx+'px 0';
    }
    const height=Math.min(h,Math.max(26,width/2.31));
    const style=getComputedStyle(button);
    canvas.style.setProperty('right',(-parseFloat(style.borderRightWidth))+'px','important');
    canvas.style.setProperty('width',playlist?'calc(100% + 2px)':width+'px','important');
    canvas.style.setProperty('height',playlist?'auto':height.toFixed(2)+'px','important');
    if(playlist){
      canvas.style.aspectRatio='288 / 124';
      canvas.style.minHeight='26px';
      canvas.style.setProperty('max-height','48px','important');
    }
    const ratio=Math.max(2.4,Math.min(4,devicePixelRatio||1));
    const pixels=Math.round(width*ratio),rows=Math.round(height*ratio);
    if(pixels!==canvas.width||rows!==canvas.height){
      canvas.width=pixels;canvas.height=rows;render(c,x);
    }
  }
  function reflow(){requestAnimationFrame(measure)}
  measure();describe();
  if(menu){
    new MutationObserver(measure).observe(bar,{childList:true,characterData:true,subtree:true});
    addEventListener('load',reflow,{once:true});
  }
  addEventListener('resize',measure,{passive:true});
  addEventListener('hashchange',reflow);
  document.fonts?.ready.then(reflow);
  if(window.ResizeObserver){
    const watcher=new ResizeObserver(measure);
    for(const el of [button,bar,date,bar?.querySelector('.breadcrumbs,.brand,nav')])if(el)watcher.observe(el);
  }
  function finish(){
    if(clean)clean();
    cancelAnimationFrame(frame);frame=0;
  }
  function settle(){
    finish();dark=isNight();x=dark?215:74;describe();render(c,x);
  }
  function switchTheme(apply){
    const old=dark;
    finish();
    if(lowMotion.matches||document.hidden){apply();settle();return}
    measure();
    const next=!old, track=next?evening:morning;
    const start=x, end=next?215:74, from=track[0][1];
    const interrupted=Math.abs(start-from)>.2;
    const total=interrupted?Math.max(360,Math.abs(start-end)*12):track.at(-1)[0];
    const r=canvas.getBoundingClientRect();
    const ax=r.left+r.width/2, ay=r.top+r.height/2;
    const bx=ax>innerWidth*.5?0:innerWidth, by=ay>innerHeight*.5?0:innerHeight;
    const radius=Math.ceil(Math.hypot(bx-ax,by-ay));
    const spread=Math.min(200,Math.max(100,radius*.135));
    const wait=interrupted?0:next?794:1780;
    const travel=interrupted?Math.min(total,1000):next?1760:2080;
    const beam=document.createElement('div');
    beam.className='ec-beam';beam.setAttribute('aria-hidden','true');
    const vars={'ax':ax+'px','ay':ay+'px','bx':bx+'px','by':by+'px',
      'end':radius+spread*1.7+'px','spread':spread+'px','wait':wait+'ms','ms':travel+'ms'};
    for(const [k,v] of Object.entries(vars))root.style.setProperty('--ec-'+k,v);
    root.classList.add('ec-wave',next?'ec-dusk':'ec-dawn');
    let vt,closed=false,applied=false,timer,t0=performance.now();
    const change=()=>{
      if(applied)return;
      applied=true;apply();dark=isNight();describe();
    };
    const cleanup=()=>{
      if(closed)return;
      closed=true;clearTimeout(timer);vt?.skipTransition();beam.remove();
      root.classList.remove('ec-wave','ec-dusk','ec-dawn','ec-fallback');
      for(const key of Object.keys(vars))root.style.removeProperty('--ec-'+key);
      clean=null;
    };
    clean=cleanup;
    function tick(t){
      const elapsed=Math.max(0,t-t0);
      x=interrupted?blend(start,end,smooth(0,total,elapsed)):sample(track,elapsed);
      render(c,x);
      if(elapsed<total)frame=requestAnimationFrame(tick);else frame=0;
    }
    function fallback(){
      if(closed)return;
      change();root.classList.add('ec-fallback');
      root.style.setProperty('--ec-wait','0ms');
      root.style.setProperty('--ec-ms',(travel+wait)+'ms');
      if(!beam.isConnected)document.body.append(beam);
      timer=setTimeout(cleanup,wait+travel+90);
    }
    // WebKit can omit live named layers above a backdrop-filtered header.
    // Keep the actual canvas and the lighting field in the DOM there.
    const direct=CSS.supports('-webkit-touch-callout','none')||CSS.supports('-webkit-nbsp-mode','space');
    if(!direct && document.startViewTransition && CSS.supports('mask-image','radial-gradient(#000,transparent)')){
      try{
        vt=document.startViewTransition(()=>{change();if(!closed)document.body.append(beam)});
        vt.ready.then(()=>{if(!closed)t0=performance.now()},fallback);
        vt.finished.then(()=>{if(!closed&&!root.classList.contains('ec-fallback'))cleanup()},cleanup);
      }catch{fallback()}
    }else fallback();
    frame=requestAnimationFrame(tick);
  }
  new MutationObserver(()=>{
    if(dark!==isNight())settle();else describe();
  }).observe(root,{attributes:true,attributeFilter:[menu?'data-appearance':'data-theme']});
  lowMotion.addEventListener?.('change',settle);
  addEventListener('pagehide',settle);
  if(!menu){window.transitionTheme=switchTheme;return}
  button.setAttribute('role','button');
  button.setAttribute('aria-description','Hold or press Arrow Down for appearance settings.');
  let hold=0,held=false;
  function stop(){clearTimeout(hold)}
  function settings(){stop();if(!held){held=true;menu.open=!menu.open}}
  button.addEventListener('pointerdown',e=>{
    held=false;stop();if(e.button===0)hold=setTimeout(settings,550);
  });
  for(const ev of ['pointerup','pointerleave','pointercancel'])button.addEventListener(ev,stop);
  button.addEventListener('contextmenu',e=>{e.preventDefault();settings()});
  button.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'){e.preventDefault();menu.open=true;menu.querySelector('input:checked')?.focus()}
  });
  button.addEventListener('click',e=>{
    e.preventDefault();stop();
    if(held&&e.detail){held=false;return}
    held=false;menu.open=false;
    const radio=menu.querySelector('input[name="rr-color-choice"][value="'+(dark?'light':'dark')+'"]');
    if(radio)switchTheme(()=>{radio.checked=true;radio.dispatchEvent(new Event('change',{bubbles:true}))});
  });
}
const button=document.querySelector('#themeToggle,#themeButton,button#theme');
if(button){button.classList.add('day-night');mount(button,null)}
})();
