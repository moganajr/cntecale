/** Pointer gesture handling shared by virtual rooms. A click remains a click;
 * movement beyond the threshold becomes an explicit drag-and-drop gesture. */
export function bindRoomDrag(canvas,{sourceAt,targetAt,onStart,onMove,onDrop,onCancel}){
 let active=null,suppress=false;
 const cancel=()=>{if(active?.moved)onCancel?.();active=null;};
 canvas.addEventListener('pointerdown',e=>{suppress=false;if(e.button!==0||active)return;const source=sourceAt(e);if(source){active={source,x:e.clientX,y:e.clientY,id:e.pointerId,moved:false};canvas.setPointerCapture(e.pointerId);}});
 canvas.addEventListener('pointermove',e=>{if(!active||e.pointerId!==active.id)return;if(!active.moved&&Math.hypot(e.clientX-active.x,e.clientY-active.y)>=7){active.moved=true;onStart?.(active.source,e);}if(active.moved){onMove?.(active.source,e);e.preventDefault();}});
 canvas.addEventListener('pointerup',e=>{if(!active||e.pointerId!==active.id)return;const a=active;active=null;if(a.moved){suppress=true;onDrop?.(a.source,targetAt(e),e);}});
 canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('lostpointercapture',cancel);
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
