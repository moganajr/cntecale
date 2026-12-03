// Educational quantitative chemistry model; not a calibrated instrument.
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const round=(x,d=3)=>Number(x.toFixed(d));
export const reagents=Object.freeze({NaCl:Object.freeze({name:'Sodium chloride',molarMass:58.44}),sucrose:Object.freeze({name:'Sucrose',molarMass:342.30})});
export function solutionMass(reagent,molarity,volumeMl){
 if(!Object.hasOwn(reagents,reagent)||!finite(molarity,0.001,0.5)||!finite(volumeMl,10,250))throw new RangeError('Unsupported teaching range');
 return molarity*volumeMl/1000*reagents[reagent].molarMass;
}
export function density(massG,volumeMl){if(!finite(massG,0.001,200)||!finite(volumeMl,1,100))throw new RangeError('Invalid measurement');return massG/volumeMl;}
export function uncertainty(massG,volumeMl,massU=0.002,volumeU=0.5){
 density(massG,volumeMl);if(!finite(massU,0,1)||!finite(volumeU,0,5))throw new RangeError('Invalid uncertainty');
 return density(massG,volumeMl)*Math.hypot(massU/massG,volumeU/volumeMl);
}
export function newChemistry(){return {ppe:false,calibrated:false,tared:false,container:false,massG:0,reagent:null,volumeMl:0,dissolved:false,transferred:false,mixed:false,records:[],events:[]};}
export function chemistryAction(s,action){
 const reject=message=>{s.events.push({kind:action?.kind??'unknown',accepted:false,message});return {ok:false,message}};
 const accept=message=>{s.events.push({kind:action.kind,accepted:true,message});return {ok:true,message}};
 if(!action||typeof action.kind!=='string')return reject('Invalid action');
 const {kind,value}=action;
 if(kind==='ppe'){if(value!==true)return reject('Wear eye protection and laboratory coat');s.ppe=true;return accept('Safety preparation complete');}
 if(!s.ppe)return reject('Complete safety preparation first');
 switch(kind){
 case 'calibrate':if(s.container||s.massG)return reject('Clear balance before calibration');if(!finite(value,49.998,50.002))return reject('50 g reference outside teaching tolerance');s.calibrated=true;return accept('Reference check accepted');
 case 'container':if(!s.calibrated||s.container)return reject('Calibrate and place one empty weighing vessel');s.container=true;return accept('Vessel placed');
 case 'tare':if(!s.container||s.massG||s.transferred)return reject('Tare empty weighing vessel only');s.tared=true;return accept('Balance zeroed');
 case 'weigh':if(!s.tared||s.transferred||!Object.hasOwn(reagents,action.reagent)||!finite(value,0.001,50))return reject('Select supported reagent and valid mass after taring');s.reagent=action.reagent;s.massG=round(value);s.dissolved=false;return accept('Mass recorded');
 case 'dissolve':if(!s.massG||s.transferred)return reject('Weigh reagent before dissolution');s.dissolved=true;return accept('Solute dissolved in partial solvent (ideal model)');
 case 'transfer':if(!s.dissolved||s.transferred)return reject('Dissolve then quantitatively transfer once');s.transferred=true;return accept('Solution transferred with simulated complete recovery');
 case 'fill':if(!s.transferred||!finite(value,10,250)||s.mixed||s.volumeMl>0)return reject('Transfer before filling once to final volume');s.volumeMl=round(value,1);return accept('Final solution volume set');
 case 'mix':if(!s.volumeMl||s.mixed)return reject('Set final volume before mixing');s.mixed=true;return accept('Solution homogenized');
 case 'record':if(!s.mixed||s.records.length)return reject('Complete preparation before recording once');{const molarity=s.massG/reagents[s.reagent].molarMass/(s.volumeMl/1000);s.records.push({reagent:s.reagent,massG:s.massG,volumeMl:s.volumeMl,molarity,idealized:true});return accept('Observation saved');}
 default:return reject('Unsupported operation');
 }
}
export function assessSolution(s,target){const expected=solutionMass(target.reagent,target.molarity,target.volumeMl);const r=s.records[0];const checks={safety:s.ppe,calibration:s.calibrated,tare:s.tared,procedure:s.dissolved&&s.transferred&&s.mixed,record:!!r,accuracy:!!r&&r.reagent===target.reagent&&Math.abs(r.massG-expected)<=Math.max(0.002,expected*0.01)&&Math.abs(r.volumeMl-target.volumeMl)<=0.5};const score=Object.entries({safety:15,calibration:15,tare:10,procedure:25,record:10,accuracy:25}).reduce((n,[k,v])=>n+(checks[k]?v:0),0);return {checks,score,passed:Object.values(checks).every(Boolean)};}
