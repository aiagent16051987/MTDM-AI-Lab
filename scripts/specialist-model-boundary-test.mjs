import assert from "node:assert/strict";
import fs from "node:fs";
import { runSpecialistTaskEvaluations } from "../evolution-engine/specialist-task-evaluator.mjs";
import { SPECIALIST_ADAPTERS } from "../evolution-engine/specialist-adapters.mjs";
import { buildAutonomousEngineeringPlan } from "../evolution-engine/autonomous-engineering-plan.mjs";
import * as models from "../evolution-engine/specialist-models.mjs";

const objective=JSON.parse(fs.readFileSync(new URL("../evolution-engine/autonomous-engineering-objective.json",import.meta.url),"utf8"));
const capabilities=JSON.parse(fs.readFileSync(new URL("../capabilities.json",import.meta.url),"utf8")).capabilities;
const plan=buildAutonomousEngineeringPlan({objective,capabilities,audit:{findings:[]}});
assert.equal(plan.workstreamCount,21);
assert.equal(SPECIALIST_ADAPTERS.length,21);
const all=runSpecialistTaskEvaluations({tasks:plan.tasks,adapters:SPECIALIST_ADAPTERS,evaluationAuthorized:true});
assert.equal(all.status,"reference-evaluations-passed-not-engineering-qualified");
assert.equal(all.qualification,"not-engineering-qualified");
assert.equal(all.engineeringAcceptanceCriteriaVerified,false);
assert.equal(all.requestedTasks,21);
assert.equal(all.evaluatedTasks,21);
assert.equal(all.passed,21);
assert.equal(all.failed,0);
assert.equal(all.blocked,0);
assert.equal(new Set(all.results.map(x=>x.adapterId)).size,21);
assert.ok(all.results.every(x=>Array.isArray(x.acceptanceCriteria)&&x.acceptanceCriteria.length>=2&&x.evidence?.checks?.length===x.acceptanceCriteria.length));
assert.ok(all.results.every(x=>x.evidence.checks.every(c=>["passed","not-evaluated"].includes(c.status))));
assert.equal(all.results.reduce((n,x)=>n+x.passedAcceptanceCriteria,0),23);
assert.equal(all.results.reduce((n,x)=>n+x.unverifiedAcceptanceCriteria,0),40);
assert.equal(all.results.reduce((n,x)=>n+x.failedAcceptanceCriteria,0),0);
assert.ok(all.results.every(x=>x.qualification==="not-engineering-qualified"));
assert.equal(all.safety.automaticMerge,false);
assert.equal(all.safety.automaticRelease,false);

// Physical/numerical invariants and explicit rejection of invalid domains.
const rb=models.rigidBody3DStep({position:[0,0,0],velocity:[0,0,0],angularVelocity:[0,0,0]},[2,0,0],[0,0,0],{mass:2,inertia:[1,1,1],dt:.01});
assert.ok(Math.abs(rb.velocity[0]-.01)<1e-12);
assert.ok(rb.kineticEnergy>0);
assert.throws(()=>models.rigidBody3DStep({position:[0,0,0],velocity:[0,0,0],angularVelocity:[0,0,0]},[0,0,0],[0,0,0],{mass:0,inertia:[1,1,1],dt:.01}),/positive mass/);

const c=models.contactPenalty3D({position:[0,0,.4],velocity:[1,0,-1],radius:.5,stiffness:1000,friction:.5});
assert.ok(c.normalForce[2]>0);
assert.ok(c.frictionForce[0]<0);
assert.throws(()=>models.contactPenalty3D({position:[0,0,0],velocity:[0,0,0],radius:-1}),/invalid contact/);

for(const distance of [.01,1,100]){
 const t=models.optimizeTrapezoid1D({distance,maxVelocity:2,maxAcceleration:1});
 assert.equal(t.points.at(-1).x,distance);
 assert.equal(t.points.at(-1).v,0);
 assert.ok(t.points.every(p=>p.x>=0&&p.x<=distance&&p.v>=0&&Number.isFinite(p.a)));
}
assert.throws(()=>models.optimizeTrapezoid1D({distance:0,maxVelocity:1,maxAcceleration:1}),/positive bounded/);

const swarm=models.swarmConsensusStep([{position:[0,0,0],velocity:[0,0,0]},{position:[1,0,0],velocity:[0,0,0]}]);
assert.equal(swarm.agents.length,2);
assert.ok(swarm.minSeparation>0);
assert.throws(()=>models.swarmConsensusStep([{position:[0,0,0],velocity:[0,0,0]}]),/2–200/);

const ac=models.acRCResponse({resistance:1000,capacitance:1e-6,frequencies:[0,100,1000,10000]});
assert.equal(ac.response[0].magnitude,1);
assert.ok(ac.response.every(p=>p.magnitude>=0&&p.magnitude<=1));
assert.throws(()=>models.acRCResponse({resistance:-1,capacitance:1e-6,frequencies:[1]}),/invalid RC/);

const buck=models.buckConverterAverage({vin:12,duty:.5,loadResistance:10,inductance:100e-6,capacitance:100e-6,frequency:100000});
assert.ok(Math.abs(buck.vout-6)<1e-12);
assert.ok(buck.inductorRipplePeakToPeak>0);
assert.throws(()=>models.buckConverterAverage({vin:12,duty:1,loadResistance:10,inductance:1e-4,capacitance:1e-4,frequency:1e5}),/outside bounded/);

const coulomb=models.coulombPair3D({q1:1e-6,q2:-1e-6,position1:[0,0,0],position2:[1,0,0]});
assert.ok(coulomb.forceOn1[0]<0);
assert.ok(Math.abs(coulomb.forceOn1[0]+coulomb.forceOn2[0])<1e-20);
assert.throws(()=>models.coulombPair3D({q1:1,q2:1,position1:[0,0,0],position2:[0,0,0],epsilonR:0}),/must be positive/);

const lj=models.validateLJForceField({epsilon:1,sigma:1,cutoff:3});
assert.ok(lj.valid);
assert.ok(Math.abs(lj.forceAtMinimum)<1e-10);
assert.throws(()=>models.validateLJForceField({epsilon:1,sigma:1,cutoff:1}),/parameters/);

const conv=models.conv2dValid([[1,2,3],[4,5,6],[7,8,9]],[[1,0],[0,1]]);
assert.deepEqual(conv,[[6,8],[12,14]]);
assert.throws(()=>models.conv2dValid([[1,2],[3,4]],[[1,2,3]]),/invalid rectangular/);

const metrics=models.evaluateBinaryClassifier({actual:[1,1,0,0],predicted:[1,0,1,0]});
assert.equal(metrics.tp,1);assert.equal(metrics.tn,1);assert.equal(metrics.fp,1);assert.equal(metrics.fn,1);
assert.equal(metrics.f1,.5);
assert.throws(()=>models.evaluateBinaryClassifier({actual:[0,2],predicted:[0,1]}),/labels must be binary/);

console.log("PASS 21/21 unique specialist workstream mappings plus independent numerical invariants and invalid-domain rejection.");
