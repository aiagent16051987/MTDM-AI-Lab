import assert from "node:assert/strict";
import {runSpecialistTaskEvaluations} from "../evolution-engine/specialist-task-evaluator.mjs";
const task={taskId:"robotics:rigid-body-dynamics-3d",domain:"robotics",workstream:"rigid-body-dynamics-3d",acceptanceCriteria:["SI units explicit","Independent benchmark coverage","Convergence measured"]};
const adapter={id:"robotics-rigid-body-dynamics-3d",domain:"robotics",workstream:"rigid-body-dynamics-3d",supports:x=>x.domain==="robotics"&&x.workstream==="rigid-body-dynamics-3d",execute:()=>({energy:1.25,stable:true})};
assert.equal(runSpecialistTaskEvaluations({tasks:[task],adapters:[adapter]}).status,"blocked-evaluation-not-authorized");
const pass=runSpecialistTaskEvaluations({tasks:[task],adapters:[adapter],evaluationAuthorized:true});assert.equal(pass.status,"reference-evaluations-passed-not-engineering-qualified");assert.equal(pass.passed,1);assert.equal(pass.qualification,"not-engineering-qualified");assert.equal(pass.engineeringAcceptanceCriteriaVerified,false);assert.equal(pass.results[0].status,"passed-reference-only");assert.equal(pass.results[0].evidence.schemaVersion,1);assert.equal(pass.results[0].acceptanceCriteriaEvaluated,false);assert.equal(pass.results[0].unverifiedAcceptanceCriteria,3);assert.deepEqual(pass.results[0].acceptanceCriteria.map(x=>x.status),["not-evaluated","not-evaluated","not-evaluated"]);assert.ok(pass.results[0].acceptanceCriteria.every(x=>x.reason.includes("No criterion-specific independent validator")));assert.equal(pass.safety.sourceWrites,false);
assert.equal(runSpecialistTaskEvaluations({tasks:[task],adapters:[],evaluationAuthorized:true}).blocked,1);

assert.throws(()=>runSpecialistTaskEvaluations({tasks:[task,task],adapters:[adapter],evaluationAuthorized:true}),/Duplicate specialist task/);
assert.throws(()=>runSpecialistTaskEvaluations({tasks:[{...task,taskId:"robotics:other"}],adapters:[adapter],evaluationAuthorized:true}),/Invalid specialist task contract/);
assert.throws(()=>runSpecialistTaskEvaluations({tasks:[{...task,acceptanceCriteria:["only one"]}],adapters:[adapter],evaluationAuthorized:true}),/Invalid specialist task contract/);
assert.equal(runSpecialistTaskEvaluations({tasks:[task],adapters:[{...adapter,workstream:"different-stream"}],evaluationAuthorized:true}).results[0].status,"blocked-no-specialist-adapter");

assert.equal(runSpecialistTaskEvaluations({tasks:[task],adapters:[adapter,{...adapter,id:"robotics-second-adapter"}],evaluationAuthorized:true}).results[0].status,"blocked-ambiguous-adapter");
const failed=runSpecialistTaskEvaluations({tasks:[task],adapters:[{...adapter,execute:()=>{throw Error("reference failure")}}],evaluationAuthorized:true});assert.equal(failed.failed,1);assert.equal(failed.results[0].status,"failed-invalid-result");
assert.throws(()=>runSpecialistTaskEvaluations({tasks:[task],adapters:[{...adapter,execute:undefined}],evaluationAuthorized:true}),/Invalid or duplicate/);
const oversized=runSpecialistTaskEvaluations({tasks:[task],adapters:[{...adapter,execute:()=>({payload:"x".repeat(70000)})}],evaluationAuthorized:true});assert.equal(oversized.failed,1);assert.equal(oversized.results[0].status,"failed-invalid-result");
for(const invalid of [
 ()=>({value:NaN}),()=>({value:Infinity}),()=>({value:undefined}),
 ()=>({value:()=>1}),()=>{const x={};x.self=x;return x;},
 ()=>({value:new Date()}),()=>({value:{get unsafe(){return 1;}}}),
 ()=>({value:Array.from({length:10001},(_,i)=>i)}),
 ()=>{let x={};let p=x;for(let i=0;i<18;i++){p.child={};p=p.child;}return x;}
]){
 const result=runSpecialistTaskEvaluations({tasks:[task],adapters:[{...adapter,execute:invalid}],evaluationAuthorized:true});
 assert.equal(result.failed,1);assert.equal(result.results[0].status,"failed-invalid-result");
}
console.log("PASS specialist task evaluator authorization, adapter uniqueness, bounded evidence, and failure handling.");
