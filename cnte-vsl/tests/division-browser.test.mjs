import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-division-browser-')),chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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
 const teacher=await api('/api/rooms',{name:'Optical lecturer',mode:'spatial',spatialLab:'plant'}),room='/api/rooms/'+teacher.room,exam=room+'/exam',student=await api(room+'/join',{name:'Optical learner',mode:'spatial'});
 const faculty=await dashboard(teacher);await until(()=>faculty.evaluate("!document.querySelector('#configure').hidden"),'faculty form');
 await faculty.evaluate("document.querySelector('#activity').value='division';document.querySelector('#mode').value='examination';document.querySelector('#configure').requestSubmit()");
 await until(()=>faculty.evaluate("!document.querySelector('#faculty').hidden"),'configured optical assessment');
 const page=await dashboard(student),evaluate=page.evaluate;
 const click=expr=>until(()=>evaluate("(()=>{const b="+expr+";if(!b||b.disabled)return false;b.click();return true})()"),'control '+expr);
 await until(()=>evaluate("document.querySelector('#immersiveLink')?.getAttribute('href')==='division-room.html?exam=1'"),'optical link');
 await evaluate("setTimeout(()=>document.querySelector('#immersiveLink').click(),50)");
 await until(()=>evaluate("location.pathname.endsWith('division-room.html')&&!!document.querySelector('#scene canvas')&&document.body.innerText.includes('Ready to start')"),'optical WebGL');
 await click("[...document.querySelectorAll('button')].find(b=>b.textContent==='Start practical')");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent.includes('Remaining:')&&!document.querySelector('[data-act=ppe]').disabled"),'active exam');
 assert.ok(await evaluate("document.querySelector('#profCepres').hidden&&document.querySelector('#guide').textContent===''&&document.querySelector('#analysis').hidden"));
 const get=async()=> (await api(exam,undefined,student)).attempt;
 async function step(id,done){await click("document.querySelector('[data-act="+JSON.stringify(id)+"]')");await until(async()=>done((await get()).state),id)}
 await step('ppe',s=>s.ppe);
 const point=async(x,y,z)=>evaluate(`(async()=>{const T=await import('./node_modules/three/build/three.module.js');const c=document.querySelector('#scene canvas');c.scrollIntoView({block:'center'});const r=c.getBoundingClientRect(),cam=new T.PerspectiveCamera(40,r.width/r.height,.1,100);cam.position.set(4.7,3.9,6.5);cam.lookAt(0,.65,0);cam.updateMatrixWorld();const v=new T.Vector3(${x},${y},${z}).project(cam);return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2}})()`);
 async function mouse(type,p,buttons=0){await page.call('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:type==='mouseMoved'?'none':'left',buttons,clickCount:type==='mouseMoved'?0:1});await sleep(40)}
 await until(()=>evaluate("!document.querySelector('[data-act=ppe]').disabled"),'blank ready');
 const blank=await point(-2.2,.50,-.65),prism=await point(-1.35,.57,0);
 await mouse('mouseMoved',blank);await until(()=>evaluate("document.querySelector('#scene').innerText.includes('PREPARED DIAGRAM')"),'blank hover');
 await mouse('mousePressed',blank,1);await mouse('mouseMoved',{x:(blank.x+prism.x)/2,y:(blank.y+prism.y)/2},1);await mouse('mouseMoved',prism,1);await mouse('mouseReleased',prism);await until(async()=> (await get()).state.mounted,'canvas blank drag');
 await step('magnification:10',s=>s.magnification===10);await step('magnification:40',s=>s.magnification===40);await step('focus:3',s=>s.focus===3);await step('measure',s=>s.observed);const labels=(await get()).state.panels;assert.ok(await evaluate("document.querySelector('#sequencePanel').hidden"));await until(()=>evaluate("!document.querySelector('#classification').disabled"),'comparison ready');await evaluate("document.querySelector('#classification').value='four';document.querySelector('#classification').dispatchEvent(new Event('change'))");await until(async()=> (await get()).state.classification==='four','comparison recorded');for(let i=1;i<=3;i++){await until(()=>evaluate("!document.querySelector('#marker"+i+"').disabled"),'marker ready '+i);await evaluate("document.querySelector('#marker"+i+"').value="+JSON.stringify(labels[i-1])+";document.querySelector('#marker"+i+"').dispatchEvent(new Event('change'))");await until(async()=> (await get()).state.identifications[i-1]===labels[i-1],'marker '+i)}await until(()=>evaluate("document.querySelectorAll('#countGraph circle').length===20"),'fictional grid');const count=(await get()).state.icons.filter(Boolean).length;await evaluate("document.querySelector('#count').value="+count);await step('count',s=>s.count===count);
 const observed=(await get()).state,c=observed.count*5;
 await evaluate("document.querySelector('#concentration').value="+c.toFixed(3));await step('calculate',s=>s.reported!==null);await step('record',s=>s.records.length===1);
 assert.ok(await evaluate("document.querySelector('#analysis').hidden"));
 const origin=await evaluate('performance.timeOrigin');await evaluate("setTimeout(()=>location.reload(),50)");await until(()=>evaluate("performance.timeOrigin!=="+origin+"&&document.querySelector('#notebook').textContent.includes('reported')"),'record reload');
 await evaluate("window.confirm=()=>true");await click("[...document.querySelectorAll('button')].find(b=>b.textContent==='Submit and lock')");
 await until(async()=> (await get()).status==='submitted','submitted');assert.equal((await api(exam,undefined,teacher)).learners[0].attempts[0].assessment.score,100);
 await faculty.evaluate("document.querySelector('#refresh').click()");await until(()=>faculty.evaluate("document.querySelector('#roster').textContent.includes('submitted')"),'review roster');await faculty.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Approve attempt').click()");
 await until(()=>evaluate("!document.querySelector('#analysis').hidden&&document.querySelector('#analysis').textContent.includes('Illustrated count')"),'approved analysis');
 const report=await api(exam+'/report',undefined,student);assert.equal(report.laboratory,'division');assert.equal(report.records[0].assessment.score,100);
 await evaluate("setTimeout(()=>location.href='division-room.html',50)");await until(()=>evaluate("location.search===''&&!!document.querySelector('#scene canvas')&&document.querySelector('#guide').textContent.length>0"),'local guided practice');
 await evaluate("document.querySelector('#localMode').value='independent';document.querySelector('#localMode').dispatchEvent(new Event('change'))");assert.ok(await evaluate("document.querySelector('#profCepres').hidden"));
 await evaluate("document.querySelector('#playSequence').click()");await until(()=>evaluate("document.querySelector('#sequence').textContent.includes('Two cells')"),'mitosis sequence');await evaluate("document.querySelector('#sequenceMode').value='meiosis';document.querySelector('#playSequence').click()");await until(()=>evaluate("document.querySelector('#sequence').textContent.includes('Four cells')"),'meiosis sequence');await page.call('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:2,mobile:true});assert.ok(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"));
 console.log('Division browser passed: 3D reference drag, repeated readings, server grading, reload, faculty approval, reviewed repeatability and mobile learning modes.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}