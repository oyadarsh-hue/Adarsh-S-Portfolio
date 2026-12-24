(() => {'use strict';
const ECLIPSE_SCENE = '<span class="eclipse-scene" aria-hidden="true"><span class="eclipse-ribbon"></span><span class="eclipse-knob"></span><span class="eclipse-reflection"></span><span class="eclipse-icon eclipse-sun"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.25" fill="currentColor"/><path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3M4.7 4.7l2.1 2.1M17.2 17.2l2.1 2.1M4.7 19.3l2.1-2.1M17.2 6.8l2.1-2.1"/></svg></span><span class="eclipse-icon eclipse-moon"><svg viewBox="0 0 24 24"><path d="M20.9 14.4a9 9 0 01-11.3-11.3 9.2 9.2 0 1011.3 11.3z"/></svg></span><span class="eclipse-flare"></span></span>';
const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let flashTimer;
function draw(button){if(button.querySelector('.eclipse-scene'))return;button.classList.add('eclipse-control');button.insertAdjacentHTML('beforeend',ECLIPSE_SCENE);if(!document.querySelector('.eclipse-ambient')){const field=document.createElement('div');field.className='eclipse-ambient';field.setAttribute('aria-hidden','true');document.body.append(field);}}
function light(button,dark){root.dataset.eclipseMode=dark?'dark':'light';button.setAttribute('aria-label',dark?'Switch to day mode':'Switch to night mode');if(button.getAttribute('role')==='switch')button.setAttribute('aria-checked',String(dark));else button.setAttribute('aria-pressed',String(dark));button.title=dark?'Day mode':'Night mode';root.style.setProperty('--eclipse-x',dark?'75%':'25%');}
function flash(button){if(reduced.matches)return;const b=button.getBoundingClientRect();root.style.setProperty('--eclipse-screen-x',Math.round(b.left+b.width/2)+'px');root.style.setProperty('--eclipse-screen-y',Math.round(b.top+b.height/2)+'px');const x=b.left+b.width/2,y=b.top+b.height/2;root.style.setProperty('--eclipse-max-radius',Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+220)+'px');clearTimeout(flashTimer);root.classList.remove('eclipse-shifting');requestAnimationFrame(()=>{root.classList.add('eclipse-shifting');flashTimer=setTimeout(()=>root.classList.remove('eclipse-shifting'),1600)});}

const button=document.querySelector('#themeToggle,#themeButton,#theme');
if(!button)return;draw(button);button.classList.add('day-night');
function sizeOptics(button){button.style.removeProperty('--eclipse-native-width');button.style.removeProperty('--eclipse-expand-left');button.style.removeProperty('--eclipse-native-margin');button.classList.remove('eclipse-control');const w=button.offsetWidth,r=button.getBoundingClientRect(),m=parseFloat(getComputedStyle(button).marginLeft)||0;button.classList.add('eclipse-control');if(!w)return;let gap=r.left;for(const sib of button.parentElement?.children||[]){if(sib===button)continue;const b=sib.getBoundingClientRect();if(!b.width||!b.height||b.bottom<r.top||b.top>r.bottom||b.right>r.left)continue;gap=Math.min(gap,r.left-b.right);}const extra=Math.max(0,Math.floor(Math.min(w*.42, gap-7)));button.style.setProperty('--eclipse-native-width',w+'px');button.style.setProperty('--eclipse-native-margin',m+'px');button.style.setProperty('--eclipse-expand-left',extra+'px');}
sizeOptics(button);window.addEventListener('resize',()=>sizeOptics(button),{passive:true});
let previous=root.dataset.theme==='dark';
const sync=()=>{const dark=root.dataset.theme==='dark';if(dark!==previous){previous=dark;flash(button);}light(button,dark);};
sync();new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
window.transitionTheme=apply=>{apply();sync();};
})();
