import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';

const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-quality-analytics-')),chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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
 const make=async(lab)=>{const teacher=await api('/api/rooms',{name:'QA lecturer',mode:'spatial',spatialLab:lab}),room='/api/rooms/'+teacher.room,exam=room+'/exam',student=await api(room+'/join',{name:'Private learner',mode:'spatial'});await api(exam,{activity:lab,mode:'examination',durationMinutes:15,attemptLimit:1,rubric:[{id:'measurement',label:'Measurement',weight:100}],rubricThreshold:80},teacher);await api(exam+'/start',{},student);return {teacher,student,exam}};
 const approve=async(c,score)=>{await api(c.exam+'/submit',{},c.student);const roster=await api(c.exam,undefined,c.teacher),learner=roster.learners[0];await api(c.exam+'/review',{studentId:learner.id,attemptId:learner.attempts[0].id,decision:'approved',criteria:{measurement:score}},c.teacher)};
 const first=await make('training-engineering'),second=await make('training-tvet');await approve(first,70);await approve(second,90);
 const page=await tab(base+'/faculty-assessment.html'),evaluate=page.evaluate;
 const select=async(identity)=>{const origin=await evaluate('performance.timeOrigin');await evaluate("sessionStorage.setItem('cnte-vsl-spatial-session',"+JSON.stringify(JSON.stringify(identity))+");setTimeout(()=>location.reload(),50)");await until(()=>evaluate("performance.timeOrigin!=="+origin+"&&document.readyState==='complete'"),'session reload')};
 const click=expr=>until(()=>evaluate("(()=>{const b="+expr+";if(!b||b.disabled)return false;b.click();return true})()"),'control '+expr);
 await select(first.teacher);await click("document.querySelector('#add')");await until(()=>evaluate("document.querySelector('#qaDisciplines').children.length===1&&document.querySelector('#qaSummary').textContent.includes('70.0%')"),'first quality snapshot');
 await select(second.teacher);await click("document.querySelector('#add')");await until(()=>evaluate("document.querySelector('#qaDisciplines').children.length===2&&document.querySelector('#qaSummary').textContent.includes('50.0%')"),'combined competency rate');
 assert.ok(await evaluate("document.querySelector('#qaCriteria').children.length===2&&document.querySelector('#qaCriteria').textContent.includes('30.0%')&&document.querySelector('#qaTrends').children.length===1&&!document.body.innerText.includes('Private learner')"));
 await evaluate("window.exportedQA=null;const original=URL.createObjectURL;URL.createObjectURL=b=>{b.text().then(t=>window.exportedQA=JSON.parse(t));return original.call(URL,b)};document.querySelector('#qaExport').click()");
 const exported=await until(()=>evaluate("window.exportedQA"),'quality export');assert.equal(exported.totals.competencyRate,50);assert.equal(exported.totals.facultyMean,80);assert.equal(exported.totals.competencyGap,1);assert.ok(!JSON.stringify(exported).includes('Private learner'));assert.ok(!JSON.stringify(exported).includes(first.teacher.room));
 await evaluate("document.querySelector('#lab').value='training-tvet';document.querySelector('#lab').dispatchEvent(new Event('change'))");await until(()=>evaluate("document.querySelector('#qaDisciplines').children.length===1&&document.querySelector('#qaSummary').textContent.includes('90.0%')"),'filtered QA');
 await page.call('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:2,mobile:true});assert.ok(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"));
 await select(first.student);await until(()=>evaluate("document.querySelector('#qaDisciplines').children.length===0&&document.querySelector('#qaExport').disabled"),'student cannot see QA');
 console.log('Quality analytics browser passed: discipline/lab comparison, threshold outcomes, criterion gaps, approval trend, filtered aggregate export, mobile and role restriction.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}