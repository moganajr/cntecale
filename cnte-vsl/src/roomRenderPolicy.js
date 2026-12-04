/** Display-only policy: never changes measurements, actions or examination time. */
export function renderProfile({width=1280,dpr=1,deviceMemory,hardwareConcurrency,standardPixelRatio=1.5}={}){
 const limited=width<=850||(deviceMemory>0&&deviceMemory<=4)||(hardwareConcurrency>0&&hardwareConcurrency<=4);
 const ratio=Math.min(limited?1:standardPixelRatio,Number.isFinite(dpr)&&dpr>0?dpr:1);
 return {limited,pixelRatio:ratio,fps:limited?30:60};
}

export function createRenderGate(){
 let last=-Infinity;
 return {allow(ms,{visible=true,limited=false}={}){
  if(!visible){last=-Infinity;return false}
  if(!limited){last=ms;return true}
  if(ms<last||ms-last>=1000/30-1){last=ms;return true}
  return false;
 }};
}

export function createRoomRenderPolicy(host,{standardPixelRatio=1.5}={}){
 let profile=renderProfile(),inView=true;
 const gate=createRenderGate();
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.target===host)inView=entry.isIntersecting;
 }):null;
 observer?.observe(host);
 window.addEventListener('pagehide',e=>{if(!e.persisted)observer?.disconnect()},{once:true});
 function resize(renderer,w,h){
  profile=renderProfile({width:window.innerWidth,dpr:window.devicePixelRatio,deviceMemory:navigator.deviceMemory,hardwareConcurrency:navigator.hardwareConcurrency,standardPixelRatio});
  if(renderer.getPixelRatio()!==profile.pixelRatio)renderer.setPixelRatio(profile.pixelRatio);
  renderer.setSize(w,h,false);
  renderer.domElement.dataset.renderQuality=profile.limited?'balanced':'standard';
 }
 return {resize,allowFrame:ms=>gate.allow(ms,{visible:!document.hidden&&inView,limited:profile.limited})};
}
