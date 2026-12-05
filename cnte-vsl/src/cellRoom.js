import {newCellRoom,cellAction,cellAnalysis,cellAssessment,cellGuide} from './cellPractical.js';
import {attachImmersiveExam} from './immersiveExamClient.js';
import {attachProfCepres} from './profCepres.js';
import {bindRoomDrag,createApparatusPreview} from './directManipulation.js';
import {createRoomRenderPolicy} from './roomRenderPolicy.js';
const $=id=>document.getElementById(id),examMode=new URLSearchParams(location.search).get('exam')==='1';
let state=newCellRoom(),exam=null,view={model:null,canAct:false,guidance:false},sceneUpdate=()=>{};
function drawGraph(s){const plot=$('graph'),ns='http://www.w3.org/2000/svg';plot.replaceChildren();const add=(tag,attrs,text,parent=plot)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;parent.append(e);return e};if(!s.mounted||!s.magnification){add('text',{x:160,y:105,'text-anchor':'middle','font-size':14},'Awaiting prepared diagram');return}const g=add('g',{style:'filter:blur('+Math.abs(s.focus-3)*1.1+'px)'}),plant=s.kind!=='animal',div=s.kind==='leaf'?6:s.kind==='root'?5:4,scale=s.magnification===40?20:9,width=div*scale,x=145-width/2,y=50,h=88;const draw=(tag,attrs,text)=>add(tag,attrs,text,g);if(plant)draw('rect',{x,y,width,height:h,rx:5,fill:'#bde3a9',stroke:'#407243','stroke-width':5});else draw('ellipse',{cx:145,cy:94,rx:width/2,ry:44,fill:'#f2d5d1',stroke:'#a46872','stroke-width':3});draw('circle',{cx:145,cy:83,r:13,fill:'#7860aa',stroke:'#554079'});draw('circle',{cx:148,cy:80,r:4,fill:'#d8c7ef'});if(s.kind==='leaf'){for(const [dx,dy] of [[-34,4],[32,6],[-25,37],[28,36]])draw('ellipse',{cx:145+dx*scale/20,cy:83+dy,rx:9*scale/20,ry:5,fill:'#3d9c61',stroke:'#206640'}); }else if(s.kind==='root')draw('ellipse',{cx:145,cy:115,rx:width*.30,ry:15,fill:'#cff0ef',stroke:'#5ca8af'});else{draw('ellipse',{cx:145+width*.22,cy:112,rx:10,ry:5,fill:'#e9a15b',stroke:'#9c582d'});draw('path',{d:'M'+(145+width*.22-6)+' 112q3 -4 6 0t6 0',fill:'none',stroke:'#9c582d'})}if(s.magnification===40&&s.focus===3){const targets=[[x,94],[145,83],[s.kind==='leaf'?177:s.kind==='root'?145:145+width*.22,s.kind==='leaf'?89:s.kind==='root'?115:112]];for(const [i,[tx,ty]] of targets.entries()){const lx=i===0?x-24:i===1?145:145+width/2+25,ly=i===1?24:ty;add('line',{x1:lx,y1:ly,x2:tx,y2:ty,stroke:'#374d5b','stroke-width':1.5});add('circle',{cx:lx,cy:ly,r:10,fill:'#20475a'});add('text',{x:lx,y:ly+4,'text-anchor':'middle',fill:'white','font-size':11},i+1)}add('line',{x1:x,y1:156,x2:x+width,y2:156,stroke:'#344c5a','stroke-width':2});for(let i=0;i<=div;i++){add('line',{x1:x+i*scale,y1:150,x2:x+i*scale,y2:162,stroke:'#344c5a'});add('text',{x:x+i*scale,y:177,'text-anchor':'middle','font-size':10},i)}add('text',{x:145,y:195,'text-anchor':'middle','font-size':11},'Each division = 10 µm')}}
const allowed=()=>examMode?view.guidance:$('localMode').value==='guided'||$('localGuide').checked;
const canAct=()=>!examMode||view.canAct;
const instructor=attachProfCepres({laboratory:'cell',guide:$('guide'),isAllowed:allowed});
function render(update=true){
 const a=view.model?.attempt,approved=a?.review?.decision==='approved',r=state.records[0],result=examMode?a?.assessment:cellAssessment(state);
 $('assignment').textContent=examMode?a?.assignment?.prompt||'Waiting for virtual assignment.':'Inspect the prepared '+state.kind+' diagram.';
 $('guide').textContent=allowed()?cellGuide(state):'';
 $('calibration').textContent='View: '+(state.magnification??'pending')+'× | Focus setting '+state.focus;$('comparison').textContent=state.observed?'Diagram observation captured':'Bring diagram to clear focus';$('selectedWave').textContent=state.mounted?'Prepared diagram mounted':'Diagram not mounted';drawGraph(state);
 $('readings').textContent=state.scale?'Captured scale: '+state.scale.divisions+' divisions; each division '+state.scale.unit+' µm':'No scale captured.';for(const i of [1,2,3]){$('marker'+i).value=state.identifications[i-1]??'';$('marker'+i).disabled=!canAct()||!state.observed||!!r}
 $('notebook').textContent=r?JSON.stringify(r,null,2):'No observations.';
 $('score').textContent=result?'Score: '+result.score+'/100':'Examination assessment pending';instructor.update(result);
 const analysis=(allowed()||approved)&&r?cellAnalysis(state):null;
 $('analysis').hidden=!analysis;$('analysis').textContent=analysis?'Illustrated cell width '+analysis.width+' µm. Synthetic diagram only, not a real specimen measurement.':'';
 $('export').hidden=examMode;$('export').disabled=examMode||!r;
 document.querySelectorAll('[data-act],#concentration').forEach(b=>b.disabled=!canAct()||!!r);
 if(update)sceneUpdate(state);
}
function act(kind){if(!canAct()||state.records.length)return;const id=kind==='calculate'?'calculate:'+$('concentration').valueAsNumber:kind;if(examMode){exam?.send(id);return}try{$('feedback').textContent=cellAction(state,id);render()}catch(err){$('feedback').textContent=err.message}}
for(const i of [1,2,3])$('marker'+i).onchange=()=>{if($('marker'+i).value)act('identify:'+i+':'+$('marker'+i).value)};for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act);
$('reset').onclick=()=>{if(examMode)return;state=newCellRoom($('sample').value);$('concentration').value='';render()};
$('localMode').onchange=()=>{$('localGuideLabel').hidden=$('localMode').value!=='independent';render(false)};$('localGuide').onchange=()=>render(false);
$('export').onclick=()=>{if(examMode||!state.records.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({schema:1,simulationOnly:true,records:state.records,analysis:cellAnalysis(state),assessment:cellAssessment(state)},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='cnte-vsl-cell-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
if(examMode){$('localConfig').hidden=true;exam=attachImmersiveExam({laboratory:'cell',classroomLab:'plant',onState:next=>{state=next;render()},onView:next=>{view=next;render(false)},onMessage:m=>$('feedback').textContent=m})}render();
async function scene(){
 const T=await import('../node_modules/three/build/three.module.js'),host=$('scene'),world=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,100);world.background=new T.Color('#102c40');camera.position.set(4.7,3.9,6.5);camera.lookAt(0,.65,0);
 const renderer=new T.WebGLRenderer({antialias:true}),policy=createRoomRenderPolicy(host);host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D virtual microscope and prepared diagram');
 world.add(new T.HemisphereLight(0xffffff,0x586778,2.4));const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,6,4);world.add(light);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.45,...extra}),steel=mat('#798e9f',{metalness:.4}),dark=mat('#263b45'),blue=mat('#377ea6'),glass=mat('#a8dfed',{transparent:true,opacity:.5});
 const mesh=(g,m,x,y,z,p=world)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},box=(w,h,d,m,x,y,z,p=world)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),cyl=(r,h,m,x,y,z,p=world)=>mesh(new T.CylinderGeometry(r,r,h,32),m,x,y,z,p);
 function label(t,x,y,z,w=.8,h=.22){const c=document.createElement('canvas');c.width=512;c.height=128;const c2=c.getContext('2d');c2.fillStyle='#143446';c2.fillRect(0,0,512,128);c2.fillStyle='#fff';c2.font='bold 36px system-ui';c2.textAlign='center';c2.fillText(t,256,80);return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),x,y,z)}
 box(6.8,.22,3.4,steel,0,.1,0);box(10,.1,7,mat('#526a78'),0,-.85,0);box(10,3.5,.1,mat('#29465a'),0,.8,-3.45);for(const x of [-3,3])box(.25,.85,2.5,steel,x,-.38,0);
 const clickable=[],bind=(o,id,name)=>{o.userData.action=id;o.userData.label=name;clickable.push(o);return o};
 const prep=bind(box(.6,.25,.56,mat('#4ba789'),-2.75,.34,1.05),'ppe','Preparation station');label('PREP',-2.75,.58,1.38,.65,.2);
 const bottle=(x,color,id,name,z=-.65)=>{const body=bind(box(.38,.65,.38,mat(color,{transparent:true,opacity:.77}),x,.55,z),id,name);box(.4,.08,.4,dark,x,.92,z);label(name,x,.6,z+.21,.62,.20);return body};
 const source=bind(box(.58,.12,.40,glass,-2.2,.50,-.65),'mount','PREPARED DIAGRAM');label('DIAGRAM',-2.2,.82,-.39,.8,.18);
 const chamber=box(.70,.10,.74,blue,-1.35,.48,0),cover=box(.75,.06,.76,glass,-1.35,.57,0);
 box(1.3,.18,.95,steel,.2,.35,0);box(.25,1.85,.28,steel,-.25,1.31,0);box(1.1,.13,.86,dark,.3,.95,0);const slide=box(.65,.045,.40,glass,.3,1.06,0);const imagePatch=box(.26,.05,.23,mat('#a7d7a1'),.3,1.09,0);
 const tube=cyl(.18,.75,dark,.3,1.85,0);cyl(.24,.20,steel,.3,2.30,0);const objective=cyl(.14,.44,blue,.3,1.33,0);const knob=bind(cyl(.23,.14,mat('#d6aa76'),-.25,1.35,.28),'focus:3','Adjust diagram focus');knob.rotation.x=Math.PI/2;
 const capture=bind(box(.56,.22,.5,mat('#76c6a7'),1.9,.36,.48),'measure','Capture diagram');label('READ',1.9,.59,.75,.7,.19);
 const notebook=bind(box(.65,.09,.8,mat('#c6a66c'),2.65,.27,.55),'record','Notebook');label('NOTEBOOK',2.65,.48,.97,.75,.2);
 const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-.8),point=new T.Vector3(),preview=createApparatusPreview(T,world);
 function aim(e){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(pointer,camera)}
 function hit(e,list){aim(e);return ray.intersectObjects([...list].filter(o=>o.visible),false)[0]?.object}
 const sources=new Map([[source,'mount']]),repaint=()=>renderer.render(world,camera);
 renderer.domElement.style.touchAction='none';renderer.domElement.tabIndex=0;
 const hint=document.createElement('div');hint.style.cssText='position:absolute;bottom:8px;left:12px;right:12px;pointer-events:none;background:#102334e8;color:white;padding:7px;border-radius:5px';hint.textContent='Drag a virtual reference to the chamber or select a control.';host.append(hint);
 const drag=bindRoomDrag(renderer.domElement,{sourceAt:e=>canAct()?hit(e,sources.keys()):null,targetAt:e=>hit(e,[chamber,cover])?'chamber':null,onStart:o=>preview.begin(o),onMove:(o,e)=>{const valid=!!hit(e,[chamber,cover]);aim(e);preview.move(ray.ray.intersectPlane(plane,point)?point:null,allowed()?valid:null);hint.textContent=allowed()?'Move the virtual bottle to the cell track.':'Move virtual apparatus';repaint()},onDrop:(o,to)=>{preview.clear();if(to==='chamber')act(sources.get(o));repaint()},onCancel:()=>{preview.clear();repaint()}});
 renderer.domElement.addEventListener('mousemove',e=>{if(!drag.dragging)hint.textContent=hit(e,clickable)?.userData.label||'Select a virtual instrument.'});
 renderer.domElement.addEventListener('click',e=>{const o=hit(e,clickable);if(o)act(o.userData.action)});
 sceneUpdate=s=>{cover.visible=!s.mounted;slide.visible=s.mounted;imagePatch.visible=s.mounted;imagePatch.material.color.set(s.kind==='animal'?'#e9b1ac':'#a7d7a1');objective.position.y=s.magnification===40?1.31:1.42;tube.position.y=1.85+(3-s.focus)*.025;knob.rotation.z=s.focus*.45;repaint()};
 function resize(){const w=host.clientWidth,h=host.clientHeight;policy.resize(renderer,w,h);camera.aspect=w/h;camera.updateProjectionMatrix();repaint()}new ResizeObserver(resize).observe(host);resize();sceneUpdate(state);
}
scene().catch(()=>{$('scene').textContent='3D preview unavailable. Accessible controls remain available.'});