import {newInductionRoom,inductionAction,inductionAnalysis,inductionAssessment,inductionGuide} from './inductionPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {attachProfCepres} from './profCepres.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newInductionRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
function drawGraph(s){const plot=$('graph'),ns='http://www.w3.org/2000/svg';plot.replaceChildren();const add=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;plot.append(e);return e};const X=i=>75+i*83,Y=v=>100-v*9;add('path',{d:'M40 15V180 M40 100H315',stroke:'#53687a',fill:'none'});for(const v of [-8,-4,0,4,8])add('text',{x:34,y:Y(v)+4,'text-anchor':'end','font-size':10},v);add('text',{x:44,y:12,'font-size':11},'Signed average voltage (mV)');for(const [i,name] of ['Slow','Fast','Reverse'].entries())add('text',{x:X(i)+20,y:196,'text-anchor':'middle','font-size':11},name);for(const [i,r] of [...s.readings,...(s.run?[s.run]:[])].entries()){const y=Y(r.voltage);add('rect',{x:X(i),y:Math.min(y,100),width:40,height:Math.abs(y-100),fill:r.voltage<0?'#277ba4':'#b56d35'});add('text',{x:X(i)+20,y:r.voltage<0?y+12:y-5,'text-anchor':'middle','font-size':11},r.voltage.toFixed(2))}}
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructor=attachProfCepres({laboratory:'induction',guide:$('guide'),isAllowed:allowed});
function render(update=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0],result=examMode?a?.assessment:inductionAssessment(state);
 $('assignment').textContent=examMode?a?.assignment?.prompt||'Waiting for virtual assignment.':'Compare slow, fast and reverse virtual magnet passages.';
 $('guide').textContent=allowed()?inductionGuide(state):'';
 $('calibration').textContent='Stationary reference '+(state.zero===null?'pending':state.zero+' mV');$('comparison').textContent=state.run?'Signed average voltage '+state.run.voltage.toFixed(3)+' mV over '+state.run.duration+' s':'Select next passage';$('selectedWave').textContent=state.mounted?'Coil mounted':'Coil not mounted';drawGraph(state);
 $('readings').textContent=state.readings.length?state.readings.map(v=>v.mode+': '+v.voltage+' mV over '+v.duration+' s').join(' | '):'No observations.';
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 $('score').textContent=result?'Score: '+result.score+'/100':'Examination assessment pending';instructor.update(result);
 const analysis=(allowed()||approved)&&r?inductionAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Mean flux-linkage change magnitude '+analysis.linkage.toFixed(3)+' mWb-turn; half-range '+analysis.halfRange.toFixed(3)+' mWb-turn. Synthetic average voltage only.':'';
 $('export').hidden=examMode;$('export').disabled=examMode||!r;
 document.querySelectorAll('[data-act],#concentration').forEach(b=>b.disabled=!canAct()||!!r);
 if(update)sceneUpdate(state);
}
function act(kind){if(!canAct()||state.records.length)return;const id=kind==='calculate'?'calculate:'+$('concentration').valueAsNumber:kind;if(examMode){exam?.send(id);return}try{$('feedback').textContent=inductionAction(state,id);render()}catch(err){$('feedback').textContent=err.message}}
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newInductionRoom($('sample').value);$('concentration').value='';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:inductionAnalysis(state),assessment:inductionAssessment(state)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='cnte-vsl-induction-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'induction',classroomLab:'physics',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:m=>$('feedback').textContent=m})}render();
async function scene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),world=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,100);world.background=new T.Color('#102c40');camera.position.set(4.7,3.9,6.5);camera.lookAt(0,.65,0);
 const renderer=new T.WebGLRenderer({antialias:true}),policy=createRoomRenderPolicy(host);host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D virtual coil and magnet');
 world.add(new T.HemisphereLight(0xffffff,0x586778,2.4));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,6,4);world.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.45,...extra}),steel=mat('#798e9f',{metalness:.4}),dark=mat('#263b45'),blue=mat('#377ea6'),glass=mat('#a8dfed',{transparent:true,opacity:.5});
 const mesh=(g,m,x,y,z,p=world)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(w,h,d,m,x,y,z,p=world)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),cyl=(r,h,m,x,y,z,p=world)=>mesh(new T.CylinderGeometry(r,r,h,32),m,x,y,z,p);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas),screen=new T.MeshBasicMaterial({map:texture});
 function label(t,x,y,z,w=.8,h=.22){const c=document.createElement('canvas');c.width=512;c.height=128;const c2=c.getContext('2d');c2.fillStyle='#143446';c2.fillRect(0,0,512,128);c2.fillStyle='#fff';c2.font='bold 36px system-ui';c2.textAlign='center';c2.fillText(t,256,80);return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),x,y,z)}
 box(6.8,.22,3.4,steel,0,.1,0);box(10,.1,7,mat('#526a78'),0,-.85,0);box(10,3.5,.1,mat('#29465a'),0,.8,-3.45);for(const x of [-3,3])box(.25,.85,2.5,steel,x,-.38,0);
 const clickable=[],bind=(o,id,name)=>{o.userData.action=id;o.userData.label=name;clickable.push(o);return o};
 const prep=bind(box(.6,.25,.56,mat('#4ba789'),-2.75,.34,1.05),'ppe','Preparation station');label('PREP',-2.75,.58,1.38,.65,.2);
 const bottle=(x,color,id,name,z=-.65)=>{const body=bind(box(.38,.65,.38,mat(color,{transparent:true,opacity:.77}),x,.55,z),id,name);box(.4,.08,.4,dark,x,.92,z);label(name,x,.6,z+.21,.62,.20);return body};
 const source=bind(cyl(.20,.50,mat('#ac826a'),-2.2,.62,-.65),'mount','VIRTUAL COIL');label('COIL',-2.2,1.05,-.39,.7,.18);
 const chamber=box(.70,.10,.74,blue,-.75,.42,0),cover=box(.75,.06,.76,glass,-.75,.51,0);box(4.0,.14,.8,steel,0,.38,0);
 const coil=new T.Group();world.add(coil);for(let i=0;i<9;i++){const ring=mesh(new T.TorusGeometry(.38,.035,10,32),mat('#c78b52'),-.32+i*.08,1.22,0,coil);ring.rotation.y=Math.PI/2}
 const magnet=new T.Group();world.add(magnet);box(.44,.24,.24,mat('#ce615a'),-.22,0,0,magnet);box(.44,.24,.24,mat('#528bc3'),.22,0,0,magnet);magnet.position.set(-1.45,1.22,0);
 const fields=[];for(const radius of [.5,.7,.9]){const pts=[];for(let i=0;i<=80;i++){const a=i/80*Math.PI*2;pts.push(new T.Vector3(.60*Math.cos(a),radius*Math.sin(a),0))}const line=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:'#6ca4ad',transparent:true,opacity:.65}));magnet.add(line);fields.push(line)}
 const release=bind(box(.55,.22,.5,mat('#4ba789'),1.9,.36,.48),'release','Move virtual magnet');label('MOVE',1.9,.59,.75,.7,.19);const capture=bind(box(.56,.22,.5,mat('#76c6a7'),1.05,.36,.48),'measure','Capture voltage');label('READ',1.05,.59,.75,.7,.19);
 const notebook=bind(box(.65,.09,.8,mat('#c6a66c'),2.65,.27,.55),'record','Notebook');label('NOTEBOOK',2.65,.48,.97,.75,.2);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-.8),point=new T.Vector3(),preview=createApparatusPreview(T,world);
 function aim(e){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const sources=new Map([[source,'mount']]),repaint=()=>renderer.render(world,camera);
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;color:white;padding:7px;border-radius:5px';hint.textContent='Drag a virtual reference to the chamber or select a control.';host.append(hint);
 const drag=bindRoomDrag(renderer.domElement,{sourceAt:e=>canAct()?hit(e,sources.keys()):null,targetAt:e=>hit(e,[chamber,cover])?'chamber':null,onStart:o=>preview.begin(o),onMove:(o,e)=>{const valid=!!hit(e,[chamber,cover]);aim(e);preview.move(ray.ray.intersectPlane(plane,point)?point:null,allowed()?valid:null);hint.textContent=allowed()?'Move the virtual bottle to the induction stand.':'Move virtual apparatus';repaint()},onDrop:(o,to)=>{preview.clear();if(to==='chamber')act(sources.get(o));repaint()},onCancel:()=>{preview.clear();repaint()}});
 renderer.domElement.addEventListener('mousemove',e=>{if(!drag.dragging)hint.textContent=hit(e,clickable)?.userData.label||'Select a virtual instrument.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)act(o.userData.action)});
 let frame=0,lastRun=null;sceneUpdate=s=>{coil.visible=s.mounted;cover.visible=!s.mounted;magnet.visible=s.mounted;fields.forEach(o=>o.visible=$('fieldView').checked);const run=s.run;if(run&&run.mode!==lastRun){lastRun=run.mode;cancelAnimationFrame(frame);const start=performance.now(),duration=run.duration*1000,reverse=run.mode==='reverse';const animate=now=>{const f=Math.min(1,(now-start)/duration);magnet.position.x=reverse?-.0-1.45*f:-1.45+1.45*f;repaint();if(f<1)frame=requestAnimationFrame(animate)};frame=requestAnimationFrame(animate)}else if(!run){lastRun=null;cancelAnimationFrame(frame);magnet.position.x=s.mode==='reverse'?0:-1.45}repaint()};$('fieldView').onchange=()=>sceneUpdate(state);
 function resize(){const w=host.clientWidth,h=host.clientHeight;policy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);resize();sceneUpdate(state);
}
scene().catch(()=>{$('scene').textContent='3D preview unavailable. Accessible controls remain available.'});