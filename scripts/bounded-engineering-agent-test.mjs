import assert from "node:assert/strict";
import { runBoundedEngineeringAgent } from "../evolution-engine/bounded-engineering-agent.mjs";

const files = new Map([["scripts/example.mjs", "const answer = 1;\n"]]);
const readFile = file => files.get(file);
const writeFile = (file, value) => files.set(file, value);
const task = { taskId: "ai:optimizer", domain: "ai", target: "Add a bounded optimizer", implementationAuthorized: true };

const adapter = {
  id: "test-ai-specialist",
  supports: candidate => candidate.domain === "ai",
  propose: () => ({ patches: [{ file: "scripts/example.mjs", before: "const answer = 1;", after: "const answer = 2;" }] })
};

let result = runBoundedEngineeringAgent({
  tasks: [task], adapters: [adapter], readFile, writeFile,
  validate: () => ({ passed: true, evidence: { schemaVersion: 1, checks: [
    { id: "finite-difference", status: "passed", summary: "Finite-difference regression passed" }
  ] } }),
  diagnose: () => ({ retryable: false })
});
assert.equal(result.results[0].status, "candidate-validated-pending-human-review");
assert.equal(files.get("scripts/example.mjs"), "const answer = 2;\n");
assert.equal(result.safety.automaticMerge, false);
assert.equal(result.results[0].adapterId, "test-ai-specialist");
assert.equal(result.results[0].validationEvidence.schemaVersion, 1);
assert.equal(result.results[0].validationEvidence.checks[0].status, "passed");

files.set("scripts/example.mjs", "const answer = 1;\n");
let attempts = 0;
result = runBoundedEngineeringAgent({
  tasks: [task], adapters: [{ ...adapter, propose: () => { attempts += 1; return adapter.propose(); } }],
  readFile, writeFile,
  validate: () => ({ passed: false, code: "benchmark-mismatch" }),
  diagnose: () => ({ retryable: true, rootCause: "expected vector mismatch" }),
  limits: { maxAttempts: 2 }
});
assert.equal(attempts, 2);
assert.equal(result.results[0].status, "blocked-validation-failed");
assert.equal(files.get("scripts/example.mjs"), "const answer = 1;\n");

// A passing callback without structured validation evidence must fail closed.
result = runBoundedEngineeringAgent({
  tasks: [task], adapters: [adapter], readFile, writeFile,
  validate: () => ({ passed: true }),
  diagnose: () => ({ retryable: false })
});
assert.equal(result.results[0].status, "blocked-validation-failed");
assert.equal(result.results[0].failure.code, "validation-evidence-missing");

result = runBoundedEngineeringAgent({
  tasks: [task], adapters: [adapter], readFile, writeFile,
  validate: () => ({ passed: true, evidence: { schemaVersion: 1, checks: [
    { id: "test", status: "failed", summary: "A failed check cannot be evidence" }
  ] } }),
  diagnose: () => ({ retryable: false })
});
assert.equal(result.results[0].status, "blocked-validation-failed");
assert.equal(result.results[0].failure.code, "validation-evidence-missing");
assert.equal(files.get("scripts/example.mjs"), "const answer = 1;\\n");
assert.equal(files.get("scripts/example.mjs"), "const answer = 1;\n");

result = runBoundedEngineeringAgent({
  tasks: [task], adapters: [], readFile, writeFile,
  validate: () => ({ passed: true }), diagnose: () => ({ retryable: false })
});
assert.equal(result.results[0].status, "blocked-no-trusted-specialist-adapter");

// An unauthorized task must not invoke even a registered trusted adapter.
let unauthorizedCalls = 0;
let unauthorizedSupportCalls = 0;
result = runBoundedEngineeringAgent({
  tasks: [{ ...task, implementationAuthorized: false }],
  adapters: [{ ...adapter,
    supports: candidate => { unauthorizedSupportCalls += 1; return adapter.supports(candidate); },
    propose: () => { unauthorizedCalls += 1; return adapter.propose(); }
  }],
  readFile, writeFile, validate: () => ({ passed: true }), diagnose: () => ({ retryable: false })
});
assert.equal(unauthorizedCalls, 0);
assert.equal(unauthorizedSupportCalls, 0);
assert.equal(result.results[0].status, "blocked-implementation-not-authorized");
assert.equal(files.get("scripts/example.mjs"), "const answer = 1;\n");

