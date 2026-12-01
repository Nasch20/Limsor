import {makeStep,frameAt} from './motion-core.mjs';
const story=document.querySelector('.ls-animation'),canvas=document.querySelector('#scene'),ctx=canvas.getContext('2d',{alpha:false}),poster=document.querySelector('#poster'),status=document.querySelector('#sequenceStatus'),toggle=document.querySelector('#motionToggle'),buttons=[...document.querySelectorAll('[data-chapter]')],nextButton=document.querySelector('#nextStep'),resetButton=document.querySelector('#resetAnimation'),skipButton=document.querySelector('#skipAnimation'),hint=document.querySelector('.scroll-hint');
const titles=['Tout commence par un premier jour.','Le savoir se transmet, avant le départ.','Il part. Son expérience reste.','La relève avance, accompagnée.'];
const descriptions=['Un métier s’apprend. L’expérience se construit, jour après jour.','Limsor recueille les méthodes et les repères auprès de la personne qui les connaît.','Le relais est préparé. Les connaissances restent disponibles pour l’équipe.','Une nouvelle personne, accompagnée par les connaissances de celle qui l’a précédée.'];
const variant=innerWidth<701?640:1440;
const cache=new Map(),packs=new Map(),fetching=new Set(),decoding=new Set();
let manifest,config,stops=[],point=0,step=null,shown=-1,raf=0,lastTime=0,near=false,capacity=12,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,failed=false;
const packId=n=>Math.floor(n/manifest.packSize);
function wake(){if(!raf&&!document.hidden)raf=requestAnimationFrame(tick);}
function labels(){
 const index=step?step.index:Math.max(0,point-1);
 document.querySelector('#chapterTitle').textContent=titles[index];
 document.querySelector('#chapterDesc').textContent=descriptions[index];
 document.querySelector('#chapterNumber').textContent='0'+(index+1)+' / 04';
 poster.alt=titles[index];
 buttons.forEach((b,i)=>{b.disabled=!manifest;if(i===index)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
 resetButton.disabled=!manifest;
 nextButton.disabled=!!step||!manifest||point===4;
 nextButton.textContent=step?'Lecture en cours…':point===4?'Histoire terminée':'Lancer l’étape '+(point+1);
 hint.textContent=step?'Lecture automatique de cette étape':point===4?'Vous pouvez revoir une étape avec les boutons 1 à 4':'Cliquez sur Lancer l’étape '+(point+1);
 story.setAttribute('aria-busy',String(!!step&&!step.started));
}
function draw(n){
 if(n===shown||!cache.has(n))return;
 ctx.drawImage(cache.get(n),0,0,canvas.width,canvas.height);shown=n;canvas.classList.add('ready');
 document.querySelector('#progressBar').style.transform='scaleX('+(n/(manifest.count-1))+')';
}
function previewStep(){return step||makeStep(point,1,stops);}
function wanted(){
 const s=previewStep();
 if(!s)return [stops[point]];
 const index=step&&step.started?Math.floor(step.elapsed/step.duration*(step.frames.length-1)):0;
 return [...new Set([...(step?[]:[stops[point]]),...s.frames.slice(index,index+capacity)])];
}
async function decode(n){
 if(cache.has(n)||decoding.has(n)||!packs.has(packId(n)))return;
 decoding.add(n);
 try{
  const id=packId(n),offset=config.packs[id].offsets,k=n%manifest.packSize;
  const bitmap=await createImageBitmap(new Blob([packs.get(id).slice(offset[k],offset[k+1])],{type:'image/webp'}));
  if(wanted().includes(n)||n===shown)cache.set(n,bitmap);else bitmap.close();
 }catch{failed=true;}
 finally{decoding.delete(n);wake();}
}
async function download(id){
 fetching.add(id);
 try{
  let data;
  for(let attempt=0;attempt<2;attempt++){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
   try{
    const response=await fetch('assets/motion/'+variant+'/'+config.packs[id].file,{signal:controller.signal});
    if(!response.ok)throw Error('Pack unavailable');
    data=await response.arrayBuffer();
    if(data.byteLength!==config.packs[id].offsets.at(-1))throw Error('Incomplete pack');
    break;
   }catch(error){if(attempt===1)throw error;}finally{clearTimeout(timer);}
  }
  packs.set(id,data);
 }catch{failed=true;}
 finally{fetching.delete(id);wake();}
}
function required(s){return [...new Set(s.frames.map(packId))];}
function prepare(){
 const wishes=wanted(),keep=new Set([...wishes,shown]);
 for(const [n,bitmap] of cache)if(!keep.has(n)){bitmap.close();cache.delete(n);}
 for(const n of wishes){if(decoding.size>=3)break;decode(n);}
 const s=previewStep(),needed=[...new Set([packId(stops[point]),...wishes.map(packId),...(s?required(s):[])])];
 // Keep compressed packs bounded, while preserving the entire active step.
 let bytes=[...packs.values()].reduce((sum,b)=>sum+b.byteLength,0);
 for(const [id,data] of packs)if(bytes>56*1024*1024&&!needed.includes(id)){bytes-=data.byteLength;packs.delete(id);}
 if(!failed)for(const id of needed){if(fetching.size>=3)break;if(!packs.has(id)&&!fetching.has(id))download(id);}
}
function tick(time){
 raf=0;
 if(!manifest||!near||document.hidden){lastTime=0;return;}
 const dt=lastTime?Math.min(100,time-lastTime):0;lastTime=time;
 if(failed){
  step=null;status.textContent='Chargement interrompu. Réessayez ou passez l’animation.';labels();lastTime=0;return;
 }
 if(step){
  if(!step.started){
   const initial=step.frames.slice(0,Math.min(8,capacity));
   if(required(step).every(id=>packs.has(id))&&initial.every(n=>cache.has(n))){
    step.started=true;lastTime=time;status.textContent='';labels();
   }else status.textContent='Préparation de cette étape…';
  }else{
   const elapsed=Math.min(step.duration,step.elapsed+dt),n=frameAt(step,elapsed);
   if(cache.has(n)){
    step.elapsed=elapsed;draw(n);status.textContent='';
    if(elapsed===step.duration){point=step.point;step=null;labels();}
   }else status.textContent='Préparation de l’image suivante…';
  }
 }else draw(stops[point]);
 prepare();
 if(step)wake();else lastTime=0;
}
function go(direction){
 if(!manifest||step)return false;
 const candidate=makeStep(point,direction,stops);
 if(!candidate)return false;
 failed=false;near=true;lastTime=0;
 if(reduced){point=candidate.point;step=null;}else step=candidate;
 labels();wake();return true;
}
function leave(){
 if(step)point=step.point;
 step=null;lastTime=0;status.textContent='';labels();
 document.querySelector('#probleme').scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'});
}
nextButton.addEventListener('click',()=>go(1));
resetButton.addEventListener('click',()=>{
 if(!manifest)return;
 step=null;point=0;failed=false;lastTime=0;shown=-1;status.textContent='';
 canvas.classList.remove('ready');labels();near=true;wake();
});
skipButton.addEventListener('click',leave);
buttons.forEach((button,index)=>button.addEventListener('click',()=>{
 if(!manifest)return;
 step=null;lastTime=0;
 // Direct chapter selection never queues several animations.
 point=index;go(1);
}));
toggle.addEventListener('click',()=>{
 reduced=!reduced;
 if(step){point=step.point;step=null;}
 document.body.classList.toggle('reduced',reduced);
 toggle.setAttribute('aria-pressed',String(reduced));toggle.textContent=reduced?'Activer les animations':'Réduire les animations';
 labels();wake();
});
document.addEventListener('visibilitychange',()=>{lastTime=0;if(!document.hidden)wake();});
new IntersectionObserver(entries=>{document.body.classList.toggle('animation-active',entries.some(e=>e.isIntersecting));},{threshold:.15}).observe(story);
new IntersectionObserver(entries=>{near=entries.some(e=>e.isIntersecting);if(near)wake();else lastTime=0;},{rootMargin:'700px'}).observe(story);
fetch('assets/motion/manifest.json').then(r=>{if(!r.ok)throw Error();return r.json();}).then(m=>{
 manifest=m;config=m.variants[String(variant)];stops=[0,...m.chapters.slice(1).map(n=>n-1),m.count-1];
 canvas.width=config.width;canvas.height=config.height;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 capacity=Math.max(8,Math.floor(80*1024*1024/(config.width*config.height*4)));
 document.body.classList.toggle('reduced',reduced);toggle.setAttribute('aria-pressed',String(reduced));labels();wake();
}).catch(()=>{status.textContent='Animation indisponible. Vous pouvez continuer sur le site.';nextButton.disabled=true;});
