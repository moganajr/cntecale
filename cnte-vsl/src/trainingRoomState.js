/** Three introductory, synthetic practicals. No clinical or real equipment specifications. */
export const TRAINING_SCENARIOS=Object.freeze({
 engineering:{title:'Engineering dimensional measurement',discipline:'Engineering',description:'Inspect two synthetic workpieces with a virtual dimension gauge.',steps:['Inspect the first workpiece','Match and record the first dimension','Match and record the second dimension']},
 medical:{title:'Medical equipment orientation',discipline:'Medical',description:'Identify the visible exterior sections of an inert training monitor. No patient data or clinical operation.',steps:['Identify the display','Identify the control panel','Identify the housing','Identify the support stand']},
 tvet:{title:'TVET component alignment',discipline:'TVET',description:'Move and orient a synthetic component until it fits the practice fixture.',steps:['Move the component','Align the component with the fixture','Confirm the fit']}
});
export const SAMPLE_SIZES=Object.freeze([32,64]);
export const MEDICAL_PARTS=Object.freeze(['display','controls','housing','stand']);
export const TRAINING_LABS=Object.freeze(Object.keys(TRAINING_SCENARIOS).map(s=>'training-'+s));
export const trainingScenarioForLab=lab=>TRAINING_LABS.includes(lab)?lab.slice(9):null;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const angle=n=>((n%360)+360)%360;
export function newTrainingRoom(scenario='engineering',examFormal=false){
 if(!Object.hasOwn(TRAINING_SCENARIOS,scenario))scenario='engineering';
 return {scenario,examFormal,sample:0,opening:80,inspected:false,measurements:[],identified:[],pose:{x:-1.1,z:.4,angle:45},moved:false,fit:false,events:[],records:[],...(scenario==='medical'?{}:{handling:newSharedHandling()})};
}
export function alignmentStatus(s){const distance=Math.hypot(s.pose.x-.75,s.pose.z+.25),rotation=Math.min(angle(s.pose.angle),360-angle(s.pose.angle));return {distance,rotation,aligned:distance<=.12&&rotation<=8};}
export function trainingAction(s,action){
 if(!action||typeof action.id!=='string')return 'Select a virtual object.';
 const id=action.id;let result='Action unavailable in this practical.';
 if(s.examFormal&&s.scenario==='engineering'&&s.measurements.length>=2&&id!=='handle')return 'All responses recorded.';
 if(id==='handle'&&s.scenario!=='medical'){
  const next=commitHandling(s.handling,action.item,action.target);if(next===s.handling)result='That equipment transfer is unavailable.';else{s.handling=next;result=next.held?'Training object collected.':'Training object placed.';}
 }else if(s.scenario==='engineering'){
  if(id==='inspect'){s.inspected=true;result='Virtual workpiece selected.';}
  if(id==='opening'&&Number.isFinite(action.value)){s.opening=clamp(Math.round(action.value),0,100);s.inspected=true;result='Virtual gauge updated.';}
  if(id==='record'){if(!s.inspected)result='Inspect the workpiece first.';else if(s.measurements.some(r=>r.sample===s.sample))result='This workpiece is already recorded.';else if(!s.examFormal&&Math.abs(s.opening-SAMPLE_SIZES[s.sample])>1)result='The virtual jaws do not match the workpiece. Adjust and try again.';else{const reading={sample:s.sample,reading:s.opening,units:'synthetic units'};s.measurements.push(reading);s.records.push(reading);result='Dimension recorded.';if(s.sample===0){s.sample=1;s.opening=80;s.inspected=false;}}}
 }else if(s.scenario==='medical'){
  if(id==='identify'&&MEDICAL_PARTS.includes(action.part)){const expected=MEDICAL_PARTS[s.identified.length];if(!expected)result='All responses recorded.';else if(!s.examFormal&&action.part!==expected)result='That is not the requested exterior section. Try again.';else{s.identified.push(action.part);s.records.push({part:action.part,...(s.examFormal?{requested:expected}:{}),kind:'exterior identification'});result='Exterior section identified.';}}
 }else if(s.scenario==='tvet'){
  if(id==='move'&&Number.isFinite(action.x)&&Number.isFinite(action.z)&&!s.fit){s.pose.x=clamp(action.x,-1.45,1.45);s.pose.z=clamp(action.z,-.65,.65);s.moved=true;result='Component position updated.';}
  if(id==='rotate'&&Number.isFinite(action.value)&&!s.fit){s.pose.angle=angle(action.value);s.moved=true;result='Component orientation updated.';}
  if(id==='fit'){if(s.fit)result='Virtual fit already confirmed.';else if(!s.examFormal&&(!alignmentStatus(s).aligned||!s.moved))result='The component is not aligned with its virtual fixture.';else{s.fit=true;s.records.push({kind:'virtual fit',pose:{...s.pose}});result='Virtual fit confirmed.';}}
 }
 s.events.push({id,result});if(s.events.length>150)s.events.shift();return result;
}
export function trainingProgress(s){if(s.scenario==='engineering')return [s.inspected||s.measurements.length>0,s.measurements.some(r=>r.sample===0&&Math.abs(r.reading-SAMPLE_SIZES[0])<=1),s.measurements.some(r=>r.sample===1&&Math.abs(r.reading-SAMPLE_SIZES[1])<=1)];if(s.scenario==='medical')return MEDICAL_PARTS.map((p,i)=>s.examFormal?s.identified[i]===p:s.identified.includes(p));return [s.moved,alignmentStatus(s).aligned,s.fit&&alignmentStatus(s).aligned&&s.moved];}
export function trainingReport(s){const checks=trainingProgress(s),score=Math.round(100*checks.filter(Boolean).length/checks.length);return {score,passed:checks.every(Boolean),rubric:Object.fromEntries(TRAINING_SCENARIOS[s.scenario].steps.map((step,i)=>[step,checks[i]]))};}
/** Bounded string transport for the existing classroom protocol. Validation is
 * shared between client and server; no arbitrary object properties are applied. */
