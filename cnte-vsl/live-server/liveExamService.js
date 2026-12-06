import {createHash} from 'node:crypto';
import {createPracticalExamEngine,DEFAULT_RUBRIC,PRACTICAL_MODES} from './practicalExamEngine.js';
import {SPATIAL_EXAM_ADAPTERS,WATER_ASSIGNMENTS,waterStudentState,INTRO_TITRATION_ASSIGNMENTS,introTitrationStudentState,PHYSICS_ASSIGNMENTS,physicsStudentState,PLANT_ASSIGNMENTS,plantStudentState,GEAR_ASSIGNMENTS,gearStudentState,IRRIGATION_ASSIGNMENTS,irrigationStudentState,TRAINING_ASSIGNMENTS,trainingStudentState} from './spatialExamAdapters.js';
import {DENSITY_ASSIGNMENTS,densityStudentState} from '../src/densityPractical.js';
import {MATH_CONCEPT_ASSIGNMENTS,mathConceptStudentState} from '../src/mathConceptPractical.js';
import {ETHICS_CONCEPT_ASSIGNMENTS,ethicsConceptStudentState} from '../src/ethicsConceptPractical.js';
import {INVENTORY_CONCEPT_ASSIGNMENTS,inventoryConceptStudentState} from '../src/inventoryConceptPractical.js';
import {RECORDS_CONCEPT_ASSIGNMENTS,recordsConceptStudentState} from '../src/recordsConceptPractical.js';
import {INSTRUMENT_CONCEPT_ASSIGNMENTS,instrumentConceptStudentState} from '../src/instrumentConceptPractical.js';
import {QUALITY_CONCEPT_ASSIGNMENTS,qualityConceptStudentState} from '../src/qualityConceptPractical.js';
import {ANIMAL_CONCEPT_ASSIGNMENTS,animalConceptStudentState} from '../src/animalConceptPractical.js';
import {HUMAN_CONCEPT_ASSIGNMENTS,humanConceptStudentState} from '../src/humanConceptPractical.js';
import {MICRO_CONCEPT_ASSIGNMENTS,microConceptStudentState} from '../src/microConceptPractical.js';
import {ENVIRONMENT_ASSIGNMENTS,environmentStudentState} from '../src/environmentPractical.js';
import {ANATOMY_ASSIGNMENTS,anatomyStudentState} from '../src/anatomyPractical.js';
import {ECOLOGY_ASSIGNMENTS,ecologyStudentState} from '../src/ecologyPractical.js';
import {GENETICS_ASSIGNMENTS,geneticsStudentState} from '../src/geneticsPractical.js';
import {DIVISION_ASSIGNMENTS,divisionStudentState} from '../src/divisionPractical.js';
import {HISTOLOGY_ASSIGNMENTS,histologyStudentState} from '../src/histologyPractical.js';
import {CELL_ASSIGNMENTS,cellStudentState} from '../src/cellPractical.js';
import {ELECTRONICS_ASSIGNMENTS,electronicsStudentState} from '../src/electronicsPractical.js';
import {COOLING_ASSIGNMENTS,coolingStudentState} from '../src/coolingPractical.js';
import {INDUCTION_ASSIGNMENTS,inductionStudentState} from '../src/inductionPractical.js';
import {FLUID_ASSIGNMENTS,fluidStudentState} from '../src/fluidPractical.js';
import {WAVE_ASSIGNMENTS,waveStudentState} from '../src/wavePractical.js';
import {ENERGY_ASSIGNMENTS,energyStudentState} from '../src/energyPractical.js';
import {SPRING_ASSIGNMENTS,springStudentState} from '../src/springPractical.js';
import {PENDULUM_ASSIGNMENTS,pendulumStudentState} from '../src/pendulumPractical.js';
import {INCLINE_ASSIGNMENTS,inclineStudentState} from '../src/inclinePractical.js';
import {OPTICS_ASSIGNMENTS,opticsStudentState} from '../src/opticsPractical.js';
import {GRAV_ASSIGNMENTS,gravStudentState} from '../src/gravimetryPractical.js';
import {POLAR_ASSIGNMENTS,polarStudentState} from '../src/polarimetryPractical.js';
import {CHROMA_ASSIGNMENTS,chromaStudentState} from '../src/chromatographyPractical.js';
import {ELECTRO_ASSIGNMENTS,electroStudentState} from '../src/electrochemistryPractical.js';
import {SPECTRO_ASSIGNMENTS,spectroStudentState} from '../src/spectrophotometryPractical.js';
import {REFRACTOMETRY_ASSIGNMENTS,refractometryStudentState} from '../src/refractometryPractical.js';
import {DILUTION_ASSIGNMENTS,dilutionStudentState} from '../src/dilutionPractical.js';
import {TITRATION_ASSIGNMENTS,advancedTitrationStudentState} from '../src/advancedTitration.js';
import {THERMAL_ASSIGNMENTS,thermalStudentState} from '../src/thermalPractical.js';

