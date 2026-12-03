import {SAMPLE_SIZES} from './trainingRoomState.js';
/** Reusable, original geometry assets. Units are deliberately stylized training coordinates. */
export function createTrainingAsset(T,scenario,palette){
 const root=new T.Group(),targets=[];
 const material=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.44,...extra});
 const teal=material('#177d83'),amber=material('#deaa52'),black=material('#203640'),blue=material('#436e9a'),screen=material('#214856',{emissive:'#16343d',emissiveIntensity:.6}),white=palette.trim;
 function box(parent,w,h,d,mat,x=0,y=0,z=0){const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function round(parent,w,h,d,r,mat,x=0,y=0,z=0){r=Math.min(r,w/2,h/2);const sh=new T.Shape();sh.moveTo(-w/2+r,-h/2);sh.lineTo(w/2-r,-h/2);sh.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);sh.lineTo(w/2,h/2-r);sh.quadraticCurveTo(w/2,h/2,w/2-r,h/2);sh.lineTo(-w/2+r,h/2);sh.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);sh.lineTo(-w/2,-h/2+r);sh.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);const geo=new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false,curveSegments:6});geo.translate(0,0,-d/2);const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function cylinder(parent,r,h,mat,x=0,y=0,z=0){const o=new T.Mesh(new T.CylinderGeometry(r,r,h,24),mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function target(id){const g=new T.Group();g.userData.action=id;root.add(g);targets.push(g);return g;}
 let update=()=>{};
 if(scenario==='engineering'){
  const tool=new T.Group();root.add(tool);box(tool,2.3,.12,.24,palette.steel,.15,.14,-.28);box(tool,2.12,.024,.13,white,.15,.213,-.28);
  for(let i=0;i<=20;i++)box(tool,i%5===0?.015:.009,.013,i%5===0?.105:.055,black,-.9+i*.102,.233,-.28);
  box(tool,.13,.24,.62,palette.steel,-1,.16,.03);box(tool,.10,.10,.40,black,-.95,.08,.12);
  const jaw=target('opening');box(jaw,.22,.24,.58,palette.steel,0,.16,.02);round(jaw,.35,.19,.22,.04,black,0,.29,-.28);box(jaw,.28,.025,.15,screen,0,.398,-.28);cylinder(jaw,.07,.055,teal,.14,.13,-.4);
  const sample=target('inspect');const sampleBody=box(sample,1,.18,.27,amber,0,.09,.12);box(sample,.12,.035,.12,palette.steel,0,.195,.12);
  update=s=>{const width=SAMPLE_SIZES[s.sample]*.018;sampleBody.scale.x=width;sample.position.x=-.94+width/2;jaw.position.x=-.83+s.opening*.018;};
 }else if(scenario==='medical'){
  const housing=target('housing');round(housing,1.68,1.06,.22,.09,white,0,1.04,0);round(housing,1.58,.96,.065,.07,black,0,1.04,.135);for(const x of [-.70,.70])for(let i=0;i<4;i++)box(housing,.035,.011,.08,palette.steel,x,.66+i*.065,-.02);
  const display=target('display');round(display,1.15,.65,.035,.045,screen,-.12,1.12,.183);for(let i=0;i<3;i++)box(display,.72,.014,.008,teal,-.12,.99+i*.12,.207);
  const controls=target('controls');round(controls,.31,.69,.045,.04,palette.steel,.61,1.10,.184);for(let i=0;i<3;i++){const b=cylinder(controls,.044,.03,i===0?teal:blue,.61,1.29-i*.15,.225);b.rotation.x=Math.PI/2;}
  const stand=target('stand');box(stand,.24,.46,.24,palette.steel,0,.36,-.06);round(stand,1.05,.13,.62,.055,black,0,.10,.03);box(stand,.48,.06,.22,palette.steel,0,.18,.04);
  for(const g of targets)g.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.userData.baseEmissive=o.material.emissive.getHex();o.userData.baseIntensity=o.material.emissiveIntensity;}});
  update=s=>{for(const g of targets)g.traverse(o=>{if(o.isMesh){const identified=s.identified.includes(g.userData.action);o.material.emissive.setHex(identified?0x176a4e:o.userData.baseEmissive);o.material.emissiveIntensity=identified?.55:o.userData.baseIntensity;}});};
 }else{
  const fixture=new T.Group();root.add(fixture);fixture.position.set(.75,0,-.25);box(fixture,.9,.08,.56,palette.steel,0,.04,0);for(const x of [-.43,.43])box(fixture,.07,.17,.56,teal,x,.13,0);for(const z of [-.25,.25])box(fixture,.79,.17,.07,teal,0,.13,z);box(fixture,.17,.035,.17,amber,.23,.104,.09);
  const component=target('move');box(component,.72,.18,.42,blue,0,.12,0);box(component,.12,.035,.12,amber,.23,.228,.09);for(const x of [-.24,.24])cylinder(component,.05,.025,palette.steel,x,.224,-.08);
  update=s=>{component.position.set(s.pose.x,0,s.pose.z);component.rotation.y=-s.pose.angle*Math.PI/180;};
 }
 return {root,targets,update};
}
