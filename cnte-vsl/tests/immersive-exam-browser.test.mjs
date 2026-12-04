import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-immersive-exam-'));
const chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const server=spawn(process.execPath,['live-server/server.js'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),LIVE_PREVIEW_KEY:'',VSL_EXAM_STORE:''},stdio:'ignore'});
const browser=spawn(chrome,['--headless=new','--enable-unsafe-swiftshader','--no-first-run','--window-size=1280,900','--remote-debugging-port='+debug,'--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let ws;
async function until(check,label){for(let i=0;i<150;i++){try{const result=await check();if(result)return result}catch{}await sleep(100)}throw Error('Timed out: '+label)}
async function api(path,body,identity){const headers={'Content-Type':'application/json'};if(identity)headers.Authorization='Bearer '+identity.token;const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json();assert.ok(r.ok,JSON.stringify(d));return d}
try{
 await until(async()=> (await fetch(base+'/api/health')).ok,'server');await until(async()=> (await fetch('http://127.0.0.1:'+debug+'/json/version')).ok,'Chrome');
 const teacher=await api('/api/rooms',{name:'Immersive lecturer',mode:'spatial',spatialLab:'quantitative-chemistry'});
 const room='/api/rooms/'+teacher.room,exam=room+'/exam',student=await api(room+'/join',{name:'Immersive learner',mode:'spatial'});
 await api(exam,{mode:'examination',durationMinutes:5,attemptLimit:1},teacher);
 const target=await (await fetch('http://127.0.0.1:'+debug+'/json/new?'+encodeURIComponent(base+'/practical-exam.html'),{method:'PUT'})).json();
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject)});
 let seq=0;const pending=new Map();ws.on('message',raw=>{const d=JSON.parse(raw);if(pending.has(d.id)){pending.get(d.id)(d);pending.delete(d.id)}});
 async function call(method,params){const id=++seq;const d=await new Promise(resolve=>{pending.set(id,resolve);ws.send(JSON.stringify({id,method,params}))});if(d.error)throw Error(d.error.message);return d.result}
 async function evaluate(expression){const d=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(d.exceptionDetails)throw Error('Browser evaluation failed');return d.result.value}
 await until(()=>evaluate("location.pathname.endsWith('practical-exam.html')&&document.readyState==='complete'"),'dashboard');
 await evaluate("sessionStorage.setItem('cnte-vsl-spatial-session',"+JSON.stringify(JSON.stringify(student))+");setTimeout(()=>location.reload(),50)");
 await until(()=>evaluate("!document.querySelector('#learner').hidden"),'learner dashboard');
 await evaluate("setTimeout(()=>document.querySelector('#immersiveLink').click(),50)");
 await until(()=>evaluate("location.search==='?exam=1'&&!!document.querySelector('#scene canvas')&&document.body.innerText.includes('Ready to start')"),'immersive WebGL');
 await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Start practical').click()");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent.includes('Remaining:')&&!document.querySelector('[data-action=ppe]').disabled"),'active attempt');
 assert.equal(await evaluate("document.querySelector('#guide').textContent"),'');assert.equal(await evaluate("document.querySelector('#profCepres').hidden&&!document.querySelector('#profCepres h3').textContent&&!document.querySelector('#profCepres ul').textContent"),true);assert.equal(await evaluate("document.querySelector('.prof-learning').hidden&&!document.querySelector('.prof-learning h4').textContent&&!document.querySelector('.prof-knowledge-choices').children.length&&document.querySelector('.prof-tutor').hidden&&!document.querySelector('.prof-tutor-answer').textContent&&!document.querySelector('.prof-recommendation').textContent&&document.querySelector('.prof-tutor input').disabled"),true);assert.equal(await evaluate("document.querySelector('#restart').hidden&&document.querySelector('#download').hidden&&document.querySelector('aside details').hidden"),true);
 async function point(x,y,z){
  return evaluate(`(async()=>{const T=await import('./node_modules/three/build/three.module.js');const c=document.querySelector('#scene canvas');c.scrollIntoView({block:'center'});const r=c.getBoundingClientRect(),camera=new T.PerspectiveCamera(40,r.width/r.height,.1,100);camera.position.set(5,4.5,8);camera.lookAt(0,.8,0);camera.updateMatrixWorld();const v=new T.Vector3(${x},${y},${z}).project(camera);return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2}})()`)
 }
 async function mouse(type,p,buttons=0){await call('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:type==='mouseMoved'?'none':'left',buttons,clickCount:type==='mouseMoved'?0:1});await sleep(35)}
 const ppe=await point(-3,.47,-.85);await mouse('mousePressed',ppe,1);await mouse('mouseReleased',ppe);
 await until(async()=> (await api(exam,undefined,student)).attempt.state.ppe,'3D PPE click');
 const timeOrigin=await evaluate('performance.timeOrigin'),beforeReload=(await api(exam,undefined,student)).attempt;
 await evaluate("setTimeout(()=>location.reload(),50)");
 await until(()=>evaluate("performance.timeOrigin!=="+timeOrigin+"&&!!document.querySelector('#scene canvas')&&document.querySelector('#immersiveExamTimer')?.textContent.includes('Remaining:')&&!document.querySelector('[data-action=ppe]').disabled"),'recovered immersive attempt');
 const afterReload=(await api(exam,undefined,student)).attempt;
 assert.equal(afterReload.id,beforeReload.id);assert.equal(afterReload.deadlineAt,beforeReload.deadlineAt);assert.equal(afterReload.state.ppe,true);
 await until(()=>evaluate("!document.querySelector('[data-action=ppe]').disabled"),'PPE synchronized');
 await evaluate("window.dragTrace=[];for(const event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','click'])document.querySelector('#scene canvas').addEventListener(event,e=>window.dragTrace.push([e.type,e.clientX,e.clientY,e.buttons,e.pointerId]),true)");
 for(let retry=0;retry<3;retry++){
  const reference=await point(-2.85,.36,.75),balance=await point(-2,.79,.30);
  assert.deepEqual(await evaluate("[document.elementFromPoint("+reference.x+","+reference.y+")?.tagName,document.elementFromPoint("+balance.x+","+balance.y+")?.tagName]"),['CANVAS','CANVAS']);
  await mouse('mouseMoved',reference);await until(()=>evaluate("document.querySelector('#scene').innerText.includes('50 g reference')"),'reference hover');
  await mouse('mousePressed',reference,1);await sleep(80);
  await mouse('mouseMoved',{x:(reference.x+balance.x)/2,y:(reference.y+balance.y)/2},1);
  await mouse('mouseMoved',balance,1);await sleep(80);await mouse('mouseReleased',balance);
  await sleep(300);if((await api(exam,undefined,student)).attempt.state.calibrated)break;console.log('Reference drag diagnostic',reference,balance,await evaluate('window.dragTrace.splice(0)'),await evaluate("document.querySelector('#feedback').textContent+' | '+document.querySelector('#scene').innerText"));
 }
 await until(async()=> (await api(exam,undefined,student)).attempt.state.calibrated,'3D reference drag');
 const steps=[
  ["document.querySelector('[data-action=container]').click()",s=>s.container],
  ["document.querySelector('[data-action=tare]').click()",s=>s.tared],
  ["document.querySelector('#mass').value='0.583';[...document.querySelectorAll('[data-mass-adjust]')].find(b=>Number(b.dataset.massAdjust)===.001).click();document.querySelector('[data-action=weigh]').click()",s=>s.massG===.584],
  ["document.querySelector('[data-action=dissolve]').click()",s=>s.dissolved,'Illustrative stirring motion'],
  ["document.querySelector('[data-action=transfer]').click()",s=>s.transferred,'Illustrative quantitative transfer'],
  ['@pour',s=>s.volumetric.ml===21],
  ...[41,61,81].map(n=>["document.querySelector('[data-deliver=\\\"20\\\"]').click()",s=>s.volumetric.ml===n]),
  ...[86,91,96].map(n=>["[...document.querySelectorAll('[data-deliver]')].find(b=>Number(b.dataset.deliver)===5).click()",s=>s.volumetric.ml===n]),
  ...[97,98,99,100].map(n=>["[...document.querySelectorAll('[data-deliver]')].find(b=>Number(b.dataset.deliver)===1).click()",s=>s.volumetric.ml===n]),
  ["document.querySelector('#volume').value='100';document.querySelector('#eyeLevel').checked=true;document.querySelector('#readMeniscus').click()",s=>s.volumetric.observed===100],
  ["document.querySelector('#confirmVolume').click()",s=>s.volumeMl===100],
  ["document.querySelector('[data-action=mix]').click()",s=>s.mixed,'Illustrative solution mixing'],
  ["document.querySelector('[data-action=record]').click()",s=>s.records.length===1]
 ];
 for(const [i,[action,done,visual]] of steps.entries()){await until(()=>evaluate("!document.querySelector('[data-action=ppe]').disabled"),'controls ready');if(action==='@pour'){const water=await point(2.8,.6,-.8);await mouse('mousePressed',water,1);await mouse('mouseReleased',water)}else await evaluate(action);await until(async()=>done((await api(exam,undefined,student)).attempt.state),'step '+i);if(visual)await until(()=>evaluate("document.querySelector('#operationVisual').textContent==="+JSON.stringify(visual)),visual)}
 assert.equal(await evaluate("document.querySelector('#measurementUncertainty').hidden"),true);
 const beforeNavigation=(await api(exam,undefined,student)).attempt.state;
 const clickView=label=>evaluate("[...document.querySelectorAll('.chemistry-view-buttons button')].find(b=>b.textContent==="+JSON.stringify(label)+").click()");
 const position=()=>evaluate("document.querySelector('#navigationStatus').textContent");
 await clickView('First-person');await until(async()=> (await position()).startsWith('First-person'),'first-person view');
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});
 try{await until(async()=>{const z=Number((await position()).split('Z ')[1]);return z>1.7&&z<1.82},'collision-aware forward movement');await sleep(350);const z=Number((await position()).split('Z ')[1]);assert.ok(z>1.7&&z<1.82)}finally{await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87})}
 await clickView('Third-person');await until(async()=> (await position()).startsWith('Third-person'),'third-person view');
 await clickView('Eye-level meniscus');await until(async()=> (await position()).startsWith('Eye-level meniscus'),'eye-level camera');
 assert.deepEqual((await api(exam,undefined,student)).attempt.state,beforeNavigation);
 await clickView('Overview');
 await until(()=>evaluate("!document.querySelector('[data-action=ppe]').disabled"),'ready to submit');
 await evaluate("window.confirm=()=>true;[...document.querySelectorAll('button')].find(b=>b.textContent==='Submit and lock').click()");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent==='Attempt locked'"),'locked');
 const roster=await api(exam,undefined,teacher),attempt=roster.learners[0].attempts[0];assert.equal(attempt.assessment.score,100);assert.equal(attempt.status,'submitted');
 assert.equal(await evaluate("document.querySelector('[data-action=ppe]').disabled"),true);
 await api(exam+'/review',{studentId:student.id,attemptId:attempt.id,decision:'approved',comment:'Reviewed presentation pilot'},teacher);
 await until(()=>evaluate("!document.querySelector('#measurementUncertainty').hidden&&document.querySelector('#measurementUncertainty').textContent.includes('not used for grading')"),'reviewed uncertainty analysis');
 for(const mode of ['guided','independent']){
  const lecturer=await api('/api/rooms',{name:'Mode lecturer',mode:'spatial',spatialLab:'quantitative-chemistry'});
  const path='/api/rooms/'+lecturer.room,identity=await api(path+'/join',{name:'Mode learner',mode:'spatial'});
  await api(path+'/exam',{mode},lecturer);
  await evaluate("sessionStorage.setItem('cnte-vsl-spatial-session',"+JSON.stringify(JSON.stringify(identity))+");setTimeout(()=>location.reload(),50)");
  await until(()=>evaluate("document.querySelector('.exam-panel h2')?.textContent.includes("+JSON.stringify(mode)+")&&document.body.innerText.includes('Ready to start')"),mode+' ready');
  await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Start practical').click()");
  await until(()=>evaluate("!document.querySelector('[data-action=ppe]').disabled"),mode+' active');
  if(mode==='guided'){
   assert.ok(await evaluate("document.querySelector('#guide').textContent.length>0"));assert.equal(await evaluate("!document.querySelector('#profCepres').hidden"),true);
   await evaluate("document.querySelector('[data-action=ppe]').click()");await until(async()=> (await api(path+'/exam',undefined,identity)).attempt.state.ppe,'guided preparation');
   await until(()=>evaluate("!!document.querySelector('#scene canvas')&&!!document.querySelector('#navigationStatus')&&!document.querySelector('[data-action=ppe]').disabled"),'guided apparatus ready');
   const stored=await point(-4.43,.66,-2.65),bench=await point(-2,.75,0);
   await mouse('mouseMoved',stored);await until(()=>evaluate("document.querySelector('#scene').innerText.includes('Stored reference mass')"),'storage hover');
   await mouse('mousePressed',stored,1);await mouse('mouseMoved',{x:(stored.x+bench.x)/2,y:(stored.y+bench.y)/2},1);await mouse('mouseMoved',bench,1);await mouse('mouseReleased',bench);
   await until(async()=> (await api(path+'/exam',undefined,identity)).attempt.state.calibrated,'storage apparatus collection');
  }
  else{
   assert.equal(await evaluate("document.querySelector('#guide').textContent"),'');assert.equal(await evaluate("document.querySelector('#profCepres').hidden&&!document.querySelector('#profCepres h3').textContent&&!document.querySelector('#profCepres ul').textContent"),true);assert.equal(await evaluate("document.querySelector('.prof-learning').hidden&&!document.querySelector('.prof-learning h4').textContent&&!document.querySelector('.prof-knowledge-choices').children.length&&document.querySelector('.prof-tutor').hidden&&!document.querySelector('.prof-tutor-answer').textContent&&!document.querySelector('.prof-recommendation').textContent&&document.querySelector('.prof-tutor input').disabled"),true);
   await evaluate("document.querySelector('.exam-panel input[type=checkbox]').click()");
   await until(()=>evaluate("document.querySelector('#guide').textContent.length>0&&!document.querySelector('#profCepres').hidden"),'optional guidance');
  }
 }
 console.log('Immersive examination browser passed: WebGL, real canvas PPE click, reference drag and solvent delivery, accessible full practical, formal restrictions, countdown, server score 100/100, guided mode, storage collection, optional independent guidance, collision-aware navigation, eye-level camera, instrument adjustments, operation animations and reviewed uncertainty display.');
}finally{ws?.close();browser.kill();server.kill()}