const assignment={id:'nacl-standard',prompt:'Prepare the assigned 100 mL, 0.100 mol/L virtual sodium chloride solution.'};
const studentState=s=>({ppe:s.ppe,calibrated:s.calibrated,tared:s.tared,container:s.container,massG:s.massG,reagent:s.reagent,volumeMl:s.volumeMl,dissolved:s.dissolved,transferred:s.transferred,mixed:s.mixed,volumetric:s.volumetric,records:s.records});
const digest=token=>createHash('sha256').update(token).digest('hex');
const roomRecord=room=>({code:room.code,created:room.created,teacherName:room.teacherName,teacherDigest:digest(room.teacherToken),learners:[...room.learners].map(([id,u])=>({id,name:u.name,tokenDigest:digest(u.token)}))});
export function createLiveExamService({getRoom,clock=Date.now,roomLifetimeMs=4*60*60*1000,store=null}){
 const restored=store?.load()??null,sessions=new Map();
 const engine=createPracticalExamEngine({adapters:SPATIAL_EXAM_ADAPTERS,clock,restored:restored?.engine??null});
 if(restored)for(const s of restored.sessions){
  if(!s?.room||s.config?.id!==s.room.code||sessions.has(s.room.code)||!Array.isArray(s.attempts)||!Array.isArray(s.extra)||!Array.isArray(s.room.learners))throw Error('Invalid stored examination session');
  sessions.set(s.room.code,{config:s.config,room:s.room,attempts:new Map(s.attempts),extra:new Map(s.extra)});
 }
 let savedRevision=engine.revision(),dirty=false,fault=false;
 function checkpoint(){
  if(fault)throw Error('Examination storage unavailable; restart after resolving storage');
  if(!store||(!dirty&&savedRevision===engine.revision()))return;
  try{
   store.save({schema:1,engine:engine.snapshot(),sessions:[...sessions.values()].map(s=>({config:s.config,room:s.room,attempts:[...s.attempts],extra:[...s.extra]}))});
   savedRevision=engine.revision();dirty=false;
  }catch{fault=true;throw Error('Examination storage unavailable; no success was recorded')}
 }
 function syncRoom(room){
  const s=sessions.get(room.code);if(!s)return;
  const record=roomRecord(room);
  if(JSON.stringify(s.room)!==JSON.stringify(record)){s.room=record;dirty=true;checkpoint()}
 }
 function identity(record,req){
  const h=req.headers.authorization||'';
  if(!h.startsWith('Bearer '))return null;
  const hash=digest(h.slice(7));
  if(hash===record.teacherDigest)return {role:'lecturer'};
  const learner=record.learners.find(u=>u.tokenDigest===hash);
  return learner?{role:'student',id:learner.id}:null;
 }
 function project(a){
  const view={id:a.id,number:a.number,mode:a.mode,assignment:a.assignment,startedAt:a.startedAt,deadlineAt:a.deadlineAt,serverTime:clock(),status:a.status,submissionReason:a.submissionReason,state:a.lab==='math-concept'?mathConceptStudentState(a.state):a.lab==='ethics-concept'?ethicsConceptStudentState(a.state):a.lab==='inventory-concept'?inventoryConceptStudentState(a.state):a.lab==='records-concept'?recordsConceptStudentState(a.state):a.lab==='instrument-concept'?instrumentConceptStudentState(a.state):a.lab==='quality-concept'?qualityConceptStudentState(a.state):a.lab==='animal-concept'?animalConceptStudentState(a.state):a.lab==='human-concept'?humanConceptStudentState(a.state):a.lab==='micro-concept'?microConceptStudentState(a.state):a.lab==='environment'?environmentStudentState(a.state):a.lab==='anatomy'?anatomyStudentState(a.state):a.lab==='ecology'?ecologyStudentState(a.state):a.lab==='genetics'?geneticsStudentState(a.state):a.lab==='division'?divisionStudentState(a.state):a.lab==='histology'?histologyStudentState(a.state):a.lab==='cell'?cellStudentState(a.state):a.lab==='electronics'?electronicsStudentState(a.state):a.lab==='cooling'?coolingStudentState(a.state):a.lab==='induction'?inductionStudentState(a.state):a.lab==='fluid'?fluidStudentState(a.state):a.lab==='wave'?waveStudentState(a.state):a.lab==='energy'?energyStudentState(a.state):a.lab==='spring'?springStudentState(a.state):a.lab==='pendulum'?pendulumStudentState(a.state):a.lab==='incline'?inclineStudentState(a.state):a.lab==='optics'?opticsStudentState(a.state):a.lab==='gravimetry'?gravStudentState(a.state):a.lab==='polarimetry'?polarStudentState(a.state):a.lab==='chromatography'?chromaStudentState(a.state):a.lab==='electrochemistry'?electroStudentState(a.state):a.lab==='spectrophotometry'?spectroStudentState(a.state):a.lab==='refractometry'?refractometryStudentState(a.state):a.lab==='density'?densityStudentState(a.state):a.lab==='dilution'?dilutionStudentState(a.state):a.lab==='advanced-titration'?advancedTitrationStudentState(a.state,a.mode!=='examination'||a.status==='reviewed'):a.lab==='thermal'?thermalStudentState(a.state):a.lab==='water'?waterStudentState(a.state,a.mode!=='examination'||a.status==='reviewed'):a.lab==='chemistry'?introTitrationStudentState(a.state,a.mode!=='examination'||a.status==='reviewed'):a.lab==='physics'?physicsStudentState(a.state):a.lab==='plant'?plantStudentState(a.state,a.mode!=='examination'||a.status==='reviewed'):a.lab==='engineering'?gearStudentState(a.state):a.lab==='irrigation'?irrigationStudentState(a.state):Object.hasOwn(TRAINING_ASSIGNMENTS,a.lab)?trainingStudentState(a.state):studentState(a.state)};
  if(a.mode!=='examination')view.assessment=a.assessment;
  if(a.status==='reviewed'){view.assessment=a.assessment;view.review=a.review}
  return view;
 }
 const readAttempt=id=>id?engine.inspect(id):null;
 const teacherView=s=>({config:s.config,serverTime:clock(),persistent:!!store,learners:s.room.learners.map(u=>({id:u.id,name:u.name,extraMinutes:s.extra.get(u.id)||0,attempts:(s.attempts.get(u.id)||[]).map(readAttempt)}))});
 const studentView=(s,id)=>({laboratory:s.config.lab,mode:s.config.mode,policy:PRACTICAL_MODES[s.config.mode],rubric:s.config.rubric,rubricThreshold:s.config.rubricThreshold??null,durationMinutes:s.config.durationMinutes,attemptLimit:s.config.attemptLimit,persistent:!!store,attempt:((a)=>a?project(a):null)(readAttempt(s.attempts.get(id)?.at(-1)))});
 function report(s,actor){
  const records=[];
  for(const learner of s.room.learners){
   if(actor.role==='student'&&learner.id!==actor.id)continue;
   for(const id of s.attempts.get(learner.id)||[]){
    const a=readAttempt(id);if(a.review?.decision!=='approved')continue;
    records.push({attemptId:a.id,learnerId:learner.id,learnerName:learner.name,number:a.number,mode:a.mode,assignment:a.assignment,startedAt:a.startedAt,submittedAt:a.submittedAt,submissionReason:a.submissionReason,assessment:a.assessment,review:a.review,observations:a.state.records,...(['physics','plant','engineering','irrigation'].includes(a.lab)?{interpretation:a.state.notes}:{})});
   }
  }
  return {schema:1,pilot:true,room:s.room.code,laboratory:s.config.lab,rubric:s.config.rubric,rubricThreshold:s.config.rubricThreshold??null,generatedAt:clock(),records};
 }
 async function handle(req,res,pathname,decodeBody,reply){
  const match=/^\/api\/rooms\/([A-F0-9]{8})\/exam(?:\/(start|action|submit|review|accommodation|report))?$/.exec(pathname);
  if(!match)return false;
  const key=match[1],liveRoom=getRoom(key),operation=match[2]||'',session=sessions.get(key);
  const record=liveRoom?roomRecord(liveRoom):session?.room;
  if(!record){reply(res,404,{error:'Classroom unavailable'});return true}
  const actor=identity(record,req);
  if(!actor){reply(res,401,{error:'Classroom session required'});return true}
  if(liveRoom&&(liveRoom.mode!=='spatial'||!['quantitative-chemistry','water','chemistry','physics','plant','engineering','irrigation',...Object.keys(TRAINING_ASSIGNMENTS)].includes(liveRoom.spatialLab))){reply(res,400,{error:'Examination pilot requires an eligible practical classroom'});return true}
  const send=(status,data)=>{checkpoint();reply(res,status,data);return true};
  try{
   if(fault)throw Error('Examination storage unavailable');
   if(liveRoom)syncRoom(liveRoom);
   if(req.method==='GET'&&!operation)return send(200,session?(actor.role==='lecturer'?teacherView(session):studentView(session,actor.id)):{configured:false});
   if(req.method==='GET'&&operation==='report'){if(!session)throw Error('No examination configured');return send(200,report(session,actor))}
   if(req.method!=='POST'||operation==='report')return send(405,{error:'Unsupported examination request'});
   const lecturerOperation=['','review','accommodation'].includes(operation);
   if((actor.role==='lecturer')!==lecturerOperation)return send(403,{error:'This operation requires the matching classroom role'});
   const b=await decodeBody(req);
   if(liveRoom&&getRoom(key)!==liveRoom)throw Error('Classroom is no longer available');
   if(!operation){
    if(sessions.has(key))throw Error('An examination is already configured');
    if(!liveRoom)throw Error('Classroom unavailable');
    const lab=b.activity??liveRoom.spatialLab;if(liveRoom.spatialLab==='training-medical'?!['training-medical','quality-concept','instrument-concept','records-concept','inventory-concept','ethics-concept','math-concept'].includes(lab):liveRoom.spatialLab==='plant'?!['plant','cell','histology','division','genetics','ecology','anatomy','environment','micro-concept','human-concept','animal-concept'].includes(lab):liveRoom.spatialLab==='physics'?!['physics','optics','incline','pendulum','spring','energy','wave','fluid','induction','cooling','electronics'].includes(lab):['water','chemistry','physics','plant','engineering','irrigation',...Object.keys(TRAINING_ASSIGNMENTS)].includes(liveRoom.spatialLab)?lab!==liveRoom.spatialLab:!['quantitative-chemistry','density','dilution','advanced-titration','thermal','refractometry','spectrophotometry','electrochemistry','chromatography','polarimetry','gravimetry'].includes(lab))throw Error('Unsupported practical for this classroom');
    const config=engine.register({id:key,lab,mode:b.mode,durationMinutes:b.durationMinutes,attemptLimit:b.attemptLimit,assignments:lab==='math-concept'?MATH_CONCEPT_ASSIGNMENTS:lab==='ethics-concept'?ETHICS_CONCEPT_ASSIGNMENTS:lab==='inventory-concept'?INVENTORY_CONCEPT_ASSIGNMENTS:lab==='records-concept'?RECORDS_CONCEPT_ASSIGNMENTS:lab==='instrument-concept'?INSTRUMENT_CONCEPT_ASSIGNMENTS:lab==='quality-concept'?QUALITY_CONCEPT_ASSIGNMENTS:lab==='animal-concept'?ANIMAL_CONCEPT_ASSIGNMENTS:lab==='human-concept'?HUMAN_CONCEPT_ASSIGNMENTS:lab==='micro-concept'?MICRO_CONCEPT_ASSIGNMENTS:lab==='environment'?ENVIRONMENT_ASSIGNMENTS:lab==='anatomy'?ANATOMY_ASSIGNMENTS:lab==='ecology'?ECOLOGY_ASSIGNMENTS:lab==='genetics'?GENETICS_ASSIGNMENTS:lab==='division'?DIVISION_ASSIGNMENTS:lab==='histology'?HISTOLOGY_ASSIGNMENTS:lab==='cell'?CELL_ASSIGNMENTS:lab==='electronics'?ELECTRONICS_ASSIGNMENTS:lab==='cooling'?COOLING_ASSIGNMENTS:lab==='induction'?INDUCTION_ASSIGNMENTS:lab==='fluid'?FLUID_ASSIGNMENTS:lab==='wave'?WAVE_ASSIGNMENTS:lab==='energy'?ENERGY_ASSIGNMENTS:lab==='spring'?SPRING_ASSIGNMENTS:lab==='pendulum'?PENDULUM_ASSIGNMENTS:lab==='incline'?INCLINE_ASSIGNMENTS:lab==='optics'?OPTICS_ASSIGNMENTS:lab==='gravimetry'?GRAV_ASSIGNMENTS:lab==='polarimetry'?POLAR_ASSIGNMENTS:lab==='chromatography'?CHROMA_ASSIGNMENTS:lab==='electrochemistry'?ELECTRO_ASSIGNMENTS:lab==='spectrophotometry'?SPECTRO_ASSIGNMENTS:lab==='refractometry'?REFRACTOMETRY_ASSIGNMENTS:lab==='density'?DENSITY_ASSIGNMENTS:lab==='dilution'?DILUTION_ASSIGNMENTS:lab==='advanced-titration'?TITRATION_ASSIGNMENTS:lab==='thermal'?THERMAL_ASSIGNMENTS:lab==='water'?WATER_ASSIGNMENTS:lab==='chemistry'?INTRO_TITRATION_ASSIGNMENTS:lab==='physics'?PHYSICS_ASSIGNMENTS:lab==='plant'?PLANT_ASSIGNMENTS:lab==='engineering'?GEAR_ASSIGNMENTS:lab==='irrigation'?IRRIGATION_ASSIGNMENTS:TRAINING_ASSIGNMENTS[lab]??[assignment],rubric:b.rubric===undefined?DEFAULT_RUBRIC:b.rubric,rubricThreshold:b.rubricThreshold??null});
    const created={config,room:roomRecord(liveRoom),attempts:new Map(),extra:new Map()};sessions.set(key,created);dirty=true;return send(201,teacherView(created));
   }
   if(!session)throw Error('Lecturer must configure an examination first');
   if(operation==='accommodation'){
    if(!session.room.learners.some(u=>u.id===b.studentId))throw Error('Learner not found');
    if(session.config.mode!=='examination')throw Error('Accommodation requires a timed examination');
    if(session.attempts.has(b.studentId))throw Error('Set additional time before the learner starts');
    if(!Number.isInteger(b.extraMinutes)||b.extraMinutes<0||b.extraMinutes>480)throw Error('Invalid additional time');
    session.extra.set(b.studentId,b.extraMinutes);dirty=true;return send(200,teacherView(session));
   }
   if(operation==='review'){
    if(!(session.attempts.get(b.studentId)||[]).includes(b.attemptId))throw Error('Attempt not found');
    engine.review(b.attemptId,{facultyId:session.room.teacherName,decision:b.decision,comment:b.comment??'',criteria:b.criteria??null});
    return send(200,teacherView(session));
   }
   if(operation==='start'){
    const extraMinutes=session.extra.get(actor.id)||0,expires=session.room.created+roomLifetimeMs;
    if(clock()>=expires||session.config.mode==='examination'&&clock()+(session.config.durationMinutes+extraMinutes)*60000>expires)throw Error('Not enough time remains in this classroom; create a new classroom');
    const a=engine.start(key,actor.id,{extraMinutes});
    const list=session.attempts.get(actor.id)||[];list.push(a.id);session.attempts.set(actor.id,list);dirty=true;
    return send(201,studentView(session,actor.id));
   }
   const id=session.attempts.get(actor.id)?.at(-1);if(!id)throw Error('Start a practical first');
   if(operation==='action'){
    const result=engine.perform(id,{id:b.actionId,...(b.actionId==='notes'&&['physics','plant','engineering','irrigation'].includes(session.config.lab)?{text:b.text}:{})});return send(200,{...studentView(session,actor.id),feedback:result.feedback});
   }
   engine.submit(id);return send(200,studentView(session,actor.id));
  }catch(e){
   try{checkpoint()}catch{reply(res,503,{error:'Examination storage unavailable'});return true}
   reply(res,400,{error:String(e.message||'Examination request failed').slice(0,180)});return true
  }
 }
 function hasActive(key){const s=sessions.get(key);const active=!!s&&[...s.attempts.values()].some(ids=>ids.some(id=>engine.inspect(id).status==='active'));checkpoint();return active}
 function tick(){if(fault)return;try{engine.tick();checkpoint()}catch{fault=true;console.error('Examination persistence stopped; operator attention required')}}
 return Object.freeze({handle,hasActive,hasSession:key=>sessions.has(key),syncRoom,tick});
}
