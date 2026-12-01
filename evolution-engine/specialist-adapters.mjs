import {rigidBody3DStep,contactPenalty3D,optimizeTrapezoid1D,swarmConsensusStep,diodeTransientRC,acRCResponse,buckConverterAverage,coulombPair3D,validateLJForceField,validateTriangleMesh,sliceTriangleMeshZ,verifyGcodeStatic,thermalStress1D,conv2dValid,evaluateBinaryClassifier} from "./specialist-models.mjs";
import {inversePlanar2R} from "../robotics-kinematics.mjs";
import {nmosLevel1,bjtForwardActive} from "../electronics-device-models.mjs";
import {createMLP,trainMLP,checkMLPGradients} from "../ai-neural-network.mjs";
import {createNanoLattice3D,integrateNanoStep3D,calculateNanoObservables3D} from "../nano-3d.mjs";
const xor=[{input:[0,0],target:[0]},{input:[0,1],target:[1]},{input:[1,0],target:[1]},{input:[1,1],target:[0]}];
const cube={vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]],faces:[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]]};
const checks=[
 ["robotics","rigid-body-dynamics-3d",()=>{const r=rigidBody3DStep({position:[0,0,0],velocity:[0,0,0],angularVelocity:[0,0,0]},[2,0,0],[0,0,1],{mass:2,inertia:[1,1,1],dt:.01});if(Math.abs(r.position[0]-.0001)>1e-12||r.kineticEnergy<=0)throw Error("3D rigid-body reference mismatch");return r;}],
 ["robotics","contact-and-friction",()=>{const r=contactPenalty3D({position:[0,0,.4],velocity:[1,0,-1],radius:.5,stiffness:1000,friction:.5});if(r.normalForce[2]<=0||r.frictionForce[0]>=0)throw Error("contact/friction invariant failed");return r;}],
 ["robotics","inverse-kinematics",()=>{const r=inversePlanar2R({x:1.2,y:.8,link1:1,link2:1,elbow:"down"});if(r.residual>1e-8)throw Error("IK residual too large");return r;}],
 ["robotics","trajectory-optimization",()=>{const r=optimizeTrapezoid1D({distance:10,maxVelocity:2,maxAcceleration:1});if(r.points.at(-1).x!==10||r.points.at(-1).v!==0)throw Error("trajectory endpoint invariant failed");return r;}],
 ["robotics","swarm-coordination",()=>{const r=swarmConsensusStep([{position:[0,0,0],velocity:[0,0,0]},{position:[1,0,0],velocity:[0,0,0]}]);if(r.agents.length!==2||!Number.isFinite(r.minSeparation))throw Error("swarm state invalid");return r;}],
 ["electronics","mosfet-bjt-device-models",()=>{const m=nmosLevel1({vgs:2,vds:3,vth:1,beta:.01}),b=bjtForwardActive({vbe:.65,beta:100});if(m.region!=="saturation"||m.id<=0||b.ic<=0)throw Error("device model operating point invalid");return {mosfet:m,bjt:b};}],
 ["electronics","nonlinear-transient",()=>{const r=diodeTransientRC({supply:5,resistance:1000,capacitance:1e-6,steps:50});if(!(r.finalVoltage>0&&r.finalVoltage<5))throw Error("diode transient outside supply bounds");return r;}],
 ["electronics","ac-small-signal",()=>{const r=acRCResponse({resistance:1000,capacitance:1e-6,frequencies:[0,100,1000,10000]});if(r.response[0].magnitude!==1||r.response.at(-1).magnitude>=1)throw Error("AC response invariant failed");return r;}],
 ["electronics","switching-converters",()=>{const r=buckConverterAverage({vin:12,duty:.5,loadResistance:10,inductance:100e-6,capacitance:100e-6,frequency:100000});if(Math.abs(r.vout-6)>1e-12||r.inductorRipplePeakToPeak<=0)throw Error("buck averaged reference mismatch");return r;}],
 ["nano","three-dimensional-md",()=>{const p=createNanoLattice3D({count:8,columns:2,rows:2,spacing:1.4,boxLength:8,seed:42}),n=calculateNanoObservables3D(p,{boxLength:8,cutoff:2.5});const q=integrateNanoStep3D(p,.0001,{boxLength:8,cutoff:2.5});if(q.length!==8||!Number.isFinite(n.totalEnergy))throw Error("3D MD state invalid");return {observables:n,integratedParticles:q.length};}],
 ["nano","periodic-boundaries",()=>{const p=createNanoLattice3D({count:8,columns:2,rows:2,spacing:1.4,boxLength:8,seed:42}),q=integrateNanoStep3D(p,.0001,{boxLength:8,cutoff:2.5});if(q.some(x=>x.x<0||x.x>=8||x.y<0||x.y>=8||x.z<0||x.z>=8))throw Error("periodic wrapping failed");return {particles:q.length,boxLength:8};}],
 ["nano","electrostatics",()=>{const r=coulombPair3D({q1:1e-6,q2:-1e-6,position1:[0,0,0],position2:[1,0,0]});if(r.forceOn1[0]>=0||r.forceOn1[0]+r.forceOn2[0]!==0)throw Error("Coulomb pair symmetry failed");return r;}],
 ["nano","force-field-validation",()=>{const r=validateLJForceField({epsilon:1,sigma:1,cutoff:3});if(!r.valid||Math.abs(r.forceAtMinimum)>1e-10)throw Error("LJ reference validation failed");return r;}],
 ["manufacturing","mesh-import-validation",()=>{const r=validateTriangleMesh(cube);if(!r.watertight||!r.valid)throw Error("closed cube mesh failed topology validation");return r;}],
 ["manufacturing","slicing-and-toolpaths",()=>{const r=sliceTriangleMeshZ({...cube,z:.5});if(r.segmentCount!==8)throw Error("cube cross-section segment count mismatch");return r;}],
 ["manufacturing","gcode-generation",()=>{const good=verifyGcodeStatic({gcode:"G90\nG1 X10 Y10 Z0.2 F1200\nM104 S200"}),bad=verifyGcodeStatic({gcode:"G1 X999 F1200"});if(!good.valid||bad.valid)throw Error("G-code static boundary check failed");return {safeProgram:good,unsafeProgramRejected:!bad.valid};}],
 ["manufacturing","thermal-and-stress",()=>{const r=thermalStress1D({initialTemperature:100,ambientTemperature:20,heatInput:0,conductivity:10,area:1,length:1,expansionCoefficient:1e-5,youngsModulus:1e9,dt:.01,steps:10});if(!Number.isFinite(r.finalThermalStress))throw Error("thermal stress result non-finite");return r;}],
 ["ai","neural-network-backpropagation",()=>{const m=createMLP({seed:42,hiddenSize:4}),r=checkMLPGradients(m,xor[1]);if(!r.passed)throw Error("finite-difference gradient check failed");return {passed:r.passed,maxAbsoluteError:r.maxAbsoluteError,checkedParameters:r.checkedParameters};}],
 ["ai","cnn-training",()=>{const r=conv2dValid([[1,2,3],[4,5,6],[7,8,9]],[[1,0],[0,1]]);if(JSON.stringify(r)!=="[[6,8],[12,14]]")throw Error("CNN convolution reference kernel mismatch");return {output:r,limitation:"convolution kernel only; CNN training/backprop not implemented"};}],
 ["ai","optimizers",()=>{const results={};for(const optimizer of ["sgd","momentum","rmsprop","adam"]){const r=trainMLP(createMLP({seed:7}),xor,{epochs:20,optimizer});results[optimizer]=r.history.at(-1).loss;if(!Number.isFinite(results[optimizer]))throw Error(optimizer+" produced non-finite loss");}return results;}],
 ["ai","evaluation-and-reproducibility",()=>{const r=evaluateBinaryClassifier({actual:[1,1,0,0],predicted:[1,0,1,0]});if(r.tp!==1||r.tn!==1||r.fp!==1||r.fn!==1||r.f1!==.5)throw Error("classification metric reference mismatch");return r;}]
];
export const SPECIALIST_ADAPTERS=Object.freeze(checks.map(([domain,workstream,run])=>Object.freeze({
 id:domain+"-"+workstream,
 domain,workstream,
 supports:task=>task?.domain===domain&&task?.workstream===workstream,
 execute:()=>run()
})));
export function runSpecialistAdapterSuite(){
 const results=SPECIALIST_ADAPTERS.map(adapter=>{try{return {adapterId:adapter.id,domain:adapter.domain,workstream:adapter.workstream,status:"passed",result:adapter.execute()};}
 catch(error){return {adapterId:adapter.id,domain:adapter.domain,workstream:adapter.workstream,status:"failed",error:error?.message||String(error)};}});
 return {schemaVersion:1,adapterCount:SPECIALIST_ADAPTERS.length,passed:results.filter(x=>x.status==="passed").length,failed:results.filter(x=>x.status==="failed").length,results,limitations:["These are deterministic simulation/verification adapters, not autonomous source-code-writing agents.","CNN coverage is a convolution-kernel reference only, not CNN training/backpropagation.","Trajectory optimization is a bounded trapezoidal profile, not constrained optimal control.","Contact is a penalty approximation, not a validated rigid-body contact solver.","Mesh slicing returns triangle-plane segments; it does not stitch contours or generate printable toolpaths.","G-code is statically checked only and is never executed.","Force-field checks validate parameter consistency, not empirical material accuracy."]};
}