// Missing authorization is fail-closed too.
result = runBoundedEngineeringAgent({
  tasks: [{ taskId: "ai:missing-auth", domain: "ai" }],
  adapters: [{ ...adapter,
    supports: candidate => { unauthorizedSupportCalls += 1; return adapter.supports(candidate); },
    propose: () => { unauthorizedCalls += 1; return adapter.propose(); }
  }],
  readFile, writeFile, validate: () => ({ passed: true }), diagnose: () => ({ retryable: false })
});
assert.equal(unauthorizedCalls, 0);
assert.equal(unauthorizedSupportCalls, 0);
assert.equal(result.results[0].status, "blocked-implementation-not-authorized");

assert.throws(() => runBoundedEngineeringAgent({
  tasks: [task], adapters: [{ ...adapter, propose: () => ({ patches: [{ file: "../package.json", before: "a", after: "b" }] }) }],
  readFile, writeFile, validate: () => ({ passed: true }), diagnose: () => ({ retryable: false })
}), /outside the source allowlist/);
assert.throws(() => runBoundedEngineeringAgent({
  tasks: [task], adapters: [adapter], readFile, writeFile,
  validate: () => ({ passed: true }), diagnose: () => ({ retryable: false }),
  limits: { maxAttempts: 4 }
}), /hard safety limits/);
assert.throws(() => runBoundedEngineeringAgent({
  tasks: [task], adapters: [{ ...adapter, propose: () => ({ patches: [{ file: "scripts/example.mjs", before: "missing", after: "new" }] }) }],
  readFile, writeFile, validate: () => ({ passed: true }), diagnose: () => ({ retryable: false })
}), /precondition failed/);


let failAfterWrite = true;
const partiallyFailingWriter = (file, value) => {
  files.set(file, value);
  if (failAfterWrite) {
    failAfterWrite = false;
    throw new Error("simulated write failure after partial mutation");
  }
};
assert.throws(() => runBoundedEngineeringAgent({
  tasks: [task], adapters: [adapter], readFile,
  writeFile: partiallyFailingWriter,
  validate: () => ({ passed: true }), diagnose: () => ({ retryable: false })
}), /simulated write failure/);
assert.equal(files.get("scripts/example.mjs"), "const answer = 1;\n");


// Aggregate payload budget counts both before and after text across all files.
files.set("scripts/example.mjs", "123456");
const secondFiles = new Map([["scripts/example.mjs", "123456"], ["scripts/second.mjs", "abcdef"]]);
result = runBoundedEngineeringAgent({
  tasks: [task],
  adapters: [{ ...adapter, propose: () => ({ patches: [
    { file: "scripts/example.mjs", before: "123456", after: "abcdef" },
    { file: "scripts/second.mjs", before: "abcdef", after: "123456" }
  ] }) }],
  readFile: file => secondFiles.get(file),
  writeFile: (file, value) => secondFiles.set(file, value),
  validate: () => ({ passed: true, evidence: { schemaVersion: 1, checks: [
    { id: "budget-test", status: "passed", summary: "should not execute" }
  ] } }),
  diagnose: () => ({ retryable: false }),
  limits: { maxFiles: 2, maxPatchBytes: 20 }
});
assert.equal(result.results[0].status, "blocked-total-patch-byte-budget");
assert.equal(secondFiles.get("scripts/example.mjs"), "123456");
assert.equal(secondFiles.get("scripts/second.mjs"), "abcdef");

const rotated = runBoundedEngineeringAgent({
  tasks: [task, { ...task, taskId: "robotics:pid", domain: "robotics", implementationAuthorized: true }],
  adapters: [], readFile, writeFile,
  validate: () => ({ passed: true }), diagnose: () => ({ retryable: false }),
  startIndex: 1
});
assert.equal(rotated.results[0].taskId, "robotics:pid");
assert.equal(rotated.nextIndex, 0);
assert.equal(rotated.deferredTasks, 1);

console.log("PASS — bounded adapter execution, explicit authorization, task rotation, patch allowlist, retries, rollback, budgets and human-review gate.");
