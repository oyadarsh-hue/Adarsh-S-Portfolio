(() => {'use strict';
const ECLIPSE_SCENE = '<span class="eclipse-scene" aria-hidden="true"><span class="eclipse-ribbon"></span><span class="eclipse-knob"></span><span class="eclipse-reflection"></span><span class="eclipse-icon eclipse-sun"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.25" fill="currentColor"/><path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3M4.7 4.7l2.1 2.1M17.2 17.2l2.1 2.1M4.7 19.3l2.1-2.1M17.2 6.8l2.1-2.1"/></svg></span><span class="eclipse-icon eclipse-moon"><svg viewBox="0 0 24 24"><path d="M20.9 14.4a9 9 0 01-11.3-11.3 9.2 9.2 0 1011.3 11.3z"/></svg></span><span class="eclipse-flare"></span></span>';
const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let flashTimer;
function draw(button){if(button.querySelector('.eclipse-scene'))return;button.classList.add('eclipse-control');button.insertAdjacentHTML('beforeend',ECLIPSE_SCENE);if(!document.querySelector('.eclipse-ambient')){const field=document.createElement('div');field.className='eclipse-ambient';field.setAttribute('aria-hidden','true');document.body.append(field);}}
function light(button,dark){root.dataset.eclipseMode=dark?'dark':'light';button.setAttribute('aria-label',dark?'Switch to day mode':'Switch to night mode');if(button.getAttribute('role')==='switch')button.setAttribute('aria-checked',String(dark));else button.setAttribute('aria-pressed',String(dark));button.title=dark?'Day mode':'Night mode';root.style.setProperty('--eclipse-x',dark?'75%':'25%');}
function flash(button){if(reduced.matches)return;const b=button.getBoundingClientRect();root.style.setProperty('--eclipse-screen-x',Math.round(b.left+b.width/2)+'px');root.style.setProperty('--eclipse-screen-y',Math.round(b.top+b.height/2)+'px');clearTimeout(flashTimer);root.classList.remove('eclipse-shifting');requestAnimationFrame(()=>{root.classList.add('eclipse-shifting');flashTimer=setTimeout(()=>root.classList.remove('eclipse-shifting'),1200)});}

const button=document.querySelector('#themeToggle,#themeButton,#theme');
if(!button)return;draw(button);button.classList.add('day-night');
function sizeOptics(button){const w=button.offsetWidth;if(!w)return;const r=button.getBoundingClientRect(),cx=(r.left+r.right)/2,left=cx-w/2,right=cx+w/2;let gap=Math.max(0,Math.min(left,innerWidth-right));for(const sib of button.parentElement?.children||[]){if(sib===button)continue;const b=sib.getBoundingClientRect();if(!b.width||!b.height||b.bottom<r.top||b.top>r.bottom)continue;if(b.right<=cx)gap=Math.min(gap,Math.max(0,left-b.right));else if(b.left>=cx)gap=Math.min(gap,Math.max(0,b.left-right));}const scale=Math.min(1.22,1+2*Math.max(1,gap-1)/w);button.style.setProperty('--eclipse-visual-scale',String(scale));}
sizeOptics(button);window.addEventListener('resize',()=>sizeOptics(button),{passive:true});
let previous=root.dataset.theme==='dark';
const sync=()=>{const dark=root.dataset.theme==='dark';if(dark!==previous){previous=dark;flash(button);}light(button,dark);};
sync();new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
window.transitionTheme=apply=>{apply();sync();};
})();
