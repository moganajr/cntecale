import {chemistryGuide} from './generalChemistryGuide.js';
import {DEFAULT_RUBRIC,suggestedRubric,validateRubric} from './assessmentRubrics.js';
import {TRAINING_LABS,trainingScenarioForLab} from './trainingRoomState.js';
const $=id=>document.getElementById(id);
let identity;try{identity=JSON.parse(sessionStorage.getItem('cnte-vsl-spatial-session')||'null')}catch{}
let model=null,busy=false,serverAt=0,receivedAt=0;
const valid=['quantitative-chemistry','water','chemistry','physics','plant','engineering','irrigation',...TRAINING_LABS].includes(identity?.spatialLab)&&typeof identity.token==='string'&&/^[A-F0-9]{8}$/.test(identity.room);
const base=valid?'/api/rooms/'+identity.room+'/exam':'';
if(valid)for(const option of [...$('activity').options])if(identity.spatialLab==='training-medical'?!['training-medical','quality-concept','instrument-concept','records-concept','inventory-concept','ethics-concept','math-concept'].includes(option.value):identity.spatialLab==='plant'?!['plant','cell','histology','division','genetics','ecology','anatomy','environment','micro-concept','human-concept','animal-concept'].includes(option.value):identity.spatialLab==='physics'?!['physics','optics','incline','pendulum','spring','energy','wave','fluid','induction','cooling','electronics'].includes(option.value):identity.spatialLab==='quantitative-chemistry'?['water','chemistry','physics','optics','incline','pendulum','spring','energy','wave','fluid','induction','cooling','electronics','plant','cell','histology','division','genetics','ecology','anatomy','environment','micro-concept','human-concept','animal-concept','quality-concept','instrument-concept','records-concept','inventory-concept','ethics-concept','math-concept','engineering','irrigation',...TRAINING_LABS].includes(option.value):option.value!==identity.spatialLab)option.remove();
const status=text=>{$('status').textContent=text};
function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
function button(label,fn){const b=node('button',label);b.type='button';b.onclick=fn;return b}
function input(label,type='text',value=''){const wrapper=node('label',label),field=node('input');field.type=type;field.value=value;wrapper.append(field);return {wrapper,field}}
let rubricRows=DEFAULT_RUBRIC.map(r=>({...r})),criterionSeq=0;
function rubricTotal(){const fields=[...$('rubricRows').querySelectorAll('[data-weight]')],sum=fields.reduce((n,f)=>n+(Number(f.value)||0),0);$('rubricTotal').textContent='Total weight: '+sum+'% (must equal 100%).';}
function collectRubric(){return [...$('rubricRows').children].map(row=>({id:row.dataset.id,label:row.querySelector('[data-label]').value,weight:row.querySelector('[data-weight]').valueAsNumber}));}
function editRubric(rows){rubricRows=rows;$('rubricRows').replaceChildren();for(const criterion of rows){const row=node('div');row.dataset.id=criterion.id;const label=input('Criterion label','text',criterion.label),weight=input('Weight (%)','number',String(criterion.weight));label.field.dataset.label='1';label.field.maxLength=120;label.field.required=true;weight.field.dataset.weight='1';weight.field.min=1;weight.field.max=100;weight.field.step=1;weight.field.required=true;weight.field.oninput=rubricTotal;row.append(label.wrapper,weight.wrapper,button('Remove criterion',()=>{editRubric(collectRubric().filter(r=>r.id!==criterion.id))}));$('rubricRows').append(row)}rubricTotal();}
$('addCriterion').onclick=()=>{const rows=collectRubric();if(rows.length>=30){status('Maximum 30 criteria.');return}let id;do{id='custom-'+(++criterionSeq)}while(rows.some(r=>r.id===id));editRubric([...rows,{id,label:'New criterion',weight:1}])};
$('suggestRubric').onclick=()=>editRubric(suggestedRubric($('activity').value));$('resetRubric').onclick=()=>editRubric(DEFAULT_RUBRIC.map(r=>({...r})));editRubric(rubricRows);
function showRubric(host,rows,threshold){host.replaceChildren();if(!rows?.length)return;host.append(node('h3','Configured faculty rubric'));const list=node('ul');for(const r of rows)list.append(node('li',r.label+' — '+r.weight+'%'));host.append(list,node('p',threshold==null?'No competency threshold configured.':'Competency threshold: '+threshold+'%'))}
async function request(operation='',body){
 const headers={Authorization:'Bearer '+identity.token};
 if(body!==undefined)headers['Content-Type']='application/json';
 const res=await fetch(base+(operation?'/'+operation:''),{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});
 const data=await res.json();if(!res.ok)throw Error(data.error||'Request failed');return data;
}
async function run(operation='',body,quiet=false){
 if(busy)return;busy=true;
 try{model=await request(operation,body);receivedAt=performance.now();serverAt=model.attempt?.serverTime??model.serverTime??Date.now();render();if(!quiet)status('Connected to the examination service.');if(model.feedback)$('feedback').textContent=model.feedback}
 catch(e){status(e.message);if(operation==='action'||operation==='submit'){try{model=await request();receivedAt=performance.now();serverAt=model.attempt?.serverTime??Date.now();render()}catch{}}}
 finally{busy=false}
}
function timer(){
 const a=model?.attempt;
 if(!a||a.deadlineAt===null){$('timer').textContent=a?'Untimed practical':'';return}
 if(a.status!=='active'){$('timer').textContent='Attempt locked';return}
 const seconds=Math.max(0,Math.ceil((a.deadlineAt-serverAt-(performance.now()-receivedAt))/1000));
 $('timer').textContent='Remaining: '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
 if(seconds===0)$('controls').hidden=true;
}
function teacherView(){
 $('configure').hidden=!!model.config;$('faculty').hidden=!model.config;
 if(!model.config)return;
 showRubric($('lockedRubric'),model.config.rubric,model.config.rubricThreshold);
 $('title').textContent='Lecturer · '+model.config.mode;
 const roster=$('roster');roster.replaceChildren();
 for(const learner of model.learners){
  const row=node('section');row.append(node('h3',learner.name));
  if(model.config.mode==='examination'&&!learner.attempts.length){
   const {wrapper,field}=input('Additional minutes','number',String(learner.extraMinutes));field.min=0;field.max=480;
   row.append(wrapper,button('Save time accommodation',()=>run('accommodation',{studentId:learner.id,extraMinutes:field.valueAsNumber})));
  }
  if(!learner.attempts.length)row.append(node('p','No attempts yet.'));
  for(const a of learner.attempts){
   row.append(node('p','Attempt '+a.number+' · '+a.status+(a.assessment?' · model score '+a.assessment.score+'/100':'')));
   if(a.review?.competencyMet!=null)row.append(node('p',a.review.competencyMet?'Faculty competency threshold met':'Faculty competency threshold not met'));
   if(a.review)row.append(node('p',a.review.decision+' · '+(a.review.rubricScore??'No rubric score')+' · '+a.review.comment));
   if(a.status==='submitted'){
    const comment=input('Review comment'),scores={};
    row.append(comment.wrapper);
    for(const criterion of model.config.rubric||[]){const {wrapper,field}=input(criterion.label+' ('+criterion.weight+'%)','number');field.min=0;field.max=100;scores[criterion.id]=field;row.append(wrapper)}
    const review=decision=>{const pairs=Object.entries(scores),filled=pairs.filter(([,f])=>f.value!=='');if(decision==='approved'&&model.config.rubricThreshold!=null&&filled.length!==pairs.length){status('Complete all rubric scores before approving.');return}if(filled.length&&filled.length!==pairs.length){status('Enter all rubric scores or leave all blank.');return}run('review',{studentId:learner.id,attemptId:a.id,decision,comment:comment.field.value,criteria:filled.length?Object.fromEntries(pairs.map(([id,f])=>[id,f.valueAsNumber])):null})};
    row.append(button('Approve attempt',()=>review('approved')),button('Return for review',()=>review('returned')));
   }
  }
  roster.append(row);
 }
}
function studentView(){
 $('learner').hidden=false;showRubric($('studentRubric'),model.rubric,model.rubricThreshold);
 if(model.configured===false){$('immersiveLink').hidden=true;$('assignment').textContent='Waiting for lecturer configuration.';$('start').disabled=true;$('controls').hidden=true;return}
 const a=model.attempt,active=a?.status==='active',densityLab=['math-concept','ethics-concept','inventory-concept','records-concept','instrument-concept','quality-concept','animal-concept','human-concept','micro-concept','environment','anatomy','ecology','genetics','division','histology','cell','electronics','cooling','induction','fluid','wave','energy','spring','pendulum','incline','optics','gravimetry','polarimetry','chromatography','electrochemistry','spectrophotometry','refractometry','density','dilution','advanced-titration','thermal','water','chemistry','physics','plant','engineering','irrigation',...TRAINING_LABS].includes(model.laboratory);
 $('immersiveLink').hidden=false;$('immersiveLink').href=TRAINING_LABS.includes(model.laboratory)?'training-room.html?exam=1&scenario='+trainingScenarioForLab(model.laboratory):model.laboratory==='irrigation'?'irrigation-room.html?exam=1':model.laboratory==='engineering'?'gear-room.html?exam=1':model.laboratory==='math-concept'?'math-concept-room.html?exam=1':model.laboratory==='ethics-concept'?'ethics-concept-room.html?exam=1':model.laboratory==='inventory-concept'?'inventory-concept-room.html?exam=1':model.laboratory==='records-concept'?'records-concept-room.html?exam=1':model.laboratory==='instrument-concept'?'instrument-concept-room.html?exam=1':model.laboratory==='quality-concept'?'quality-concept-room.html?exam=1':model.laboratory==='animal-concept'?'animal-concept-room.html?exam=1':model.laboratory==='human-concept'?'human-concept-room.html?exam=1':model.laboratory==='micro-concept'?'micro-concept-room.html?exam=1':model.laboratory==='environment'?'environment-room.html?exam=1':model.laboratory==='anatomy'?'anatomy-room.html?exam=1':model.laboratory==='ecology'?'ecology-room.html?exam=1':model.laboratory==='genetics'?'genetics-room.html?exam=1':model.laboratory==='division'?'division-room.html?exam=1':model.laboratory==='histology'?'histology-room.html?exam=1':model.laboratory==='cell'?'cell-room.html?exam=1':model.laboratory==='plant'?'plant-room.html?exam=1':model.laboratory==='physics'?'physics-room.html?exam=1':model.laboratory==='chemistry'?'titration-room.html?exam=1':model.laboratory==='water'?'room.html?exam=1':model.laboratory==='electronics'?'electronics-room.html?exam=1':model.laboratory==='cooling'?'cooling-room.html?exam=1':model.laboratory==='induction'?'induction-room.html?exam=1':model.laboratory==='fluid'?'fluid-room.html?exam=1':model.laboratory==='wave'?'wave-room.html?exam=1':model.laboratory==='energy'?'energy-room.html?exam=1':model.laboratory==='spring'?'spring-room.html?exam=1':model.laboratory==='pendulum'?'pendulum-room.html?exam=1':model.laboratory==='incline'?'incline-room.html?exam=1':model.laboratory==='optics'?'optics-room.html?exam=1':model.laboratory==='gravimetry'?'gravimetry-room.html?exam=1':model.laboratory==='polarimetry'?'polarimetry-room.html?exam=1':model.laboratory==='chromatography'?'chromatography-room.html?exam=1':model.laboratory==='electrochemistry'?'electrochemistry-room.html?exam=1':model.laboratory==='spectrophotometry'?'spectrophotometry-room.html?exam=1':model.laboratory==='refractometry'?'refractometry-room.html?exam=1':model.laboratory==='thermal'?'thermal-room.html?exam=1':model.laboratory==='advanced-titration'?'advanced-titration-room.html?exam=1':model.laboratory==='dilution'?'dilution-room.html?exam=1':densityLab?'density-room.html?exam=1':'general-chemistry-room.html?exam=1';$('immersiveLink').textContent=TRAINING_LABS.includes(model.laboratory)?'Open applied skills studio':model.laboratory==='irrigation'?'Open agricultural water-flow trainer':model.laboratory==='engineering'?'Open mechanical workshop':model.laboratory==='math-concept'?'Open laboratory mathematics and data interpretation':model.laboratory==='ethics-concept'?'Open laboratory safety and professional ethics':model.laboratory==='inventory-concept'?'Open laboratory inventory and resource management':model.laboratory==='records-concept'?'Open medical laboratory records and information management':model.laboratory==='instrument-concept'?'Open medical equipment and instrumentation':model.laboratory==='quality-concept'?'Open medical QA and QC concepts':model.laboratory==='animal-concept'?'Open comparative animal biology':model.laboratory==='human-concept'?'Open human anatomy and physiology':model.laboratory==='micro-concept'?'Open general microbiology concepts':model.laboratory==='environment'?'Open environmental biology and ecosystem assessment':model.laboratory==='anatomy'?'Open plant anatomy and physiology':model.laboratory==='ecology'?'Open ecology and population dynamics':model.laboratory==='genetics'?'Open genetics and inheritance':model.laboratory==='division'?'Open cell division illustrations':model.laboratory==='histology'?'Open plant and animal histology':model.laboratory==='cell'?'Open cell biology microscopy':model.laboratory==='plant'?'Open prepared plant microscopy':model.laboratory==='physics'?'Open physics circuit comparison':model.laboratory==='chemistry'?'Open introductory titration practical':model.laboratory==='water'?'Open clean-water measurement practical':model.laboratory==='electronics'?'Open virtual electronics':model.laboratory==='cooling'?'Open thermal physics':model.laboratory==='induction'?'Open electromagnetic induction':model.laboratory==='fluid'?'Open hydrostatics and buoyancy':model.laboratory==='wave'?'Open standing waves and sound':model.laboratory==='energy'?'Open conservation of energy':model.laboratory==='spring'?'Open springs and elasticity':model.laboratory==='pendulum'?'Open simple pendulum':model.laboratory==='incline'?'Open inclined-plane mechanics':model.laboratory==='optics'?'Open geometrical optics':model.laboratory==='gravimetry'?'Open virtual moisture-loss gravimetry':model.laboratory==='polarimetry'?'Open virtual polarimetry':model.laboratory==='chromatography'?'Open virtual paper chromatography':model.laboratory==='electrochemistry'?'Open pH and conductivity comparison':model.laboratory==='spectrophotometry'?'Open visible-light spectrophotometry':model.laboratory==='refractometry'?'Open sucrose refractometry':model.laboratory==='thermal'?'Open water calorimetry':model.laboratory==='advanced-titration'?'Open repeated-trial titration':model.laboratory==='dilution'?'Open dilution practical':densityLab?'Open density measurement practical':'Open immersive 3D practical';
 $('title').textContent='Student · '+model.mode;
 $('assignment').textContent=a?a.assignment.prompt+' — '+a.status:'Ready to start the assigned practical.';
 $('start').disabled=active||(a&&model.attemptLimit!==null&&a.number>=model.attemptLimit);
 $('start').hidden=active||densityLab;$('controls').hidden=!active||densityLab;$('guidanceToggle').hidden=densityLab||model.mode!=='independent';
 $('guide').textContent=!densityLab&&active&&(model.mode==='guided'||model.mode==='independent'&&$('showGuide').checked)?chemistryGuide(a.state,a.state.volumetric).text:'';
 $('evidence').textContent=a?JSON.stringify({attempt:a.number,status:a.status,measurements:a.state,assessment:a.assessment,review:a.review},null,2):'No attempt started.';
 timer();
}
function render(){if(identity.role==='lecturer')teacherView();else studentView();$('storageStatus').textContent=model.configured===false?'No examination configured.':model.persistent?'Durable pilot storage enabled.':'Temporary pilot storage only.';$('exportApproved').hidden=model.configured===false}
$('configure').onsubmit=e=>{e.preventDefault();try{const threshold=$('rubricThreshold').value===''?null:$('rubricThreshold').valueAsNumber,rubric=validateRubric(collectRubric(),threshold);run('',{activity:$('activity').value,mode:$('mode').value,durationMinutes:$('duration').valueAsNumber,attemptLimit:$('limit').valueAsNumber,rubric,rubricThreshold:threshold})}catch(err){status(err.message)}};
$('exportApproved').onclick=async()=>{try{const report=await request('report');if(!report.records.length){status('No faculty-approved records to export.');return}const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='cnte-vsl-approved-examination.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Approved report prepared.')}catch(e){status(e.message)}};
$('refresh').onclick=()=>run();$('start').onclick=()=>run('start',{});$('submit').onclick=()=>{if(confirm('Submit and lock this practical?'))run('submit',{})};$('showGuide').onchange=()=>{if(model)studentView()};
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>{let actionId=b.dataset.act;if(actionId==='calibrate')actionId+=':'+$('reference').valueAsNumber;if(actionId==='weigh')actionId+=':'+$('reagent').value+':'+$('mass').valueAsNumber;if(actionId==='meniscus')actionId+=':'+$('volume').valueAsNumber+':'+$('eyeLevel').checked;run('action',{actionId})};
if(valid){run();if(identity.role==='student'){setInterval(timer,250);setInterval(()=>run('',undefined,true),2000)}}else status('Join or create an eligible practical classroom first.');
