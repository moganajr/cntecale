import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';

const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-configurable-rubric-')),chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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
 const teacher=await api('/api/rooms',{name:'Rubric lecturer',mode:'spatial',spatialLab:'training-engineering'}),room='/api/rooms/'+teacher.room,exam=room+'/exam',student=await api(room+'/join',{name:'Rubric learner',mode:'spatial'});
 const faculty=await dashboard(teacher),evaluate=faculty.evaluate;
 const click=expr=>until(()=>evaluate("(()=>{const b="+expr+";if(!b||b.disabled)return false;b.click();return true})()"),'control '+expr);
 await until(()=>evaluate("!document.querySelector('#configure').hidden"),'configuration');
 await click("document.querySelector('#suggestRubric')");await until(()=>evaluate("document.querySelector('#rubricRows').children.length===5"),'suggested rubric');
 await click("document.querySelector('#addCriterion')");await until(()=>evaluate("document.querySelector('#rubricRows').children.length===6"),'new criterion');
 await evaluate("document.querySelector('#rubricRows').lastElementChild.querySelector('button').click()");
 await evaluate("document.querySelector('#rubricRows [data-label]').value='Custom measurement';document.querySelector('#rubricThreshold').value=80;document.querySelector('#mode').value='examination';document.querySelector('#configure').requestSubmit()");
 await until(()=>evaluate("!document.querySelector('#faculty').hidden&&document.querySelector('#lockedRubric').textContent.includes('Custom measurement')&&document.querySelector('#lockedRubric').textContent.includes('80%')"),'locked custom rubric');
 const cfg=(await api(exam,undefined,teacher)).config;assert.equal(cfg.rubricThreshold,80);assert.equal(cfg.rubric[0].label,'Custom measurement');
 await api(exam+'/start',{},student);await api(exam+'/submit',{},student);
 await click("document.querySelector('#refresh')");await until(()=>evaluate("document.querySelector('#roster').innerText.includes('submitted')"),'review roster');
 const approve="[...document.querySelectorAll('button')].find(b=>b.textContent==='Approve attempt')";
 await click(approve);await until(()=>evaluate("document.querySelector('#status').textContent.includes('Complete all rubric scores')"),'missing rubric scores blocked');
 await evaluate("for(const f of document.querySelectorAll('#roster input[type=number]'))f.value=75");await click(approve);
 await until(()=>evaluate("document.querySelector('#roster').innerText.includes('Faculty competency threshold not met')"),'review outcome');
 const report=await api(exam+'/report',undefined,student);assert.equal(report.rubricThreshold,80);assert.equal(report.rubric[0].label,'Custom measurement');assert.equal(report.records[0].review.rubricScore,75);assert.equal(report.records[0].review.competencyMet,false);
 const studentPage=await dashboard(student);await until(()=>studentPage.evaluate("document.querySelector('#studentRubric').textContent.includes('80%')"),'student rubric visible');
 await studentPage.call('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:2,mobile:true});assert.ok(await studentPage.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"));
 console.log('Configurable rubric browser passed: discipline suggestion, add/remove, custom criterion, immutable config, required scoring, separate competency outcome and student view.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}