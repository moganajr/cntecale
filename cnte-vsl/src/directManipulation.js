/** Pointer gesture handling shared by virtual rooms. A click remains a click;
 * movement beyond the threshold becomes an explicit drag-and-drop gesture. */
export function bindRoomDrag(canvas,{sourceAt,targetAt,onStart,onMove,onDrop,onCancel}){
 let active=null,suppress=false;
 const cancel=(e)=>{if(!active||e?.pointerId!=null&&e.pointerId!==active.id)return;const a=active;active=null;if(a.moved){suppress=true;onCancel?.();}};
 canvas.addEventListener('pointerdown',e=>{suppress=false;if(e.button!==0||active)return;const source=sourceAt(e);if(source){active={source,x:e.clientX,y:e.clientY,id:e.pointerId,moved:false};canvas.setPointerCapture(e.pointerId);}});
 canvas.addEventListener('pointermove',e=>{if(!active||e.pointerId!==active.id)return;if(!active.moved&&Math.hypot(e.clientX-active.x,e.clientY-active.y)>=7){active.moved=true;onStart?.(active.source,e,{clientX:active.x,clientY:active.y});}if(active.moved){onMove?.(active.source,e);e.preventDefault();}});
 canvas.addEventListener('pointerup',e=>{if(!active||e.pointerId!==active.id)return;const a=active;active=null;const moved=a.moved||Math.hypot(e.clientX-a.x,e.clientY-a.y)>=7;if(moved){suppress=true;onDrop?.(a.source,targetAt(e),e);}});
 canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('lostpointercapture',e=>{if(active?.id===e.pointerId&&(e.buttons&1)&&canvas.ownerDocument?.elementFromPoint(e.clientX,e.clientY)===canvas){canvas.setPointerCapture(e.pointerId);return;}cancel(e);});
 canvas.addEventListener('click',e=>{if(suppress){suppress=false;e.stopImmediatePropagation();e.preventDefault();}},true);
 return {get dragging(){return !!active?.moved;},cancel};
}
export function waterDropAction(state,vessel,target){
 if(!['beaker','cylinder'].includes(vessel)||state.held&&state.held!==vessel)return null;
 if(target?.startsWith('mark:'))target='cylinder';
 if(target==='cylinder'&&vessel==='beaker'&&state.cylinder==='bench')return 'pour';
 if(target==='water'&&vessel==='beaker')return 'water';
 if(['bench','sink','storage'].includes(target))return target;
 return null;
}
export function equipmentDropAction(state,item,target){if(!Object.hasOwn(state.items,item)||state.held&&state.held!==item)return null;return ['bench','store'].includes(target)?target:null;}

/** A translucent, non-interactive preview of the actual apparatus under the pointer.
 * Never moves the authoritative object or modifies experiment state. */
export function createApparatusPreview(T,scene){
 let ghost=null,materials=[],offset=null;
 function clear(){
  if(ghost)scene.remove(ghost);
  for(const m of materials)m.dispose();
  ghost=null;materials=[];offset=null;
 }
 function begin(source){
  clear();if(!source)return;
  source.updateWorldMatrix(true,true);
  ghost=source.clone(true);
  source.getWorldPosition(ghost.position);
  source.getWorldQuaternion(ghost.quaternion);
  source.getWorldScale(ghost.scale);
  const bounds=new T.Box3().setFromObject(source);
  offset=ghost.position.clone().sub(bounds.getCenter(new T.Vector3()));
  ghost.traverse(o=>{
   o.userData={};o.raycast=()=>{};o.castShadow=false;o.receiveShadow=false;
   if(!o.isMesh)return;
   const original=Array.isArray(o.material)?o.material:[o.material];
   const copies=original.map(m=>{const copy=m.clone();copy.transparent=true;copy.opacity=.38;copy.depthWrite=false;materials.push(copy);return copy;});
   o.material=Array.isArray(o.material)?copies:copies[0];
  });
  ghost.visible=false;scene.add(ghost);
 }
 function move(point,valid){
  if(!ghost)return;
  ghost.visible=!!point;if(!point)return;
  ghost.position.copy(point).add(offset);
  for(const m of materials){m.opacity=valid===null?.45:valid?.56:.25;if(m.emissive)m.emissive.set(valid===null?0x000000:valid?0x12602e:0x572128);}
 }
 return {begin,move,clear};
}

/** Workbench transfers preserve the existing gear simulation's assembly constraints.
 * Precision alignment remains a distinct operation once a loose part is placed. */
export function gearDropAction(state,item,target){
 if(!state.safe||state.running||state.alignment)return null;
 const destination=equipmentDropAction(state,item,target);
 if(!destination||state.items[item]===destination)return null;
 if(item==='driver'&&state.items.crank==='bench'&&state.held!==item)return null;
 if(destination==='bench'){
  if(item==='crank'&&state.items.driver!=='bench')return null;
  if(item==='driven'&&state.items.spare==='bench')return null;
  if(item==='spare'&&(!state.diagnosed||state.items.driven!=='store'))return null;
 }
 return destination;
}

/** Accumulates forward angular pointer travel in quarter-turn increments.
 * Reverse travel unwinds progress; ambiguous jumps don't count as revolutions. */
