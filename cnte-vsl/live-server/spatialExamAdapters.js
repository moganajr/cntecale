import {newRoom,roomAssessment} from '../src/roomState.js';
import {newQuantitativeRoom,quantitativeAction,quantitativeAssessment} from '../src/generalChemistryClassroom.js';
import {applySpatialAction,stopSpatialFlow} from '../src/spatialClassroomCore.js';
import {DENSITY_SAMPLES,newDensityRoom,densityAction,densityAssessment} from '../src/densityPractical.js';
import {DILUTION_SAMPLES,newDilutionRoom,dilutionAction,dilutionAssessment} from '../src/dilutionPractical.js';
import {TITRATION_CASES,newAdvancedTitration,advancedTitrationAction,advancedTitrationAssessment} from '../src/advancedTitration.js';
import {THERMAL_CASES,newThermalRoom,thermalAction,thermalAssessment} from '../src/thermalPractical.js';

const waterTargets=Object.freeze({'water-30':30,'water-50':50,'water-70':70,'water-100':100});
export const SPATIAL_EXAM_ADAPTERS=Object.freeze({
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
  action:(state,action)=>{
   if(action.id.startsWith('target:'))throw Error('The assigned target is fixed for this practical');
   return applySpatialAction('water',state,action)
  },
  assess:roomAssessment,
  finish:state=>stopSpatialFlow(state)
 })
});
