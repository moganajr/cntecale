import {randomInt,randomUUID} from 'node:crypto';

// Server-only domain engine. Authentication, durable storage and timers belong to
// the hosting service. Callers must resolve faculty/student identity themselves.
export const PRACTICAL_MODES=Object.freeze({
 guided:Object.freeze({guidance:'full',correction:true,timed:false}),
 independent:Object.freeze({guidance:'optional',correction:true,timed:false}),
 examination:Object.freeze({guidance:'restricted',correction:false,timed:true})
});
export const DEFAULT_RUBRIC=Object.freeze([
 Object.freeze({id:'accuracy',label:'Scientific accuracy',weight:30}),
 Object.freeze({id:'procedure',label:'Procedural competency',weight:25}),
 Object.freeze({id:'equipment',label:'Equipment handling',weight:15}),
 Object.freeze({id:'safety',label:'Laboratory safety',weight:15}),
 Object.freeze({id:'records',label:'Experimental records and interpretation',weight:15})
]);
const copy=value=>structuredClone(value);
function text(value,label,max=120){if(typeof value!=='string'||!value.trim()||value.length>max)throw Error('Invalid '+label);return value.trim()}
function integer(value,label,min,max){if(!Number.isSafeInteger(value)||value<min||value>max)throw Error('Invalid '+label);return value}
function rubric(value){
 if(value==null)return null;
 if(!Array.isArray(value)||!value.length||value.length>30)throw Error('Invalid rubric');
 const rows=value.map(r=>({id:text(r.id,'criterion ID'),label:text(r.label,'criterion label'),weight:integer(r.weight,'criterion weight',1,100)}));
 if(new Set(rows.map(r=>r.id)).size!==rows.length||rows.reduce((sum,r)=>sum+r.weight,0)!==100)throw Error('Rubric requires unique criteria totaling 100');
 return rows;
}
export function createPracticalExamEngine({adapters,clock=Date.now,choose=randomInt,id=randomUUID,restored=null}={}){
 if(!adapters||typeof adapters!=='object')throw Error('Laboratory adapters required');
 const configs=new Map(),attempts=new Map();
 let revision=0;
 if(restored!==null){
  if(restored.schema!==1||!Array.isArray(restored.configs)||!Array.isArray(restored.attempts))throw Error('Invalid examination snapshot');
  for(const c of restored.configs){if(!c||typeof c.id!=='string'||!Object.hasOwn(adapters,c.lab)||!Object.hasOwn(PRACTICAL_MODES,c.mode)||configs.has(c.id))throw Error('Invalid restored practical');configs.set(c.id,copy(c))}
  for(const a of restored.attempts){if(!a||typeof a.id!=='string'||!configs.has(a.examId)||attempts.has(a.id)||!['active','submitted','reviewed'].includes(a.status)||!Array.isArray(a.audit))throw Error('Invalid restored attempt');attempts.set(a.id,copy(a))}
  revision=integer(restored.revision,'snapshot revision',0,Number.MAX_SAFE_INTEGER);
 }
 const now=()=>integer(clock(),'server time',0,Number.MAX_SAFE_INTEGER);
 function config(key){const c=configs.get(key);if(!c)throw Error('Unknown practical');return c}
 function attempt(key){const a=attempts.get(key);if(!a)throw Error('Unknown attempt');return a}
 function event(a,type,at,detail={}){a.audit.push({sequence:a.audit.length+1,type,at,...detail})}
 function register(input){
  const key=text(input.id,'practical ID'),lab=text(input.lab,'laboratory'),mode=input.mode;
  if(configs.has(key))throw Error('Practical already registered');
  if(!Object.hasOwn(PRACTICAL_MODES,mode))throw Error('Invalid practical mode');
  const adapter=Object.hasOwn(adapters,lab)?adapters[lab]:null;
  if(!adapter||['create','action','assess'].some(k=>typeof adapter[k]!=='function'))throw Error('Laboratory adapter unavailable');
  if(!Array.isArray(input.assignments)||!input.assignments.length||input.assignments.length>100)throw Error('Assignments required');
  const assignments=input.assignments.map(a=>({id:text(a.id,'assignment ID'),prompt:text(a.prompt,'assignment prompt',2000)}));
  if(new Set(assignments.map(a=>a.id)).size!==assignments.length)throw Error('Duplicate assignment ID');
  for(const assignment of assignments)adapter.validate?.(copy(assignment));
  const formal=mode==='examination';
  const c={id:key,lab,mode,assignments,durationMinutes:formal?integer(input.durationMinutes,'duration',1,480):null,
   attemptLimit:formal?integer(input.attemptLimit,'attempt limit',1,20):null,
   rubric:rubric(input.rubric)};
  configs.set(key,c);revision++;return copy(c);
 }
 function start(key,participantId,{extraMinutes=0}={}){
  const c=config(key),participant=text(participantId,'participant ID'),at=now();
  integer(extraMinutes,'accommodation minutes',0,480);
  if(c.mode!=='examination'&&extraMinutes)throw Error('Accommodation requires timed examination');
  const previous=[...attempts.values()].filter(a=>a.examId===key&&a.participantId===participant);
  for(const a of previous)expire(a,at);
  if(previous.some(a=>a.status==='active'))throw Error('An active attempt already exists');
  if(c.attemptLimit!==null&&previous.length>=c.attemptLimit)throw Error('Attempt limit reached');
  const assignment=c.assignments[integer(choose(c.assignments.length),'assignment selection',0,c.assignments.length-1)];
  const a={id:id(),examId:key,lab:c.lab,mode:c.mode,participantId:participant,number:previous.length+1,
   assignment:copy(assignment),startedAt:at,deadlineAt:c.durationMinutes===null?null:at+(c.durationMinutes+extraMinutes)*60000,
   extraMinutes,status:'active',state:copy(adapters[c.lab].create(copy(assignment),c.mode)),assessment:null,review:null,audit:[]};
  if(attempts.has(a.id))throw Error('Duplicate attempt ID');
  event(a,'started',at);attempts.set(a.id,a);revision++;return copy(a);
 }
 function finalize(a,at,reason){
  if(a.status!=='active')return;
  const adapter=adapters[a.lab],state=copy(a.state);
  adapter.finish?.(state,at);
  const assessment=copy(adapter.assess(state));
  if(!assessment||!Number.isFinite(assessment.score)||assessment.score<0||assessment.score>100)throw Error('Invalid laboratory assessment');
  a.state=state;a.assessment=assessment;a.status='submitted';a.submittedAt=at;a.submissionReason=reason;
  event(a,'submitted',at,{reason});revision++;
 }
 function expire(a,at){if(a.status!=='active')return;const adapter=adapters[a.lab];if(adapter.advance){const next=copy(a.state);if(adapter.advance(next,a.deadlineAt===null?at:Math.min(at,a.deadlineAt))){a.state=next;revision++}}if(a.deadlineAt!==null&&at>=a.deadlineAt)finalize(a,a.deadlineAt,'expired')}
 function active(key){const a=attempt(key),at=now();expire(a,at);if(a.status!=='active')throw Error('Attempt is locked');return [a,at]}
 function perform(key,action){
  const [a,at]=active(key),next=copy(a.state);
  if(!action||typeof action.id!=='string'||!action.id.trim()||action.id.length>80)throw Error('Invalid practical action');
  if(a.audit.length>=5000)throw Error('Practical action limit reached; submit the attempt');
  const result=adapters[a.lab].action(next,copy(action),at,a.mode);
  a.state=next;event(a,'action',at,{actionId:action.id});revision++;
  // This is a trusted service result, not a student response. The hosting
  // service must project state separately and omit embedded guidance/events.
  return {attempt:copy(a),feedback:PRACTICAL_MODES[a.mode].correction?copy(result):null};
 }
 function submit(key){const a=attempt(key),at=now();expire(a,at);if(a.status==='active')finalize(a,at,'manual');return copy(a)}
 function inspect(key){const a=attempt(key);expire(a,now());return copy(a)}
 function tick(){const at=now(),submitted=[];for(const a of attempts.values()){const was=a.status;expire(a,at);if(was==='active'&&a.status==='submitted')submitted.push(a.id)}return submitted}
 function review(key,{facultyId,decision,comment='',criteria=null}={}){
  const a=attempt(key),at=now();expire(a,at);
  if(a.status!=='submitted')throw Error('Only submitted attempts can be reviewed');
  const reviewer=text(facultyId,'faculty ID');
  if(!['approved','returned'].includes(decision))throw Error('Invalid review decision');
  if(typeof comment!=='string'||comment.length>2000)throw Error('Invalid review comment');
  const r=config(a.examId).rubric;let rubricScore=null;
  if(criteria!==null){
   if(!r||typeof criteria!=='object'||Object.keys(criteria).length!==r.length)throw Error('Invalid rubric scores');
   rubricScore=r.reduce((sum,row)=>{if(!Object.hasOwn(criteria,row.id))throw Error('Missing criterion score');return sum+integer(criteria[row.id],'criterion score',0,100)*row.weight/100},0);
   rubricScore=Math.round(rubricScore*100)/100;
  }
  a.review={facultyId:reviewer,decision,comment,criteria:copy(criteria),rubricScore,at};
  a.status='reviewed';event(a,'reviewed',at,{decision});revision++;return copy(a);
 }
 return Object.freeze({register,start,perform,submit,inspect,tick,review,revision:()=>revision,snapshot:()=>copy({schema:1,revision,configs:[...configs.values()],attempts:[...attempts.values()]})});
}
