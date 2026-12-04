// Benign virtual sodium chloride dilution. Ideal conservation-of-solute model.
export const DILUTION_SAMPLES=Object.freeze({
 'dilution-a':Object.freeze({label:'Salt solution A',stockM:.200,targetM:.050,finalMl:100}),
 'dilution-b':Object.freeze({label:'Salt solution B',stockM:.300,targetM:.060,finalMl:100}),
 'dilution-c':Object.freeze({label:'Salt solution C',stockM:.400,targetM:.200,finalMl:100})
});
export const DILUTION_ASSIGNMENTS=Object.freeze(Object.entries(DILUTION_SAMPLES).map(([id,s])=>Object.freeze({id,prompt:'Dilute virtual '+s.label+' ('+s.stockM.toFixed(3)+' mol/L) to '+s.targetM.toFixed(3)+' mol/L in '+s.finalMl+' mL.'})));
const round=(v,n=3)=>Number(v.toFixed(n)),near=(a,b,t)=>Number.isFinite(a)&&Math.abs(a-b)<=t+1e-8;
export function requiredAliquot(stock,target,finalMl){if(![stock,target,finalMl].every(v=>Number.isFinite(v)&&v>0)||target>stock)throw Error('Invalid ideal dilution');return target*finalMl/stock}
export function dilutedConcentration(stock,aliquot,finalMl){if(![stock,aliquot,finalMl].every(v=>Number.isFinite(v)&&v>0)||aliquot>finalMl)throw Error('Invalid ideal dilution');return stock*aliquot/finalMl}
export function newDilutionRoom(id='dilution-a'){
 if(!Object.hasOwn(DILUTION_SAMPLES,id))throw Error('Unknown dilution assignment');
 const {label,stockM,targetM,finalMl}=DILUTION_SAMPLES[id];
 return {sampleId:id,sampleLabel:label,stockM,targetM,finalMl,ppe:false,planMl:null,pipette:false,rinsed:false,aspiratedMl:0,transferred:false,volumeMl:0,observedMl:null,eyeLevel:false,confirmed:false,mixed:false,reportedM:null,records:[],events:[]};
}
export function dilutionAction(s,id){
 if(typeof id!=='string'||id.length>80)throw Error('Invalid dilution action');
 const log=(ok,message)=>{s.events.push({kind:id,accepted:ok,message});if(s.events.length>150)s.events.shift();return message};
 if(s.records.length)return log(false,'Observation already recorded');
 if(id==='ppe'){s.ppe=true;return log(true,'Safety preparation complete')}
 if(!s.ppe)return log(false,'Complete safety preparation first');
 if(id.startsWith('plan:')){const m=/^plan:(\d{1,2}(?:\.\d{1,2})?)$/.exec(id);if(!m||s.transferred||Number(m[1])<=0||Number(m[1])>50)return log(false,'Enter an aliquot in the supported teaching range');s.planMl=Number(m[1]);return log(true,'Dilution plan saved')}
 if(id==='pipette'){if(s.planMl===null||s.aspiratedMl)return log(false,'Plan the aliquot first');s.pipette=true;return log(true,'Virtual pipette selected')}
 if(id==='rinse'){if(!s.pipette||s.aspiratedMl)return log(false,'Select the pipette first');s.rinsed=true;return log(true,'Pipette prepared')}
 if(id.startsWith('aspirate:')){const m=/^aspirate:(\d{1,2}(?:\.\d)?)$/.exec(id),v=m?Number(m[1]):0;if(!s.rinsed||s.transferred||v<=0||v>50)return log(false,'Prepare the pipette and select a supported volume');s.aspiratedMl=v;return log(true,'Virtual aliquot measured')}
 if(id==='transfer'){if(!s.aspiratedMl||s.transferred)return log(false,'Measure the aliquot before transfer');s.transferred=true;s.volumeMl=s.aspiratedMl;return log(true,'Aliquot transferred')}
 if(id.startsWith('deliver:')){const v=Number(id.slice(8));if(!s.transferred||s.confirmed||s.volumeMl>100.5||![.1,1,5,10,20].includes(v))return log(false,'Solvent delivery unavailable');s.volumeMl=round(s.volumeMl+v,1);s.observedMl=null;s.eyeLevel=false;return log(true,'Solvent delivered')}
 if(id.startsWith('meniscus:')){const m=/^meniscus:(\d{1,3}(?:\.\d)?):(true|false)$/.exec(id);if(!m||!s.transferred||s.confirmed||m[2]!=='true'||!near(Number(m[1]),s.volumeMl,.11))return log(false,'Observe the liquid at eye level');s.observedMl=Number(m[1]);s.eyeLevel=true;return log(true,'Volume observation saved')}
 if(id==='confirm'){if(!s.eyeLevel||s.observedMl===null||s.confirmed||!near(s.volumeMl,s.finalMl,.5)||!near(s.observedMl,s.volumeMl,.11))return log(false,'Final volume is not verified');s.confirmed=true;return log(true,'Final volume verified')}
 if(id==='mix'){if(!s.confirmed||s.mixed)return log(false,'Confirm the final volume first');s.mixed=true;return log(true,'Virtual solution homogenized')}
 if(id.startsWith('calculate:')){const m=/^calculate:(\d(?:\.\d{1,5})?)$/.exec(id),v=m?Number(m[1]):0;if(!s.mixed||v<=0||v>1)return log(false,'Enter the calculated concentration');s.reportedM=v;return log(true,'Calculation recorded')}
 if(id==='record'){if(s.reportedM===null||!s.mixed)return log(false,'Complete the calculation first');s.records.push({sample:s.sampleLabel,stockM:s.stockM,targetM:s.targetM,plannedMl:s.planMl,aliquotMl:s.aspiratedMl,finalMl:s.observedMl,reportedM:s.reportedM,idealized:true});return log(true,'Observation saved')}
 throw Error('Unsupported dilution action');
}
export function dilutionAssessment(s){
 const r=s.records[0],expected=requiredAliquot(s.stockM,s.targetM,s.finalMl),actual=r?dilutedConcentration(r.stockM,r.aliquotMl,r.finalMl):0;
 const checks={safety:s.ppe,planning:near(s.planMl,expected,.2),equipment:s.pipette&&s.rinsed,transfer:s.transferred&&near(s.aspiratedMl,expected,.2),volume:s.confirmed,mixing:s.mixed,calculation:!!r&&near(r.reportedM,actual,Math.max(.0005,actual*.005))};
 const weights={safety:10,planning:15,equipment:15,transfer:15,volume:20,mixing:10,calculation:15};
 return {checks,score:Object.entries(weights).reduce((n,[k,v])=>n+(checks[k]?v:0),0),passed:Object.values(checks).every(Boolean)};
}
export function dilutionAnalysis(r){
 if(!r)return null;const concentration=dilutedConcentration(r.stockM,r.aliquotMl,r.finalMl);
 return {concentration,standardUncertainty:concentration*Math.hypot(.1/r.aliquotMl,.5/r.finalMl),pipetteU:.1,flaskU:.5};
}
export function dilutionGuide(s){
 if(!s.ppe)return 'Prepare personal protective equipment.';
 if(s.planMl===null)return 'Use stock concentration × aliquot = target concentration × final volume.';
 if(!s.pipette)return 'Select a virtual pipette.';
 if(!s.rinsed)return 'Prepare the pipette with the virtual stock solution.';
 if(!s.aspiratedMl)return 'Measure the planned aliquot.';
 if(!s.transferred)return 'Transfer the measured aliquot into the flask.';
 if(!s.confirmed)return 'Add virtual solvent and verify the meniscus at eye level.';
 if(!s.mixed)return 'Mix the diluted solution.';
 if(s.reportedM===null)return 'Calculate concentration using the observed aliquot and final volume.';
 return s.records.length?'Review the record.':'Save the observation.';
}
export function dilutionStudentState(s){const {sampleId,events,...view}=s;return view}
