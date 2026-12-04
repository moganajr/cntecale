// Immersive examination transport. The server remains the authority for every action.
export function attachImmersiveExam({onState,onView,onMessage,laboratory='quantitative-chemistry',classroomLab='quantitative-chemistry',hostId='scene',pollMs=2000,beforeSubmit=()=>true}){
 const $=id=>document.getElementById(id),panel=document.createElement('section');
 panel.className='exam-panel';panel.setAttribute('aria-label','Examination controls');
 const heading=document.createElement('h2');heading.textContent='Immersive practical';
 const status=document.createElement('p');status.setAttribute('role','status');
 const timer=document.createElement('p');timer.id='immersiveExamTimer';timer.setAttribute('role','timer');
 const guidance=document.createElement('label'),toggle=document.createElement('input');toggle.type='checkbox';toggle.style.width='auto';guidance.append(toggle,' Show optional guidance');guidance.hidden=true;
 const button=(label,handler)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=handler;return b};
 const start=button('Start practical',()=>request('start',{})),submit=button('Submit and lock',()=>{if(beforeSubmit()&&confirm('Submit and lock this practical?'))request('submit',{})});
 start.disabled=submit.disabled=true;
 const link=document.createElement('a');link.href='practical-exam.html';link.textContent='Examination dashboard and approved reports';
 panel.append(heading,status,timer,guidance,start,submit,link);$(hostId).before(panel);
 let identity;try{identity=JSON.parse(sessionStorage.getItem('cnte-vsl-spatial-session')||'null')}catch{}
 let model=null,busy=false,connected=false,serverAt=0,receivedAt=0,lastState='',closed=false,activeOperation=null,queued=null;
 const valid=identity?.role==='student'&&identity.spatialLab===classroomLab&&typeof identity.token==='string'&&/^[A-F0-9]{8}$/.test(identity.room);
 const base=valid?'/api/rooms/'+identity.room+'/exam':'';
 const setText=(el,text)=>{if(el.textContent!==text)el.textContent=text};
 const current=()=>model?.attempt;
 const seconds=()=>current()?.deadlineAt==null?null:Math.max(0,Math.ceil((current().deadlineAt-serverAt-(performance.now()-receivedAt))/1000));
 const canAct=()=>connected&&(!busy||activeOperation===''&&!queued)&&current()?.status==='active'&&seconds()!==0;
 const allowsGuidance=()=>current()?.status==='active'&&(model.mode==='guided'||model.mode==='independent'&&toggle.checked);
 function refresh(){
  const a=current(),remaining=seconds(),active=a?.status==='active';
  setText(heading,'Immersive practical'+(model?.mode?' · '+model.mode:''));
  setText(status,!valid?'Join the matching practical classroom as a student before opening this room.':!connected?'Disconnected or awaiting examination service':model?.configured===false?'Waiting for lecturer configuration':a?'Attempt '+a.number+' · '+a.status:'Ready to start');
  setText(timer,active?(remaining===null?'Untimed practical':'Remaining: '+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')):a?'Attempt locked':'');
  start.hidden=active;start.disabled=!connected||busy||!model?.mode||(a&&model.attemptLimit!==null&&a.number>=model.attemptLimit);
  submit.disabled=!canAct();guidance.hidden=model?.mode!=='independent';
  onView({model,canAct:canAct(),guidance:allowsGuidance()});
 }
 async function request(operation='',body){
  if(!valid||closed)return;
  if(busy){if(operation&&activeOperation===''&&canAct()){queued={operation,body};refresh()}return}
  busy=true;activeOperation=operation;refresh();
  try{
   const headers={Authorization:'Bearer '+identity.token};if(body!==undefined)headers['Content-Type']='application/json';
   const res=await fetch(base+(operation?'/'+operation:''),{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});
   const data=await res.json();if(!res.ok)throw Error(data.error||'Examination request failed');
   if(data.laboratory&&data.laboratory!==laboratory)throw Error('Open the assigned practical from the examination dashboard.');
   model=data;connected=true;receivedAt=performance.now();serverAt=current()?.serverTime??Date.now();
   if(current()){
    const signature=JSON.stringify([current().id,current().state]);
    if(signature!==lastState){lastState=signature;onState({...current().state,events:[]});}
   }
   if(operation)onMessage(data.feedback||'Examination state synchronized.');
  }catch(e){connected=false;onMessage(e.message)}
  finally{busy=false;activeOperation=null;const next=queued;queued=null;refresh();if(next&&canAct()&&!closed)request(next.operation,next.body)}
 }
 toggle.onchange=refresh;
 if(valid){const polling=setInterval(()=>request(),pollMs),countdown=setInterval(refresh,250);window.addEventListener('pagehide',()=>{closed=true;clearInterval(polling);clearInterval(countdown)},{once:true});queueMicrotask(()=>request())}
 else{status.textContent='Join the matching practical classroom as a student before opening this room.';queueMicrotask(refresh)}
 return {canAct,allowsGuidance,readOnly:()=>false,isPersonal:()=>false,send:(actionId,text)=>{if(!canAct()){onMessage('Practical is not active or is awaiting server confirmation.');return false}request('action',{actionId,...(actionId==='notes'?{text}:{})});return true}};
}
