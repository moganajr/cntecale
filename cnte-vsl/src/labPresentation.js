/** Reusable, original visual layer for CNTE-VSL. The scene contains no procedure logic. */
/** Deterministic, low-resolution surface textures; no external downloads needed. */
export function labSurfaceTexture(T,kind){
 const size=128,data=new Uint8Array(size*size*4);let seed=713;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let y=0;y<size;y++){const grain=random()-.5;for(let x=0;x<size;x++){const noise=random()-.5;const i=(y*size+x)*4;
  const value=kind==='steel'?225+grain*25+noise*5:kind==='counter'?225+noise*13+Math.sin(x*.19+y*.14)*4:238+noise*8;
  data[i]=data[i+1]=data[i+2]=Math.round(value);data[i+3]=255;
 }}
 const texture=new T.DataTexture(data,size,size,T.RGBAFormat);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.repeat.set(kind==='steel'?3:2,kind==='steel'?1:2);texture.needsUpdate=true;return texture;
}
/** Small procedural reflection map: broad window and overhead light highlights.
 * It changes only reflections, not the background or the interactive scene. */
export function labReflectionMap(T){
 const w=256,h=128,data=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=x/w,v=y/h;const upper=Math.max(0,1-v*2);const window=Math.exp(-((u-.27)**2/.009+(v-.39)**2/.008));const ceiling=Math.exp(-((v-.16)**2)/.004)*(Math.sin(u*Math.PI*6)**12);const i=(y*w+x)*4;const brightness=66+upper*45+window*114+ceiling*74;data[i]=Math.min(255,brightness*.94);data[i+1]=Math.min(255,brightness);data[i+2]=Math.min(255,brightness*1.06);data[i+3]=255;}
 const texture=new T.DataTexture(data,w,h,T.RGBAFormat);texture.colorSpace=T.SRGBColorSpace;texture.mapping=T.EquirectangularReflectionMapping;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearFilter;texture.needsUpdate=true;return texture;
}
/** Decorative geometry is deliberately excluded from pointer picking. */
function visualMesh(T,parent,geometry,material,x,y,z){const o=new T.Mesh(geometry,material);o.position.set(x,y,z);o.castShadow=false;o.receiveShadow=true;o.raycast=()=>{};parent.add(o);return o;}
/** Add molded glass highlights and an inert foot to the existing vessel model.
 * The scale, capacity and liquid geometry remain authoritative in the room. */
export function detailGlassVessel(T,group,materials,{kind='beaker'}={}){
 const glass=materials.glass,dark=materials.dark;
 const ring=(r,t,x,y,z,m=glass)=>{const o=visualMesh(T,group,new T.TorusGeometry(r,t,10,48),m,x,y,z);o.rotation.x=Math.PI/2;return o;};
 if(kind==='beaker'){
  ring(.232,.008,0,.025,0);ring(.245,.006,0,.43,0);
  // Small molded lip, outside the existing rim; never duplicates a selectable object.
  const lip=visualMesh(T,group,new T.TorusGeometry(.063,.009,8,24,Math.PI),glass,.25,.475,0);lip.rotation.set(Math.PI/2,0,-Math.PI/2);lip.scale.set(1,.72,1);
 }else if(kind==='cylinder'){
  ring(.238,.012,0,.025,0,dark);ring(.116,.009,0,.095,0);ring(.11,.005,0,.92,0);
  visualMesh(T,group,new T.CylinderGeometry(.25,.265,.025,8),dark,0,.018,0);
 }
}
/** Exterior styling only; keep all existing display, terminal and switch hitboxes. */
export function detailPhysicsInstrument(T,group,materials,kind){
 const {steel,dark,trim,counter}=materials;
 const box=(w,h,d,m,x,y,z)=>visualMesh(T,group,new T.BoxGeometry(w,h,d),m,x,y,z);
 box(.88,.024,.50,dark,0,.022,0);for(const x of [-.36,.36])for(const z of [-.19,.19])box(.12,.025,.095,counter,x,.009,z);
 for(const x of [-.455,.455])box(.018,.11,.46,trim,x,.105,0);
 for(const x of [-.31,.31]){const ring=visualMesh(T,group,new T.TorusGeometry(.077,.012,10,32),steel,x,.205,.22);ring.rotation.x=Math.PI/2;}
 if(['supply','ammeter','voltmeter'].includes(kind)){
  // Bezel surrounds the existing live display without covering its face.
  for(const z of [-.022,.182])box(.62,.025,.018,dark,0,.215,z);
  for(const x of [-.307,.307])box(.018,.025,.19,dark,x,.215,.08);
  for(let i=0;i<5;i++)box(.11,.009,.012,dark,.14+i*.05,.189,-.24);
 }else if(kind==='r1'||kind==='r2'){
  for(const x of [-.34,.34])box(.075,.024,.11,steel,x,.19,-.14);
  for(const x of [-.075,0,.075])box(.025,.016,.095,kind==='r1'?dark:trim,x,.193,-.18);
 }
}
/** Cosmetic accents for the existing virtual chemistry glassware and containers. */
export function detailChemistryExterior(T,group,materials,kind){
 const {glass,steel,dark,trim}=materials;
 const ring=(r,t,y,m=glass)=>{const o=visualMesh(T,group,new T.TorusGeometry(r,t,8,40),m,0,y,0);o.rotation.x=Math.PI/2;return o;};
 if(kind==='flask'){ring(.146,.009,.82);ring(.35,.007,.075);ring(.134,.005,.65);}
 else if(kind==='burette'){ring(.087,.006,2.06);ring(.085,.004,.21);}
 else if(kind==='container'){
  ring(.242,.008,.035);ring(.242,.006,.46);ring(.132,.007,.49,steel);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;const rib=visualMesh(T,group,new T.BoxGeometry(.017,.12,.012),dark,Math.sin(a)*.129,.56,Math.cos(a)*.129);rib.rotation.y=a;}
  visualMesh(T,group,new T.CylinderGeometry(.126,.126,.012,32),trim,0,.65,0);
 }
}
/** Gear face detailing is attached to the existing rotating group. Teeth, faults
 * and engagement geometry are untouched. */
