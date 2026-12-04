import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-titration-browser-')),chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const server=spawn(process.execPath,['live-server/server.js'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),LIVE_PREVIEW_KEY:'',VSL_EXAM_STORE:''},stdio:'ignore'});
const browser=spawn(chrome,['--headless=new','--enable-unsafe-swiftshader','--no-first-run','--window-size=1280,900','--remote-debugging-port='+debug,'--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sockets=[];
async function until(check,label){for(let i=0;i<150;i++){try{const result=await check();if(result)return result}catch{}await sleep(100)}throw Error('Timed out: '+label)}
async function api(path,body,identity){const headers={'Content-Type':'application/json'};if(identity)headers.Authorization='Bearer '+identity.token;const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json();assert.ok(r.ok,JSON.stringify(d));return d}
async function tab(url){
 const target=await (await fetch('http://127.0.0.1:'+debug+'/json/new?'+encodeURIComponent(url),{method:'PUT'})).json(),ws=new WebSocket(target.webSocketDebuggerUrl);sockets.push(ws);
 await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject)});
 let seq=0;const pending=new Map();ws.on('message',raw=>{const d=JSON.parse(raw);if(pending.has(d.id)){pending.get(d.id)(d);pending.delete(d.id)}});
 async function call(method,params){const id=++seq;const d=await new Promise(resolve=>{pending.set(id,resolve);ws.send(JSON.stringify({id,method,params}))});if(d.error)throw Error(d.error.message);return d.result}
 async function evaluate(expression){const d=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(d.exceptionDetails)throw Error('Browser evaluation failed');return d.result.value}
 return {call,evaluate}
}
async function dashboard(identity){
 const page=await tab(base+'/practical-exam.html');await until(()=>page.evaluate("location.pathname.endsWith('practical-exam.html')&&document.readyState==='complete'"),'dashboard');
 await page.evaluate("sessionStorage.setItem('cnte-vsl-spatial-session',"+JSON.stringify(JSON.stringify(identity))+");setTimeout(()=>location.reload(),50)");return page
}
try{
 await until(async()=> (await fetch(base+'/api/health')).ok,'server');await until(async()=> (await fetch('http://127.0.0.1:'+debug+'/json/version')).ok,'Chrome');
 const teacher=await api('/api/rooms',{name:'Titration lecturer',mode:'spatial',spatialLab:'quantitative-chemistry'}),room='/api/rooms/'+teacher.room,exam=room+'/exam';
 const student=await api(room+'/join',{name:'Titration learner',mode:'spatial'});
 const faculty=await dashboard(teacher);await until(()=>faculty.evaluate("!document.querySelector('#configure').hidden"),'faculty form');
 await faculty.evaluate("document.querySelector('#activity').value='advanced-titration';document.querySelector('#mode').value='examination';document.querySelector('#configure').requestSubmit()");
 await until(()=>faculty.evaluate("!document.querySelector('#faculty').hidden"),'configured titration');
 const page=await dashboard(student),evaluate=page.evaluate;
 await until(()=>evaluate("document.querySelector('#immersiveLink')?.getAttribute('href')==='advanced-titration-room.html?exam=1'"),'titration link');
 await evaluate("setTimeout(()=>document.querySelector('#immersiveLink').click(),50)");
 await until(()=>evaluate("location.pathname.endsWith('advanced-titration-room.html')&&!!document.querySelector('#scene canvas')&&document.body.innerText.includes('Ready to start')"),'titration WebGL');
 await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Start practical').click()");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent.includes('Remaining:')&&!document.querySelector('[data-act=safety]').disabled"),'active exam');
 assert.equal(await evaluate("document.querySelector('#guide').textContent"),'');assert.equal(await evaluate("document.querySelector('#profCepres').hidden&&!document.querySelector('#profCepres h3').textContent&&!document.querySelector('#profCepres ul').textContent"),true);assert.equal(await evaluate("document.querySelector('.prof-learning').hidden&&!document.querySelector('.prof-learning h4').textContent&&!document.querySelector('.prof-knowledge-choices').children.length&&document.querySelector('.prof-tutor').hidden&&!document.querySelector('.prof-tutor-answer').textContent&&!document.querySelector('.prof-recommendation').textContent&&document.querySelector('.prof-tutor input').disabled"),true);
 const point=async(x,y,z)=>evaluate(`(async()=>{const T=await import('./node_modules/three/build/three.module.js');const c=document.querySelector('#scene canvas');c.scrollIntoView({block:'center'});const r=c.getBoundingClientRect(),cam=new T.PerspectiveCamera(40,r.width/r.height,.1,100);cam.position.set(5,4.5,8);cam.lookAt(0,.8,0);cam.updateMatrixWorld();const v=new T.Vector3(${x},${y},${z}).project(cam);return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2}})()`);
 async function mouse(type,p,buttons=0){await page.call('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:type==='mouseMoved'?'none':'left',buttons,clickCount:type==='mouseMoved'?0:1});await sleep(35)}
 const ppe=await point(-2.85,.47,1.05);await mouse('mouseMoved',ppe);await until(()=>evaluate("document.querySelector('#scene').innerText.includes('PPE station')"),'PPE hover');await mouse('mousePressed',ppe,1);await mouse('mouseReleased',ppe);
 const get=async()=> (await api(exam,undefined,student)).attempt.state;
 await until(async()=> (await get()).trial.ppe,'canvas safety');
 async function step(id,done,setup=''){await until(()=>evaluate("!document.querySelector('[data-act=safety]').disabled"),'ready');await evaluate(setup+"[...document.querySelectorAll('[data-act]')].find(b=>b.dataset.act==="+JSON.stringify(id)+").click()");await until(async()=>done(await get()),id)}
 async function prepare(){
  await step('flask',s=>s.trial.held==='flask');await step('bench',s=>s.trial.flask==='bench');await step('burette',s=>s.trial.held==='burette');await step('bench',s=>s.trial.burette==='bench');
  await step('sample',s=>s.trial.held==='sample');await step('flask',s=>!!s.trial.sampleMl);await step('store',s=>!s.trial.held);
  await step('reference',s=>s.trial.held==='reference');await step('burette',s=>s.trial.filled);await step('store',s=>!s.trial.held);
  await step('indicator',s=>s.trial.held==='indicator');await step('flask',s=>s.trial.indicatorAdded);await step('store',s=>!s.trial.held);await step('inspect',s=>s.trial.inspected);
 }
 for(let i=0;i<2;i++){
  await prepare();let s=await get();for(let j=0;j<8&&s.trial.pH<6.9;j++){const expected=s.trial.delivered+5;await step('deliver:5',v=>v.trial.delivered===expected);s=await get()}
  const expected=Math.round((s.trial.delivered+.1)*10)/10;
  if(i===0){await until(()=>evaluate("!document.querySelector('[data-act=safety]').disabled"),'stopcock ready');const valve=await point(1,1.18,.1);await mouse('mouseMoved',valve);await until(()=>evaluate("document.querySelector('#scene').innerText.includes('Burette stopcock')"),'valve hover');await mouse('mousePressed',valve,1);await mouse('mouseReleased',valve);await until(async()=> (await get()).trial.delivered===expected,'3D stopcock delivery')}
  else await step('deliver:.1',v=>v.trial.delivered===expected);
  await step('observe',v=>v.observed?.finalMl===expected,"document.querySelector('#initial').value='0';document.querySelector('#final').value="+expected+";document.querySelector('#eyeLevel').checked=true;");
  await step('record',v=>v.records.length===i+1);
  if(i===0)await step('next',v=>v.trial.delivered===0&&!v.trial.recorded);
 }
 const observed=await get(),mean=(observed.records[0].titre+observed.records[1].titre)/2,concentration=observed.baseMolarity*mean/observed.acidVolumeMl;
 assert.equal(observed.records[0].accepted,undefined);assert.equal(observed.trial.assignment,undefined);
 await step('calculate',s=>s.reportedM!==null,"document.querySelector('#calculation').value="+concentration.toFixed(5)+";");
 await step('notes',s=>s.notes.length>=30,"document.querySelector('#notes').value='Concordant virtual trials support the measured concentration.';");
 assert.equal(await evaluate("document.querySelector('#analysis').hidden"),true);
 assert.ok(await evaluate("!!document.querySelector('#curve polyline')"));
 await until(()=>evaluate("!document.querySelector('[data-act=safety]').disabled"),'submit ready');await evaluate("window.confirm=()=>true;[...document.querySelectorAll('button')].find(b=>b.textContent==='Submit and lock').click()");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent==='Attempt locked'"),'submitted');
 const roster=await api(exam,undefined,teacher),attempt=roster.learners[0].attempts[0];assert.equal(attempt.assessment.score,100);
 await faculty.evaluate("document.querySelector('#refresh').click()");await until(()=>faculty.evaluate("document.body.innerText.includes('Attempt 1 · submitted')"),'review roster');
 await faculty.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Approve attempt').click()");
 await until(()=>evaluate("!document.querySelector('#analysis').hidden&&document.querySelector('#analysis').textContent.includes('Concordant mean')"),'approved concentration and uncertainty');
 const report=await api(exam+'/report',undefined,student);assert.equal(report.laboratory,'advanced-titration');assert.equal(report.records[0].assessment.score,100);assert.equal(report.records[0].observations.length,2);
 console.log('Advanced titration browser passed: faculty assignment, actual 3D stopcock, two concordant trials, observed pH curve, calculation, formal score 100/100 and approval.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}
