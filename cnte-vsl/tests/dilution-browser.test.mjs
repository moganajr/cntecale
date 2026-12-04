import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-dilution-browser-')),chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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
 const teacher=await api('/api/rooms',{name:'Dilution lecturer',mode:'spatial',spatialLab:'quantitative-chemistry'}),room='/api/rooms/'+teacher.room,exam=room+'/exam';
 const student=await api(room+'/join',{name:'Dilution learner',mode:'spatial'});
 const faculty=await dashboard(teacher);await until(()=>faculty.evaluate("!document.querySelector('#configure').hidden"),'faculty form');
 await faculty.evaluate("document.querySelector('#activity').value='dilution';document.querySelector('#mode').value='examination';document.querySelector('#configure').requestSubmit()");
 await until(()=>faculty.evaluate("!document.querySelector('#faculty').hidden"),'configured dilution assessment');
 const page=await dashboard(student),evaluate=page.evaluate;
 await until(()=>evaluate("document.querySelector('#immersiveLink')?.getAttribute('href')==='dilution-room.html?exam=1'"),'dilution link');
 await evaluate("setTimeout(()=>document.querySelector('#immersiveLink').click(),50)");
 await until(()=>evaluate("location.pathname.endsWith('dilution-room.html')&&!!document.querySelector('#scene canvas')&&document.body.innerText.includes('Ready to start')"),'dilution WebGL');
 await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Start practical').click()");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent.includes('Remaining:')&&!document.querySelector('[data-act=ppe]').disabled"),'active exam');
 assert.equal(await evaluate("document.querySelector('#guide').textContent"),'');assert.equal(await evaluate("document.querySelector('#profCepres').hidden&&!document.querySelector('#profCepres h3').textContent&&!document.querySelector('#profCepres ul').textContent"),true);assert.equal(await evaluate("document.querySelector('.prof-learning').hidden&&!document.querySelector('.prof-learning h4').textContent&&!document.querySelector('.prof-knowledge-choices').children.length&&document.querySelector('.prof-tutor').hidden&&!document.querySelector('.prof-tutor-answer').textContent&&!document.querySelector('.prof-recommendation').textContent&&document.querySelector('.prof-tutor input').disabled"),true);
 const point=async(x,y,z)=>evaluate(`(async()=>{const T=await import('./node_modules/three/build/three.module.js');const c=document.querySelector('#scene canvas');c.scrollIntoView({block:'center'});const r=c.getBoundingClientRect(),cam=new T.PerspectiveCamera(40,r.width/r.height,.1,100);cam.position.set(5,4.5,8);cam.lookAt(0,.8,0);cam.updateMatrixWorld();const v=new T.Vector3(${x},${y},${z}).project(cam);return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2}})()`);
 async function mouse(type,p,buttons=0){await page.call('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:type==='mouseMoved'?'none':'left',buttons,clickCount:type==='mouseMoved'?0:1});await sleep(35)}
 const ppe=await point(-2.85,.47,1.05);await mouse('mouseMoved',ppe);await until(()=>evaluate("document.querySelector('#scene').innerText.includes('PPE station')"),'PPE hover');await mouse('mousePressed',ppe,1);await mouse('mouseReleased',ppe);
 await until(async()=> (await api(exam,undefined,student)).attempt.state.ppe,'canvas PPE');
 async function step(id,done,setup=''){await until(()=>evaluate("!document.querySelector('[data-act=ppe]').disabled"),'ready');await evaluate(setup+"[...document.querySelectorAll('[data-act]')].find(b=>b.dataset.act==="+JSON.stringify(id)+").click()");await until(async()=>done((await api(exam,undefined,student)).attempt.state),id)}
 const initial=(await api(exam,undefined,student)).attempt.state,aliquot=Math.round(initial.targetM*initial.finalMl/initial.stockM*100)/100;
 await step('plan',s=>s.planMl===aliquot,"document.querySelector('#plan').value="+aliquot+";");
 await step('pipette',s=>s.pipette);await step('rinse',s=>s.rinsed);await step('aspirate',s=>s.aspiratedMl===aliquot,"document.querySelector('#aliquot').value="+aliquot+";");
 await until(()=>evaluate("!document.querySelector('[data-act=ppe]').disabled"),'pipette ready');
 const pipette=await point(-1.65,.48,.75),flask=await point(1.4,.95,0);await mouse('mouseMoved',pipette);await until(()=>evaluate("document.querySelector('#scene').innerText.includes('Virtual pipette')"),'pipette hover');
 await mouse('mousePressed',pipette,1);await mouse('mouseMoved',{x:(pipette.x+flask.x)/2,y:(pipette.y+flask.y)/2},1);await mouse('mouseMoved',flask,1);await mouse('mouseReleased',flask);
 await until(async()=> (await api(exam,undefined,student)).attempt.state.transferred,'3D pipette transfer');
 let volume=aliquot;for(const amount of [20,5,1,.1])while(initial.finalMl-volume+1e-6>=amount){volume=Math.round((volume+amount)*10)/10;const expected=volume;await step('deliver:'+amount,s=>s.volumeMl===expected)}
 await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Eye-level meniscus').click()");
 await step('meniscus',s=>s.observedMl===100,"document.querySelector('#volume').value='100';document.querySelector('#eyeLevel').checked=true;");
 await step('confirm',s=>s.confirmed);await step('mix',s=>s.mixed);await step('calculate',s=>s.reportedM!==null,"document.querySelector('#calculation').value="+(initial.stockM*aliquot/100).toFixed(5)+";");
 await step('record',s=>s.records.length===1);assert.equal(await evaluate("document.querySelector('#analysis').hidden"),true);
 await until(()=>evaluate("!document.querySelector('[data-act=ppe]').disabled"),'submit ready');await evaluate("window.confirm=()=>true;[...document.querySelectorAll('button')].find(b=>b.textContent==='Submit and lock').click()");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent==='Attempt locked'"),'submitted');
 const roster=await api(exam,undefined,teacher),attempt=roster.learners[0].attempts[0];assert.equal(attempt.assessment.score,100);
 await faculty.evaluate("document.querySelector('#refresh').click()");await until(()=>faculty.evaluate("document.body.innerText.includes('Attempt 1 · submitted')"),'review roster');
 await faculty.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Approve attempt').click()");
 await until(()=>evaluate("!document.querySelector('#analysis').hidden"),'approved uncertainty');
 const report=await api(exam+'/report',undefined,student);assert.equal(report.laboratory,'dilution');assert.equal(report.records[0].assessment.score,100);
 await evaluate("setTimeout(()=>location.href='dilution-room.html',50)");await until(()=>evaluate("location.search===''&&!!document.querySelector('#scene canvas')"),'local practice');
 assert.ok(await evaluate("document.querySelector('#guide').textContent.length>0"));
 await evaluate("document.querySelector('#localMode').value='independent';document.querySelector('#localMode').dispatchEvent(new Event('change'))");assert.equal(await evaluate("document.querySelector('#guide').textContent"),'');assert.equal(await evaluate("document.querySelector('#profCepres').hidden&&!document.querySelector('#profCepres h3').textContent&&!document.querySelector('#profCepres ul').textContent"),true);assert.equal(await evaluate("document.querySelector('.prof-learning').hidden&&!document.querySelector('.prof-learning h4').textContent&&!document.querySelector('.prof-knowledge-choices').children.length&&document.querySelector('.prof-tutor').hidden&&!document.querySelector('.prof-tutor-answer').textContent&&!document.querySelector('.prof-recommendation').textContent&&document.querySelector('.prof-tutor input').disabled"),true);
 await evaluate("document.querySelector('#localGuide').click()");assert.ok(await evaluate("document.querySelector('#guide').textContent.length>0"));
 console.log('Dilution browser acceptance passed: configuration, randomized assignment, 3D pipette transfer, incremental delivery, eye-level measurement, server score 100/100, approval and uncertainty.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}
