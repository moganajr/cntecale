import {createPracticalExamEngine,DEFAULT_RUBRIC,PRACTICAL_MODES} from './practicalExamEngine.js';
import {SPATIAL_EXAM_ADAPTERS} from './spatialExamAdapters.js';

const assignment={id:'nacl-standard',prompt:'Prepare the assigned 100 mL, 0.100 mol/L virtual sodium chloride solution.'};
const studentState=s=>({ppe:s.ppe,calibrated:s.calibrated,tared:s.tared,container:s.container,massG:s.massG,reagent:s.reagent,volumeMl:s.volumeMl,dissolved:s.dissolved,transferred:s.transferred,mixed:s.mixed,volumetric:s.volumetric,records:s.records});
export function createLiveExamService({getRoom,clock=Date.now,roomLifetimeMs=4*60*60*1000}){
 const sessions=new Map();
 const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock});
 function identity(room,req){
  const h=req.headers.authorization||'';
  if(!h.startsWith('Bearer '))return null;
  const token=h.slice(7);
  if(token===room.teacherToken)return {role:'lecturer'};
  for(const [id,u] of room.learners)if(u.token===token)return {role:'student',id};
  return null;
 }
 function project(a){
  const view={id:a.id,number:a.number,mode:a.mode,assignment:a.assignment,startedAt:a.startedAt,deadlineAt:a.deadlineAt,serverTime:clock(),status:a.status,submissionReason:a.submissionReason,state:studentState(a.state)};
  if(a.mode!=='examination')view.assessment=a.assessment;
  if(a.status==='reviewed'){view.assessment=a.assessment;view.review=a.review}
  return view;
 }
 const readAttempt=id=>id?engine.inspect(id):null;
 const teacherView=(session,room)=>({config:session.config,serverTime:clock(),learners:[...room.learners].map(([id,u])=>({id,name:u.name,extraMinutes:session.extra.get(id)||0,attempts:(session.attempts.get(id)||[]).map(readAttempt)}))});
 const studentView=(session,id)=>({mode:session.config.mode,policy:PRACTICAL_MODES[session.config.mode],durationMinutes:session.config.durationMinutes,attemptLimit:session.config.attemptLimit,attempt:((a)=>a?project(a):null)(readAttempt(session.attempts.get(id)?.at(-1)))});
 async function handle(req,res,pathname,decodeBody,reply){
  const match=/^\/api\/rooms\/([A-F0-9]{8})\/exam(?:\/(start|action|submit|review|accommodation))?$/.exec(pathname);
  if(!match)return false;
  const room=getRoom(match[1]),operation=match[2]||'';
  if(!room){reply(res,404,{error:'Classroom unavailable'});return true}
  const actor=identity(room,req);
  if(!actor){reply(res,401,{error:'Classroom session required'});return true}
  if(room.mode!=='spatial'||room.spatialLab!=='quantitative-chemistry'){reply(res,400,{error:'Examination pilot requires quantitative chemistry'});return true}
  const session=sessions.get(room.code);
  try{
   if(req.method==='GET'&&!operation){reply(res,200,session?(actor.role==='lecturer'?teacherView(session,room):studentView(session,actor.id)):{configured:false});return true}
   if(req.method!=='POST'){reply(res,405,{error:'Unsupported examination request'});return true}
   const lecturerOperation=['','review','accommodation'].includes(operation);
   if((actor.role==='lecturer')!==lecturerOperation){reply(res,403,{error:'This operation requires the matching classroom role'});return true}
   const b=await decodeBody(req);
   if(getRoom(room.code)!==room)throw Error('Classroom is no longer available');
   if(!operation){
    if(session)throw Error('An examination is already configured');
    const config=engine.register({id:room.code,lab:'quantitative-chemistry',mode:b.mode,durationMinutes:b.durationMinutes,attemptLimit:b.attemptLimit,assignments:[assignment],rubric:DEFAULT_RUBRIC});
    const created={config,attempts:new Map(),extra:new Map()};sessions.set(room.code,created);reply(res,201,teacherView(created,room));return true;
   }
   if(!session)throw Error('Lecturer must configure an examination first');
   if(operation==='accommodation'){
    if(!room.learners.has(b.studentId))throw Error('Learner not found');
    if(session.config.mode!=='examination')throw Error('Accommodation requires a timed examination');
    if(session.attempts.has(b.studentId))throw Error('Set additional time before the learner starts');
    if(!Number.isInteger(b.extraMinutes)||b.extraMinutes<0||b.extraMinutes>480)throw Error('Invalid additional time');
    session.extra.set(b.studentId,b.extraMinutes);reply(res,200,teacherView(session,room));return true;
   }
   if(operation==='review'){
    if(!room.learners.has(b.studentId))throw Error('Learner not found');
    if(!(session.attempts.get(b.studentId)||[]).includes(b.attemptId))throw Error('Attempt not found');
    engine.review(b.attemptId,{facultyId:room.teacherName,decision:b.decision,comment:b.comment??'',criteria:b.criteria??null});
    reply(res,200,teacherView(session,room));return true;
   }
   if(operation==='start'){
    const extraMinutes=session.extra.get(actor.id)||0;
    if(session.config.mode==='examination'&&clock()+(session.config.durationMinutes+extraMinutes)*60000>room.created+roomLifetimeMs)throw Error('Not enough time remains in this classroom; create a new classroom');
    const a=engine.start(room.code,actor.id,{extraMinutes});
    const list=session.attempts.get(actor.id)||[];list.push(a.id);session.attempts.set(actor.id,list);
    reply(res,201,studentView(session,actor.id));return true;
   }
   const id=session.attempts.get(actor.id)?.at(-1);if(!id)throw Error('Start a practical first');
   if(operation==='action'){
    const result=engine.perform(id,{id:b.actionId});reply(res,200,{...studentView(session,actor.id),feedback:result.feedback});return true;
   }
   engine.submit(id);reply(res,200,studentView(session,actor.id));return true;
  }catch(e){reply(res,400,{error:String(e.message||'Examination request failed').slice(0,180)});return true}
 }
 function hasActive(roomCode){const s=sessions.get(roomCode);return !!s&&[...s.attempts.values()].some(ids=>ids.some(id=>engine.inspect(id).status==='active'))}
 return Object.freeze({handle,hasActive,tick:()=>engine.tick()});
}
