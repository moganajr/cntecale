import {newRoom,roomAssessment,advanceLiquid} from '../src/roomState.js';
import {newPhysicsRoom,physicsRoomReport} from '../src/physicsRoomState.js';
import {newPlantRoom,plantRoomReport} from '../src/plantRoomState.js';
import {newGearRoom,gearRoomAction,gearRoomReport} from '../src/gearRoomState.js';
import {newTitrationRoom,titrationReport,advanceTitration} from '../src/titrationRoomState.js';
import {newQuantitativeRoom,quantitativeAction,quantitativeAssessment} from '../src/generalChemistryClassroom.js';
import {applySpatialAction,stopSpatialFlow} from '../src/spatialClassroomCore.js';
import {DENSITY_SAMPLES,newDensityRoom,densityAction,densityAssessment} from '../src/densityPractical.js';
import {DILUTION_SAMPLES,newDilutionRoom,dilutionAction,dilutionAssessment} from '../src/dilutionPractical.js';
import {TITRATION_CASES,newAdvancedTitration,advancedTitrationAction,advancedTitrationAssessment} from '../src/advancedTitration.js';
import {THERMAL_CASES,newThermalRoom,thermalAction,thermalAssessment} from '../src/thermalPractical.js';

const waterTargets=Object.freeze({'water-30':30,'water-50':50,'water-70':70,'water-100':100});
export const WATER_ASSIGNMENTS=Object.freeze(Object.entries(waterTargets).map(([id,target])=>Object.freeze({id,prompt:'Measure '+target+' mL of virtual clean water, record the observation and return the apparatus.'})));
export function waterStudentState(s,reviewed=false){return {targetMl:s.targetMl,held:s.held,beaker:s.beaker,cylinder:s.cylinder,beakerMl:s.beakerMl,cylinderMl:s.cylinderMl,reading:s.reading,flow:s.flow??null,spatialPose:s.spatialPose??null,records:s.records.map(r=>reviewed?{...r}:{observed:r.observed,targetMl:r.targetMl})}}
function advanceWaterExam(s,at){
 if(!s.flow)return false;const elapsed=Math.max(0,Math.min(4,(at-s.flowAt)/1000));if(!elapsed)return false;
 s.flowAt=at;let more=true;for(let left=elapsed;left>1e-8&&more;left-=1)more=advanceLiquid(s,s.flow,Math.min(1,left));
 if(!more)stopSpatialFlow(s);return true;
}
export const INTRO_TITRATION_ASSIGNMENTS=Object.freeze([Object.freeze({id:'intro-titration',prompt:'Complete the assigned introductory virtual titration trial and record your observed reading.'})]);
export function introTitrationStudentState(s,reviewed=false){
 const {ppe,flask,burette,sample,indicator,reference,held,sampleMl,filled,indicatorAdded,inspected,delivered,reading}=s;
 return {ppe,flask,burette,sample,indicator,reference,held,sampleMl,filled,indicatorAdded,inspected,delivered,reading,flow:s.flow??null,spatialPose:s.spatialPose??null,records:s.records.map(r=>reviewed?{...r}:{initial:r.initial,observed:r.observed})};
}
function advanceIntroTitration(s,at){
 if(!s.flow)return false;const elapsed=Math.max(0,Math.min(25,(at-s.flowAt)/1000));if(!elapsed)return false;
 s.flowAt=at;let more=true;for(let left=elapsed;left>1e-8&&more;left-=.1)more=advanceTitration(s,Math.min(.1,left));
 if(!more)stopSpatialFlow(s);return true;
}
export const PHYSICS_ASSIGNMENTS=Object.freeze([Object.freeze({id:'physics-circuits',prompt:'Complete the assigned virtual circuit comparison and record your observations and interpretation.'})]);
export function physicsStudentState(s){const {ppe,held,items,topology,volts,powered,selected,wires,records,notes}=s;return {ppe,held,items,topology,volts,powered,selected,wires,records,notes,spatialPose:s.spatialPose??null};}
export const PLANT_ASSIGNMENTS=Object.freeze([Object.freeze({id:'prepared-plant-observations',prompt:'Compare the assigned prepared synthetic plant diagrams and record your observations and interpretation.'})]);
export function plantStudentState(s,reviewed=false){const {ppe,scope,held,slides,slide,lightOn,objective,focus,stageX,stageY,stageCentered,features,notes}=s;return {ppe,scope,held,slides,slide,lightOn,objective,focus,stageX,stageY,stageCentered,features,notes,spatialPose:s.spatialPose??null,records:s.records.map(r=>reviewed?{...r}:{specimenId:r.specimenId,magnification:r.magnification,features:[...r.features]})};}
export const GEAR_ASSIGNMENTS=Object.freeze([
 Object.freeze({id:'gear-assembly',prompt:'Complete the virtual hand-crank assembly and measurement task.'}),
 Object.freeze({id:'gear-precision',prompt:'Complete the virtual precision assembly and measurement task.'}),
 Object.freeze({id:'gear-fault',prompt:'Complete the virtual fault challenge and compare observations.'})
]);
export function gearStudentState(s){const {items,held,safe,running,inputSteps,outputSteps,faultMode,precisionMode,alignment,fitAttempts,inspected,diagnosed,records,notes,spatialPose}=s;return {items,held,safe,running,inputSteps,outputSteps,faultMode,precisionMode,alignment,fitAttempts,inspected,diagnosed,records,notes,spatialPose};}
import {newIrrigationRoom,irrigationAction,irrigationReport,advanceIrrigation} from '../src/irrigationRoomState.js';
export const IRRIGATION_ASSIGNMENTS=Object.freeze([
 Object.freeze({id:'irrigation-comparison',prompt:'Compare the two assigned virtual clean-water flow settings and interpret the measurements.'}),
 Object.freeze({id:'irrigation-restriction',prompt:'Investigate the virtual clean-water restriction and compare recorded observations.'})
]);
export function irrigationStudentState(s){const {items,held,safe,faultMode,inspected,diagnosed,level,flow,elapsed,volume,trial,records,notes,spatialPose}=s;return {items,held,safe,faultMode,inspected,diagnosed,level,flow,elapsed,volume,trial,records,notes,spatialPose};}
function advanceIrrigationExam(s,at){
 if(!s.flow)return false;const elapsed=Math.max(0,Math.min(5,(at-s.flowAt)/1000));if(!elapsed)return false;
 s.flowAt=at;let more=true;for(let left=elapsed;left>1e-8&&more;left-=1)more=advanceIrrigation(s,Math.min(1,left));
 if(!more)stopSpatialFlow(s);return true;
}
import {TRAINING_LABS,TRAINING_SCENARIOS,trainingScenarioForLab,newTrainingRoom,trainingReport} from '../src/trainingRoomState.js';
export const TRAINING_ASSIGNMENTS=Object.freeze(Object.fromEntries(TRAINING_LABS.map(lab=>{const scenario=trainingScenarioForLab(lab);return [lab,Object.freeze([Object.freeze({id:lab,prompt:TRAINING_SCENARIOS[scenario].description})])]})));
export function trainingStudentState(s){const {scenario,examFormal,sample,opening,inspected,measurements,identified,pose,moved,fit,records,handling,spatialPose}=s;return {scenario,examFormal,sample,opening,inspected,measurements,identified,pose,moved,fit,records,handling,spatialPose};}
const trainingAdapters=Object.fromEntries(TRAINING_LABS.map(lab=>[lab,Object.freeze({validate:a=>{if(a.id!==lab)throw Error('Unknown applied skills assignment')},create:(a,mode)=>newTrainingRoom(trainingScenarioForLab(lab),mode==='examination'),action:(s,a,at,mode)=>{try{return applySpatialAction(lab,s,a,at,mode)}catch(e){if(mode==='examination')throw Error('Virtual action unavailable in the current state');throw e;}},assess:trainingReport})]));
import {MATH_CONCEPT_CASES,newMathConceptRoom,mathConceptAction,mathConceptAssessment} from '../src/mathConceptPractical.js';
import {ETHICS_CONCEPT_CASES,newEthicsConceptRoom,ethicsConceptAction,ethicsConceptAssessment} from '../src/ethicsConceptPractical.js';
import {INVENTORY_CONCEPT_CASES,newInventoryConceptRoom,inventoryConceptAction,inventoryConceptAssessment} from '../src/inventoryConceptPractical.js';
import {RECORDS_CONCEPT_CASES,newRecordsConceptRoom,recordsConceptAction,recordsConceptAssessment} from '../src/recordsConceptPractical.js';
import {INSTRUMENT_CONCEPT_CASES,newInstrumentConceptRoom,instrumentConceptAction,instrumentConceptAssessment} from '../src/instrumentConceptPractical.js';
import {QUALITY_CONCEPT_CASES,newQualityConceptRoom,qualityConceptAction,qualityConceptAssessment} from '../src/qualityConceptPractical.js';
import {ANIMAL_CONCEPT_CASES,newAnimalConceptRoom,animalConceptAction,animalConceptAssessment} from '../src/animalConceptPractical.js';
import {HUMAN_CONCEPT_CASES,newHumanConceptRoom,humanConceptAction,humanConceptAssessment} from '../src/humanConceptPractical.js';
import {MICRO_CONCEPT_CASES,newMicroConceptRoom,microConceptAction,microConceptAssessment} from '../src/microConceptPractical.js';
import {ENVIRONMENT_CASES,newEnvironmentRoom,environmentAction,environmentAssessment} from '../src/environmentPractical.js';
import {ANATOMY_CASES,newAnatomyRoom,anatomyAction,anatomyAssessment} from '../src/anatomyPractical.js';
import {ECOLOGY_CASES,newEcologyRoom,ecologyAction,ecologyAssessment} from '../src/ecologyPractical.js';
import {GENETICS_CASES,newGeneticsRoom,geneticsAction,geneticsAssessment} from '../src/geneticsPractical.js';
import {DIVISION_CASES,newDivisionRoom,divisionAction,divisionAssessment} from '../src/divisionPractical.js';
import {HISTOLOGY_CASES,newHistologyRoom,histologyAction,histologyAssessment} from '../src/histologyPractical.js';
import {CELL_CASES,newCellRoom,cellAction,cellAssessment} from '../src/cellPractical.js';
import {ELECTRONICS_CASES,newElectronicsRoom,electronicsAction,electronicsAssessment} from '../src/electronicsPractical.js';
import {COOLING_CASES,newCoolingRoom,coolingAction,coolingAssessment} from '../src/coolingPractical.js';
import {INDUCTION_CASES,newInductionRoom,inductionAction,inductionAssessment} from '../src/inductionPractical.js';
import {FLUID_CASES,newFluidRoom,fluidAction,fluidAssessment} from '../src/fluidPractical.js';
import {WAVE_CASES,newWaveRoom,waveAction,waveAssessment} from '../src/wavePractical.js';
import {ENERGY_CASES,newEnergyRoom,energyAction,energyAssessment} from '../src/energyPractical.js';
import {SPRING_CASES,newSpringRoom,springAction,springAssessment} from '../src/springPractical.js';
import {PENDULUM_CASES,newPendulumRoom,pendulumAction,pendulumAssessment} from '../src/pendulumPractical.js';
import {INCLINE_CASES,newInclineRoom,inclineAction,inclineAssessment} from '../src/inclinePractical.js';
import {OPTICS_CASES,newOpticsRoom,opticsAction,opticsAssessment} from '../src/opticsPractical.js';
import {GRAV_CASES,newGravRoom,gravAction,gravAssessment} from '../src/gravimetryPractical.js';
import {POLAR_CASES,newPolarRoom,polarAction,polarAssessment} from '../src/polarimetryPractical.js';
import {CHROMA_CASES,newChromaRoom,chromaAction,chromaAssessment} from '../src/chromatographyPractical.js';
import {ELECTRO_CASES,newElectroRoom,electroAction,electroAssessment} from '../src/electrochemistryPractical.js';
import {SPECTRO_CASES,newSpectroRoom,spectroAction,spectroAssessment} from '../src/spectrophotometryPractical.js';
import {REFRACTOMETRY_CASES,newRefractometryRoom,refractometryAction,refractometryAssessment} from '../src/refractometryPractical.js';
export const SPATIAL_EXAM_ADAPTERS=Object.freeze({
 'math-concept':Object.freeze({validate:a=>{if(!Object.hasOwn(MATH_CONCEPT_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newMathConceptRoom(a.id),action:(s,a)=>mathConceptAction(s,a.id),assess:mathConceptAssessment}),
 'ethics-concept':Object.freeze({validate:a=>{if(!Object.hasOwn(ETHICS_CONCEPT_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newEthicsConceptRoom(a.id),action:(s,a)=>ethicsConceptAction(s,a.id),assess:ethicsConceptAssessment}),
 'inventory-concept':Object.freeze({validate:a=>{if(!Object.hasOwn(INVENTORY_CONCEPT_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newInventoryConceptRoom(a.id),action:(s,a)=>inventoryConceptAction(s,a.id),assess:inventoryConceptAssessment}),
 'records-concept':Object.freeze({validate:a=>{if(!Object.hasOwn(RECORDS_CONCEPT_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newRecordsConceptRoom(a.id),action:(s,a)=>recordsConceptAction(s,a.id),assess:recordsConceptAssessment}),
 'instrument-concept':Object.freeze({validate:a=>{if(!Object.hasOwn(INSTRUMENT_CONCEPT_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newInstrumentConceptRoom(a.id),action:(s,a)=>instrumentConceptAction(s,a.id),assess:instrumentConceptAssessment}),
 'quality-concept':Object.freeze({validate:a=>{if(!Object.hasOwn(QUALITY_CONCEPT_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newQualityConceptRoom(a.id),action:(s,a)=>qualityConceptAction(s,a.id),assess:qualityConceptAssessment}),
 'animal-concept':Object.freeze({validate:a=>{if(!Object.hasOwn(ANIMAL_CONCEPT_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newAnimalConceptRoom(a.id),action:(s,a)=>animalConceptAction(s,a.id),assess:animalConceptAssessment}),
 'human-concept':Object.freeze({validate:a=>{if(!Object.hasOwn(HUMAN_CONCEPT_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newHumanConceptRoom(a.id),action:(s,a)=>humanConceptAction(s,a.id),assess:humanConceptAssessment}),
 'micro-concept':Object.freeze({validate:a=>{if(!Object.hasOwn(MICRO_CONCEPT_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newMicroConceptRoom(a.id),action:(s,a)=>microConceptAction(s,a.id),assess:microConceptAssessment}),
 environment:Object.freeze({validate:a=>{if(!Object.hasOwn(ENVIRONMENT_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newEnvironmentRoom(a.id),action:(s,a)=>environmentAction(s,a.id),assess:environmentAssessment}),
 anatomy:Object.freeze({validate:a=>{if(!Object.hasOwn(ANATOMY_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newAnatomyRoom(a.id),action:(s,a)=>anatomyAction(s,a.id),assess:anatomyAssessment}),
 ecology:Object.freeze({validate:a=>{if(!Object.hasOwn(ECOLOGY_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newEcologyRoom(a.id),action:(s,a)=>ecologyAction(s,a.id),assess:ecologyAssessment}),
 genetics:Object.freeze({validate:a=>{if(!Object.hasOwn(GENETICS_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newGeneticsRoom(a.id),action:(s,a)=>geneticsAction(s,a.id),assess:geneticsAssessment}),
 division:Object.freeze({validate:a=>{if(!Object.hasOwn(DIVISION_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newDivisionRoom(a.id),action:(s,a)=>divisionAction(s,a.id),assess:divisionAssessment}),
 histology:Object.freeze({validate:a=>{if(!Object.hasOwn(HISTOLOGY_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newHistologyRoom(a.id),action:(s,a)=>histologyAction(s,a.id),assess:histologyAssessment}),
 cell:Object.freeze({validate:a=>{if(!Object.hasOwn(CELL_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newCellRoom(a.id),action:(s,a)=>cellAction(s,a.id),assess:cellAssessment}),
 electronics:Object.freeze({validate:a=>{if(!Object.hasOwn(ELECTRONICS_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newElectronicsRoom(a.id),action:(s,a)=>electronicsAction(s,a.id),assess:electronicsAssessment}),
 cooling:Object.freeze({validate:a=>{if(!Object.hasOwn(COOLING_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newCoolingRoom(a.id),action:(s,a)=>coolingAction(s,a.id),assess:coolingAssessment}),
 induction:Object.freeze({validate:a=>{if(!Object.hasOwn(INDUCTION_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newInductionRoom(a.id),action:(s,a)=>inductionAction(s,a.id),assess:inductionAssessment}),
 fluid:Object.freeze({validate:a=>{if(!Object.hasOwn(FLUID_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newFluidRoom(a.id),action:(s,a)=>fluidAction(s,a.id),assess:fluidAssessment}),
 wave:Object.freeze({validate:a=>{if(!Object.hasOwn(WAVE_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newWaveRoom(a.id),action:(s,a)=>waveAction(s,a.id),assess:waveAssessment}),
 energy:Object.freeze({validate:a=>{if(!Object.hasOwn(ENERGY_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newEnergyRoom(a.id),action:(s,a)=>energyAction(s,a.id),assess:energyAssessment}),
 spring:Object.freeze({validate:a=>{if(!Object.hasOwn(SPRING_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newSpringRoom(a.id),action:(s,a)=>springAction(s,a.id),assess:springAssessment}),
 pendulum:Object.freeze({validate:a=>{if(!Object.hasOwn(PENDULUM_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newPendulumRoom(a.id),action:(s,a)=>pendulumAction(s,a.id),assess:pendulumAssessment}),
 incline:Object.freeze({validate:a=>{if(!Object.hasOwn(INCLINE_CASES,a.id))throw Error('Unknown virtual assignment')},create:a=>newInclineRoom(a.id),action:(s,a)=>inclineAction(s,a.id),assess:inclineAssessment}),
 optics:Object.freeze({validate:a=>{if(!Object.hasOwn(OPTICS_CASES,a.id))throw Error('Unknown virtual sample')},create:a=>newOpticsRoom(a.id),action:(s,a)=>opticsAction(s,a.id),assess:opticsAssessment}),
 gravimetry:Object.freeze({validate:a=>{if(!Object.hasOwn(GRAV_CASES,a.id))throw Error('Unknown virtual sample')},create:a=>newGravRoom(a.id),action:(s,a)=>gravAction(s,a.id),assess:gravAssessment}),
 polarimetry:Object.freeze({validate:a=>{if(!Object.hasOwn(POLAR_CASES,a.id))throw Error('Unknown virtual sample')},create:a=>newPolarRoom(a.id),action:(s,a)=>polarAction(s,a.id),assess:polarAssessment}),
 chromatography:Object.freeze({validate:a=>{if(!Object.hasOwn(CHROMA_CASES,a.id))throw Error('Unknown virtual sample')},create:a=>newChromaRoom(a.id),action:(s,a)=>chromaAction(s,a.id),assess:chromaAssessment}),
 electrochemistry:Object.freeze({validate:a=>{if(!Object.hasOwn(ELECTRO_CASES,a.id))throw Error('Unknown virtual sample')},create:a=>newElectroRoom(a.id),action:(s,a)=>electroAction(s,a.id),assess:electroAssessment}),
 spectrophotometry:Object.freeze({validate:a=>{if(!Object.hasOwn(SPECTRO_CASES,a.id))throw Error('Unknown virtual sample')},create:a=>newSpectroRoom(a.id),action:(s,a)=>spectroAction(s,a.id),assess:spectroAssessment}),
 refractometry:Object.freeze({validate:a=>{if(!Object.hasOwn(REFRACTOMETRY_CASES,a.id))throw Error('Unknown virtual sample')},create:a=>newRefractometryRoom(a.id),action:(s,a)=>refractometryAction(s,a.id),assess:refractometryAssessment}),
 ...trainingAdapters,
 irrigation:Object.freeze({validate:a=>{if(!IRRIGATION_ASSIGNMENTS.some(x=>x.id===a.id))throw Error('Unknown irrigation assignment')},create:a=>{const s=newIrrigationRoom();if(a.id==='irrigation-restriction')irrigationAction(s,'fault');return s;},action:(s,a,at,mode)=>{if(a.id==='fault')throw Error('The assigned virtual challenge is fixed');try{const result=applySpatialAction('irrigation',s,a,at,mode);if(a.id==='start')s.flowAt=at;return result}catch(e){if(mode==='examination'&&a.id!=='notes')throw Error('Virtual action unavailable in the current state');throw e;}},advance:advanceIrrigationExam,assess:irrigationReport,finish:s=>stopSpatialFlow(s)}),
 engineering:Object.freeze({validate:a=>{if(!GEAR_ASSIGNMENTS.some(x=>x.id===a.id))throw Error('Unknown mechanical assignment')},create:a=>{const s=newGearRoom();if(a.id==='gear-precision')gearRoomAction(s,'precision');if(a.id==='gear-fault')gearRoomAction(s,'fault');return s;},action:(s,a,at,mode)=>{if(['fault','precision'].includes(a.id))throw Error('The assigned virtual challenge is fixed');try{return applySpatialAction('engineering',s,a,at,mode)}catch(e){if(mode==='examination'&&a.id!=='notes')throw Error('Virtual action unavailable in the current state');throw e;}},assess:gearRoomReport}),
 plant:Object.freeze({validate:a=>{if(a.id!=='prepared-plant-observations')throw Error('Unknown plant assignment')},create:()=>newPlantRoom(),action:(s,a,at,mode)=>applySpatialAction('plant',s,a,at,mode),assess:plantRoomReport}),
 physics:Object.freeze({validate:a=>{if(a.id!=='physics-circuits')throw Error('Unknown physics assignment')},create:()=>newPhysicsRoom(),action:(s,a,at)=>applySpatialAction('physics',s,a,at),assess:physicsRoomReport}),
 chemistry:Object.freeze({validate:a=>{if(a.id!=='intro-titration')throw Error('Unknown introductory titration assignment')},create:()=>newTitrationRoom(),action:(s,a,at)=>applySpatialAction('chemistry',s,a,at),advance:advanceIntroTitration,assess:titrationReport,finish:state=>stopSpatialFlow(state)}),
 'quantitative-chemistry':Object.freeze({
  validate:assignment=>{if(assignment.id!=='nacl-standard')throw Error('Unknown quantitative chemistry assignment')},
  create:()=>newQuantitativeRoom(),
  action:(state,action)=>quantitativeAction(state,action.id),
  assess:quantitativeAssessment
 }),
 density:Object.freeze({validate:a=>{if(!Object.hasOwn(DENSITY_SAMPLES,a.id))throw Error('Unknown density assignment')},create:a=>newDensityRoom(a.id),action:(s,a)=>densityAction(s,a.id),assess:densityAssessment}),
 dilution:Object.freeze({validate:a=>{if(!Object.hasOwn(DILUTION_SAMPLES,a.id))throw Error('Unknown dilution assignment')},create:a=>newDilutionRoom(a.id),action:(s,a)=>dilutionAction(s,a.id),assess:dilutionAssessment}),
 'advanced-titration':Object.freeze({validate:a=>{if(!Object.hasOwn(TITRATION_CASES,a.id))throw Error('Unknown titration assignment')},create:a=>newAdvancedTitration(a.id),action:(s,a)=>advancedTitrationAction(s,a.id),assess:advancedTitrationAssessment}),
 thermal:Object.freeze({validate:a=>{if(!Object.hasOwn(THERMAL_CASES,a.id))throw Error('Unknown thermal assignment')},create:a=>newThermalRoom(a.id),action:(s,a)=>thermalAction(s,a.id),assess:thermalAssessment}),
 water:Object.freeze({
  validate:assignment=>{if(!Object.hasOwn(waterTargets,assignment.id))throw Error('Unknown water assignment')},
  create:assignment=>newRoom(waterTargets[assignment.id]),
  action:(state,action,at)=>{
   if(action.id.startsWith('target:'))throw Error('The assigned target is fixed for this practical');
   return applySpatialAction('water',state,action,at)
  },
  advance:advanceWaterExam,
  assess:roomAssessment,
  finish:state=>stopSpatialFlow(state)
 })
});
