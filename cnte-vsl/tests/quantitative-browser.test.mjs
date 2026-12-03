import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-vsl-browser-'));
const chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const server=spawn(process.execPath,['live-server/server.js'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),LIVE_PREVIEW_KEY:'',VSL_EXAM_STORE:''},stdio:'ignore'});
const browser=spawn(chrome,['--headless=new','--enable-unsafe-swiftshader','--no-first-run','--remote-debugging-port='+debug,'--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const sockets=[];
async function until(check,label){for(let i=0;i<100;i++){try{const result=await check();if(result)return result}catch{}await sleep(100)}throw Error('Timed out: '+label)}
async function tab(url){
 const response=await fetch('http://127.0.0.1:'+debug+'/json/new?'+encodeURIComponent(url),{method:'PUT'});
 const target=await response.json(),ws=new WebSocket(target.webSocketDebuggerUrl);sockets.push(ws);
 await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject)});
 let id=0;const pending=new Map();ws.on('message',raw=>{const d=JSON.parse(raw);if(d.id&&pending.has(d.id)){pending.get(d.id)(d);pending.delete(d.id)}});
 async function call(method,params={}){const n=++id;const reply=await new Promise(resolve=>{pending.set(n,resolve);ws.send(JSON.stringify({id:n,method,params}))});if(reply.error)throw Error(reply.error.message);return reply.result}
 return async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value};
}
try{
 await until(async()=> (await fetch(base+'/api/health')).ok,'server');
 await until(async()=> (await fetch('http://127.0.0.1:'+debug+'/json/version')).ok,'Chrome');
 const teacher=await tab(base+'/spatial-live.html');
 await until(()=>teacher("typeof document.getElementById('create')?.onsubmit==='function'"),'lobby');
 await teacher("document.querySelector('#teacher').value='Browser lecturer';document.querySelector('#lab').value='quantitative-chemistry';document.querySelector('#create').requestSubmit()");
 await until(()=>teacher("location.pathname.endsWith('general-chemistry-room.html')&&document.body.innerText.includes('Lecturer demonstration')"),'lecturer classroom');
 await until(()=>teacher("!!document.querySelector('#scene canvas')"),'lecturer WebGL canvas');
 const room=await teacher("JSON.parse(sessionStorage.getItem('cnte-vsl-spatial-session')).room");
 const learner=await tab(base+'/spatial-live.html');
 await until(()=>learner("typeof document.getElementById('join')?.onsubmit==='function'"),'learner lobby');
 await learner("document.querySelector('#student').value='Browser learner';document.querySelector('#code').value="+JSON.stringify(room)+";document.querySelector('#join').requestSubmit()");
 try{await until(()=>learner("document.body.innerText.includes('Following lecturer (read-only)')"),'learner classroom')}catch(e){console.log('Learner page:',await learner("location.pathname+' '+document.body.innerText.slice(0,1200)"));throw e}
 await until(()=>learner("!!document.querySelector('#scene canvas')"),'learner WebGL canvas');
 await teacher("document.querySelector('[data-action=ppe]').click()");
 await until(()=>learner("document.querySelector('#history').children.length===1"),'demonstration sync');
 await learner("[...document.querySelectorAll('button')].find(b=>b.textContent==='Practice independently').click()");
 await until(()=>learner("document.body.innerText.includes('Independent practice')&&document.querySelector('#history').children.length===0"),'independent workbench');
 await learner("document.querySelector('[data-action=ppe]').click()");
 await until(()=>learner("document.querySelector('#history').children.length===1"),'student action');
 const steps=[
  "document.querySelector('[data-action=calibrate]').click()",
  "document.querySelector('[data-action=container]').click()",
  "document.querySelector('[data-action=tare]').click()",
  "document.querySelector('#mass').value='0.584';document.querySelector('[data-action=weigh]').click()",
  "document.querySelector('[data-action=dissolve]').click()",
  "document.querySelector('[data-action=transfer]').click()",
  ...Array(4).fill("document.querySelector('[data-deliver=\\\"20\\\"]').click()"),
  "document.querySelector('#volume').value='100';document.querySelector('#eyeLevel').checked=true;document.querySelector('#readMeniscus').click()",
  "document.querySelector('#confirmVolume').click()",
  "document.querySelector('[data-action=mix]').click()",
  "document.querySelector('[data-action=record]').click()"
 ];
 for(const [i,step] of steps.entries()){await learner(step);await until(()=>learner("document.querySelector('#history').children.length==="+(i+2)),'practical step '+(i+2))}
 assert.match(await learner("document.querySelector('#progress').textContent"),/100\/100/);
 assert.equal(await learner("document.querySelector('#download').disabled"),false);
 assert.equal(await learner("!!document.querySelector('#scene canvas')"),true);
 await teacher("[...document.querySelectorAll('button')].find(b=>b.textContent==='Save anonymous class summary').click()");
 await until(()=>teacher("document.body.innerText.includes('Anonymous class summary saved')"),'anonymous class report');
 await learner("location.reload()");
 await until(()=>learner("document.body.innerText.includes('Following lecturer (read-only)')"),'reconnected classroom');
 await learner("[...document.querySelectorAll('button')].find(b=>b.textContent==='Practice independently').click()");
 await until(()=>learner("document.querySelector('#progress').textContent.includes('100/100')"),'restored report');
 console.log('Browser acceptance passed: lobby creation and join, WebGL, demonstration sync, full independent practical, report availability, anonymous class summary and reconnect.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}
