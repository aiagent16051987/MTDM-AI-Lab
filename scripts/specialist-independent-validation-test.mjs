import assert from "node:assert/strict";
import objective from "./../evolution-engine/autonomous-engineering-objective.json" with {type:"json"};
import {SPECIALIST_ADAPTERS} from "../evolution-engine/specialist-adapters.mjs";
import {validateSpecialistAcceptance,SPECIALIST_VALIDATOR_COUNT} from "../evolution-engine/specialist-independent-validation.mjs";
assert.equal(SPECIALIST_VALIDATOR_COUNT,21);
const tasks=objective.domains.flatMap(domain=>domain.workstreams.map(workstream=>({domain:domain.id,workstream:workstream.id,acceptance:workstream.acceptance})));
assert.equal(tasks.length,21);
assert.equal(SPECIALIST_ADAPTERS.length,21);
const seen=new Set();
let passed=0,failed=0,unevaluated=0;
for(const task of tasks){
 const id=task.domain+":"+task.workstream;
 assert.ok(!seen.has(id),"duplicate task "+id);seen.add(id);
 const adapters=SPECIALIST_ADAPTERS.filter(a=>a.domain===task.domain&&a.workstream===task.workstream);
 assert.equal(adapters.length,1,"exactly one adapter for "+id);
 const output=adapters[0].execute();
 const validation=validateSpecialistAcceptance({domain:task.domain,workstream:task.workstream,result:output});
 assert.equal(validation.criteria.length,task.acceptance.length,"criterion count "+id);
 assert.equal(validation.criteria.length,3,"three explicit acceptance records "+id);
 for(const criterion of validation.criteria){
  assert.ok(["passed","failed","not-evaluated"].includes(criterion.status),id+" invalid criterion status");
  if(criterion.status==="passed")passed++;
  else if(criterion.status==="failed")failed++;
  else unevaluated++;
 }
}
assert.equal(seen.size,21);
assert.ok(passed>0,"suite must independently validate measurable criteria");
assert.equal(failed,0,"reference fixtures should pass independent checks");
assert.ok(unevaluated>0,"unproven engineering acceptance must remain explicit");
console.log("PASS 21/21 independent validator registry coverage; "+passed+" criteria passed, "+failed+" failed, "+unevaluated+" not evaluated (not engineering-qualified).");
