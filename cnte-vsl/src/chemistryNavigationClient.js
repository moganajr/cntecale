import {newChemistryWalker,stepChemistryWalker} from './chemistrySpatialView.js';
import {createDemonstrator} from './roomAvatar.js';

const keys={KeyW:'forward',KeyS:'back',KeyA:'left',KeyD:'right',ArrowLeft:'turnLeft',ArrowRight:'turnRight',ArrowUp:'lookUp',ArrowDown:'lookDown'};
export function createChemistryNavigation(T,scene,camera,host,canvas,{meniscusY,meniscusX=2,eyeLabel='Eye-level meniscus'}){
 const student=createDemonstrator(T,scene);student.root.visible=false;student.root.position.y=-.9;
 let walker=newChemistryWalker(),mode='overview',holding=false,contact=null;
 const keyboard=new Set(),touch=new Set();
 const controls=document.createElement('section');controls.className='chemistry-navigation';controls.setAttribute('aria-label','Laboratory camera and navigation');
 const views=document.createElement('div');views.className='chemistry-view-buttons';
 const walking=document.createElement('div');walking.className='chemistry-walk-buttons';walking.hidden=true;
 const status=document.createElement('p');status.id='navigationStatus';status.textContent='Overview · fixed apparatus view';
 const buttons=new Map();
 const button=(parent,label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b);return b};
 const mobileWalk=()=>mode==='first-person'||mode==='third-person';
 function choose(next){
  mode=next;keyboard.clear();touch.clear();walking.hidden=!mobileWalk();
  for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(id===mode));
  student.root.visible=mode==='third-person';
  if(next==='overview'||next==='balance'||next==='flask'){const x=next==='balance'?-2:next==='flask'?2:0;camera.position.set(x+3,3.2,next==='overview'?8:4);camera.lookAt(x,.7,0)}
  if(mobileWalk())canvas.focus({preventScroll:true});
  updateCamera();updateStatus();
 }
 for(const [id,label] of [['overview','Overview'],['balance','Balance'],['flask','Flask'],['eye-level',eyeLabel],['first-person','First-person'],['third-person','Third-person']]){
  const b=button(views,label,()=>choose(id));b.dataset.cameraView=id;b.setAttribute('aria-pressed',String(id===mode));buttons.set(id,b);
 }
 const active=k=>keyboard.has(k)||touch.has(k);
 const input=()=>({forward:Number(active('forward'))-Number(active('back')),strafe:Number(active('right'))-Number(active('left')),turn:Number(active('turnRight'))-Number(active('turnLeft')),look:Number(active('lookUp'))-Number(active('lookDown'))});
 for(const [key,label] of [['forward','Forward'],['back','Back'],['left','Left'],['right','Right'],['turnLeft','Turn left'],['turnRight','Turn right'],['lookUp','Look up'],['lookDown','Look down']]){
  const b=button(walking,label,e=>{if(e.detail===0){touch.add(key);walker=stepChemistryWalker(walker,input(),.05);touch.delete(key);updateCamera();updateStatus()}});
  b.dataset.walk=key;
  b.onpointerdown=e=>{touch.add(key);b.setPointerCapture(e.pointerId)};
  const release=()=>touch.delete(key);b.onpointerup=b.onpointercancel=b.onlostpointercapture=release;
 }
 button(walking,'Reset viewpoint',()=>{walker=newChemistryWalker();updateCamera();updateStatus()});
 const instructions=document.createElement('p');instructions.textContent='Focus the 3D view: W/A/S/D move, arrow keys turn or look. Touch controls support press and hold.';
 walking.append(instructions);controls.append(views,walking,status);host.after(controls);
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Interactive 3D laboratory. Use view controls and keyboard navigation.');
 canvas.addEventListener('pointerdown',()=>canvas.focus({preventScroll:true}));
 canvas.addEventListener('keydown',e=>{if(mobileWalk()&&keys[e.code]){e.preventDefault();keyboard.add(keys[e.code])}});
 canvas.addEventListener('keyup',e=>{if(keys[e.code]){e.preventDefault();keyboard.delete(keys[e.code])}});
 canvas.addEventListener('blur',()=>keyboard.clear());
 window.addEventListener('blur',()=>{keyboard.clear();touch.clear()});
 function updateCamera(){
  if(mode==='eye-level'){
   const y=meniscusY();camera.position.set(meniscusX,y,2.6);camera.lookAt(meniscusX,y,0);return;
  }
  if(!mobileWalk())return;
  const {x,z,yaw,pitch}=walker,fx=Math.sin(yaw),fz=-Math.cos(yaw),eye=.78;
  if(mode==='first-person'){camera.position.set(x,eye,z);camera.lookAt(x+fx,eye+Math.sin(pitch),z+fz)}
  else{camera.position.set(x-fx*1.8,eye+.65,z-fz*1.8);camera.lookAt(x+fx*.8,eye+Math.sin(pitch),z+fz*.8)}
  student.root.position.set(x,-.9,z);student.root.rotation.y=Math.PI-yaw;
 }
 function updateStatus(){
  const text=mobileWalk()?(mode==='first-person'?'First-person':'Third-person')+' · X '+walker.x.toFixed(2)+' / Z '+walker.z.toFixed(2):mode==='eye-level'?eyeLabel+' · visual alignment only':mode.charAt(0).toUpperCase()+mode.slice(1)+' · fixed apparatus view';
  if(status.textContent!==text)status.textContent=text;
 }
 return {tick(ms,dt){if(mobileWalk())walker=stepChemistryWalker(walker,input(),dt);updateCamera();updateStatus();if(mode==='third-person')student.pose(ms/1000,{walking:walker.walking,holding,contact:holding?contact:null,contactWeight:.75})},setHolding(value,point=null){holding=!!value;contact=holding&&point?point.clone():null}};
}
