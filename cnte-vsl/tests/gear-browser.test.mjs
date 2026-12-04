import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {GEAR_PARTS,GEAR_DOCK} from '../src/gearRoomState.js';
const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-gear-exam-')),chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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
 const teacher=await api('/api/rooms',{name:'Mechanical lecturer',mode:'spatial',spatialLab:'engineering'}),room='/api/rooms/'+teacher.room,exam=room+'/exam';
 const student=await api(room+'/join',{name:'Mechanical learner',mode:'spatial'}),faculty=await dashboard(teacher);
 await until(()=>faculty.evaluate("!document.querySelector('#configure').hidden&&document.querySelector('#activity').options.length===1&&document.querySelector('#activity').value==='engineering'"),'mechanical configuration');
 await faculty.evaluate("document.querySelector('#mode').value='examination';document.querySelector('#configure').requestSubmit()");
 await until(()=>faculty.evaluate("!document.querySelector('#faculty').hidden"),'configured exam');
 const page=await dashboard(student),evaluate=page.evaluate;
 const click=expr=>until(()=>evaluate("(()=>{const b="+expr+";if(!b||b.disabled)return false;b.click();return true})()"),'control '+expr);
 await until(()=>evaluate("document.querySelector('#immersiveLink')?.getAttribute('href')==='gear-room.html?exam=1'"),'mechanical exam link');
 await page.call('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:2,mobile:true});
 await evaluate("setTimeout(()=>document.querySelector('#immersiveLink').click(),50)");
 await until(()=>evaluate("location.pathname.endsWith('/gear-room.html')&&!!document.querySelector('#stage canvas')&&document.body.innerText.includes('Ready to start')"),'mechanical room');
 await click("[...document.querySelectorAll('.exam-panel button')].find(b=>b.textContent==='Start practical')");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent.includes('Remaining:')&&!document.querySelector('#access button').disabled"),'active attempt');
 assert.ok(await evaluate("document.querySelector('#profCepres').hidden&&document.querySelector('#steps').hidden&&document.querySelector('#reset').hidden&&document.querySelector('#fault').hidden&&document.querySelector('#precision').hidden&&!document.querySelector('#config').textContent.includes('Score')"));
 const get=async()=> (await api(exam,undefined,student)).attempt,initial=await get(),act=id=>api(exam+'/action',{actionId:id},student);
 const fault=initial.state.faultMode,precision=initial.state.precisionMode;
 assert.ok(['gear-assembly','gear-precision','gear-fault'].includes(initial.assignment.id));
 await click("[...document.querySelectorAll('#access button')].find(b=>b.textContent==='Safety check')");await until(async()=> (await get()).state.safe,'safety');await sleep(1500);console.log('Mechanical browser assignment: '+initial.assignment.id);
 // Setup coverage for all variants is provided by the companion model test.
 if(!fault)for(const part of GEAR_PARTS){await act(part);await act('bench');if(precision){const [x,z]=GEAR_DOCK[part];await act('align:'+x+':'+z+':0');await act('fit')}}
 async function trial(n){await act('test');for(let i=0;i<8;i++)await act('turn');await until(()=>evaluate("document.querySelector('#config').textContent.includes('enabled')&&!document.querySelector('#record').disabled"),'model enabled');await click("document.querySelector('#record')");await until(async()=> (await get()).state.records.length===n,'recorded rotations');await act('stop')}
 await trial(1);
 // The physical demonstrator completes its reach animation after the server records the observation.
 await sleep(1500);
 if(fault){for(const id of ['inspect','diagnose','driven','store','spare','bench'])await act(id);await trial(2)}
 await until(()=>evaluate("document.querySelector('#config').textContent.includes('stopped')&&!document.querySelector('#notes').disabled"),'stopped and notes ready');
 const note='The measured virtual revolutions demonstrate a consistent model relationship.';
 await evaluate("document.querySelector('#notes').value="+JSON.stringify(note)+";document.querySelector('#notes').dispatchEvent(new Event('input'))");
 const submit="[...document.querySelectorAll('.exam-panel button')].find(b=>b.textContent==='Submit and lock')";
 await evaluate("window.confirm=()=>true");await click(submit);assert.equal((await get()).status,'active');
 await click("document.querySelector('#saveExamNotes')");await until(async()=> (await get()).state.notes===note,'saved interpretation');
 await until(()=>evaluate("document.querySelector('#examNotesStatus').textContent.includes('synchronized')"),'notes acknowledged');
 const origin=await evaluate('performance.timeOrigin');await evaluate("setTimeout(()=>location.reload(),50)");
 await until(()=>evaluate("performance.timeOrigin!=="+origin+"&&document.querySelector('#immersiveExamTimer')?.textContent.includes('Remaining:')&&document.querySelector('#notes').value==="+JSON.stringify(note)),'reload notes');
 assert.equal((await get()).id,initial.id);assert.equal((await get()).deadlineAt,initial.deadlineAt);
 await evaluate("window.confirm=()=>true");await click(submit);await until(async()=> (await get()).status==='submitted','submitted');
 assert.equal((await get()).assessment,undefined);const attempt=(await api(exam,undefined,teacher)).learners[0].attempts[0];assert.equal(attempt.assessment.score,100);
 await faculty.evaluate("document.querySelector('#refresh').click()");await until(()=>faculty.evaluate("document.querySelector('#roster').innerText.includes('submitted')"),'review roster');
 await faculty.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Approve attempt').click()");
 await until(()=>evaluate("document.querySelector('#coach').textContent.includes('Faculty-approved assessment: 100/100')"),'approved score');
 const report=await api(exam+'/report',undefined,student);assert.equal(report.laboratory,'engineering');assert.equal(report.records[0].assessment.score,100);assert.equal(report.records[0].interpretation,note);
 console.log('Mechanical examination browser passed: '+initial.assignment.id+', mobile virtual controls, notes, reload, 100/100 and faculty approval.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}
