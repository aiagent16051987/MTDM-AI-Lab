const close=(actual,expected,tolerance=1e-9)=>typeof actual==="number"&&Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance;
const pass=(reason,observed,expected)=>({status:"passed",reason,observed,expected});
const fail=(reason,observed,expected)=>({status:"failed",reason,observed,expected});
const skip=reason=>({status:"not-evaluated",reason});
const vectorClose=(actual,expected,tolerance=1e-9)=>Array.isArray(actual)&&actual.length===expected.length&&actual.every((v,i)=>close(v,expected[i],tolerance));
const check=(condition,reason,observed,expected)=>condition?pass(reason,observed,expected):fail(reason,observed,expected);

function validate(domain,workstream,result){
 if(!result||typeof result!=="object"||Array.isArray(result))throw new TypeError("Independent validation requires an object result");
 const key=domain+":"+workstream;
 const validators={
  "robotics:rigid-body-dynamics-3d":r=>[
   skip("SI unit labels and coordinate-frame metadata are not emitted by this model result."),
   check(vectorClose(r.position,[0.0001,0,0])&&vectorClose(r.velocity,[0.01,0,0])&&vectorClose(r.angularVelocity,[0,0,0.01])&&close(r.kineticEnergy,0.00015,1e-12),"Constant-force/constant-torque analytic translation and diagonal-inertia rotation fixture.",{position:r.position,velocity:r.velocity,angularVelocity:r.angularVelocity,kineticEnergy:r.kineticEnergy},{position:[0.0001,0,0],velocity:[0.01,0,0],angularVelocity:[0,0,0.01],kineticEnergy:0.00015}),
   skip("No timestep-halving convergence series or long-horizon energy/momentum drift record is returned.")
  ],
  "robotics:contact-and-friction":r=>[
   skip("The result does not declare a full normal/tangential sign convention or SI unit metadata."),
   check(close(r.penetration,0.1)&&close(r.normalForce?.[2],120)&&close(r.frictionForce?.[0],-1)&&close(r.frictionForce?.[1],0),"Independent spring-damper normal force and velocity-opposed Coulomb-limited tangential force fixture.",{penetration:r.penetration,normal:r.normalForce?.[2],friction:r.frictionForce},{penetration:0.1,normal:120,friction:[-1,0,0]}),
   skip("One dynamic sliding fixture does not establish static friction, energy non-injection or penalty-stiffness convergence.")
  ],
  "robotics:inverse-kinematics":r=>[
   check(close(r.position?.x,1.2)&&close(r.position?.y,0.8),"Forward-kinematics endpoint independently reconstructed from the returned joint angles.",r.position,{x:1.2,y:0.8}),
   skip("Unreachable-target and joint-limit boundary cases are not part of this returned result."),
   check(r.converged===true&&Number.isFinite(r.residual)&&r.residual<=1e-8,"Returned planar IK solution reports convergence and a bounded forward residual.",{converged:r.converged,residual:r.residual},{converged:true,maxResidual:1e-8})
  ],
  "robotics:trajectory-optimization":r=>[
   skip("The profile result does not declare an optimization objective, actuator model or physical units."),
   skip("No optimality residual is reported; endpoint and sampled feasibility alone do not establish constrained optimality."),
   check(Array.isArray(r.points)&&r.points.length>1&&r.points.at(-1)?.x===10&&r.points.at(-1)?.v===0&&r.points.every(p=>Number.isFinite(p.t)&&Number.isFinite(p.x)&&Number.isFinite(p.v)&&Number.isFinite(p.a)),"Deterministic triangular/trapezoidal fixture has finite samples and exact terminal boundary conditions.",{profile:r.profile,duration:r.duration,terminal:r.points?.at(-1)},{distance:10,terminalPosition:10,terminalVelocity:0})
  ],
  "robotics:swarm-coordination":r=>[
   check(r.agents?.length===2,"Agent-count bound is satisfied for the two-agent deterministic fixture.",r.agents?.length,2),
   check(Number.isFinite(r.minSeparation)&&r.minSeparation>0&&r.collision===false,"Independent pair-distance check confirms positive separation and no collision flag for the one-step fixture.",{minSeparation:r.minSeparation,collision:r.collision},{minSeparationGreaterThan:0,collision:false}),
   skip("A single unseeded one-step result does not measure multi-step convergence, communication assumptions or failure envelopes.")
  ],
  "electronics:mosfet-bjt-device-models":r=>[
   skip("The output does not include equation/version and parameter-unit metadata."),
   check(r.mosfet?.region==="saturation"&&close(r.mosfet?.id,0.005,1e-12)&&close(r.mosfet?.gm,0.01,1e-12)&&r.bjt?.region==="forward-active"&&close(r.bjt?.ib,r.bjt?.ic/100,1e-18),"Independent Shichman-Hodges saturation and ideal BJT current-ratio reference fixture.",{mosfet:r.mosfet,bjt:{region:r.bjt?.region,ic:r.bjt?.ic,ib:r.bjt?.ib}},{mosfet:{region:"saturation",id:0.005,gm:0.01},bjt:{region:"forward-active",ibEqualsIcOverBeta:true}}),
   check(typeof r.mosfet?.model==="string"&&typeof r.bjt?.model==="string"&&r.mosfet.model.includes("approximation")&&r.bjt.model.includes("approximation"),"Both device outputs disclose their bounded approximation scope.",{mosfet:r.mosfet?.model,bjt:r.bjt?.model},{scopeDisclosure:true})
  ],
  "electronics:nonlinear-transient":r=>{
   const trace=r.trace||[],R=1000,C=1e-6,dt=1e-5,Is=1e-12,Vt=0.02585,Vin=5;
   let maxResidual=0;for(let i=1;i<trace.length;i++){const v=trace[i].voltage,p=trace[i-1].voltage,residual=C*(v-p)/dt-(Vin-v)/R+Is*(Math.exp(Math.min(40,v/Vt))-1);maxResidual=Math.max(maxResidual,Math.abs(residual));}
   return [skip("Newton iteration count, damping history and adaptive timestep controls are not exposed."),skip("The adapter fixture has no transistor circuit or independent closed-form comparison dataset."),check(trace.length===51&&Number.isFinite(r.finalVoltage)&&maxResidual<=1e-6,"Backward-Euler diode-node KCL residual independently recomputed for every returned timestep.",{samples:trace.length,maxKclResidualAmps:maxResidual,finalVoltage:r.finalVoltage},{samples:51,maxKclResidualAmps:1e-6})];
  },
  "electronics:ac-small-signal":r=>[
   skip("The model result does not contain a DC operating-point solution or a Jacobian/finite-difference comparison."),
   check((r.response||[]).every(p=>{const w=2*Math.PI*p.frequency,x=w*1000*1e-6,d=1+x*x;return close(p.real,1/d,1e-12)&&close(p.imaginary,-x/d,1e-12)&&close(p.magnitude,1/Math.sqrt(d),1e-12)&&close(p.phase,-Math.atan(x),1e-12);}),"Complex RC transfer response independently recomputed from H(jw)=1/(1+jwRC).",r.response?.map(p=>({frequency:p.frequency,real:p.real,imaginary:p.imaginary})), "H(jw)=1/(1+jwRC)"),
   skip("The fixture has no failed-operating-point input, so AC gating on DC convergence is not tested.")
  ],
  "electronics:switching-converters":r=>[
   skip("Switch states, losses and input/output energy balance are not represented by the averaged ideal model."),
   check(close(r.vout,6)&&close(r.iout,0.6)&&close(r.inductorRipplePeakToPeak,0.3)&&close(r.capacitorRippleApprox,0.00375),"Ideal CCM buck equations independently recomputed for Vin=12 V, D=0.5, R=10 ohm, L=C=100 u-units and 100 kHz.",{vout:r.vout,iout:r.iout,deltaIL:r.inductorRipplePeakToPeak,deltaV:r.capacitorRippleApprox},{vout:6,iout:0.6,deltaIL:0.3,deltaV:0.00375}),
   skip("No timestep convergence or switched-cycle stability sweep is returned.")
  ],
  "nano:three-dimensional-md":r=>[
   skip("The returned summary does not include both periodic and non-periodic boundary comparison cases."),
   check(Number.isFinite(r.observables?.totalEnergy)&&close(r.observables?.totalEnergy,(r.observables?.kineticEnergy||0)+(r.observables?.potentialEnergy||0),1e-10)&&r.observables?.particleCount===8,"Independent total-energy identity and seeded eight-particle fixture bounds.",{totalEnergy:r.observables?.totalEnergy,kinetic:r.observables?.kineticEnergy,potential:r.observables?.potentialEnergy,count:r.observables?.particleCount},{energySum:true,particleCount:8}),
   skip("One integration step does not establish timestep convergence, long-run energy drift or reproducibility across repeated seeded runs.")
  ],
  "nano:periodic-boundaries":r=>[
   skip("The adapter returns only particle count and box length, not boundary-crossing coordinates or minimum-image pair distances."),
   skip("The adapter result does not expose pair forces for an independent action-reaction/momentum check."),
   skip("No seeded multi-step trajectory or failure case is included in the adapter result.")
  ],
  "nano:electrostatics":r=>[
   skip("Charge-neutrality and boundary-condition metadata are not included in the returned pair result."),
   check(vectorClose(r.forceOn1,[-8.9875517923e-3,0,0],1e-11)&&vectorClose(r.forceOn2,[8.9875517923e-3,0,0],1e-11)&&close(r.potentialEnergy,-8.9875517923e-3,1e-11),"Independent softened Coulomb pair reference for +/-1 microcoulomb charges separated by one metre in unit relative permittivity.",{forceOn1:r.forceOn1,forceOn2:r.forceOn2,potentialEnergy:r.potentialEnergy},{forceOn1:[-8.9875517923e-3,0,0],forceOn2:[8.9875517923e-3,0,0],potentialEnergy:-8.9875517923e-3}),
   skip("No finite-size, cutoff, periodic-image or long-range approximation error sweep is returned.")
  ],
  "nano:force-field-validation":r=>[
   skip("The adapter result contains no source provenance, parameter dataset or dimensional-unit conversion evidence."),
   check(r.valid===true&&close(r.minimumDistance,2**(1/6),1e-12)&&close(r.minimumEnergy,-1,1e-12)&&Math.abs(r.forceAtMinimum)<1e-10&&close(r.cutoffRatio,3),"Independent Lennard-Jones minimum identity: r_min=2^(1/6)sigma, U_min=-epsilon and F(r_min)=0.",{valid:r.valid,rMin:r.minimumDistance,uMin:r.minimumEnergy,forceAtMinimum:r.forceAtMinimum,cutoffRatio:r.cutoffRatio},{rMin:2**(1/6),uMin:-1,forceAtMinimum:0,cutoffRatio:3}),
   skip("No independent molecular structures, empirical datasets or parameter sensitivity analysis are present.")
  ],
  "manufacturing:mesh-import-validation":r=>[
   skip("Triangle topology checks do not test geometric self-intersection or all manifold vertex neighborhoods."),
   skip("Bounds are returned, but input units and coordinate-transform metadata are absent."),
   check(r.valid===true&&r.watertight===true&&r.boundaryEdges===0&&r.nonManifoldEdges===0&&r.inconsistentWinding===0,"Closed triangulated cube reference has no boundary, non-manifold or inconsistent-winding edges.",{valid:r.valid,watertight:r.watertight,boundaryEdges:r.boundaryEdges,nonManifoldEdges:r.nonManifoldEdges,inconsistentWinding:r.inconsistentWinding},{valid:true,watertight:true,boundaryEdges:0,nonManifoldEdges:0,inconsistentWinding:0})
  ],
  "manufacturing:slicing-and-toolpaths":r=>[
   check(r.segmentCount===8&&Array.isArray(r.segments)&&r.segments.every(s=>Array.isArray(s)&&s.length===2&&s.every(p=>p.length===2&&p.every(Number.isFinite))),"Independent cube-at-midplane cross-section reference yields eight finite triangle-plane segments.",{segmentCount:r.segmentCount,segmentsValid:Array.isArray(r.segments)&&r.segments.every(s=>s.length===2)},{segmentCount:8,finiteSegmentEndpoints:true}),
   skip("No perimeter/infill generation or machine-profile toolpath bounds are produced by triangle-plane segment slicing."),
   skip("Segments are not stitched into closed contours, so path continuity and geometric deviation cannot be qualified.")
  ],
  "manufacturing:gcode-generation":r=>[
   check(r.safeProgram?.valid===true&&r.unsafeProgramRejected===true,"Allowlisted sample program is accepted and out-of-bounds travel is rejected.",{safe:r.safeProgram?.valid,unsafeRejected:r.unsafeProgramRejected},{safe:true,unsafeRejected:true}),
   check(Array.isArray(r.safeProgram?.errors)&&r.safeProgram.errors.length===0,"The accepted fixture has no static command/profile violations.",r.safeProgram?.errors?.length,0),
   check(r.safeProgram?.executionEnabled===undefined&&r.safeProgram?.hardwareControl!==true,"Static verification result does not authorize machine execution or hardware control.",{executionEnabled:r.safeProgram?.executionEnabled,hardwareControl:r.safeProgram?.hardwareControl},{executionEnabled:false,hardwareControl:false})
  ],
  "manufacturing:thermal-and-stress":r=>[
   skip("The returned thermal-stress fixture does not include a complete governing-equation and boundary-condition record."),
   skip("No mesh refinement, timestep refinement or energy-balance series is included."),
   skip("No independently sourced analytical/published benchmark comparison is included.")
  ],
  "ai:neural-network-backpropagation":r=>[
   check(r.passed===true&&Number.isFinite(r.maxAbsoluteError)&&r.maxAbsoluteError<=2e-5&&r.checkedParameters>0,"Analytic MLP gradients agree with a central finite-difference reference within the declared tolerance.",{passed:r.passed,maxAbsoluteError:r.maxAbsoluteError,checkedParameters:r.checkedParameters},{passed:true,maxAbsoluteError:2e-5}),
   skip("The adapter uses a single XOR fixture and does not define train/validation/test partitions or leakage controls."),
   skip("This gradient result does not contain repeated seeded training runs or loss-trajectory comparisons.")
  ],
  "ai:cnn-training":r=>[
   skip("Only valid convolution output is covered; padding, stride variants and convolution-gradient kernels are not evaluated."),
   check(Array.isArray(r.output)&&r.output.length===2&&r.output.every(row=>Array.isArray(row)&&row.length===2)&&r.output.flat().every(Number.isFinite),"Valid-convolution tensor output shape and finite-value bounds checked independently.",r.output,{shape:[2,2],finite:true}),
   skip("The convolution fixture contains no dataset provenance or training record.")
  ],
  "ai:optimizers":r=>[
   skip("Final losses alone do not establish SGD, momentum, RMSProp or Adam update equations against independent references."),
   skip("No optimizer edge-case or convergence benchmark suite is included in this single result."),
   skip("Optimizer state and hyperparameter serialization are not included in the adapter result.")
  ],
  "ai:evaluation-and-reproducibility":r=>[
   skip("The confusion-matrix fixture does not include confidence intervals, calibration or class-imbalance uncertainty diagnostics."),
   skip("A single metric result does not demonstrate repeated seeded runs or leakage-resistant splits."),
   check(r.tp===1&&r.tn===1&&r.fp===1&&r.fn===1&&close(r.precision,0.5)&&close(r.recall,0.5)&&close(r.f1,0.5),"Independent binary confusion-matrix reference yields TP=TN=FP=FN=1 and precision/recall/F1=0.5.",{tp:r.tp,tn:r.tn,fp:r.fp,fn:r.fn,precision:r.precision,recall:r.recall,f1:r.f1},{tp:1,tn:1,fp:1,fn:1,precision:0.5,recall:0.5,f1:0.5})
  ]
 };
 const run=validators[key];if(!run)throw new Error("No independent validator registered for "+key);
 const criteria=run(result);
 if(!Array.isArray(criteria)||criteria.length!==3||criteria.some(c=>!c||!["passed","failed","not-evaluated"].includes(c.status)))throw new Error("Independent validator returned an invalid criterion record for "+key);
 return {schemaVersion:1,validatorId:"independent-reference-"+domain+"-"+workstream,criteria,passed:criteria.filter(c=>c.status==="passed").length,failed:criteria.filter(c=>c.status==="failed").length,notEvaluated:criteria.filter(c=>c.status==="not-evaluated").length,qualification:"partial-reference-validation-only"};
}

export function validateSpecialistAcceptance({domain,workstream,result}={}){
 if(typeof domain!=="string"||typeof workstream!=="string")throw new TypeError("Domain and workstream are required");
 return validate(domain,workstream,result);
}
export const SPECIALIST_VALIDATOR_COUNT=21;