export function detailGearExterior(T,group,materials,radius){
 const {steel,dark}=materials;
 for(const [r,t,y,m] of [[radius*.69,.009,.081,steel],[radius*.38,.009,.086,dark]]){const ring=visualMesh(T,group,new T.TorusGeometry(r,t,8,48),m,0,y,0);ring.rotation.x=Math.PI/2;}
 for(let i=0;i<5;i++){const a=i*2*Math.PI/5,r=radius*.51;visualMesh(T,group,new T.CylinderGeometry(radius*.048,radius*.048,.009,12),dark,Math.sin(a)*r,.081,Math.cos(a)*r);}
}
export function detailCrankExterior(T,group,materials){
 const {steel,dark}=materials;
 for(let i=0;i<5;i++){const o=visualMesh(T,group,new T.TorusGeometry(.077,.005,8,24),steel,.36,.06+i*.035,0);o.rotation.x=Math.PI/2;}
 visualMesh(T,group,new T.CylinderGeometry(.078,.078,.018,24),dark,.36,.265,0);
}
/** Clean-water trainer exterior accents, independent of the water model. */
export function detailWaterTrainerExterior(T,group,materials,kind){
 const {steel,dark,glass,trim}=materials;
 if(kind==='line'){for(const x of [-.42,.42]){const o=visualMesh(T,group,new T.TorusGeometry(.106,.012,8,32),steel,x,0,0);o.rotation.y=Math.PI/2;}}
 else if(kind==='valve'){for(const x of [-.17,.17]){const o=visualMesh(T,group,new T.TorusGeometry(.122,.009,8,32),steel,x,0,0);o.rotation.y=Math.PI/2;}visualMesh(T,group,new T.CylinderGeometry(.079,.079,.035,24),dark,0,.14,0);}
 else if(kind==='insert'||kind==='spare'){for(const x of [-.165,.165])visualMesh(T,group,new T.BoxGeometry(.027,.25,.27),steel,x,0,0);}
 else if(kind==='cup'){for(const [r,t,y,m] of [[.309,.009,.675,glass],[.309,.008,.025,steel]]){const o=visualMesh(T,group,new T.TorusGeometry(r,t,8,40),m,0,y,0);o.rotation.x=Math.PI/2;}visualMesh(T,group,new T.BoxGeometry(.012,.56,.02),trim,-.20,.33,.237);}
}
export function createLabMaterials(T){
 const material=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.58,...extra});
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#d5dcdb';ctx.fillRect(0,0,128,128);let seed=83;for(let i=0;i<2200;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed%128;seed=(seed*1664525+1013904223)>>>0;const y=seed%128;ctx.fillStyle=i%2?'#bfcacb33':'#f4f8f744';ctx.fillRect(x,y,1+(i%2),1)}const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(10,8);
 return {wall:material('#e8edeb',{map:labSurfaceTexture(T,'wall'),roughness:.86}),floor:material('#ffffff',{map:texture,roughness:.66}),counter:material('#38494c',{map:labSurfaceTexture(T,'counter'),roughness:.42}),cabinet:material('#bac7c7'),door:material('#dce5e4'),steel:material('#a4b5b8',{map:labSurfaceTexture(T,'steel'),metalness:.57,roughness:.32}),dark:material('#53676b'),glass:material('#c9e7eb',{transparent:true,opacity:.24,roughness:.12,depthWrite:false,side:T.DoubleSide}),trim:material('#f5f7f5')};
}
export function decorateLaboratory(T,scene,palette,{rearWindow=false}={}){
 const {wall,counter,cabinet,door,steel,dark,glass,trim}=palette;
 const mesh=(parent,g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=!m.transparent;o.receiveShadow=true;parent.add(o);return o};
 const box=(p,w,h,d,m,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
 const cylinder=(p,r,h,m,x,y,z)=>mesh(p,new T.CylinderGeometry(r,r,h,20),m,x,y,z);
 const panelLight=new T.MeshBasicMaterial({color:0xf2fbff});
 if(!scene.environment){scene.environment=labReflectionMap(T);scene.environmentIntensity=.48;}
 // Baseboards and overhead suspended luminaires; no roof obscures overview mode.
 box(scene,12.8,.16,.08,dark,0,.11,-4.85);box(scene,.08,.16,9.6,dark,-6.38,.11,0);
 if(rearWindow){const pane=new T.MeshStandardMaterial({color:'#a9c9d5',roughness:.28});box(scene,5.55,2,.10,dark,.25,2.8,-4.88);box(scene,5.35,1.8,.11,pane,.25,2.8,-4.80);for(const x of [-1.5,.25,2])box(scene,.065,1.8,.14,trim,x,2.8,-4.72);box(scene,5.35,.065,.14,trim,.25,2.8,-4.72);}
 for(const x of [-3.6,0,3.6]){box(scene,1.65,.11,.62,dark,x,4.42,-2.85);box(scene,1.48,.032,.48,panelLight,x,4.35,-2.85);for(const dx of [-.58,.58])cylinder(scene,.018,.24,steel,x+dx,4.56,-2.85);for(const dz of [-.27,.27])box(scene,1.56,.035,.035,trim,x,4.38,-2.85+dz);}
 // Rear counter/cabinets are behind the traversable aisle. No interactive apparatus is duplicated.
 const back=new T.Group();back.position.set(0,0,-4.32);scene.add(back);
 box(back,4.9,.91,.70,cabinet,0,.49,0);box(back,5.03,.10,.80,counter,0,1.01,0);
 for(let i=0;i<6;i++){const x=-2.04+i*.82;box(back,.78,.69,.055,door,x,.50,.38);box(back,.24,.043,.075,steel,x,.77,.43);box(back,.78,.11,.06,dark,x,.13,.38);}
 // Wall-mounted glass-door cabinets with inert display glassware.
 for(const [x,w] of [[-5.65,.87],[3.72,.9],[4.75,.9],[5.78,.9]]){
  const g=new T.Group();g.position.set(x,2.85,-4.54);scene.add(g);box(g,w,1.53,.42,cabinet,0,0,0);box(g,w-.14,1.36,.045,glass,0,0,.24);for(const y of [-.53,.09,.65])box(g,w-.13,.045,.36,trim,0,y,.01);box(g,.055,.42,.06,steel,w*.32,0,.29);
  for(const y of [-.35,.27])for(const z of [-.09,.04]){const a=(z<0?-1:1)*w*.2;cylinder(g,.075,.24,glass,a,y,z);cylinder(g,.078,.018,steel,a,y+.125,z);}
 }
 // Utility rails and safety-themed signage (non-procedural).
 box(scene,2.6,.09,.08,steel,-6.33,1.48,.2);for(let i=0;i<4;i++)box(scene,.05,.15,.15,dark,-6.28,1.49,-.8+i*.6);
 const wallAccent=box(scene,.035,.58,1.4,panelLight,-6.36,2.45,2.6);wallAccent.castShadow=false;
 // Non-interactive wall panels, well outside the workspace and walking aisle.
 for(const z of [-1.7,-.15,1.4]){box(scene,.045,1.05,1.18,trim,-6.34,2.77,z);box(scene,.045,.055,1.05,steel,-6.30,3.20,z);for(let i=0;i<3;i++)box(scene,.028,.018,.88,dark,-6.305,2.49+i*.18,z);}
 // A pair of stools tucked behind the rear counter; they do not obstruct the aisle.
 for(const x of [-1.55,1.55]){const g=new T.Group();g.position.set(x,0,-3.75);scene.add(g);cylinder(g,.31,.07,dark,0,.44,0);for(const dx of [-.18,.18])for(const dz of [-.18,.18])box(g,.045,.40,.045,steel,dx,.22,dz);}
 return {box,cylinder};
}
export function detailStation(T,group,palette,width,depth,{compact=false}={}){
 const {door,steel,dark}=palette,mesh=(w,h,d,m,x,y,z)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;group.add(o);return o};
 const count=Math.max(2,Math.round(width/.85));const panel=width/count;
 for(let i=0;i<count;i++){const x=-width/2+panel*(i+.5),pullWidth=Math.min(.29,panel*.55),pullY=compact?.55:.76;mesh(panel-.06,compact?.46:.68,.045,door,x,compact?.39:.50,depth/2+.027);mesh(pullWidth,.032,.038,steel,x,pullY,depth/2+.086);for(const dx of [-pullWidth*.4,pullWidth*.4])mesh(.038,.036,.072,steel,x+dx,pullY,depth/2+.061);}
 mesh(width-.14,.10,.06,dark,0,.12,depth/2+.031);
}
/** Eye camera offset is relative to the demonstrator's actual forward direction. */
export function eyeCameraPose(T,avatar,yawOffset=0){const angle=avatar.rotation.y+yawOffset,forward=new T.Vector3(Math.sin(angle),0,Math.cos(angle));const position=avatar.position.clone().add(new T.Vector3(0,1.66,0)).addScaledVector(forward,-.08);const look=position.clone().addScaledVector(forward,3).add(new T.Vector3(0,-.42,0));return {position,look};}
export function guideStep(state,progress,cleaned){const done=[...progress,cleaned];const current=done.findIndex(v=>!v);return {completed:done.filter(Boolean).length,total:done.length,current:current<0?done.length:current+1,finished:current<0,target:state.targetMl};}

