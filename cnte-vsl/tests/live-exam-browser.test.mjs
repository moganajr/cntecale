import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-exam-browser-'));
const chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const server=spawn(process.execPath,['live-server/server.js'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),LIVE_PREVIEW_KEY:'',VSL_EXAM_STORE:''},stdio:'ignore'});
const browser=spawn(chrome,['--headless=new','--no-first-run','--remote-debugging-port='+debug,'--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sockets=[];
async function until(check,label){for(let i=0;i<150;i++){try{const result=await check();if(result)return result}catch{}await sleep(100)}throw Error('Timed out: '+label)}
async function tab(url){
 const response=await fetch('http://127.0.0.1:'+debug+'/json/new?'+encodeURIComponent(url),{method:'PUT'});
 const target=await response.json(),ws=new WebSocket(target.webSocketDebuggerUrl);sockets.push(ws);
 await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject)});
 let id=0;const pending=new Map();ws.on('message',raw=>{const d=JSON.parse(raw);if(d.id&&pending.has(d.id)){pending.get(d.id)(d);pending.delete(d.id)}});
 return async expression=>{
  const n=++id;const result=await new Promise(resolve=>{pending.set(n,resolve);ws.send(JSON.stringify({id:n,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}}))});
  if(result.error||result.result.exceptionDetails)throw Error('Browser expression failed');return result.result.result.value
 };
}
async function api(path,body){const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});assert.ok(r.ok);return r.json()}
try{
 await until(async()=> (await fetch(base+'/api/health')).ok,'server');
 await until(async()=> (await fetch('http://127.0.0.1:'+debug+'/json/version')).ok,'Chrome');
 const teacherIdentity=await api('/api/rooms',{name:'Browser teacher',mode:'spatial',spatialLab:'quantitative-chemistry'});
 const learnerIdentity=await api('/api/rooms/'+teacherIdentity.room+'/join',{name:'Browser learner',mode:'spatial'});
 async function openExam(identity){
  const page=await tab(base+'/practical-exam.html');
  await until(()=>page("location.pathname.endsWith('practical-exam.html')&&document.readyState==='complete'"),'page');
  await page("sessionStorage.setItem('cnte-vsl-spatial-session',"+JSON.stringify(JSON.stringify(identity))+");setTimeout(()=>location.reload(),50)");
  return page
 }
 const teacher=await openExam(teacherIdentity);
 await until(()=>teacher("document.querySelector('#configure').hidden===false"),'lecturer configuration');
 await teacher("document.querySelector('#mode').value='examination';document.querySelector('#configure').requestSubmit()");
 await until(()=>teacher("document.querySelector('#faculty').hidden===false"),'lecturer roster');
 const learner=await openExam(learnerIdentity);
 await until(()=>learner("!document.querySelector('#learner').hidden&&!document.querySelector('#start').disabled"),'learner ready');
 await learner("document.querySelector('#start').click()");
 await until(()=>learner("document.querySelector('#timer').textContent.includes('Remaining:')"),'countdown');
 assert.equal(await learner("document.querySelector('#guide').textContent"),'');
 await learner("document.querySelector('[data-act=ppe]').click()");
 await until(()=>learner("JSON.parse(document.querySelector('#evidence').textContent).measurements.ppe"),'server action');
 await learner("window.confirm=()=>true;document.querySelector('#submit').click()");
 await until(()=>learner("JSON.parse(document.querySelector('#evidence').textContent).status==='submitted'"),'locked submission');
 await teacher("document.querySelector('#refresh').click()");
 await until(()=>teacher("document.body.innerText.includes('Attempt 1 · submitted')"),'faculty submitted attempt');
 await teacher("[...document.querySelectorAll('button')].find(b=>b.textContent==='Approve attempt').click()");
 await until(()=>learner("JSON.parse(document.querySelector('#evidence').textContent).review?.decision==='approved'"),'faculty review received');
 await learner("(()=>{const original=URL.createObjectURL;URL.createObjectURL=function(blob){window.testExport=blob;return original.call(URL,blob)};HTMLAnchorElement.prototype.click=function(){window.testFilename=this.download};document.querySelector('#exportApproved').click()})()");
 await until(()=>learner("!!window.testExport&&!!window.testFilename"),'approved export');
 const downloaded=await learner("window.testExport.text().then(JSON.parse)");
 assert.equal(downloaded.records.length,1);assert.equal(downloaded.records[0].review.decision,'approved');
 assert.equal(await learner("window.testFilename"),'cnte-vsl-approved-examination.json');
 console.log('Examination browser acceptance passed: lecturer config, student timer, restricted guidance, server actions, submission, faculty approval and approved report export.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}
