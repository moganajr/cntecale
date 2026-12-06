import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
const root=fileURLToPath(new URL('..',import.meta.url)),port=24000+Math.floor(Math.random()*7000),debug=32000+Math.floor(Math.random()*7000),base='http://127.0.0.1:'+port;
const profile=await mkdtemp(join(tmpdir(),'cnte-thermal-browser-')),chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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
 const teacher=await api('/api/rooms',{name:'Thermal lecturer',mode:'spatial',spatialLab:'quantitative-chemistry'}),room='/api/rooms/'+teacher.room,exam=room+'/exam';
 const student=await api(room+'/join',{name:'Thermal learner',mode:'spatial'});
 const faculty=await dashboard(teacher);await until(()=>faculty.evaluate("!document.querySelector('#configure').hidden"),'faculty form');
 await faculty.evaluate("document.querySelector('#activity').value='thermal';document.querySelector('#mode').value='examination';document.querySelector('#configure').requestSubmit()");
 await until(()=>faculty.evaluate("!document.querySelector('#faculty').hidden"),'configured thermal exam');
 const page=await dashboard(student),evaluate=page.evaluate;
 await until(()=>evaluate("document.querySelector('#immersiveLink')?.getAttribute('href')==='thermal-room.html?exam=1'"),'thermal link');
 await evaluate("setTimeout(()=>document.querySelector('#immersiveLink').click(),50)");
 await until(()=>evaluate("location.pathname.endsWith('thermal-room.html')&&!!document.querySelector('#scene canvas')&&document.body.innerText.includes('Ready to start')"),'thermal WebGL');
 await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Start practical').click()");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent.includes('Remaining:')&&!document.querySelector('[data-act=ppe]').disabled"),'active exam');
 assert.equal(await evaluate("document.querySelector('#guide').textContent"),'');assert.equal(await evaluate("document.querySelector('#profCepres').hidden&&!document.querySelector('#profCepres h3').textContent&&!document.querySelector('#profCepres ul').textContent"),true);assert.equal(await evaluate("document.querySelector('.prof-learning').hidden&&!document.querySelector('.prof-learning h4').textContent&&!document.querySelector('.prof-knowledge-choices').children.length&&document.querySelector('.prof-tutor').hidden&&!document.querySelector('.prof-tutor-answer').textContent&&!document.querySelector('.prof-recommendation').textContent&&document.querySelector('.prof-tutor input').disabled"),true);
 const point=async(x,y,z)=>evaluate(`(async()=>{const T=await import('./node_modules/three/build/three.module.js');const c=document.querySelector('#scene canvas');c.scrollIntoView({block:'center'});const r=c.getBoundingClientRect(),cam=new T.PerspectiveCamera(40,r.width/r.height,.1,100);cam.position.set(5,4.5,8);cam.lookAt(0,.8,0);cam.updateMatrixWorld();const v=new T.Vector3(${x},${y},${z}).project(cam);return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2}})()`);
 async function mouse(type,p,buttons=0){await page.call('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:type==='mouseMoved'?'none':'left',buttons,clickCount:type==='mouseMoved'?0:1});await sleep(35)}
 const ppe=await point(-2.85,.47,1.05);await mouse('mouseMoved',ppe);await until(()=>evaluate("document.querySelector('#scene').innerText.includes('PPE station')"),'PPE hover');await mouse('mousePressed',ppe,1);await mouse('mouseReleased',ppe);
 const get=async()=> (await api(exam,undefined,student)).attempt.state;
 await until(async()=> (await get()).ppe,'canvas safety');
 async function step(id,done,setup=''){await until(()=>evaluate("!document.querySelector('[data-act=ppe]').disabled"),'ready');await evaluate(setup+"[...document.querySelectorAll('[data-act]')].find(b=>b.dataset.act==="+JSON.stringify(id)+").click()");await until(async()=>done(await get()),id)}
 await step('calorimeter',s=>s.calorimeter);await step('load',s=>s.loaded);
 await until(()=>evaluate("!document.querySelector('[data-act=ppe]').disabled"),'thermometer ready');
 for(let retry=0;retry<3;retry++){
  const source=await point(-1.3,.93,.8),target=await point(1,.60,.43);await mouse('mouseMoved',source);await until(()=>evaluate("document.querySelector('#scene').innerText.includes('Virtual thermometer')"),'thermometer hover');
  await mouse('mousePressed',source,1);await sleep(80);await mouse('mouseMoved',{x:(source.x+target.x)/2,y:(source.y+target.y)/2},1);await mouse('mouseMoved',target,1);await sleep(80);await mouse('mouseReleased',target);await sleep(300);
  if((await get()).thermometer)break;
 }
 await until(async()=> (await get()).thermometer,'3D thermometer placement');
 const initial=(await get()).temperatureC;
 await step('initial',s=>s.initialReading===initial,"document.querySelector('#initial').value="+initial+";");
 await until(()=>evaluate("!document.querySelector('[data-act=ppe]').disabled"),'energy control ready');
 const energy=await point(2.25,.36,.7);await mouse('mouseMoved',energy);await until(()=>evaluate("document.querySelector('#scene').innerText.includes('Virtual energy step control')"),'energy hover');await mouse('mousePressed',energy,1);await mouse('mouseReleased',energy);
 await until(async()=> (await get()).steps===1,'3D energy input');
 for(let i=2;i<=4;i++)await step('heat',s=>s.steps===i);
 const measured=await get();assert.equal(measured.points.length,5);assert.equal(measured.timeS,60);
 await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Thermometer close-up').click()");
 await step('final',s=>s.finalReading===measured.temperatureC,"document.querySelector('#final').value="+measured.temperatureC+";");
 const calculated=measured.energyJ/(measured.massG*(measured.temperatureC-initial));
 await step('calculate',s=>s.reportedC!==null,"document.querySelector('#calculation').value="+calculated.toFixed(4)+";");
 await step('record',s=>s.records.length===1);assert.equal(await evaluate("document.querySelector('#analysis').hidden"),true);assert.equal(await evaluate("document.querySelectorAll('#curve circle').length"),5);
 await until(()=>evaluate("!document.querySelector('[data-act=ppe]').disabled"),'submit ready');await evaluate("window.confirm=()=>true;[...document.querySelectorAll('button')].find(b=>b.textContent==='Submit and lock').click()");
 await until(()=>evaluate("document.querySelector('#immersiveExamTimer').textContent==='Attempt locked'"),'submitted');
 const roster=await api(exam,undefined,teacher),attempt=roster.learners[0].attempts[0];assert.equal(attempt.assessment.score,100);
 await faculty.evaluate("document.querySelector('#refresh').click()");await until(()=>faculty.evaluate("document.body.innerText.includes('Attempt 1 · submitted')"),'review roster');
 await faculty.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Approve attempt').click()");
 await until(()=>evaluate("!document.querySelector('#analysis').hidden&&document.querySelector('#analysis').textContent.includes('energy balance residual')"),'approved analysis');
 const report=await api(exam+'/report',undefined,student);assert.equal(report.laboratory,'thermal');assert.equal(report.records[0].assessment.score,100);
 console.log('Water calorimetry browser passed: randomized assignment, real 3D thermometer drag and virtual energy control, measured timeline, calculation, 100/100 and faculty approval.');
 // Verify actual layout and keyboard access on each shared chemistry page.
 await page.call('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:2,mobile:true});
 await page.call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 for(const file of ['general-chemistry-room.html','density-room.html','dilution-room.html','advanced-titration-room.html','thermal-room.html','practical-exam.html']){
  await page.call('Page.navigate',{url:base+'/'+file});
  await until(()=>evaluate("location.pathname.endsWith("+JSON.stringify(file)+")&&document.readyState==='complete'"),file+' mobile load');
  if(file!=='practical-exam.html')await until(()=>evaluate("(()=>{const c=document.querySelector('#scene canvas');return c?.dataset.renderQuality==='balanced'&&c.width>0&&c.width<=c.clientWidth+1&&c.height<=c.clientHeight+1})()"),file+' balanced drawing buffer');
  if(file!=='practical-exam.html'){
   await until(()=>evaluate("!document.querySelector('#profCepres').hidden&&document.querySelector('#profCepres h3').textContent.length>0"),file+' guided instructor');assert.ok(await evaluate("document.querySelector('.prof-learning h4').textContent.startsWith('Step 1')"));
   const before=await evaluate("document.querySelector('#notebook').textContent");
   await evaluate("document.querySelector('#profCepres button').click()");
   await until(()=>evaluate("document.querySelector('[data-camera-view=eye-level]').getAttribute('aria-pressed')==='true'"),file+' instructor visual demonstration');
   assert.equal(await evaluate("document.querySelector('#notebook').textContent"),before,file+' demonstration does not submit an action');
   if(file!=='general-chemistry-room.html'){
    await evaluate("document.querySelector('#localMode').value='independent';document.querySelector('#localMode').dispatchEvent(new Event('change'))");
    assert.equal(await evaluate("document.querySelector('#profCepres').hidden&&!document.querySelector('#profCepres h3').textContent"),true);
    await evaluate("document.querySelector('#localGuide').click()");
    assert.equal(await evaluate("!document.querySelector('#profCepres').hidden"),true);
   }
   if(file==='thermal-room.html'){
    await evaluate("document.querySelector('[data-act=ppe]').click()");
    await until(()=>evaluate("document.querySelector('#profCepres').textContent.includes('1 of 8 competency indicators')"),'instructor competency progress');
    const evidence=await evaluate("document.querySelector('#notebook').textContent");
    assert.equal(await evaluate("document.querySelector('#profVoiceAutomatic').checked"),false);
    const voiceButton=label=>evaluate("[...document.querySelectorAll('.prof-voice button')].find(b=>b.textContent==="+JSON.stringify(label)+").click()");
    await voiceButton('Listen to introduction');
    await until(()=>evaluate("/speaking|finished|No local English voice|Voice unavailable/.test(document.querySelector('.prof-instruction-voice-status').textContent)"),'voice introduction or text fallback');
    await evaluate("document.querySelector('#profVoiceAutomatic').click()");
    assert.equal(await evaluate("document.querySelector('#profVoiceAutomatic').checked"),true);
    await voiceButton('Stop voice instructions');
    assert.equal(await evaluate("document.querySelector('#profVoiceAutomatic').checked"),false);
    assert.equal(await evaluate("document.querySelector('.prof-instruction-voice-status').textContent"),'Voice instructions stopped.');
    assert.equal(await evaluate("document.querySelector('#notebook').textContent"),evidence,'voice does not submit practical actions');
    const lessonButton=label=>evaluate("[...document.querySelectorAll('.prof-learning button')].find(b=>b.textContent==="+JSON.stringify(label)+").click()");
    await evaluate("document.querySelector('.prof-learning summary').click()");
    await until(()=>evaluate("document.querySelector('.prof-learning h4').textContent.startsWith('Step 1')"),'lesson objective');
    await evaluate("document.querySelector('.prof-tutor summary').click()");
    const ask=question=>evaluate("document.querySelector('.prof-tutor input').value="+JSON.stringify(question)+";document.querySelector('.prof-tutor form').requestSubmit()");
    await ask('What is specific heat?');assert.ok(await evaluate("document.querySelector('.prof-tutor-answer').textContent.includes('energy change')&&!document.querySelector('.prof-tutor input').value"));
    await ask('unrelated arbitrary question');assert.ok(await evaluate("document.querySelector('.prof-tutor-answer').textContent.includes('only the listed')&&!document.querySelector('.prof-tutor-answer').textContent.includes('unrelated arbitrary question')"));
    await lessonButton('Read this lesson aloud');
    await until(()=>evaluate("/local voice|local English voice|Narration unavailable/.test(document.querySelector('.prof-voice-status').textContent)"),'optional narration or text fallback');
    await lessonButton('Stop narration');
    assert.equal(await evaluate("document.querySelector('.prof-voice-status').textContent"),'Narration stopped.');
    await lessonButton('Next lesson step');assert.ok(await evaluate("document.querySelector('.prof-learning h4').textContent.startsWith('Step 2')"));
    await lessonButton('Next lesson step');assert.ok(await evaluate("document.querySelector('.prof-learning h4').textContent.startsWith('Step 3')"));
    assert.ok(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1&&[...document.querySelectorAll('.prof-learning button')].filter(b=>b.getBoundingClientRect().height>0).every(b=>b.getBoundingClientRect().height>=43.9)"));
    await evaluate("document.querySelectorAll('.prof-knowledge-choices button')[0].click()");
    assert.ok(await evaluate("document.querySelector('.prof-knowledge-feedback').textContent.startsWith('Not yet.')"));
    assert.ok(await evaluate("document.querySelector('.prof-recommendation').textContent.startsWith('Revisit the concept')"));
    await lessonButton('Follow learning recommendation');assert.ok(await evaluate("document.querySelector('.prof-learning h4').textContent.startsWith('Step 2')"));
    await lessonButton('Next lesson step');await evaluate("document.querySelectorAll('.prof-knowledge-choices button')[2].click()");
    assert.ok(await evaluate("document.querySelector('.prof-knowledge-feedback').textContent.startsWith('Correct.')&&[...document.querySelectorAll('.prof-knowledge-choices button')].every(b=>b.disabled)"));
    assert.ok(await evaluate("document.querySelector('.prof-recommendation').textContent.includes('Concept check completed')&&document.querySelector('.prof-recommendation').textContent.includes('Apparatus preparation')"));
    await ask('What is my progress?');assert.ok(await evaluate("document.querySelector('.prof-tutor-answer').textContent.includes('1 of 8')&&document.querySelector('.prof-tutor-answer').textContent.includes('Concept check completed')"));
    assert.equal(await evaluate("document.querySelector('#notebook').textContent"),evidence,'knowledge checks never alter practical evidence');
    await evaluate("document.querySelector('#localGuide').click()");
    assert.ok(await evaluate("document.querySelector('.prof-learning').hidden&&!document.querySelector('.prof-learning h4').textContent&&!document.querySelector('.prof-knowledge-feedback').textContent&&!document.querySelector('.prof-knowledge-choices').children.length&&document.querySelector('.prof-tutor').hidden&&!document.querySelector('.prof-tutor-answer').textContent&&!document.querySelector('.prof-recommendation').textContent&&document.querySelector('.prof-tutor input').disabled"));
    await evaluate("document.querySelector('#localGuide').click()");
    assert.ok(await evaluate("document.querySelector('.prof-learning h4').textContent.startsWith('Step 1')"));
    console.log('Prof. CEPRES sequenced learning, narration control, remediation, mastery and guidance reset passed.');
   }
   console.log('Prof. CEPRES teaching checks passed: '+file);
  }
  const layout=await evaluate("({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().height>0).map(b=>b.getBoundingClientRect().height),hidden:[...document.querySelectorAll('[hidden]')].every(e=>getComputedStyle(e).display==='none')})");
  assert.equal(layout.width,360,file+' viewport');assert.ok(layout.scroll<=layout.width+1,file+' horizontal overflow: '+JSON.stringify(layout));
  assert.ok(layout.buttons.length>0&&layout.buttons.every(h=>h>=43.9),file+' touch controls');assert.ok(layout.hidden,file+' hidden content');
  await evaluate("document.querySelector('.skip-link').focus()");
  await page.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await page.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await until(()=>evaluate("document.activeElement.id==='main-content'"),file+' accessible skip target');
  console.log('Mobile and keyboard checks passed: '+file);
 }
 // Immersive rooms use a separate shared layout; check the actual 3D stage.
 for(const width of [360,320]){
  await page.call('Emulation.setDeviceMetricsOverride',{width,height:740,deviceScaleFactor:2,mobile:true});
  for(const file of ['room.html','titration-room.html','physics-room.html','plant-room.html','gear-room.html','irrigation-room.html','training-room.html']){
   await page.call('Page.navigate',{url:base+'/'+file});
   await until(()=>evaluate("location.pathname.endsWith('/"+file+"')&&document.readyState==='complete'&&!!document.querySelector('#stage canvas')"),file+' mobile 3D view');
   await until(()=>evaluate("(()=>{const c=document.querySelector('#stage canvas');return c?.dataset.renderQuality==='balanced'&&c.width>0&&c.width<=c.clientWidth+1&&c.height<=c.clientHeight+1})()"),file+' balanced drawing buffer');
   await until(()=>evaluate("!document.querySelector('#profCepres').hidden&&document.querySelector('#profCepres h3').textContent.length>0&&document.querySelector('#profCepres ul').children.length>0"),file+' instructor and competencies');assert.ok(await evaluate("document.querySelector('.prof-learning h4').textContent.startsWith('Step 1')"));
   if(width===360){
    const evidence="JSON.stringify([document.querySelector('#notebook')?.textContent,[...document.querySelectorAll('#steps li')].map(li=>[li.textContent,li.className])])";
    const before=await evaluate(evidence),selector=['room.html','titration-room.html','plant-room.html'].includes(file)?'#overview':'#inspect';
    await evaluate("window.profViewCount=0;document.querySelector("+JSON.stringify(selector)+").addEventListener('click',()=>window.profViewCount++);document.querySelector('#profCepres button').click()");
    assert.equal(await evaluate('window.profViewCount'),1,file+' camera-only demonstration');
    assert.equal(await evaluate(evidence),before,file+' demonstration never changes practice evidence');
    assert.ok(await evaluate("document.querySelector('#profCepres [role=status]').textContent.includes('no practical action')"));
    if(file==='room.html'){
     await evaluate("[...document.querySelectorAll('#access button')].find(b=>b.textContent==='Collect cylinder').click()");
     await until(()=>evaluate("document.querySelector('#profCepres').textContent.includes('1 of 6 competency indicators')"),'water practice competency update');
    }
    console.log('Prof. CEPRES teaching checks passed: '+file);
   }
   if(width===320&&file==='room.html'){
    await evaluate("document.querySelector('.prof-learning summary').click();const next=[...document.querySelectorAll('.prof-learning button')].find(b=>b.textContent==='Next lesson step');next.click();next.click()");
    assert.equal(await evaluate("document.querySelectorAll('.prof-knowledge-choices button').length"),3);
   }
   const layout=await evaluate("(()=>{const stage=document.querySelector('#stage').getBoundingClientRect(),camera=document.querySelector('.camera').getBoundingClientRect(),overlay=document.querySelector('.overlay').getBoundingClientRect();return {width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,stageHeight:stage.height,separate:overlay.bottom<=stage.top+1&&stage.bottom<=camera.top+1,buttons:[...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().height>0).map(b=>b.getBoundingClientRect().height),hidden:[...document.querySelectorAll('[hidden]')].every(e=>getComputedStyle(e).display==='none')}})()");
   assert.equal(layout.width,width,file+' viewport');assert.ok(layout.scroll<=width+1,file+' overflow: '+JSON.stringify(layout));
   assert.ok(layout.stageHeight>=279&&layout.separate,file+' nonoverlapping stage and controls: '+JSON.stringify(layout));
   assert.ok(layout.buttons.length&&layout.buttons.every(h=>h>=43.9),file+' touch controls: '+JSON.stringify(layout));assert.ok(layout.hidden,file+' hidden content');
   await evaluate("document.querySelector('.skip-link').focus()");
   await page.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
   await page.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
   await until(()=>evaluate("document.activeElement.id==='main-content'"),file+' accessible skip target');
   console.log('Immersive mobile checks passed: '+file+' at '+width+' CSS pixels');
  }
 }
 for(const [scenario,title,count] of [['medical','Inert equipment orientation',4],['tvet','Spatial relationships',3]]){
  await page.call('Page.navigate',{url:base+'/training-room.html?scenario='+scenario});
  await until(()=>evaluate("location.search.includes("+JSON.stringify(scenario)+")&&document.querySelector('#profCepres h3')?.textContent==="+JSON.stringify(title)+"&&document.querySelector('#stage canvas')?.dataset.renderQuality==='balanced'"),scenario+' training instructor');
  assert.equal(await evaluate("document.querySelector('#profCepres ul').children.length"),count);
  console.log('Prof. CEPRES teaching checks passed: training '+scenario);
 }
 await page.call('Page.navigate',{url:base+'/room.html?exam=1'});
 await until(()=>evaluate("location.pathname.endsWith('/room.html')&&location.search==='?exam=1'&&!!document.querySelector('#stage canvas')"),'legacy exam marker guard');
 assert.equal(await evaluate("document.querySelector('#profCepres').hidden&&!document.querySelector('#profCepres h3').textContent&&document.querySelector('#profCepres button').disabled&&document.querySelector('.prof-learning').hidden&&!document.querySelector('.prof-learning h4').textContent"),true);
 console.log('Legacy practice instructor suppressed by examination marker.');
}finally{for(const ws of sockets)ws.close();browser.kill();server.kill()}