export function createQuarterTurnGesture(){
 let previous=null,travel=0;
 return {
  reset(angle=null){previous=Number.isFinite(angle)?angle:null;travel=0;},
  move(angle){
   if(!Number.isFinite(angle)){previous=null;travel=0;return 0;}
   if(previous===null){previous=angle;return 0;}
   const delta=Math.atan2(Math.sin(angle-previous),Math.cos(angle-previous));previous=angle;
   if(Math.abs(delta)>Math.PI*2/3){travel=0;return 0;}
   travel=Math.max(0,travel+delta);
   if(travel+1e-8<Math.PI/2)return 0;
   travel=Math.max(0,travel-Math.PI/2);return 1;
  },
  get progress(){return travel/(Math.PI/2);}
 };
}

/** Long press on a virtual station. A short click retains the existing click action.
 * A started hold always ends on release, cancellation, or loss of pointer capture. */
export function bindStationHold(canvas,{actionAt,onStart,onEnd,delay=250,schedule=setTimeout,unschedule=clearTimeout}){
 let active=null,suppress=false;
 function end(e){
  if(!active||e?.pointerId!=null&&e.pointerId!==active.id)return;
  const a=active;active=null;unschedule(a.timer);
  if(a.started){suppress=true;onEnd(a.action);}
 }
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||active)return;suppress=false;const action=actionAt(e);if(!action)return;
  const a=active={id:e.pointerId,x:e.clientX,y:e.clientY,action,started:false,timer:null};
  canvas.setPointerCapture(e.pointerId);
  a.timer=schedule(()=>{if(active!==a)return;a.started=onStart(a.action)!==false;},delay);
 });
 canvas.addEventListener('pointermove',e=>{if(active&&!active.started&&active.id===e.pointerId&&Math.hypot(e.clientX-active.x,e.clientY-active.y)>12){suppress=true;end(e);}});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,end);
 canvas.addEventListener('click',e=>{if(suppress){suppress=false;e.stopImmediatePropagation();e.preventDefault();}},true);
 return {cancel:()=>end(),get holding(){return !!active?.started;}};
}

/** Only currently compatible water-only stations accept hold-to-transfer gestures. */
export function waterHoldAction(s,target){
 if(target==='water'&&s.held==='beaker'&&s.beakerMl<100)return 'water';
 if(target==='sink'&&s.held&&s[s.held+'Ml']>0)return 'sink';
 if((target==='cylinder'||target?.startsWith('mark:'))&&s.held==='beaker'&&s.beakerMl>0&&s.cylinder==='bench'&&s.cylinderMl<100)return 'pour';
 return null;
}

/** Bounded instrument dial with discrete detents. Drag displacement is relative
 * to the starting setting; no wraparound or unbounded values. */
export function dialDetent(values,current,deltaPixels,pixelsPerStep=35){
 if(!Array.isArray(values)||!values.length||!values.includes(current)||!Number.isFinite(deltaPixels)||!Number.isFinite(pixelsPerStep)||pixelsPerStep<=0)return current;
 const index=Math.max(0,Math.min(values.length-1,values.indexOf(current)+Math.round(deltaPixels/pixelsPerStep)));
 return values[index];
}

/** Routing for the clean-water training model; the model remains authoritative. */
export function irrigationDropAction(state,item,target){
 if(!state.safe||state.flow)return null;
 const destination=equipmentDropAction(state,item,target);
 if(!destination||state.items[item]===destination)return null;
 if(item==='spare'&&!state.faultMode)return null;
 if(item==='insert'&&state.items.insert==='bench'&&state.faultMode&&!state.diagnosed)return null;
 if(destination==='bench'&&item==='spare'&&(!state.diagnosed||state.items.insert!=='store'))return null;
 if(destination==='bench'&&item==='insert'&&state.items.spare==='bench')return null;
 return destination;
}

/** Routes only the existing introductory chemistry model's virtual objects.
 * Preparation, quantities and assessment remain in the experiment engine. */
export function titrationDropAction(s,item,target){
 if(!s.ppe||s.held&&s.held!==item||!['flask','burette','sample','reference','indicator'].includes(item))return null;
 if(!['store','bench','held'].includes(s[item]))return null;
 if(item==='flask'&&s.sampleMl||item==='burette'&&s.filled)return null;
 if(target?.startsWith('read:')||target==='valve')target='burette';
 if(target==='store'&&s[item]!=='store')return 'store';
 if(target==='bench'&&['flask','burette'].includes(item)&&s[item]!=='bench')return 'bench';
 if(target==='flask'&&s.flask==='bench'&&(item==='sample'&&!s.sampleMl||item==='indicator'&&s.sampleMl&&!s.indicatorAdded))return 'flask';
 if(target==='burette'&&s.burette==='bench'&&item==='reference'&&!s.filled)return 'burette';
 return null;
}
export const canHoldTitrationValve=s=>!!(s.ppe&&s.filled&&s.inspected&&s.indicatorAdded&&s.sampleMl&&!s.held&&!s.records.length&&s.delivered<50);

/** Mouse routing for the two existing prepared plant-slide illustrations. */
export function plantDropAction(s,item,target){
 if(!s.ppe||s.held&&s.held!==item)return null;
 if(item==='scope')return (s.scope==='store'||s.scope==='held')&&target==='bench'?'bench':s.scope==='held'&&target==='store'?'store':null;
 if(!['onion','leaf'].includes(item)||!['store','held','stage'].includes(s.slides[item]))return null;
 if(target==='stage'&&s.scope==='bench'&&!s.slide&&s.slides[item]!=='stage')return 'stage';
 if(target==='store'&&s.slides[item]!=='store')return 'store';
 return null;
}
