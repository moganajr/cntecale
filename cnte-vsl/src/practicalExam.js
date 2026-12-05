import {chemistryGuide} from './generalChemistryGuide.js';
import {TRAINING_LABS,trainingScenarioForLab} from './trainingRoomState.js';
const $=id=>document.getElementById(id);
let identity;try{identity=JSON.parse(sessionStorage.getItem('cnte-vsl-spatial-session')||'null')}catch{}
let model=null,busy=false,serverAt=0,receivedAt=0;
const valid=['quantitative-chemistry','water','chemistry','physics','plant','engineering','irrigation',...TRAINING_LABS].includes(identity?.spatialLab)&&typeof identity.token==='string'&&/^[A-F0-9]{8}$/.test(identity.room);
const base=valid?'/api/rooms/'+identity.room+'/exam':'';
if(valid)for(const option of [...$('activity').options])if(identity.spatialLab==='quantitative-chemistry'?['water','chemistry','physics','plant','engineering','irrigation',...TRAINING_LABS].includes(option.value):option.value!==identity.spatialLab)option.remove();
const status=text=>{$('status').textContent=text};
function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
function button(label,fn){const b=node('button',label);b.type='button';b.onclick=fn;return b}
function input(label,type='text',value=''){const wrapper=node('label',label),field=node('input');field.type=type;field.value=value;wrapper.append(field);return {wrapper,field}}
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
   if(a.review)row.append(node('p',a.review.decision+' · '+(a.review.rubricScore??'No rubric score')+' · '+a.review.comment));
   if(a.status==='submitted'){
    const comment=input('Review comment'),scores={};
    row.append(comment.wrapper);
    for(const criterion of model.config.rubric||[]){const {wrapper,field}=input(criterion.label+' ('+criterion.weight+'%)','number');field.min=0;field.max=100;scores[criterion.id]=field;row.append(wrapper)}
    const review=decision=>{const pairs=Object.entries(scores),filled=pairs.filter(([,f])=>f.value!=='');if(filled.length&&filled.length!==pairs.length){status('Enter all rubric scores or leave all blank.');return}run('review',{studentId:learner.id,attemptId:a.id,decision,comment:comment.field.value,criteria:filled.length?Object.fromEntries(pairs.map(([id,f])=>[id,f.valueAsNumber])):null})};
    row.append(button('Approve attempt',()=>review('approved')),button('Return for review',()=>review('returned')));
   }
  }
  roster.append(row);
 }
}
function studentView(){
 $('learner').hidden=false;
 if(model.configured===false){$('immersiveLink').hidden=true;$('assignment').textContent='Waiting for lecturer configuration.';$('start').disabled=true;$('controls').hidden=true;return}
 const a=model.attempt,active=a?.status==='active',densityLab=['density','dilution','advanced-titration','thermal','water','chemistry','physics','plant','engineering','irrigation',...TRAINING_LABS].includes(model.laboratory);
 $('immersiveLink').hidden=false;$('immersiveLink').href=TRAINING_LABS.includes(model.laboratory)?'training-room.html?exam=1&scenario='+trainingScenarioForLab(model.laboratory):model.laboratory==='irrigation'?'irrigation-room.html?exam=1':model.laboratory==='engineering'?'gear-room.html?exam=1':model.laboratory==='plant'?'plant-room.html?exam=1':model.laboratory==='physics'?'physics-room.html?exam=1':model.laboratory==='chemistry'?'titration-room.html?exam=1':model.laboratory==='water'?'room.html?exam=1':model.laboratory==='thermal'?'thermal-room.html?exam=1':model.laboratory==='advanced-titration'?'advanced-titration-room.html?exam=1':model.laboratory==='dilution'?'dilution-room.html?exam=1':densityLab?'density-room.html?exam=1':'general-chemistry-room.html?exam=1';$('immersiveLink').textContent=TRAINING_LABS.includes(model.laboratory)?'Open applied skills studio':model.laboratory==='irrigation'?'Open agricultural water-flow trainer':model.laboratory==='engineering'?'Open mechanical workshop':model.laboratory==='plant'?'Open prepared plant microscopy':model.laboratory==='physics'?'Open physics circuit comparison':model.laboratory==='chemistry'?'Open introductory titration practical':model.laboratory==='water'?'Open clean-water measurement practical':model.laboratory==='thermal'?'Open water calorimetry':model.laboratory==='advanced-titration'?'Open repeated-trial titration':model.laboratory==='dilution'?'Open dilution practical':densityLab?'Open density measurement practical':'Open immersive 3D practical';
 $('title').textContent='Student · '+model.mode;
 $('assignment').textContent=a?a.assignment.prompt+' — '+a.status:'Ready to start the assigned practical.';
 $('start').disabled=active||(a&&model.attemptLimit!==null&&a.number>=model.attemptLimit);
 $('start').hidden=active||densityLab;$('controls').hidden=!active||densityLab;$('guidanceToggle').hidden=densityLab||model.mode!=='independent';
 $('guide').textContent=!densityLab&&active&&(model.mode==='guided'||model.mode==='independent'&&$('showGuide').checked)?chemistryGuide(a.state,a.state.volumetric).text:'';
 $('evidence').textContent=a?JSON.stringify({attempt:a.number,status:a.status,measurements:a.state,assessment:a.assessment,review:a.review},null,2):'No attempt started.';
 timer();
}
function render(){if(identity.role==='lecturer')teacherView();else studentView();$('storageStatus').textContent=model.configured===false?'No examination configured.':model.persistent?'Durable pilot storage enabled.':'Temporary pilot storage only.';$('exportApproved').hidden=model.configured===false}
$('configure').onsubmit=e=>{e.preventDefault();run('',{activity:$('activity').value,mode:$('mode').value,durationMinutes:$('duration').valueAsNumber,attemptLimit:$('limit').valueAsNumber})};
$('exportApproved').onclick=async()=>{try{const report=await request('report');if(!report.records.length){status('No faculty-approved records to export.');return}const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='cnte-vsl-approved-examination.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Approved report prepared.')}catch(e){status(e.message)}};
$('refresh').onclick=()=>run();$('start').onclick=()=>run('start',{});$('submit').onclick=()=>{if(confirm('Submit and lock this practical?'))run('submit',{})};$('showGuide').onchange=()=>{if(model)studentView()};
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>{let actionId=b.dataset.act;if(actionId==='calibrate')actionId+=':'+$('reference').valueAsNumber;if(actionId==='weigh')actionId+=':'+$('reagent').value+':'+$('mass').valueAsNumber;if(actionId==='meniscus')actionId+=':'+$('volume').valueAsNumber+':'+$('eyeLevel').checked;run('action',{actionId})};
if(valid){run();if(identity.role==='student'){setInterval(timer,250);setInterval(()=>run('',undefined,true),2000)}}else status('Join or create an eligible practical classroom first.');
