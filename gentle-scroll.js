(() => {
 const button=document.querySelector('#gentleScroll');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(pointer: fine)');
 let enabled=true,target=scrollY,raf=0,last=0,direction=0;
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;target=scrollY;direction=0;}
 function render(){button.setAttribute('aria-pressed',String(enabled));button.textContent='Défilement doux : '+(enabled?'activé':'désactivé');}
 function tick(now){const dt=last?Math.min(now-last,40):16;last=now;const delta=target-scrollY;if(Math.abs(delta)<3){scrollTo({top:target,behavior:'instant'});stop();return;}scrollTo({top:scrollY+delta*(1-Math.exp(-dt/65)),behavior:'instant'});raf=requestAnimationFrame(tick);}
 function nestedScroll(el,dy){for(let n=el instanceof Element?el:null;n&&n!==document.body;n=n.parentElement){if(n.matches('input,textarea,select,[contenteditable="true"],dialog'))return true;const style=getComputedStyle(n);if(/auto|scroll/.test(style.overflowY)&&n.scrollHeight>n.clientHeight+1&&((dy>0&&n.scrollTop<n.scrollHeight-n.clientHeight-1)||(dy<0&&n.scrollTop>0)))return true;}return false;}
 window.addEventListener('wheel',e=>{
  if(!enabled||reduced.matches||!fine.matches||e.defaultPrevented||!e.cancelable||e.ctrlKey||e.metaKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||nestedScroll(e.target,e.deltaY)||document.querySelector('dialog[open]'))return;
  const unit=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;
  const delta=Math.max(-190,Math.min(190,e.deltaY*unit*.65));if(!delta)return;
  const max=Math.max(0,document.documentElement.scrollHeight-innerHeight);
  if((delta<0&&scrollY<=0)||(delta>0&&scrollY>=max)){stop();return;}
  e.preventDefault();const sign=Math.sign(delta);if(!raf||sign!==direction)target=scrollY;direction=sign;
  target=Math.max(0,Math.min(max,scrollY+Math.max(-260,Math.min(260,target-scrollY+delta))));
  if(!raf)raf=requestAnimationFrame(tick);
 },{passive:false});
 button.addEventListener('click',()=>{enabled=!enabled;stop();render();});
 for(const event of ['pointerdown','touchstart','keydown','resize','blur'])window.addEventListener(event,stop,{passive:true});
 reduced.addEventListener('change',()=>{stop();if(reduced.matches){enabled=false;render();}});
 if(reduced.matches)enabled=false;render();
})();
