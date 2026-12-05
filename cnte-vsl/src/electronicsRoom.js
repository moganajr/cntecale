import {newElectronicsRoom,electronicsAction,electronicsAnalysis,electronicsAssessment,electronicsGuide} from './electronicsPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {attachProfCepres} from './profCepres.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newElectronicsRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
function drawGraph(s){for(const id of ['graph','rodGraph']){const plot=$(id),ns='http://www.w3.org/2000/svg';plot.replaceChildren();const add=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;plot.append(e);return e};const rc=id==='rodGraph',X=v=>45+250*(rc?v/6:(v+.5)/1.4),Y=v=>170-135*v/(rc?3:1.2),rows=rc?(s.run?.points??s.charging):s.diode;add('path',{d:'M45 20V170H315',stroke:'#53687a',fill:'none'});for(const v of (rc?[0,1,2,3,4,5,6]:[-.5,0,.3,.6,.9]))add('text',{x:X(v),y:185,'text-anchor':'middle','font-size':10},v);for(const v of (rc?[0,1,2,3]:[0,.3,.6,.9,1.2]))add('text',{x:38,y:Y(v)+4,'text-anchor':'end','font-size':10},v);add('text',{x:48,y:12,'font-size':11},rc?'Voltage (V)':'Current (mA)');add('text',{x:145,y:201,'font-size':11},rc?'Time (s)':'Virtual diode voltage (V)');const pts=rows.map(r=>[X(rc?r.time:r.voltage),Y(rc?r.voltage:r.current)]);if(pts.length>1)add('polyline',{points:pts.map(p=>p.join(',')).join(' '),stroke:'#168066','stroke-width':2,fill:'none'});for(const [x,y] of pts)add('circle',{cx:x,cy:y,r:4,fill:'#168066'})}}
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructor=attachProfCepres({laboratory:'electronics',guide:$('guide'),isAllowed:allowed});
function render(update=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0],result=examMode?a?.assessment:electronicsAssessment(state);
 $('assignment').textContent=examMode?a?.assignment?.prompt||'Waiting for virtual assignment.':'Compare fictional diode readings and an ideal charging trace.';
 $('guide').textContent=allowed()?electronicsGuide(state):'';
 $('calibration').textContent='Virtual diode setting '+(state.voltage??'pending')+' V';$('comparison').textContent=state.run?'Charging trace available':'Observe charging after diode measurements';$('selectedWave').textContent=state.mounted?'Module mounted':'Module not mounted';drawGraph(state);
 $('readings').textContent='Diode: '+(state.diode.map(v=>v.voltage+' V: '+v.current.toFixed(3)+' mA').join(' | ')||'pending')+'; Charging: '+(state.charging.map(v=>v.time+' s: '+v.voltage.toFixed(4)+' V').join(' | ')||'pending');$('rodStatus').textContent='Virtual charging reference: 3 V';
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 $('score').textContent=result?'Score: '+result.score+'/100':'Examination assessment pending';instructor.update(result);
 const analysis=(allowed()||approved)&&r?electronicsAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Final forward current '+analysis.current.toFixed(3)+' mA; estimated time constant '+analysis.timeConstant.toFixed(3)+' s. Synthetic observations only.':'';
 $('export').hidden=examMode;$('export').disabled=examMode||!r;
 document.querySelectorAll('[data-act],#concentration,#magnification').forEach(b=>b.disabled=!canAct()||!!r);
 if(update)sceneUpdate(state);
}
function act(kind){if(!canAct()||state.records.length)return;const id=kind==='calculate'?'calculate:'+$('concentration').valueAsNumber+':'+$('magnification').valueAsNumber:kind;if(examMode){exam?.send(id);return}try{$('feedback').textContent=electronicsAction(state,id);render()}catch(err){$('feedback').textContent=err.message}}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newElectronicsRoom($('sample').value);$('concentration').value='';$('magnification').value='';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:electronicsAnalysis(state),assessment:electronicsAssessment(state)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='cnte-vsl-electronics-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'electronics',classroomLab:'physics',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:m=>$('feedback').textContent=m})}render();
async function scene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),world=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,100);world.background=new T.Color('#102c40');camera.position.set(4.7,3.9,6.5);camera.lookAt(0,.65,0);
 const renderer=new T.WebGLRenderer({antialias:true}),policy=createRoomRenderPolicy(host);host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D virtual electronics training module');
 world.add(new T.HemisphereLight(0xffffff,0x586778,2.4));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,6,4);world.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.45,...extra}),steel=mat('#798e9f',{metalness:.4}),dark=mat('#263b45'),blue=mat('#377ea6'),glass=mat('#a8dfed',{transparent:true,opacity:.5});
 const mesh=(g,m,x,y,z,p=world)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(w,h,d,m,x,y,z,p=world)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),cyl=(r,h,m,x,y,z,p=world)=>mesh(new T.CylinderGeometry(r,r,h,32),m,x,y,z,p);
 function label(t,x,y,z,w=.8,h=.22){const c=document.createElement('canvas');c.width=512;c.height=128;const c2=c.getContext('2d');c2.fillStyle='#143446';c2.fillRect(0,0,512,128);c2.fillStyle='#fff';c2.font='bold 36px system-ui';c2.textAlign='center';c2.fillText(t,256,80);return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),x,y,z)}
 box(6.8,.22,3.4,steel,0,.1,0);box(10,.1,7,mat('#526a78'),0,-.85,0);box(10,3.5,.1,mat('#29465a'),0,.8,-3.45);for(const x of [-3,3])box(.25,.85,2.5,steel,x,-.38,0);
 const clickable=[],bind=(o,id,name)=>{o.userData.action=id;o.userData.label=name;clickable.push(o);return o};
 const prep=bind(box(.6,.25,.56,mat('#4ba789'),-2.75,.34,1.05),'ppe','Preparation station');label('PREP',-2.75,.58,1.38,.65,.2);
 const bottle=(x,color,id,name,z=-.65)=>{const body=bind(box(.38,.65,.38,mat(color,{transparent:true,opacity:.77}),x,.55,z),id,name);box(.4,.08,.4,dark,x,.92,z);label(name,x,.6,z+.21,.62,.20);return body};
 const source=bind(box(.58,.24,.42,mat('#76b8a2'),-2.2,.50,-.65),'mount','VIRTUAL MODULE');label('MODULE',-2.2,.82,-.39,.8,.18);
 const chamber=box(.70,.10,.74,blue,-1.35,.48,0),cover=box(.75,.06,.76,glass,-1.35,.57,0);
 const board=box(2.1,.14,1.2,mat('#498b74'),-.35,.47,0);const diode=cyl(.12,.43,dark,-.85,.71,0);diode.rotation.z=Math.PI/2;const stripe=cyl(.123,.06,steel,-.68,.71,0);stripe.rotation.z=Math.PI/2;const capacitor=cyl(.20,.45,mat('#3f7aa3'),-.15,.76,0);const resistor=cyl(.10,.45,mat('#d4b185'),.35,.69,0);resistor.rotation.z=Math.PI/2;
 box(1.30,.60,.78,dark,1.14,.78,-.28);const displayCanvas=document.createElement('canvas');displayCanvas.width=512;displayCanvas.height=256;const ctx=displayCanvas.getContext('2d'),tex=new T.CanvasTexture(displayCanvas);mesh(new T.PlaneGeometry(1.18,.48),new T.MeshBasicMaterial({map:tex}),1.14,.80,.125);
 const release=bind(box(.55,.22,.5,mat('#4ba789'),1.9,.36,.48),'release','Observe charging');label('TRACE',1.9,.59,.75,.7,.19);const capture=bind(box(.56,.22,.5,mat('#76c6a7'),1.05,.36,.48),'capture','Capture charging trace');label('SAVE',1.05,.59,.75,.7,.19);
 const notebook=bind(box(.65,.09,.8,mat('#c6a66c'),2.65,.27,.55),'record','Notebook');label('NOTEBOOK',2.65,.48,.97,.75,.2);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-.8),point=new T.Vector3(),preview=createApparatusPreview(T,world);
 function aim(e){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const sources=new Map([[source,'mount']]),repaint=()=>renderer.render(world,camera);
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;color:white;padding:7px;border-radius:5px';hint.textContent='Drag a virtual reference to the chamber or select a control.';host.append(hint);
 const drag=bindRoomDrag(renderer.domElement,{sourceAt:e=>canAct()?hit(e,sources.keys()):null,targetAt:e=>hit(e,[chamber,cover])?'chamber':null,onStart:o=>preview.begin(o),onMove:(o,e)=>{const valid=!!hit(e,[chamber,cover]);aim(e);preview.move(ray.ray.intersectPlane(plane,point)?point:null,allowed()?valid:null);hint.textContent=allowed()?'Move the virtual bottle to the electronics track.':'Move virtual apparatus';repaint()},onDrop:(o,to)=>{preview.clear();if(to==='chamber')act(sources.get(o));repaint()},onCancel:()=>{preview.clear();repaint()}});
 renderer.domElement.addEventListener('mousemove',e=>{if(!drag.dragging)hint.textContent=hit(e,clickable)?.userData.label||'Select a virtual instrument.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)act(o.userData.action)});
 sceneUpdate=s=>{cover.visible=!s.mounted;for(const o of [board,diode,stripe,capacitor,resistor])o.visible=s.mounted;ctx.fillStyle='#102e31';ctx.fillRect(0,0,512,256);ctx.strokeStyle='#315d5f';for(let x=0;x<512;x+=64){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,256);ctx.stroke()}for(let y=0;y<256;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(512,y);ctx.stroke()}const trace=s.run?.points??s.charging;ctx.strokeStyle='#8af1b1';ctx.lineWidth=5;if(trace.length){ctx.beginPath();trace.forEach((p,i)=>{const x=18+p.time/6*476,y=234-p.voltage/3*200;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke()}else{ctx.fillStyle='#8af1b1';ctx.font='32px monospace';ctx.fillText('VIRTUAL METER',25,70);ctx.fillText((s.diode.at(-1)?.current??0).toFixed(3)+' mA',25,135)}tex.needsUpdate=true;repaint()};
 function resize(){const w=host.clientWidth,h=host.clientHeight;policy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);resize();sceneUpdate(state);
}
scene().catch(()=>{$('scene').textContent='3D preview unavailable. Accessible controls remain available.'});