export function parseTrainingAction(scenario,id){
 if(typeof id!=='string'||id.length>80)return null;
 if((scenario==='engineering'||scenario==='tvet')&&/^handle:(block|spool):(store|bench)$/.test(id)){const [,item,target]=id.split(':');return {id:'handle',item,target};}
 if(scenario==='engineering'){if(id==='inspect'||id==='record')return {id};if(/^opening:(100|[0-9]{1,2})$/.test(id))return {id:'opening',value:Number(id.slice(8))};}
 if(scenario==='medical'&&id.startsWith('identify:')&&MEDICAL_PARTS.includes(id.slice(9)))return {id:'identify',part:id.slice(9)};
 if(scenario==='tvet'){
  if(id==='fit')return {id};if(/^rotate:(?:[0-9]{1,3})$/.test(id)){const value=Number(id.slice(7));if(value<360)return {id:'rotate',value};}
  if(/^move:-?\d(?:\.\d{1,3})?:-?\d(?:\.\d{1,3})?$/.test(id)){const [,x,z]=id.split(':').map(Number);if(Math.abs(x)<=1.45&&Math.abs(z)<=.65)return {id:'move',x,z};}
 }
 return null;
}
export function encodeTrainingAction(scenario,a){
 if(!a)return null;let id=a.id;
 if(id==='opening'&&Number.isFinite(a.value))id='opening:'+clamp(Math.round(a.value),0,100);
 else if(id==='identify')id='identify:'+a.part;
 else if(id==='move'&&Number.isFinite(a.x)&&Number.isFinite(a.z))id='move:'+clamp(a.x,-1.45,1.45).toFixed(3)+':'+clamp(a.z,-.65,.65).toFixed(3);
 else if(id==='rotate'&&Number.isFinite(a.value))id='rotate:'+angle(Math.round(a.value));
 else if(id==='handle')id='handle:'+a.item+':'+a.target;
 return parseTrainingAction(scenario,id)?id:null;
}
/** Map pointer movement in asset-local coordinates to the existing synthetic
 * control range. Keeping the original grab point avoids jumping on drag start. */
export function projectTrainingDrag(id,initial,grab,point){
 if(!initial||!grab||!point||![grab.x,grab.z,point.x,point.z].every(Number.isFinite))return null;
 if(id==='opening'&&Number.isFinite(initial.opening))return {id:'opening',value:clamp(Math.round(initial.opening+(point.x-grab.x)/.018),0,100)};
 if(id==='move'&&initial.pose&&Number.isFinite(initial.pose.x)&&Number.isFinite(initial.pose.z))return {id:'move',x:clamp(initial.pose.x+(point.x-grab.x),-1.45,1.45),z:clamp(initial.pose.z+(point.z-grab.z),-.65,.65)};
 return null;
}

// Independent, non-assessed handling rehearsal for a generic training block.
export function newBlockTransfer(){return {location:'store',phase:'idle',target:null};}
export function advanceBlockTransfer(state,event,target){
 if(event==='select'&&state.phase==='idle'&&['store','bench'].includes(target)&&(state.location==='hand'||state.location===target))return {...state,phase:'approach',target};
 if(event==='arrive'&&state.phase==='approach')return {...state,phase:'reach'};
 if(event==='contact'&&state.phase==='reach')return {location:state.location==='hand'?state.target:'hand',phase:'idle',target:null};
 if(event==='cancel'&&state.phase!=='idle')return {...state,phase:'idle',target:null};
 return state;
}

export const HANDLING_ITEMS=Object.freeze(['block','spool']);
export function newHandlingInventory(){return {items:{block:'store',spool:'store'},held:null,phase:'idle',item:null,target:null};}
export function advanceHandling(state,event,item,target){
 if(event==='select'&&state.phase==='idle'&&HANDLING_ITEMS.includes(item)&&['store','bench'].includes(target)){
  if(state.held?state.held!==item:state.items[item]!==target)return state;
  return {...state,phase:'approach',item,target};
 }
 if(event==='arrive'&&state.phase==='approach')return {...state,phase:'reach'};
 if(event==='contact'&&state.phase==='reach'){
  const picked=state.held===null,location=picked?'hand':state.target;
  return {...state,items:{...state.items,[state.item]:location},held:picked?state.item:null,phase:'idle',item:null,target:null};
 }
 if(event==='cancel'&&state.phase!=='idle')return {...state,phase:'idle',item:null,target:null};
 return state;
}

// Only completed logical transfers travel over the classroom transport. The
// visual approach/reach animation is reconstructed by each connected viewer.
export function newSharedHandling(){return {items:{block:'store',spool:'store'},held:null,revision:0,last:null};}
export function commitHandling(state,item,target){
 if(!state||!HANDLING_ITEMS.includes(item)||!['store','bench'].includes(target))return state;
 const initial={...state,phase:'idle',item:null,target:null};const selected=advanceHandling(initial,'select',item,target);if(selected===initial)return state;
 const next=advanceHandling(advanceHandling(selected,'arrive'),'contact');
 return {items:next.items,held:next.held,revision:state.revision+1,last:{item,target}};
}
export function handlingReplay(previous,next,sameView){
 if(!sameView||!previous||!next||next.revision!==previous.revision+1||!next.last)return null;
 const expected=commitHandling(previous,next.last.item,next.last.target);
 return expected!==previous&&expected.held===next.held&&HANDLING_ITEMS.every(item=>expected.items[item]===next.items[item])?next.last:null;
}
