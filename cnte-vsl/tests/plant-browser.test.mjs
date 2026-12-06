import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {SPECIMENS} from '../src/biologyMicroscopy.js';
const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-plant-exam-')),chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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
 const teacher=await api('/api/rooms',{name:'Plant lecturer',mode:'spatial',spatialLab:'plant'}),room='/api/rooms/'+teacher.room,exam=room+'/exam';
 const student=await api(room+'/join',{name:'Plant learner',mode:'spatial'}),faculty=await dashboard(teacher);
 await until(()=>faculty.evaluate("!document.querySelector('#configure').hidden&&[...document.querySelector('#activity').options].map(o=>o.value).sort().join(',')==='anatomy,animal-concept,cell,division,ecology,environment,genetics,histology,human-concept,micro-concept,plant'&&document.querySelector('#activity').value==='plant'"),'plant configuration');
 await faculty.evaluate("document.querySelector('#mode').value='examination';document.querySelector('#configure').requestSubmit()");
 await until(()=>faculty.evaluate("!document.querySelector('#faculty').hidden"),'configured exam');
 const page=await dashboard(student),evaluate=page.evaluate;
 await until(()=>evaluate("document.querySelector('#immersiveLink')?.getAttribute('href')==='plant-room.html?exam=1'"),'plant exam link');
 await page.call('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:2,mobile:true});
 await evaluate("setTimeout(()=>document.querySelector('#immersiveLink').click(),50)");
 await until(()=>evaluate("location.pathname.endsWith('/plant-room.html')&&!!document.querySelector('#stage canvas')&&document.body.innerText.includes('Ready to start')"),'plant room');
 await until(()=>evaluate("![...document.querySelectorAll('.exam-panel button')].find(b=>b.textContent==='Start practical').disabled"),'start control ready');
 await evaluate("[...document.querySelectorAll('.exam-panel button')].find(b=>b.textContent==='Start practical').click()");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent.includes('Remaining:')&&!document.querySelector('#access button').disabled"),'active attempt');
 assert.ok(await evaluate("document.querySelector('#profCepres').hidden&&document.querySelector('#steps').hidden&&document.querySelector('#reset').hidden&&document.querySelector('#exportNotebook').hidden"));
 const get=async()=> (await api(exam,undefined,student)).attempt,initial=await get(),act=id=>api(exam+'/action',{actionId:id},student);
 await evaluate("[...document.querySelectorAll('#access button')].find(b=>b.textContent==='Safety station').click()");
 await until(async()=> (await get()).state.ppe,'virtual safety');
 // Setup coverage is provided by the companion synthetic-model test.
 for(const id of ['scope','bench','onion','stage'])await act(id);
 await until(()=>evaluate("!document.querySelector('#viewer').hidden&&!!document.querySelector('#field svg')&&!document.querySelector('#record').disabled"),'synthetic diagram');
 await evaluate("document.querySelector('#record').click()");
 await until(async()=> (await get()).state.records.length===1,'incomplete observation captured');
 let record=(await get()).state.records[0];assert.equal(record.ready,undefined);assert.equal(record.complete,undefined);assert.equal(record.features.length,0);
 for(const id of ['light','x:50','y:50','focus:44',...SPECIMENS.onion.features.map(f=>'feature:'+f)])await act(id);
 await until(()=>evaluate("[...document.querySelectorAll('#features input:checked')].length>0&&!document.querySelector('#record').disabled"),'updated selection');
 await evaluate("document.querySelector('#record').click()");
 await until(async()=> (await get()).state.records[0]?.features.length===SPECIMENS.onion.features.length,'revised observation');
 for(const id of ['unload','store','leaf','stage','x:50','y:50','focus:44',...SPECIMENS.leaf.features.map(f=>'feature:'+f)])await act(id);
 await until(()=>evaluate("document.querySelector('#field svg')?.getAttribute('aria-label').toLowerCase().includes('leaf')&&!document.querySelector('#record').disabled"),'second synthetic diagram');
 await evaluate("document.querySelector('#record').click()");await until(async()=> (await get()).state.records.length===2,'second observation');
 const note='The two synthetic plant diagrams show distinct observable shapes and structures.';
 await evaluate("document.querySelector('#notes').value="+JSON.stringify(note)+";document.querySelector('#notes').dispatchEvent(new Event('input'))");
 const submit="[...document.querySelectorAll('.exam-panel button')].find(b=>b.textContent==='Submit and lock')";
 await until(()=>evaluate("!"+submit+".disabled"),'submit ready');await evaluate("window.confirm=()=>true;"+submit+".click()");
 assert.equal((await get()).status,'active');
 await until(()=>evaluate("!document.querySelector('#saveExamNotes').disabled"),'save ready');await evaluate("document.querySelector('#saveExamNotes').click()");
 await until(async()=> (await get()).state.notes===note,'saved interpretation');
 await until(()=>evaluate("document.querySelector('#examNotesStatus').textContent.includes('synchronized')"),'notes acknowledged');
 const origin=await evaluate('performance.timeOrigin');await evaluate("setTimeout(()=>location.reload(),50)");
 await until(()=>evaluate("performance.timeOrigin!=="+origin+"&&document.querySelector('#immersiveExamTimer')?.textContent.includes('Remaining:')&&document.querySelector('#notes').value==="+JSON.stringify(note)),'reload notes');
 assert.equal((await get()).id,initial.id);assert.equal((await get()).deadlineAt,initial.deadlineAt);
 await until(()=>evaluate("!"+submit+".disabled"),'submit after reload');await evaluate("window.confirm=()=>true;"+submit+".click()");
 await until(async()=> (await get()).status==='submitted','submitted');assert.equal((await get()).assessment,undefined);
 const attempt=(await api(exam,undefined,teacher)).learners[0].attempts[0];assert.equal(attempt.assessment.score,100);
 await faculty.evaluate("document.querySelector('#refresh').click()");await until(()=>faculty.evaluate("document.querySelector('#roster').innerText.includes('submitted')"),'review roster');
 await faculty.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Approve attempt').click()");
 await until(()=>evaluate("document.querySelector('#coach').textContent.includes('Faculty-approved assessment: 100/100')"),'approved score');
 const report=await api(exam+'/report',undefined,student);assert.equal(report.laboratory,'plant');assert.equal(report.records[0].assessment.score,100);assert.equal(report.records[0].interpretation,note);
 console.log('Prepared plant examination browser passed: mobile synthetic diagrams, incomplete observation capture, restricted verdicts, notes, reload, 100/100 and faculty approval.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}
