import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {TRAINING_LABS} from '../src/trainingRoomState.js';
const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-training-exam-')),chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const server=spawn(process.execPath,['live-server/server.js'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),LIVE_PREVIEW_KEY:'',VSL_EXAM_STORE:''},stdio:'ignore'});
const browser=spawn(chrome,['--headless=new','--enable-unsafe-swiftshader','--no-first-run','--window-size=1280,900','--remote-debugging-port='+debug,'--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sockets=[];
async function until(check,label){for(let i=0;i<200;i++){try{const result=await check();if(result)return result}catch{}await sleep(100)}throw Error('Timed out: '+label)}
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
 for(const lab of TRAINING_LABS){
 const scenario=lab.slice(9),teacher=await api('/api/rooms',{name:'Applied skills lecturer',mode:'spatial',spatialLab:lab}),room='/api/rooms/'+teacher.room,exam=room+'/exam';
 const student=await api(room+'/join',{name:'Applied skills learner',mode:'spatial'}),faculty=await dashboard(teacher);
 await until(()=>faculty.evaluate("!document.querySelector('#configure').hidden&&document.querySelector('#activity').options.length==="+(lab==='training-medical'?3:1)+"&&document.querySelector('#activity').value==="+JSON.stringify(lab)),'training configuration');
 await faculty.evaluate("document.querySelector('#mode').value='examination';document.querySelector('#configure').requestSubmit()");
 await until(()=>faculty.evaluate("!document.querySelector('#faculty').hidden"),'configured exam');
 const page=await dashboard(student),evaluate=page.evaluate;
 const click=expr=>until(()=>evaluate("(()=>{const b="+expr+";if(!b||b.disabled)return false;b.click();return true})()"),'control '+expr);
 const control=name=>"[...document.querySelectorAll('#controls button')].find(b=>b.textContent==="+JSON.stringify(name)+")";
 await until(()=>evaluate("document.querySelector('#immersiveLink')?.getAttribute('href')==="+JSON.stringify('training-room.html?exam=1&scenario='+scenario)),'studio link');
 await page.call('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:2,mobile:true});
 await evaluate("setTimeout(()=>document.querySelector('#immersiveLink').click(),50)");
 await until(()=>evaluate("location.pathname.endsWith('/training-room.html')&&!!document.querySelector('#stage canvas')&&document.body.innerText.includes('Ready to start')"),'training room');
 await click("[...document.querySelectorAll('.exam-panel button')].find(b=>b.textContent==='Start practical')");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent.includes('Remaining:')&&!document.querySelector('#controls button').disabled"),'active attempt');
 assert.ok(await evaluate("document.querySelector('#profCepres').hidden&&document.querySelector('#steps').hidden&&document.querySelector('#reset').hidden&&document.querySelector('#scenario').disabled&&document.querySelector('#instruction').hidden"));
 const get=async()=> (await api(exam,undefined,student)).attempt,initial=await get(),act=id=>api(exam+'/action',{actionId:id},student);
 assert.equal(initial.assignment.id,lab);
 if(scenario==='engineering')for(const [i,value] of [32,64].entries()){await until(()=>evaluate("!document.querySelector('#gauge').disabled"),'gauge ready');await evaluate("document.querySelector('#gauge').value="+value+";document.querySelector('#gauge').dispatchEvent(new Event('change'))");await until(async()=> (await get()).state.opening===value,'gauge acknowledged');await click(control('Record dimension'));await until(async()=> (await get()).state.records.length===i+1,'recorded dimension')}
 if(scenario==='medical')for(const [i,region] of ['Flat front panel','Right-hand button group','Outer shell','Lower support base'].entries()){await click(control('Select '+region));await until(async()=> (await get()).state.records.length===i+1,'recorded region')}
 if(scenario==='tvet'){await act('move:0.700:-0.250');await act('rotate:5');await until(()=>evaluate("!document.querySelector('#controls button').disabled&&document.querySelector('#measurement').textContent.includes('Position and orient')"),'alignment ready');await sleep(2200);await click(control('Rotate left'));await until(async()=> (await get()).state.pose.angle===0,'rotated');await click(control('Confirm fit'));await until(async()=> (await get()).state.fit,'recorded fit');}
 const origin=await evaluate('performance.timeOrigin');await evaluate("setTimeout(()=>location.reload(),50)");
 await until(()=>evaluate("performance.timeOrigin!=="+origin+"&&document.querySelector('#immersiveExamTimer')?.textContent.includes('Remaining:')&&document.querySelector('#notebook').textContent!=='No observations recorded.'"),'reload');
 assert.equal((await get()).id,initial.id);assert.equal((await get()).deadlineAt,initial.deadlineAt);
 const submit="[...document.querySelectorAll('.exam-panel button')].find(b=>b.textContent==='Submit and lock')";
 await evaluate("window.confirm=()=>true");await click(submit);await until(async()=> (await get()).status==='submitted','submitted');
 assert.equal((await get()).assessment,undefined);const attempt=(await api(exam,undefined,teacher)).learners[0].attempts[0];assert.equal(attempt.assessment.score,100);
 await faculty.evaluate("document.querySelector('#refresh').click()");await until(()=>faculty.evaluate("document.querySelector('#roster').innerText.includes('submitted')"),'review roster');
 await faculty.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Approve attempt').click()");
 await until(()=>evaluate("document.querySelector('#coach').textContent.includes('Faculty-approved assessment: 100/100')"),'approved score');
 const report=await api(exam+'/report',undefined,student);assert.equal(report.laboratory,lab);assert.equal(report.records[0].assessment.score,100);
 console.log('Applied Skills browser passed: '+lab+', mobile virtual controls, reload, 100/100 and faculty approval.');
 }
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}