/** Optional camera and non-invasive guide layer for the existing spatial rooms.
 * The room's own inspection controls and simulation state remain authoritative. */
export function attachRoomPresentation(T,{camera,rig,avatar,clearClose,rotateIds=['left','right'],initialEye=true}){
 const world=document.querySelector('.world'),toolbar=world.querySelector('.camera');document.body.classList.add('flagship-lab');
 const button=(id,text)=>{const b=document.createElement('button');b.type='button';b.id=id;b.textContent=text;return b};
 const eyeButton=button('eyeLevelView','Eye-level view'),focusButton=button('focusRoom','Focus laboratory');focusButton.setAttribute('aria-pressed','false');toolbar.prepend(eyeButton);toolbar.append(focusButton);
 const hud=document.createElement('div');hud.className='scene-guide';hud.setAttribute('aria-hidden','true');hud.innerHTML='<div class="guide-emblem"><span>CNTE</span></div><div class="guide-body"><div class="guide-kicker"><span>LAB GUIDE</span><span class="room-guide-step">Practical</span></div><div class="room-guide-text">Preparing laboratory…</div><div class="guide-track"><div class="room-guide-progress"></div></div></div>';world.append(hud);
 const text=hud.querySelector('.room-guide-text'),step=hud.querySelector('.room-guide-step'),progress=hud.querySelector('.room-guide-progress');let eye=initialEye,yaw=0,eyeFov=68,lastSync=0;
 eyeButton.onclick=()=>{clearClose();eye=true;yaw=0;};document.getElementById('overview').addEventListener('click',()=>{eye=false;yaw=0;});
 for(const [i,id] of rotateIds.entries())document.getElementById(id)?.addEventListener('click',()=>{if(eye){clearClose();yaw+=i?.28:-.28;}});
 for(const [id,delta] of [['zoomIn',-5],['zoomOut',5]])document.getElementById(id)?.addEventListener('click',()=>{if(eye)eyeFov=Math.max(45,Math.min(82,eyeFov+delta));});
 focusButton.onclick=()=>{const active=document.body.classList.toggle('focus-lab');focusButton.setAttribute('aria-pressed',String(active));focusButton.textContent=active?'Show notebook':'Focus laboratory';};
 function sync(){const all=[...document.querySelectorAll('#steps li')],done=all.filter(li=>li.classList.contains('done')).length,next=all.find(li=>!li.classList.contains('done'));step.textContent=all.length?(done===all.length?'Practical complete':('Step '+(all.indexOf(next)+1)+' of '+all.length)):'Practical';const message=document.getElementById('coach')?.textContent?.trim();text.textContent=message||next?.textContent||'Explore the laboratory.';progress.style.width=(all.length?100*done/all.length:0)+'%';}
 return {resetAngle(){yaw=0;},render(close,orbit){const active=eye&&!close;rig.setEyeView(active);const fov=active?eyeFov:40;if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}if(active){const pose=eyeCameraPose(T,avatar,yaw);camera.position.copy(pose.position);camera.lookAt(pose.look)}else orbit();const now=performance.now();if(now-lastSync>250){lastSync=now;sync();}}};
}
