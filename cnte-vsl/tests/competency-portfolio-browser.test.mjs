import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';

const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-student-portfolio-')),chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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
 const make=async(lab)=>{const teacher=await api('/api/rooms',{name:'Portfolio lecturer',mode:'spatial',spatialLab:lab}),room='/api/rooms/'+teacher.room,exam=room+'/exam',student=await api(room+'/join',{name:'Portfolio learner',mode:'spatial'});await api(exam,{activity:lab,mode:'examination',durationMinutes:15,attemptLimit:1},teacher);await api(exam+'/start',{},student);return {teacher,student,exam,room}};
 const approve=async(c,student,actions)=>{for(const actionId of actions)await api(c.exam+'/action',{actionId},student);await api(c.exam+'/submit',{},student);const roster=await api(c.exam,undefined,c.teacher),learner=roster.learners.find(r=>r.id===student.id);await api(c.exam+'/review',{studentId:learner.id,attemptId:learner.attempts[0].id,decision:'approved'},c.teacher)};
 const first=await make('training-engineering'),second=await make('training-tvet');
 await approve(first,first.student,['opening:32','record','opening:64','record']);
 const other=await api(first.room+'/join',{name:'Other learner',mode:'spatial'});await api(first.exam+'/start',{},other);await approve(first,other,['opening:32','record','opening:64','record']);
 const page=await tab(base+'/competency-portfolio.html'),evaluate=page.evaluate;
 const select=async(identity)=>{const origin=await evaluate('performance.timeOrigin');await evaluate("sessionStorage.setItem('cnte-vsl-spatial-session',"+JSON.stringify(JSON.stringify(identity))+");setTimeout(()=>location.reload(),50)");await until(()=>evaluate("performance.timeOrigin!=="+origin+"&&document.readyState==='complete'"),'session reload')};
 const click=expr=>until(()=>evaluate("(()=>{const b="+expr+";if(!b||b.disabled)return false;b.click();return true})()"),'control '+expr);
 await until(()=>evaluate("document.querySelector('#status').textContent.includes('Join a classroom')"),'protected portfolio');
 await select(first.student);await click("document.querySelector('#add')");await until(()=>evaluate("document.querySelector('#rows').children.length===1&&document.querySelector('#totals').textContent.includes('100.0%')"),'own approved evidence only');
 await select(second.student);await click("document.querySelector('#add')");await until(()=>evaluate("document.querySelector('#rooms').children.length===2&&document.querySelector('#status').textContent.includes('Loaded 1 approved')"),'pending excluded');
 await approve(second,second.student,['move:0.750:-0.250','rotate:0','fit']);await click("document.querySelector('#refresh')");await until(()=>evaluate("document.querySelector('#rows').children.length===2"),'two approved activities');
 assert.ok(await evaluate("!document.body.innerText.includes('Other learner')"));
 await evaluate("window.exported=null;const original=URL.createObjectURL;URL.createObjectURL=b=>{b.text().then(t=>window.exported=JSON.parse(t));return original.call(URL,b)};document.querySelector('#export').click()");
 const exported=await until(()=>evaluate("window.exported"),'private portfolio export');assert.equal(exported.summary.activities,2);assert.equal(exported.institutionalIdentityVerified,false);assert.ok(exported.records.every(r=>!Object.hasOwn(r,'room')&&!Object.hasOwn(r,'token')));assert.ok(!JSON.stringify(exported).includes('Other learner'));
 await evaluate("document.querySelector('#lab').value='training-tvet';document.querySelector('#lab').dispatchEvent(new Event('change'))");await until(()=>evaluate("document.querySelector('#rows').children.length===1"),'activity filter');
 await evaluate("window.print=()=>window.printRequested=true;document.querySelector('#print').click()");assert.ok(await evaluate("window.printRequested"));
 await page.call('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:2,mobile:true});assert.ok(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"));
 await select(other);await until(()=>evaluate("document.querySelector('#rows').children.length===0&&document.querySelector('#rooms').children.length===0"),'separate display name');
 await select(first.teacher);await until(()=>evaluate("document.querySelector('#status').textContent.includes('Join a classroom')&&document.querySelector('#rows').children.length===0&&document.querySelector('#export').disabled"),'lecturer excluded');
 console.log('Student portfolio browser passed: own approved records, pending exclusion, cross-classroom collection, private export, print, filter, mobile layout and role separation.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}