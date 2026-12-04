import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-water-exam-')),chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const server=spawn(process.execPath,['live-server/server.js'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),LIVE_PREVIEW_KEY:'',VSL_EXAM_STORE:''},stdio:'ignore'});
const browser=spawn(chrome,['--headless=new','--enable-unsafe-swiftshader','--no-first-run','--window-size=1280,900','--remote-debugging-port='+debug,'--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sockets=[];
async function until(check,label,delay=100){for(let i=0;i<180;i++){try{const result=await check();if(result)return result}catch{}await sleep(delay)}throw Error('Timed out: '+label)}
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
 const teacher=await api('/api/rooms',{name:'Water lecturer',mode:'spatial',spatialLab:'water'}),room='/api/rooms/'+teacher.room,exam=room+'/exam';
 const student=await api(room+'/join',{name:'Water learner',mode:'spatial'});
 const faculty=await dashboard(teacher);
 await until(()=>faculty.evaluate("!document.querySelector('#configure').hidden&&document.querySelector('#activity').options.length===1&&document.querySelector('#activity').value==='water'"),'water configuration');
 await faculty.evaluate("document.querySelector('#mode').value='examination';document.querySelector('#configure').requestSubmit()");
 await until(()=>faculty.evaluate("!document.querySelector('#faculty').hidden"),'configured exam');
 const page=await dashboard(student),evaluate=page.evaluate;
 await until(()=>evaluate("document.querySelector('#immersiveLink')?.getAttribute('href')==='room.html?exam=1'"),'water examination link');
 await page.call('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:2,mobile:true});
 await evaluate("setTimeout(()=>document.querySelector('#immersiveLink').click(),50)");
 await until(()=>evaluate("location.pathname.endsWith('/room.html')&&!!document.querySelector('#stage canvas')&&document.body.innerText.includes('Ready to start')"),'water classroom');
 await evaluate("[...document.querySelectorAll('.exam-panel button')].find(b=>b.textContent==='Start practical').click()");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent.includes('Remaining:')&&!document.querySelector('#access button').disabled"),'active attempt');
 assert.ok(await evaluate("document.querySelector('#profCepres').hidden&&document.querySelector('.scene-guide').hidden&&document.querySelector('#steps').hidden&&document.querySelector('#newTarget').hidden&&document.querySelector('#reset').hidden&&document.querySelector('#exportNotebook').hidden"));
 const get=async()=> (await api(exam,undefined,student)).attempt;
 const getState=async()=> (await get()).state;
 const initial=await get(),target=initial.state.targetMl;assert.ok([30,50,70,100].includes(target));
 async function settled(){await until(()=>evaluate("document.querySelector('#stopExamFlow').disabled&&!document.querySelector('#coach').textContent.includes('Virtual flow active')"),'client flow synchronized')}
 async function step(label,done){
  await until(()=>evaluate("!document.querySelector('#access button').disabled"),label+' controls ready');
  await evaluate("[...document.querySelectorAll('#access button')].find(b=>b.textContent==="+JSON.stringify(label)+").click()");
  return until(async()=>{const s=await getState();return done(s)?s:null},label)
 }
 await step('Collect cylinder',s=>s.held==='cylinder');
 const origin=await evaluate('performance.timeOrigin');await evaluate("setTimeout(()=>location.reload(),50)");
 await until(()=>evaluate("performance.timeOrigin!=="+origin+"&&document.querySelector('#immersiveExamTimer')?.textContent.includes('Remaining:')&&!document.querySelector('#access button').disabled"),'reload active examination');
 assert.equal((await get()).id,initial.id);assert.equal((await get()).deadlineAt,initial.deadlineAt);assert.equal((await getState()).held,'cylinder');
 await step('Place on bench',s=>s.cylinder==='bench');
 await step('Collect beaker',s=>s.held==='beaker');
 await step('Fill water',s=>s.flow==='fill'||s.beakerMl>0);
 await until(async()=>{const s=await getState();return s.beakerMl===100&&!s.flow},'server fill');
 await settled();await step('Pour into cylinder',s=>s.flow==='pour'||s.cylinderMl>0);
 await until(async()=> (await getState()).cylinderMl>=target-2.5,'near assigned volume',25);
 if((await getState()).flow){await until(()=>evaluate("!document.querySelector('#stopExamFlow').disabled"),'stop control');await evaluate("document.querySelector('#stopExamFlow').click()")}
 const measured=await until(async()=>{const s=await getState();return !s.flow?s:null},'server stop');
 await settled();assert.ok(Math.abs(measured.cylinderMl-target)<=5,'observed virtual target: '+JSON.stringify(measured));
 await step('Read '+target+' mL',s=>s.reading===target);
 await step('Record notebook',s=>s.records.length===1);
 const observed=(await getState()).records[0];assert.equal(observed.observed,target);assert.equal(observed.correct,undefined);
 await until(()=>evaluate("document.querySelector('#notebook').textContent.includes('Recorded reading')&&!document.querySelector('#notebook').textContent.includes('Target achieved')"),'restricted recorded observation');
 if((await getState()).beakerMl>0){await step('Empty vessel at sink',s=>s.flow==='drain'||s.beakerMl===0);await until(async()=> (await getState()).beakerMl===0,'empty beaker')}
 await settled();await step('Return vessel to storage',s=>s.beaker==='storage');
 await step('Collect cylinder',s=>s.held==='cylinder');
 await step('Empty vessel at sink',s=>s.flow==='drain'||s.cylinderMl===0);await until(async()=> (await getState()).cylinderMl===0,'empty cylinder');
 await settled();await step('Return vessel to storage',s=>s.cylinder==='storage'&&!s.held);
 await until(()=>evaluate("![...document.querySelectorAll('.exam-panel button')].find(b=>b.textContent==='Submit and lock').disabled"),'submit control ready');
 await evaluate("window.confirm=()=>true;[...document.querySelectorAll('.exam-panel button')].find(b=>b.textContent==='Submit and lock').click()");
 await until(async()=> (await get()).status==='submitted','submission');
 assert.equal((await get()).assessment,undefined);assert.equal((await api(exam+'/report',undefined,student)).records.length,0);
 const facultyModel=await api(exam,undefined,teacher),attempt=facultyModel.learners[0].attempts[0];assert.equal(attempt.assessment.score,100);
 await faculty.evaluate("document.querySelector('#refresh').click()");await until(()=>faculty.evaluate("document.querySelector('#roster').innerText.includes('submitted')"),'review roster');
 await faculty.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Approve attempt').click()");
 await until(()=>evaluate("document.querySelector('#coach').textContent.includes('Faculty-approved assessment: 100/100')"),'approved score');
 const report=await api(exam+'/report',undefined,student);assert.equal(report.laboratory,'water');assert.equal(report.records[0].assessment.score,100);
 console.log('Water examination browser passed: water classroom, mobile immersive controls, randomized assignment, reload, server-timed flow, restricted guidance, full virtual cleanup, 100/100 and faculty approval.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}
